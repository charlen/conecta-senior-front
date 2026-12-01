/**
 * Group "Painel administrativo" (Titan CS-1053, CS-1035, CS-1037 parcial): access only for the
 * admin role, script list with version history, draft editor (persona, blocks, questions:
 * add / remove / reorder / enable), client and 422 errors per field, publish with confirmation,
 * read-only archived version, "IA e voz" status and the "em breve" items; interviewer voice
 * (CS-1069): voice in use, listen / test / use / edit / delete, new voice from a file with
 * the Whisper transcription to check, and the voice + speed of the script persona.
 * AI without deploy (CS-1007/1008/1009: status polling, manual actions, editable config + history)
 * and interviews (CS-1055: list, question stats, detail). Prints a01–a21 (see fixtures/shots.ts).
 * Data/handlers: fixtures/adminData.ts and fixtures/adminIaData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { completeProfile } from './fixtures/data'
import { TRANSCRIBED_REFERENCE, adminUser, useAdminPanel } from './fixtures/adminData'
import { fakeSpeaker } from './fixtures/entrevistaData'
import { shot } from './fixtures/shots'
import { expect, isMobile, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

const h1 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const block = (page: Page, n: number) => page.getByRole('region', { name: new RegExp(`^Bloco ${n}:`) })
const questions = (page: Page, n: number) => page.getByRole('list', { name: `Perguntas do bloco ${n}` }).getByRole('listitem')
const actions = (page: Page) => page.getByRole('region', { name: 'Ações do rascunho' })
const vozes = (page: Page) => page.getByRole('region', { name: 'Voz da entrevistadora' })
const emUso = (page: Page) => page.getByRole('group', { name: 'Voz em uso agora' })
const perfil = (page: Page, name: string) => vozes(page).getByRole('article', { name, exact: true })
const acoes = (page: Page) => page.getByRole('region', { name: 'Ações manuais' })
const config = (page: Page) => page.getByRole('region', { name: 'Configurações da IA' })
const plays = (page: Page) => page.evaluate(() => (window as unknown as { __plays: number }).__plays)
/** A valid 0,2 s silent WAV (16-bit mono 8 kHz), so the browser player shows its duration. */
function silentWav(): Buffer {
  const samples = 1600
  const b = Buffer.alloc(44 + samples * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + samples * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24)
  b.writeUInt32LE(16000, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(samples * 2, 40)
  return b
}
const WAV = { name: 'lia-referencia.wav', mimeType: 'audio/wav', buffer: silentWav() }
const blurActive = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

async function openMenu(page: Page, label: string) {
  await page.getByRole('navigation', { name: 'Menu do painel' }).filter({ visible: true }).getByRole('link', { name: new RegExp(`^${label}`) }).click()
}

test.describe('Painel administrativo', () => {
  test('só administrador entra; sem sessão vai para o login', async ({ page, api }) => {
    useAdminPanel(api)
    await page.goto('/admin/roteiros')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fadmin%2Froteiros$/)

    await loginAs(page, 'candidate')
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/vagas$/)
    expect(api.calls.filter(c => c.includes('/admin/'))).toEqual([])
  })

  test('lista de roteiros: em uso, rascunhos e histórico de versões; excluir rascunho', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/roteiros$/)
    await expect(h1(page, 'Roteiros da entrevista')).toBeVisible()
    await expect(page.getByRole('article', { name: 'Roteiro padrão 60+' })).toContainText('3 blocos ativos · 5 de 6 perguntas ativas · entrevistadora Lia')
    await expect(page.getByRole('list', { name: 'Versões publicadas' }).getByRole('listitem')).toHaveText([/Versão 2\s*Publicado/, /Versão 1\s*Arquivado/])
    await expect(page.getByText('Nenhum rascunho.')).toBeVisible()
    await shot(page, info, 'a01-admin-roteiros', 'Painel admin: roteiros da entrevista (em uso, rascunhos e histórico de versões)', {
      change: 'Mudou: cada versão do histórico ganhou o botão "Comparar com…", que mostra o que mudou entre duas versões do roteiro. Acessibilidade: menu, “Sair” e botões com 48px.'
    })

    // A draft appears in its own section and can be deleted after a confirmation
    admin.scripts.push({ ...structuredClone(admin.scripts[1]), id: 9, name: 'Teste de perguntas', status: 'draft', version: 0, published_at: null, published_by: null })
    await page.reload()
    const draft = page.getByRole('article', { name: 'Teste de perguntas' })
    await expect(draft).toContainText('Rascunho')
    await draft.getByRole('button', { name: 'Excluir' }).click()
    await expect(page.getByRole('alertdialog', { name: 'Excluir este rascunho?' })).toBeVisible()
    await page.getByRole('button', { name: 'Excluir rascunho' }).click()
    await expect(draft).toHaveCount(0)
    expect(api.calls).toContain('DELETE /admin/interview/scripts/9')
    expect(admin.scripts.map(s => s.id)).toEqual([1, 2])
  })

  test('editor: criar rascunho, editar, reordenar, validar, salvar e publicar com confirmação', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await page.getByRole('button', { name: 'Criar rascunho a partir do publicado' }).click()
    await expect(page).toHaveURL(/\/admin\/roteiros\/3$/)
    expect(api.lastBody('POST /admin/interview/scripts')).toEqual({ name: 'Roteiro padrão 60+ (rascunho)', from_id: 2 })
    await expect(h1(page, 'Roteiro padrão 60+ (rascunho)')).toBeVisible()
    await expect(block(page, 1)).toBeVisible()
    const preview = page.getByRole('complementary', { name: 'Como a entrevista vai soar' })
    await expect(preview.getByRole('listitem').first()).toContainText('Olá! Eu sou a Lia.')
    await expect(preview).not.toContainText('Prefere trabalhar meio período') // disabled question is not spoken
    await expect(actions(page)).toContainText('Nenhuma alteração.')
    await shot(page, info, 'a02-admin-editor-rascunho', 'Painel admin: editor do rascunho com entrevistadora, blocos, perguntas e prévia da fala', {
      change: 'Mudou: a prévia da fala marca a abertura e o encerramento, com botões para ouvi-los na voz do roteiro, e o editor ganhou a área "Testar uma pergunta", que simula a resposta de um candidato e mostra o que a IA faria. Acessibilidade: campos, setas e botões com 48px e “Ouvir a abertura/o encerramento” com letra maior.'
    })

    // Open a question, edit it, move it up and turn it off
    const b1 = questions(page, 1)
    await b1.nth(1).getByRole('button', { name: /Como era o seu dia a dia/ }).click()
    await page.getByLabel('Pergunta (é falada e mostrada na tela)').fill('Como era um dia comum nesse trabalho?')
    await page.getByLabel('A resposta está boa quando…').fill('cita pelo menos duas tarefas\ncita uma ferramenta ou sistema')
    await b1.nth(1).getByRole('button', { name: 'Subir pergunta 2' }).click()
    await expect(b1.first()).toContainText('Como era um dia comum nesse trabalho?')
    await expect(b1.nth(2).getByRole('button', { name: 'Descer pergunta 3' })).toBeDisabled()
    await expect(actions(page)).toContainText('Há alterações não salvas.')
    await expect(preview.getByText('“Como era um dia comum nesse trabalho?”')).toBeVisible()
    await shot(page, info, 'a03-admin-editor-pergunta-aberta', 'Painel admin: pergunta aberta para edição (texto, objetivo, critérios, perguntas extras)', {
      element: block(page, 1),
      change: 'Tela nova: a pergunta aberta mostra texto falado, objetivo, critérios de resposta suficiente, sugestões de pergunta extra, exemplos, campos do perfil, condição e limite de perguntas extras.'
    })

    // New question without text/goal: client errors per field, summary focuses the field
    await block(page, 2).getByRole('button', { name: '+ Adicionar pergunta neste bloco' }).click()
    await expect(page.getByLabel('Pergunta (é falada e mostrada na tela)').last()).toBeFocused()
    await page.getByRole('button', { name: 'Salvar rascunho' }).click()
    const summary = page.getByRole('alert').filter({ hasText: 'Corrija 2 campos antes de salvar' })
    await expect(summary).toBeFocused()
    await expect(summary).toContainText('Bloco 2 › Pergunta 2 › Pergunta: Escreva o texto da pergunta.')
    await expect(summary).toContainText('Bloco 2 › Pergunta 2 › Objetivo: Diga o que queremos descobrir com esta pergunta.')
    expect(api.calls).not.toContain('PUT /admin/interview/scripts/3')
    await shot(page, info, 'a04-admin-editor-erros', 'Painel admin: campos obrigatórios da pergunta nova, com resumo dos erros', {
      fullPage: false,
      change: 'Tela nova: ao salvar com campos faltando, o editor mostra um resumo com link para cada campo e o aviso em vermelho embaixo do campo.'
    })
    await summary.getByRole('button', { name: /Objetivo/ }).click()
    const goal = block(page, 2).getByLabel('Objetivo')
    await expect(goal).toBeFocused()
    await expect(goal).toHaveAttribute('aria-invalid', 'true')
    await block(page, 2).getByLabel('Pergunta (é falada e mostrada na tela)').fill('Alguém já elogiou o seu trabalho? Conte como foi.')
    await goal.fill('Reconhecimento recebido')
    await expect(summary).toHaveCount(0)

    // Server-side 422 with a path the client doesn't check is shown on the field too
    let rejectOnce = true
    api.on('PUT /admin/interview/scripts/:id', () => (!rejectOnce ? undefined : ((rejectOnce = false), {
      status: 422,
      body: { error: 'invalid_script', message: 'O roteiro tem campos para corrigir.', details: [{ path: 'blocks.2.questions.0.profile_fields', message: 'Campo do perfil desconhecido: objective.' }] }
    })))
    await page.getByRole('button', { name: 'Salvar rascunho' }).click()
    const serverSummary = page.getByRole('alert').filter({ hasText: 'Corrija 1 campo antes de salvar' })
    await expect(serverSummary).toContainText('Bloco 3 › Pergunta 1 › Campos do perfil: Campo do perfil desconhecido: objective.')
    await expect(block(page, 3).getByLabel('Campos do perfil preenchidos')).toHaveAttribute('aria-invalid', 'true')
    await shot(page, info, 'a05-admin-editor-erro-servidor', 'Painel admin: erro 422 do servidor mostrado no campo certo', {
      element: block(page, 3),
      change: 'Tela nova: quando o servidor recusa o roteiro (422), a pergunta com problema abre sozinha e o aviso aparece no campo indicado pelo servidor.'
    })
    await block(page, 3).getByLabel('Campos do perfil preenchidos').fill('')

    // Save for real
    await page.getByRole('button', { name: 'Salvar rascunho' }).click()
    await expect(actions(page)).toContainText('Rascunho salvo às 09:00.')
    const saved = admin.scripts.find(s => s.id === 3)!
    expect(saved.blocks[0].questions.map(x => x.id)).toEqual(['dia_a_dia', 'ultimo_trabalho', 'lideranca'])
    expect(saved.blocks[0].questions[0].sufficiency_criteria).toEqual(['cita pelo menos duas tarefas', 'cita uma ferramenta ou sistema'])
    expect(saved.blocks[1].questions[1]).toMatchObject({ id: 'pergunta', text: 'Alguém já elogiou o seu trabalho? Conte como foi.', goal: 'Reconhecimento recebido', enabled: true })
    expect(JSON.stringify(api.lastBody('PUT /admin/interview/scripts/:id'))).not.toContain('_key')

    // Remove a block (with confirmation), then publish (with confirmation)
    await block(page, 3).getByRole('button', { name: 'Remover bloco 3' }).click()
    await expect(page.getByRole('alertdialog', { name: 'Remover este bloco?' })).toContainText('"O que você procura agora" e as 2 perguntas dele')
    await page.getByRole('button', { name: 'Remover', exact: true }).click()
    await expect(block(page, 3)).toHaveCount(0)

    await page.getByRole('button', { name: 'Publicar', exact: true }).click()
    const confirm = page.getByRole('alertdialog', { name: 'Publicar este roteiro?' })
    await expect(confirm).toContainText('Os próximos candidatos farão a entrevista com 5 perguntas deste roteiro.')
    await expect(confirm).toContainText('As alterações não salvas serão salvas antes.')
    expect(api.calls).not.toContain('POST /admin/interview/scripts/3/publish')
    await shot(page, info, 'a06-admin-publicar-confirmacao', 'Painel admin: confirmação antes de publicar o roteiro', {
      fullPage: false,
      change: 'Tela nova: publicar pede confirmação e explica que a versão em uso será arquivada e que o roteiro publicado não poderá mais ser editado.'
    })
    await confirm.getByRole('button', { name: 'Publicar agora' }).click()
    await expect(page).toHaveURL(/\/admin\/roteiros\?publicado=3$/)
    await expect(page.getByText('Versão 3 publicada')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Versões publicadas' }).getByRole('listitem')).toHaveText([/Versão 3\s*Publicado/, /Versão 2\s*Arquivado/, /Versão 1\s*Arquivado/])
    expect(admin.scripts.find(s => s.id === 3)!.blocks).toHaveLength(2)
    await shot(page, info, 'a07-admin-roteiros-publicado', 'Painel admin: roteiro publicado como versão 3; a anterior foi arquivada', {
      change: 'Mudou: cada versão do histórico ganhou o botão "Comparar com…".'
    })
  })

  test('versão arquivada é só leitura e pode virar rascunho', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await page.getByRole('link', { name: 'Ver versão 1' }).click()
    await expect(h1(page, 'Roteiro inicial')).toBeVisible()
    await expect(page.getByText('Esta versão foi arquivada')).toBeVisible()
    await expect(page.getByLabel('Nome do roteiro')).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Publicar' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Remover/ })).toHaveCount(0)
    await questions(page, 1).first().getByRole('button', { name: /Me conte sobre o seu último trabalho/ }).click()
    await expect(page.getByLabel('Objetivo')).toBeDisabled()
    await shot(page, info, 'a08-admin-roteiro-arquivado', 'Painel admin: versão arquivada aberta só para leitura', {
      change: 'Mudou: a versão só para leitura também pode ser testada na área "Testar uma pergunta", e a prévia da fala tem botões para ouvir a abertura e o encerramento.'
    })
    await page.getByRole('button', { name: 'Criar rascunho a partir desta versão' }).click()
    await expect(page).toHaveURL(/\/admin\/roteiros\/3$/)
    expect(api.lastBody('POST /admin/interview/scripts')).toEqual({ name: 'Roteiro inicial (rascunho)', from_id: 1 })
  })

  test('IA e voz mostra o estado da IA', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await openMenu(page, 'IA e voz')
    await expect(page).toHaveURL(/\/admin\/ia$/)
    await expect(page.getByTestId('ia-estado')).toHaveText('Usando o reserva')
    await expect(page.getByText('context deadline exceeded (timeout 30s)')).toBeVisible()
    await expect(page.getByText('AI_FALLBACK_API_KEY')).toBeVisible()
    await expect(config(page).getByRole('listitem', { name: 'Chave do provedor externo' })).toContainText('Configurada (oculta)')
    await expect(page.getByRole('listitem', { name: 'Tempo de resposta: IA da casa (Ollama)' })).toContainText('Média 3,1 s · última 4,2 s')
    await expect(page.getByTestId('ia-instancia')).toContainText('memória da API')
    await expect(page.getByRole('list', { name: 'Alterações' }).getByRole('listitem')).toHaveCount(1)
    await expect(perfil(page, 'Lia calma')).toBeVisible()
    expect(api.calls).toContain('GET /admin/ai/status')
    await shot(page, info, 'a09-admin-ia-voz', 'Painel admin: IA e voz (situação, tempo de resposta, ações, configurações e voz)', {
      // No celular a página inteira passa do limite de altura de uma captura (32767 px): mostra só o começo.
      fullPage: !isMobile(info.project.name),
      change:
        'Mudou: a situação se atualiza sozinha e explica cada estado em linguagem simples; entraram o tempo de resposta, as ações manuais, as configurações editáveis com histórico e um aviso discreto sobre o estado guardado na memória da API. Entraram também a linha do tempo das trocas de provedor, o uso da IA (chamadas, erros, tempos e tokens) e a seção "Custo e alertas" (no celular, a captura mostra só o começo da página, que ficou longa demais para uma imagem).'
    })
  })

  test('IA e voz: situação atualiza sozinha; ações manuais com confirmação e registro', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    await expect(page.getByTestId('ia-estado')).toHaveText('Usando o reserva')
    await expect(page.getByText('Quem responde agora: Provedor externo')).toBeVisible()

    // Polling: a nova leitura chega sozinha depois de 10 s
    const reads = admin.ai.statusReads
    Object.assign(admin.ai.status.breaker, { estado: 'DUAL', aberto_ate: undefined, dual_ate: new Date(Date.now() + 4 * 60_000).toISOString(), sonda_saudavel: true })
    admin.ai.status.provedor_atual = 'ollama+externo'
    await page.clock.runFor(10_000)
    await expect(page.getByTestId('ia-estado')).toHaveText('Voltando ao normal')
    await expect(page.getByText('Quem responde agora: Os dois (em teste)')).toBeVisible()
    expect(admin.ai.statusReads).toBeGreaterThan(reads)

    // Forçar externo pede confirmação; cancelar não chama a API
    await acoes(page).getByRole('button', { name: 'Mandar tudo para o externo' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Mandar tudo para o reserva?' })
    await expect(dialog).toContainText('pode cobrar por uso')
    await shot(page, info, 'a15-admin-ia-acao-confirmar', 'Painel admin: confirmação antes de mandar tudo para o provedor externo', {
      fullPage: false,
      change: 'Tela nova: as ações manuais (fixar na IA da casa, mandar tudo para o externo, voltar ao automático) pedem confirmação e avisam que ficam registradas com o nome de quem fez.'
    })
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    expect(api.calls).not.toContain('POST /admin/ai/actions')

    await acoes(page).getByRole('button', { name: 'Mandar tudo para o externo' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Usar o externo' }).click()
    await expect(acoes(page).getByRole('status')).toContainText('Pronto: tudo vai para o provedor externo.')
    expect(api.lastBody('POST /admin/ai/actions')).toEqual({ acao: 'forcar_externo', confirmar: true })
    await expect(page.getByTestId('ia-estado')).toHaveText('Fixado no reserva')
    await expect(acoes(page)).toContainText(`Última ação: ${adminUser.email} mandou tudo para o externo`)
    await expect(acoes(page).getByRole('button', { name: 'Mandar tudo para o externo' })).toBeDisabled()
    await expect(page.getByRole('list', { name: 'Alterações' }).getByRole('listitem').first()).toContainText(`${adminUser.email} mandou tudo para o externo`)
    await shot(page, info, 'a16-admin-ia-fixado-externo', 'Painel admin: ações manuais depois de mandar tudo para o externo, com quem fez e quando', {
      element: acoes(page),
      change: 'Tela nova: depois da ação aparece a confirmação, o botão da ação em vigor fica desativado e a área registra quem fez e quando; a situação passa a "Fixado no reserva".'
    })

    // Voltar ao automático
    await acoes(page).getByRole('button', { name: 'Voltar ao automático' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Voltar ao automático' }).click()
    await expect(page.getByTestId('ia-estado')).toHaveText('Normal')
    expect(api.lastBody('POST /admin/ai/actions')).toEqual({ acao: 'resetar', confirmar: true })
  })

  test('IA e voz: forçar externo fica bloqueado sem provedor externo', async ({ page, api }) => {
    const admin = useAdminPanel(api)
    admin.ai.status.externo_configurado = false
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    await expect(acoes(page).getByRole('button', { name: 'Mandar tudo para o externo' })).toBeDisabled()
    await expect(acoes(page)).toContainText('configure antes o endereço e o modelo do provedor externo')
  })

  test('IA e voz: editar configuração com validação, histórico e voltar ao valor do ambiente', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    const timeout = config(page).getByRole('listitem', { name: 'Tempo máximo por resposta' })
    await expect(timeout).toContainText('30 segundos')
    await expect(timeout).toContainText('Do ambiente')
    const model = config(page).getByRole('listitem', { name: 'Modelo do Ollama' })
    await expect(model).toContainText('Alterado no painel')
    await expect(model).toContainText('No ambiente: llama3.1')
    // O segredo não tem botão de alterar e nunca aparece
    await expect(config(page).getByRole('listitem', { name: 'Chave do provedor externo' }).getByRole('button')).toHaveCount(0)

    // Validação no navegador
    await timeout.getByRole('button', { name: 'Alterar Tempo máximo por resposta' }).click()
    const input = timeout.getByLabel(/Novo valor/)
    await input.fill('999')
    await timeout.getByRole('button', { name: 'Salvar' }).click()
    await expect(timeout.getByRole('alert')).toHaveText('Use um valor entre 1 e 300.')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(api.calls).not.toContain('PUT /admin/ai/config/AI_TIMEOUT_SECONDS')
    await shot(page, info, 'a17-admin-ia-config-erro', 'Painel admin: configuração da IA com valor fora da faixa', {
      element: timeout,
      change: 'Tela nova: cada configuração mostra o valor em uso e de onde ele vem (ambiente, painel ou padrão); ao alterar, o valor é conferido antes de salvar, com a faixa aceita.'
    })

    await input.fill('60')
    await timeout.getByRole('button', { name: 'Salvar' }).click()
    await expect(config(page).getByRole('status')).toHaveText('Tempo máximo por resposta agora é 60 segundos.')
    await expect(timeout).toContainText('Alterado no painel')
    await expect(timeout).toContainText('No ambiente: 30 segundos')
    expect(api.lastBody('PUT /admin/ai/config/:chave')).toEqual({ valor: '60' })
    const history = page.getByRole('list', { name: 'Alterações' }).getByRole('listitem')
    await expect(history.first()).toContainText(`${adminUser.email} alterou Tempo máximo por resposta`)
    await expect(history.first()).toContainText('de 30 segundos para 60 segundos')

    // Voltar ao valor do ambiente (com confirmação)
    await model.getByRole('button', { name: 'Voltar ao valor do ambiente: Modelo do Ollama' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Voltar ao valor do ambiente?' })
    await expect(dialog).toContainText('Modelo do Ollama deixa de usar llama3.2 e volta para llama3.1')
    await dialog.getByRole('button', { name: 'Voltar ao valor do ambiente' }).click()
    await expect(model).toContainText('Do ambiente')
    await expect(model.getByRole('button', { name: /Voltar ao valor do ambiente/ })).toHaveCount(0)
    expect(api.calls).toContain('DELETE /admin/ai/config/AI_PRIMARY_MODEL')
    await expect(history).toHaveCount(3)
    await expect(history.first()).toContainText('voltou ao valor do ambiente Modelo do Ollama')
    await shot(page, info, 'a18-admin-ia-historico', 'Painel admin: histórico de alterações da IA (quem, quando, antes e depois)', {
      element: page.getByRole('region', { name: 'Histórico de alterações' }),
      change: 'Tela nova: lista quem mudou cada configuração, quando, o valor de antes e o de depois, junto com as ações manuais.'
    })

    // Entrevista: limites e privacidade (chaves INTERVIEW_*), inteiros >= 0
    const limites = page.getByRole('region', { name: 'Entrevista: limites e privacidade' })
    const turns = limites.getByRole('listitem', { name: 'Falas por entrevista' })
    await expect(turns).toContainText('60 falas')
    await expect(turns).toContainText('Padrão do sistema')
    await turns.getByRole('button', { name: 'Alterar Falas por entrevista' }).click()
    await turns.getByLabel(/Novo valor/).fill('-1')
    await turns.getByRole('button', { name: 'Salvar' }).click()
    await expect(turns.getByRole('alert')).toHaveText('Use um valor entre 0 e 500.')
    await turns.getByLabel(/Novo valor/).fill('80')
    await turns.getByRole('button', { name: 'Salvar' }).click()
    await expect(limites.getByRole('status')).toHaveText('Falas por entrevista agora é 80 falas.')
    expect(api.lastBody('PUT /admin/ai/config/:chave')).toEqual({ valor: '80' })
    await shot(page, info, 'a21-admin-entrevista-limites', 'Painel admin: limites e privacidade da entrevista (tempo, quantidade e por quanto tempo guardar)', {
      element: limites,
      change: 'Tela nova: os limites da entrevista (tempo de resposta, tamanho do áudio, entrevistas por dia, falas e aprofundamentos) e os prazos de guarda do texto e do áudio podem ser alterados no painel, com validação e volta ao valor do ambiente.'
    })

    // Erro do servidor aparece no campo
    api.on('PUT /admin/ai/config/:chave', () => ({ status: 400, body: { error: 'invalid_value', message: 'Use só o nome do modelo, sem espaços (até 100 letras).' } }))
    await model.getByRole('button', { name: 'Alterar Modelo do Ollama' }).click()
    await model.getByLabel(/Novo valor/).fill('qwen2.5')
    await model.getByRole('button', { name: 'Salvar' }).click()
    await expect(model.getByRole('alert')).toHaveText('Use só o nome do modelo, sem espaços (até 100 letras).')
  })

  test('Entrevistas: lista paginada e perguntas que pedem atenção', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await openMenu(page, 'Entrevistas')
    await expect(page).toHaveURL(/\/admin\/entrevistas$/)
    await expect(h1(page, 'Entrevistas')).toBeVisible()
    const atencao = page.getByRole('list', { name: 'Perguntas que pedem atenção' }).getByRole('listitem')
    await expect(atencao).toHaveCount(2)
    await expect(atencao.first()).toContainText('Qual foi uma conquista no trabalho que te deu orgulho?')
    await expect(atencao.first()).toContainText('43% pularam (9)')
    const items = page.getByRole('list', { name: 'Entrevistas' }).getByRole('article')
    await expect(items).toHaveCount(20)
    await expect(items.first()).toContainText('Maria Aparecida Souza')
    await expect(items.first()).toContainText('roteiro versão 3')
    await expect(items.first()).toContainText('4 respostas de 4 perguntas · 0 aprofundamentos · 0 pulos · 3 sugestões geradas')
    await expect(page.getByText('Página 1 de 2')).toBeVisible()
    if (!isMobile(info.project.name)) await expect(page.getByRole('link', { name: 'Entrevistas', exact: true }).filter({ visible: true })).toHaveAttribute('aria-current', 'page')
    await shot(page, info, 'a19-admin-entrevistas', 'Painel admin: entrevistas realizadas e perguntas que pedem atenção', {
      change: 'Tela nova: substitui o "em breve" de Entrevistas. Mostra as perguntas com mais pulos e aprofundamentos e a lista paginada das entrevistas (data, situação, versão do roteiro, respostas, aprofundamentos e pulos), só de quem aceitou o termo de voz.'
    })

    await page.getByRole('button', { name: 'Ver todas as 4 perguntas' }).click()
    await expect(page.getByRole('list', { name: 'Todas as perguntas' }).getByRole('listitem')).toHaveCount(4)

    await page.getByRole('button', { name: 'Próximas' }).click()
    await expect(page.getByText('Página 2 de 2')).toBeVisible()
    await expect(items).toHaveCount(3)
    await expect(page).toHaveURL(/\/admin\/entrevistas\?pagina=2$/)
    expect(api.calls).toContain('GET /admin/interview/sessions')
  })

  test('Entrevistas: detalhe com perguntas, transcrições, avaliações e sugestões', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/entrevistas')
    await page.getByRole('link', { name: 'Ver a entrevista de Maria Aparecida Souza' }).first().click()
    await expect(page).toHaveURL(/\/admin\/entrevistas\/300$/)
    await expect(h1(page, 'Entrevista de Maria Aparecida Souza')).toBeVisible()
    const q1 = page.getByRole('article', { name: 'Pergunta 1' })
    await expect(page.getByText('2 de 4 perguntas · 2 aprofundamento(s) · 1 pulo(s)')).toBeVisible()
    await expect(q1).toContainText('2 aprofundamentos')
    await expect(q1).toContainText('“Foram doze anos, até a loja fechar.”')
    await expect(q1).toContainText('Avaliação da IA: faltou algo · Faltou contar o que fazia no dia a dia.')
    await expect(page.getByRole('article', { name: 'Pergunta 2' })).toContainText('Pulada')
    await expect(page.getByRole('region', { name: 'Sugestões geradas para o perfil' })).toContainText('Atendente com 12 anos de experiência')
    await shot(page, info, 'a20-admin-entrevista-detalhe', 'Painel admin: uma entrevista com as falas, as avaliações da IA e as sugestões geradas', {
      change: 'Tela nova: mostra cada pergunta do roteiro com o que aconteceu (respondida, pulada, não se aplicava), a transcrição de cada fala, a avaliação da IA e as sugestões geradas para o perfil.'
    })

    await page.getByRole('link', { name: 'Voltar para as entrevistas' }).click()
    await expect(page).toHaveURL(/\/admin\/entrevistas$/)

    await page.goto('/admin/entrevistas/9999')
    await expect(page.getByRole('alert')).toContainText('Entrevista não encontrada')
  })

  test('Entrevistas: lista vazia', async ({ page, api }) => {
    const admin = useAdminPanel(api)
    admin.interviews.sessions = []
    admin.interviews.stats = { sessoes_consideradas: 0, perguntas: [] }
    await loginAs(page, adminUser)
    await page.goto('/admin/entrevistas')
    await expect(page.getByText('Nenhuma entrevista por aqui ainda.')).toBeVisible()
    await expect(page.getByText('Ainda não há respostas suficientes para comparar as perguntas.')).toBeVisible()
  })

  test('IA e voz: voz da entrevistadora em uso, ouvir, testar, usar, editar e excluir', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    const admin = useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    await expect(emUso(page)).toContainText('Lia calma')
    await expect(perfil(page, 'Lia calma')).toContainText('Em uso')
    await expect(perfil(page, 'Lia animada')).toContainText('6,2 s · cadastrada em')
    await expect(perfil(page, 'Lia calma').getByRole('button', { name: 'Usar esta voz' })).toHaveCount(0)
    await shot(page, info, 'a11-admin-voz-entrevistadora', 'Painel admin: voz da entrevistadora (voz em uso, vozes cadastradas e teste de voz)', {
      element: vozes(page),
      change: 'Tela nova: mostra qual voz a entrevista usa agora, a lista de vozes de referência (ouvir, usar, editar, excluir), o botão para cadastrar uma nova voz e o teste de voz com frase e velocidade.'
    })

    // Listen to a reference (fetched once, then played)
    await perfil(page, 'Lia animada').getByRole('button', { name: 'Ouvir referência de Lia animada' }).click()
    await expect.poll(() => plays(page)).toBe(1)
    expect(api.calls).toContain('GET /admin/voice/profiles/2/audio')

    // Test a voice that is not active, a bit slower
    const teste = page.getByRole('form', { name: 'Testar voz' })
    await teste.getByLabel('Voz', { exact: true }).selectOption({ label: 'Lia animada' })
    await teste.getByLabel('Velocidade da fala').fill('0.9')
    await expect(teste.getByText('0,9× · um pouco mais devagar')).toBeVisible()
    await teste.getByRole('button', { name: 'Ouvir o teste' }).click()
    await expect.poll(() => plays(page)).toBe(2)
    expect(admin.voice.previews).toEqual([{ text: 'Olá! Eu sou a Lia. Vamos conversar com calma sobre a sua experiência?', profile_id: 2, speech_rate: 0.9 }])

    // Edit name and text
    await perfil(page, 'Lia animada').getByRole('button', { name: 'Editar Lia animada' }).click()
    await page.getByLabel('Nome da voz').fill('Lia alegre')
    await page.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(page.getByText('Voz "Lia alegre" atualizada.')).toBeVisible()
    expect(api.lastBody('PUT /admin/voice/profiles/:id')).toEqual({ name: 'Lia alegre', ref_text: admin.voice.profiles[1].ref_text })

    // Use it: it becomes the voice in use
    await perfil(page, 'Lia alegre').getByRole('button', { name: 'Usar esta voz' }).click()
    await expect(page.getByText('Pronto: a entrevista agora usa a voz "Lia alegre".')).toBeVisible()
    await expect(emUso(page)).toContainText('Lia alegre')
    expect(api.calls).toContain('POST /admin/voice/profiles/2/activate')
    expect(admin.voice.profiles.map(p => p.active)).toEqual([false, true])

    // Delete the active voice: confirmation explains the fallback
    await perfil(page, 'Lia alegre').getByRole('button', { name: 'Excluir Lia alegre' }).click()
    const confirm = page.getByRole('alertdialog', { name: 'Excluir esta voz?' })
    await expect(confirm).toContainText('A voz "Lia alegre" está em uso. Depois de excluir, a entrevista volta para a voz padrão do servidor')
    await shot(page, info, 'a12-admin-voz-excluir', 'Painel admin: confirmação antes de excluir a voz em uso', {
      fullPage: false,
      change: 'Tela nova: excluir uma voz pede confirmação; se ela está em uso, avisa que a entrevista volta para a voz padrão do servidor.'
    })
    await confirm.getByRole('button', { name: 'Excluir voz' }).click()
    await expect(perfil(page, 'Lia alegre')).toHaveCount(0)
    expect(api.calls).toContain('DELETE /admin/voice/profiles/2')
    await expect(emUso(page)).toContainText('Voz padrão do servidor')
    await expect(emUso(page)).toContainText('pode mudar de uma frase para outra')

    // Back to the server default from an active profile
    await perfil(page, 'Lia calma').getByRole('button', { name: 'Usar esta voz' }).click()
    await expect(emUso(page)).toContainText('Lia calma')
    await emUso(page).getByRole('button', { name: 'Voltar para a voz padrão do servidor' }).click()
    await expect(emUso(page)).toContainText('Voz padrão do servidor')
    expect(api.calls).toContain('POST /admin/voice/profiles/deactivate')
  })

  test('IA e voz: cadastrar voz com arquivo, transcrição para conferir e ativar', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    admin.voice.profiles = []
    admin.voice.fallback = 'env_ref'
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    await expect(emUso(page)).toContainText('Voz padrão do servidor')
    await expect(emUso(page)).toContainText('arquivo de referência configurado na instalação')
    await expect(vozes(page).getByText('Nenhuma voz cadastrada ainda.')).toBeVisible()

    await page.getByRole('button', { name: '+ Cadastrar nova voz' }).click()
    const form = page.getByRole('form', { name: 'Cadastrar nova voz' })
    await expect(form.getByLabel('Nome da voz')).toBeFocused()
    await expect(form).toContainText('De 5 a 20 segundos de fala')
    await expect(form.getByRole('button', { name: 'Preencher com a transcrição' })).toBeDisabled()

    // Required: name, file and text
    await form.getByRole('button', { name: 'Salvar voz' }).click()
    await expect(form.getByText('Dê um nome para reconhecer esta voz. Ex.: Lia calma.')).toBeVisible()
    await expect(form.getByText('Escolha o arquivo de áudio de referência.')).toBeVisible()
    await expect(form.getByText('Escreva exatamente o que foi falado no áudio.')).toBeVisible()
    expect(api.calls).not.toContain('POST /admin/voice/profiles')

    // Not an audio file
    await form.getByLabel('Arquivo de áudio de referência').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('png') })
    await expect(form.getByText('Escolha um arquivo de áudio (WAV, MP3, M4A, OGG ou WebM).')).toBeVisible()

    // File + Whisper transcription, to be checked word by word
    await form.getByLabel('Nome da voz').fill('Lia acolhedora')
    await form.getByLabel('Arquivo de áudio de referência').setInputFiles(WAV)
    await expect(form.getByText('Arquivo escolhido: lia-referencia.wav')).toBeVisible()
    await form.getByRole('button', { name: 'Preencher com a transcrição' }).click()
    await expect(form.getByLabel('Texto falado no áudio')).toHaveValue(TRANSCRIBED_REFERENCE)
    await expect(form.getByText('Confira palavra por palavra.')).toBeVisible()
    expect(api.calls).toContain('POST /admin/voice/transcribe')
    await form.getByLabel('Usar esta voz na entrevista assim que salvar').check()
    await blurActive(page)
    await shot(page, info, 'a13-admin-voz-nova', 'Painel admin: cadastrar nova voz (arquivo de referência e texto falado, com transcrição para conferir)', {
      element: form,
      change: 'Tela nova: cadastro de voz com orientações de gravação, envio do arquivo de áudio, texto falado obrigatório (com o botão que preenche pela transcrição e o aviso para conferir palavra por palavra) e a opção de já usar a voz.'
    })

    // Duration out of range (server 422): message on the file
    let tooShort = true
    api.on('POST /admin/voice/profiles', () => (!tooShort ? undefined : ((tooShort = false), { status: 422, body: { error: 'invalid_audio_duration', message: 'O áudio tem 2,1 s. Use de 3 a 30 segundos.' } })))
    await form.getByRole('button', { name: 'Salvar voz' }).click()
    await expect(form.getByText('O áudio tem 2,1 s. Use de 3 a 30 segundos.')).toBeVisible()
    await expect(form.getByLabel('Arquivo de áudio de referência')).toHaveAttribute('aria-invalid', 'true')

    await form.getByLabel('Texto falado no áudio').fill(`${TRANSCRIBED_REFERENCE} `)
    await form.getByRole('button', { name: 'Salvar voz' }).click()
    await expect(page.getByText('Voz "Lia acolhedora" salva e em uso na entrevista.')).toBeVisible()
    await expect(emUso(page)).toContainText('Lia acolhedora')
    const sent = admin.voice.created.at(-1)!
    expect(sent.fields).toEqual({ name: 'Lia acolhedora', ref_text: TRANSCRIBED_REFERENCE, activate: 'true' })
    expect(sent.files.audio).toMatchObject({ filename: 'lia-referencia.wav', type: 'audio/wav' })
    expect(api.calls.filter(c => c === 'POST /admin/voice/profiles')).toHaveLength(2)
  })

  test('editor: escolher a voz da entrevistadora e a velocidade da fala', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await page.getByRole('button', { name: 'Criar rascunho a partir do publicado' }).click()
    await expect(page).toHaveURL(/\/admin\/roteiros\/3$/)
    const voz = page.getByLabel('Voz da entrevistadora')
    await expect(voz).toHaveValue('')
    await expect(voz.locator('option')).toHaveText(['Voz ativa do sistema (hoje: Lia calma)', 'Lia calma (em uso no sistema)', 'Lia animada'])
    const velocidade = page.getByLabel('Velocidade da fala')
    await expect(velocidade).toHaveAttribute('aria-valuetext', '0,9× · um pouco mais devagar')

    await voz.selectOption({ label: 'Lia animada' })
    await velocidade.fill('0.85')
    await expect(page.getByText('0,85× · um pouco mais devagar')).toBeVisible()
    await expect(actions(page)).toContainText('Há alterações não salvas.')
    await blurActive(page)
    await shot(page, info, 'a14-admin-editor-voz', 'Painel admin: no roteiro, escolher a voz da entrevistadora e a velocidade da fala', {
      element: page.getByRole('region', { name: 'Entrevistadora' }),
      change: 'Mudou: a dica do campo "Tom de voz" explica que a IA usa esse tom ao criar as perguntas extras.'
    })
    await page.getByRole('button', { name: 'Salvar rascunho' }).click()
    await expect(actions(page)).toContainText('Rascunho salvo às 09:00.')
    expect(admin.scripts.find(s => s.id === 3)!.persona).toMatchObject({ voice: '2', speech_rate: 0.85 })

    // "Voltar ao normal" puts 1×
    await page.getByRole('button', { name: 'Voltar ao normal' }).click()
    await expect(velocidade).toHaveAttribute('aria-valuetext', '1× · normal')

    // A voice that no longer exists stays visible (and selectable) instead of disappearing
    admin.voice.profiles = admin.voice.profiles.filter(p => p.id !== 2)
    await page.getByRole('button', { name: 'Salvar rascunho' }).click()
    await expect(actions(page)).toContainText('Rascunho salvo')
    page.once('dialog', d => void d.accept())
    await page.reload()
    await expect(page.getByLabel('Voz da entrevistadora')).toHaveValue('2')
    await expect(page.getByLabel('Voz da entrevistadora').locator('option:checked')).toHaveText('Voz removida ou desconhecida (2)')
  })
})

// CS-1129/CS-1133: o admin usa o app como candidato ou empresa e abre o painel pelo menu do nome.
test.describe('Admin: menu da conta e áreas do app', () => {
  const accountMenu = (page: Page) => page.getByRole('banner').locator('button[aria-haspopup="menu"]')

  test('admin usa a área de candidato, troca para empresa, abre o painel e volta ao início', async ({ page, api }, info) => {
    useAdminPanel(api)
    // conta de admin usada para testar como candidato: perfil completo (sem perfil, o app abre o onboarding)
    api.state.profiles[adminUser.id] = structuredClone(completeProfile)
    await loginAs(page, adminUser)

    // Entrar leva à área do app (candidato por padrão), não mais ao painel
    await page.goto('/vagas')
    await expect(page).toHaveURL(/\/vagas$/)
    expect(api.calls.some(c => c === 'GET /match/me')).toBe(true)
    // sem nome no token, o botão diz "Minha conta" ("Conta" no celular) e o e-mail fica no topo do menu
    await expect(accountMenu(page)).toHaveAccessibleName(/^(Minha conta|Conta)$/)
    await accountMenu(page).click()
    const banner = page.getByRole('banner')
    // o e-mail leva um espaço de largura zero depois do @ (quebra antes do domínio no celular)
    await expect(banner.getByText('Conectado como')).toHaveText(`Conectado como${adminUser.email.replace('@', '@\u200B')}`)
    await expect(page.getByRole('menuitem')).toHaveText(['Painel administrativo', 'Ver como empresa', 'Sair'])
    await shot(page, info, 'a93-admin-menu-area-candidato', 'Admin na área de candidato: menu no nome com painel, troca de área e sair', {
      fullPage: false, keepScroll: true,
      change: 'Novo (CS-1131): o admin usa o app como candidato e, clicando no nome, escolhe Painel administrativo, Ver como empresa ou Sair.',
    })

    // Ver como empresa: área da empresa; o menu oferece voltar a ver como candidato
    await page.getByRole('menuitem', { name: 'Ver como empresa' }).click()
    await expect(page).toHaveURL(/\/empresa\/painel$/)
    await expect(page.getByRole('banner').getByText('Empresas', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('cs_admin_area'))).toBe('company')
    await accountMenu(page).click()
    await expect(page.getByRole('menuitem')).toHaveText(['Painel administrativo', 'Ver como candidato', 'Sair'])
    await shot(page, info, 'a94-admin-menu-area-empresa', 'Admin na área de empresa: menu no nome com painel, ver como candidato e sair', {
      fullPage: false, keepScroll: true,
      change: 'Novo (CS-1131/CS-1132): “Ver como empresa” leva o admin para a área da empresa; o menu passa a oferecer “Ver como candidato”.',
    })
    // a área escolhida vale para as telas de empresa (antes o admin era jogado para /admin)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await page.goto('/minhas-vagas')
    await expect(page).toHaveURL(/\/minhas-vagas$/)

    // Painel administrativo pelo menu, sempre com "Voltar ao início" visível
    await accountMenu(page).click()
    await page.getByRole('menuitem', { name: 'Painel administrativo' }).click()
    await expect(page).toHaveURL(/\/admin(\/|$)/)
    const voltar = page.getByRole('banner').getByRole('link', { name: 'Voltar ao início' })
    await expect(voltar).toBeVisible()
    await shot(page, info, 'a95-admin-painel-voltar-inicio', 'Painel admin com “Voltar ao início” sempre visível no topo', {
      fullPage: false,
      change: 'Novo (CS-1132): o topo do painel tem “Voltar ao início” (volta para a área escolhida) e o menu no nome com Voltar ao início, troca de área e Sair.',
    })
    await accountMenu(page).click()
    await expect(page.getByRole('menuitem')).toHaveText(['Voltar ao início', 'Ver como candidato', 'Sair'])
    await page.keyboard.press('Escape')

    // Voltar ao início leva à home da área escolhida (empresa)
    await voltar.click()
    await expect(page).toHaveURL(/\/empresa\/painel$/)

    // De volta à área de candidato pelo menu
    await accountMenu(page).click()
    await page.getByRole('menuitem', { name: 'Ver como candidato' }).click()
    await expect(page).toHaveURL(/\/vagas$/)
    await shot(page, info, 'a96-admin-de-volta-candidato', 'Admin de volta à área de candidato pelo menu', {
      fullPage: false,
      change: 'Novo (CS-1132): “Ver como candidato” devolve o admin à área de candidato; a escolha fica lembrada no navegador.',
    })
  })

  test('menu da conta funciona pelo teclado (Enter, setas e Esc)', async ({ page, api }) => {
    test.skip(isMobile(test.info().project.name), 'teclado só no desktop')
    useAdminPanel(api)
    api.state.profiles[adminUser.id] = structuredClone(completeProfile)
    await loginAs(page, adminUser)
    await page.goto('/vagas')
    await accountMenu(page).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('menuitem', { name: 'Painel administrativo' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('menuitem', { name: 'Ver como empresa' })).toBeFocused()
    await page.keyboard.press('End')
    await expect(page.getByRole('menuitem', { name: 'Sair' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(accountMenu(page)).toBeFocused()
  })
})

test('admin sem perfil de candidato cai no onboarding, que também tem o menu da conta', async ({ page, api }, info) => {
  useAdminPanel(api)
  await loginAs(page, adminUser)
  await page.goto('/vagas')
  await expect(page).toHaveURL(/\/comecar\/metodo$/)
  await page.getByRole('banner').locator('button[aria-haspopup="menu"]').click()
  await expect(page.getByRole('menuitem')).toHaveText(['Painel administrativo', 'Ver como empresa', 'Sair'])
  await shot(page, info, 'a97-admin-onboarding-menu', 'Admin sem perfil de candidato: onboarding com o menu da conta', {
    fullPage: false, keepScroll: true,
    change: 'Novo (CS-1131): com sessão, o topo do onboarding tem o menu da conta; o admin sem perfil chega ao painel e todos conseguem sair.',
  })
  await page.getByRole('menuitem', { name: 'Painel administrativo' }).click()
  await expect(page).toHaveURL(/\/admin(\/|$)/)
})
