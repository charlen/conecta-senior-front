/**
 * Group "Painel administrativo" (Titan CS-1053, CS-1035, CS-1037 parcial): access only for the
 * admin role, script list with version history, draft editor (persona, blocks, questions:
 * add / remove / reorder / enable), client and 422 errors per field, publish with confirmation,
 * read-only archived version, "IA e voz" status and the "em breve" items.
 * Prints a01–a10 (see fixtures/shots.ts). Data/handlers: fixtures/adminData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { shot } from './fixtures/shots'
import { expect, isMobile, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

const h1 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const block = (page: Page, n: number) => page.getByRole('region', { name: new RegExp(`^Bloco ${n}:`) })
const questions = (page: Page, n: number) => page.getByRole('list', { name: `Perguntas do bloco ${n}` }).getByRole('listitem')
const actions = (page: Page) => page.getByRole('region', { name: 'Ações do rascunho' })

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
      change: 'Tela nova do painel administrativo: mostra o roteiro em uso, os rascunhos e o histórico de versões publicadas, com menu Roteiros, IA e voz, Entrevistas e Métricas.'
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
      change: 'Tela nova: editor de roteiro com dados da entrevistadora, blocos e perguntas (subir, descer, remover, ativar) e a prévia do que será falado na entrevista.'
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
      change: 'Tela nova: depois de publicar, a lista avisa a versão publicada e o histórico mostra a versão anterior como arquivada.'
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
      change: 'Tela nova: versões publicadas ou arquivadas abrem só para leitura, com o botão para criar um rascunho a partir delas.'
    })
    await page.getByRole('button', { name: 'Criar rascunho a partir desta versão' }).click()
    await expect(page).toHaveURL(/\/admin\/roteiros\/3$/)
    expect(api.lastBody('POST /admin/interview/scripts')).toEqual({ name: 'Roteiro inicial (rascunho)', from_id: 1 })
  })

  test('IA e voz mostra o estado da IA; itens em breve', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await openMenu(page, 'IA e voz')
    await expect(page).toHaveURL(/\/admin\/ia$/)
    await expect(page.getByText('Usando o reserva')).toBeVisible()
    await expect(page.getByText('context deadline exceeded (timeout 30s)')).toBeVisible()
    await expect(page.getByText('AI_FALLBACK_API_KEY')).toBeVisible()
    expect(api.calls).toContain('GET /admin/ai/status')
    await shot(page, info, 'a09-admin-ia-voz', 'Painel admin: IA e voz (estado do modelo, últimas falhas e configuração)', {
      change: 'Tela nova: mostra o estado da IA (normal, usando o reserva ou em teste), as últimas falhas e a configuração em uso, com segredos mascarados.'
    })

    await openMenu(page, 'Entrevistas')
    await expect(h1(page, 'Entrevistas')).toBeVisible()
    await expect(page.getByText('Em breve', { exact: true })).toBeVisible()
    if (!isMobile(info.project.name)) await expect(page.getByRole('link', { name: 'Entrevistas em breve' })).toHaveAttribute('aria-current', 'page')
    await shot(page, info, 'a10-admin-em-breve', 'Painel admin: item do menu ainda em construção (Entrevistas)', {
      change: 'Tela nova: Entrevistas e Métricas já aparecem no menu, com o aviso de que chegam em breve.'
    })
  })
})
