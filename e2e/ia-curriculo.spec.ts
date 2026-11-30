/**
 * Group "Melhorar meu currículo com IA" (Titan CS-0955, CS-0957..0961, CS-0967, CS-0979):
 * entry points, consent gating, "Seu perfil hoje", suggestions (accept / edit / reject,
 * precisa_info, blocked, 409) in both review modes (CS-1027: "uma de cada vez" by default,
 * "Ver todas de uma vez" remembered in localStorage), 503, 403 consent_required,
 * versions/restore and revoke. Prints 90–99 plus 94b, 95b, 96b (see fixtures/shots.ts). Data/handlers: fixtures/iaCurriculoData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { JOB_IDS, candidate } from './fixtures/data'
import { AI_SUGGESTIONS, useAiResume } from './fixtures/iaCurriculoData'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

const h2 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 2, name })
const h3 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 3, name })
const group = (page: Page, title: string) => page.getByRole('region', { name: title, exact: true })
const suggestion = (page: Page, groupTitle: string, where: string) =>
  group(page, groupTitle).getByRole('article').filter({ has: page.getByRole('heading', { level: 4, name: where, exact: true }) })
const suggestionsSection = (page: Page) => page.getByRole('region', { name: 'Sugestões para o seu currículo' })
const DECISION = 'POST /profiles/me/ai/sugestoes/:id/decisao'
const blurActive = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

async function openReady(page: Page) {
  await page.goto('/melhorar-curriculo')
  await expect(h2(page, 'Seu perfil hoje')).toBeVisible()
}

test.describe('Melhorar meu currículo com IA', () => {
  test('entrada pelo painel e pelo perfil; consentimento antes do primeiro uso; seu perfil hoje', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    const ai = useAiResume(api)

    await page.goto('/vagas')
    const cta = page.getByRole('region', { name: 'Melhore seu currículo com ajuda da IA' })
    await expect(cta).toBeVisible()
    await expect(page.getByText('Vagas ordenadas da mais compatível')).toBeVisible()
    await shot(page, info, '90-ia-entrada-vagas', 'IA no currículo: cartão "Melhore seu currículo com ajuda da IA" no painel de vagas', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Os cartões de vaga ganharam o link “Destacar minha experiência para esta vaga” (ajuda da IA focada na vaga, CS-0968). Cada vaga ganhou o link “Adaptar currículo e carta para esta vaga”, que leva para a preparação da candidatura. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })

    await page.goto('/meu-perfil')
    await expect(cta).toBeVisible()
    await cta.getByRole('button', { name: 'Melhorar meu currículo' }).click()
    await expect(page).toHaveURL(/\/melhorar-curriculo$/)
    await expect(h2(page, 'Antes de começar')).toBeVisible()
    await expect(page.getByText('Não inventa informações. Quando falta alguma coisa, ela pergunta a você.')).toBeVisible()
    await expect(page.getByText('Não muda nada sozinha. Você decide cada mudança.')).toBeVisible()
    // Nothing is sent to the AI before the consent
    expect(api.calls.filter(c => /\/ai\/(diagnostico|sugestoes)|\/versoes/.test(c))).toEqual([])
    await shot(page, info, '91-ia-consentimento', 'IA no currículo: autorização antes do primeiro uso (o que faz, o que nunca faz, seus dados)')

    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByText('Marque a caixa acima para continuar.')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: 'Li e concordo em usar a ajuda da IA no meu currículo.' })).toBeFocused()
    expect(api.calls).not.toContain('PUT /profiles/me/ai/consentimento')

    await page.getByRole('checkbox', { name: 'Li e concordo em usar a ajuda da IA no meu currículo.' }).check()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(h2(page, 'Seu perfil hoje')).toBeVisible()
    expect(api.lastBody('PUT /profiles/me/ai/consentimento')).toEqual({ aceito: true, versao_texto: 'ia-curriculo-2026-11' })
    expect(ai.consent.aceito).toBe(true)

    await expect(page.getByRole('img', { name: 'Nota do seu currículo: 62 de 100. Bom, pode melhorar.' })).toBeVisible()
    await expect(page.getByText('Diga o resultado do seu trabalho, não só as tarefas.')).toBeVisible()
    await expect(page.getByText('Em dia: Contato, Habilidades, Estudos.')).toBeVisible()
    await expect(page.getByText('No seu currículo isso aparece como “Excel”.', { exact: false })).toBeVisible()
    const jobLinks = page.getByRole('list', { name: 'Vagas que pedem Sistema contábil (ERP)' }).getByRole('link')
    await expect(jobLinks).toHaveText(['Ver vaga: Contador(a) consultor(a)', 'Ver vaga: Auxiliar administrativo'])
    await expect(jobLinks.first()).toHaveAttribute('href', `/vagas#job-${JOB_IDS.contador}`)
    await expect(page.getByText('“treinamento de analistas”')).toBeVisible()
    await expect(page.getByText('Da sua experiência como Contadora sênior em Indústria Metalúrgica Paulista')).toBeVisible()
    await expect(page.getByText('Carregando versões…')).toHaveCount(0)
    await shot(page, info, '92-ia-seu-perfil-hoje', 'IA no currículo: seu perfil hoje (nota, o que falta, o que as vagas pedem, habilidades que você já tem)', { change: 'Abaixo do que as vagas pedem, um link para ver cursos gratuitos dessas habilidades em /aprender.' })

    // The job link lands on the job card in /vagas
    await page.getByRole('link', { name: 'Ver vaga: Auxiliar administrativo' }).first().click()
    await expect(page).toHaveURL(new RegExp(`/vagas#job-${JOB_IDS.auxiliar}$`))
    await expect(page.locator(`[id="job-${JOB_IDS.auxiliar}"]`)).toBeInViewport()
  })

  test('uma de cada vez (padrão): aceitar, responder pergunta, anterior/próxima, editar, recusar, 409, bloqueada e resumo', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    const ai = useAiResume(api, { consent: true })
    await openReady(page)
    // No consent screen when it was already given
    await expect(h2(page, 'Antes de começar')).toHaveCount(0)

    const release = api.hold('POST /profiles/me/ai/sugestoes')
    await page.getByRole('button', { name: 'Gerar sugestões' }).click()
    await expect(page.getByText('Estamos lendo o seu currículo com calma.')).toBeVisible()
    await shot(page, info, '93-ia-gerando', 'IA no currículo: gerando sugestões (aviso de espera em linguagem simples)')
    release()

    // One card per screen: position, progress, group title; no "Anterior" on the first one
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toBeVisible()
    await expect(suggestionsSection(page).getByRole('article')).toHaveCount(1)
    await expect(suggestionsSection(page).getByRole('heading', { level: 3 })).toHaveText(['Seu resumo'])
    await expect(page.getByRole('button', { name: 'Ver todas de uma vez' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Anterior' })).toHaveCount(0)
    const resumo = suggestion(page, 'Seu resumo', 'Resumo')
    await expect(resumo.getByText('Antes', { exact: true })).toBeVisible()
    await expect(resumo.getByText('Depois', { exact: true })).toBeVisible()
    await expect(resumo.locator('ins').first()).toBeVisible()
    await expect(resumo.locator('del').first()).toBeVisible()
    await expect(resumo.getByText('Por que:')).toBeVisible()
    await shot(page, info, '94-ia-sugestoes', 'IA no currículo: sugestões uma de cada vez ("Sugestão 1 de 7", progresso, grupo), antes e depois e "Por que"', { element: suggestionsSection(page) })

    // Accept: announced, moves to the next one with the focus on its title
    await resumo.getByRole('button', { name: 'Aceitar' }).click()
    const notice = suggestionsSection(page).getByRole('status').filter({ hasText: 'Você aceitou a sugestão' })
    await expect(notice).toHaveText('Você aceitou a sugestão e seu currículo foi atualizado. Agora, a sugestão 2 de 7: Experiência: Contadora sênior.')
    await expect(page.getByText('Sugestão 2 de 7', { exact: true })).toBeVisible()
    const recent = suggestion(page, 'Suas experiências como conquistas', 'Experiência: Contadora sênior')
    await expect(recent.getByRole('heading', { level: 4 })).toBeFocused()
    // One green box per screen: "vagas recalculadas" is said in the summary
    const updated = page.getByRole('status').filter({ hasText: 'Suas vagas compatíveis foram recalculadas.' })
    await expect(updated).toHaveCount(0)
    expect(api.lastBody(DECISION)).toEqual({ decisao: 'aceitar' })
    expect(api.state.profiles[candidate.id].summary).toBe(AI_SUGGESTIONS[0].sugerido)
    await shot(page, info, '94b-ia-sugestao-seguinte', 'IA no currículo: depois de aceitar, o aviso e a sugestão seguinte (2 de 7, com uma pergunta)', { element: suggestionsSection(page) })

    // precisa_info: the question and a field; the answer goes as "aceitar" + texto (backend fills the [?])
    await expect(recent.getByRole('button', { name: 'Aceitar' })).toHaveCount(0)
    const answer = recent.getByRole('textbox', { name: 'Precisamos de uma informação sua: Quantos analistas você treinou, mais ou menos?' })
    await recent.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(recent.getByText('Escreva sua resposta para continuar.')).toBeVisible()
    await expect(answer).toBeFocused()
    await answer.fill('12')
    await recent.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(page.getByText('Sugestão 3 de 7', { exact: true })).toBeVisible()
    expect(api.lastBody(DECISION)).toEqual({ decisao: 'aceitar', texto: '12' })

    // "Anterior" shows the decision already taken; "Próxima" comes back
    await page.getByRole('button', { name: 'Anterior' }).click()
    await expect(page.getByText('Sugestão 2 de 7', { exact: true })).toBeVisible()
    await expect(recent).toContainText('Você aceitou esta sugestão. Seu currículo foi atualizado.')
    await expect(recent.getByRole('heading', { level: 4 })).toBeFocused()
    await page.getByRole('button', { name: 'Próxima' }).click()
    await expect(page.getByText('Sugestão 3 de 7', { exact: true })).toBeVisible()

    // Edit inline
    const older = suggestion(page, 'Suas experiências como conquistas', 'Experiência: Analista contábil')
    await expect(older.getByRole('heading', { level: 4 })).toBeFocused()
    await older.getByRole('button', { name: 'Editar' }).click()
    const textbox = older.getByRole('textbox', { name: 'Seu texto' })
    await expect(textbox).toHaveValue(AI_SUGGESTIONS[2].sugerido)
    await textbox.fill('Cuidei da escrituração de 40 pequenas empresas clientes e preparei as declarações de Imposto de Renda.')
    await blurActive(page)
    await shot(page, info, '95-ia-editar-sugestao', 'IA no currículo: editar a sugestão com o seu texto antes de salvar (uma de cada vez)', { element: group(page, 'Suas experiências como conquistas') })
    await older.getByRole('button', { name: 'Salvar meu texto' }).click()
    await expect(suggestionsSection(page).getByRole('status').filter({ hasText: 'Você salvou o seu texto e' })).toHaveText(
      'Você salvou o seu texto e seu currículo foi atualizado. Agora, a sugestão 4 de 7: Habilidades.'
    )
    expect(api.lastBody(DECISION)).toEqual({
      decisao: 'editar',
      texto: 'Cuidei da escrituração de 40 pequenas empresas clientes e preparei as declarações de Imposto de Renda.'
    })

    // Reject
    await suggestion(page, 'Palavras mais atuais', 'Habilidades').getByRole('button', { name: 'Recusar' }).click()
    await expect(page.getByText('Sugestão 5 de 7', { exact: true })).toBeVisible()
    expect(api.lastBody(DECISION)).toEqual({ decisao: 'recusar' })

    // 409: decided in another tab
    api.on(DECISION, ({ params }) => (params.id === 'sug-idade' ? { status: 409, body: { error: 'suggestion already decided' } } : undefined))
    const age = suggestion(page, 'Cuidados com a idade', 'Estudos')
    await expect(age.getByText('(vazio)')).toBeVisible()
    await age.getByRole('button', { name: 'Aceitar' }).click()
    await expect(suggestionsSection(page).getByRole('status').filter({ hasText: 'já tinha sido revisada' })).toHaveText(
      'Esta sugestão já tinha sido revisada antes. Agora, a sugestão 6 de 7: Habilidades.'
    )

    // Skip one with "Próxima"; the blocked one: the reason, no decision, only the navigation
    await page.getByRole('button', { name: 'Próxima' }).click()
    await expect(page.getByText('Sugestão 7 de 7', { exact: true })).toBeVisible()
    const blocked = group(page, 'Habilidades').getByRole('article')
    await expect(blocked).toContainText('Não aplicamos esta sugestão porque')
    await expect(blocked).toContainText('uma habilidade que você não citou (inglês fluente)')
    await expect(blocked.getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Próxima' })).toBeVisible()
    await blurActive(page)
    await shot(page, info, '95b-ia-sugestao-bloqueada', 'IA no currículo: sugestão bloqueada mostra o motivo e só "Anterior" e "Próxima"', { element: suggestionsSection(page) })

    // Summary with what is still missing
    await page.getByRole('button', { name: 'Próxima' }).click()
    const summary = h3(page, 'Resumo das sugestões')
    await expect(summary).toBeFocused()
    await expect(page.getByText('Você revisou 5 sugestões: 2 aceitas, 1 editada, 1 recusada, 1 já revisada antes.')).toBeVisible()
    await expect(page.getByText('Ainda falta 1 sugestão para você decidir.')).toBeVisible()
    await page.getByRole('button', { name: 'Revisar as que faltam' }).click()
    await expect(page.getByText('Sugestão 6 de 7', { exact: true })).toBeVisible()
    await suggestion(page, 'Habilidades', 'Habilidades').getByRole('button', { name: 'Aceitar' }).click()

    // The end: summary, links to "Seu perfil hoje" and the jobs
    await expect(suggestionsSection(page).getByRole('status').filter({ hasText: 'fim das sugestões' })).toHaveText(
      'Você aceitou a sugestão e seu currículo foi atualizado. Você chegou ao fim das sugestões.'
    )
    await expect(updated).toHaveCount(0)
    await expect(page.getByText('Seu currículo foi atualizado e suas vagas compatíveis foram recalculadas.')).toBeVisible()
    await expect(h3(page, 'Pronto! Você revisou todas as sugestões')).toBeFocused()
    await expect(page.getByText('Você revisou 6 sugestões: 3 aceitas, 1 editada, 1 recusada, 1 já revisada antes.')).toBeVisible()
    await expect(page.getByText('1 sugestão não foi aplicada porque poderia mudar o sentido do que você contou.')).toBeVisible()
    await expect(page.getByText('Ainda falta', { exact: false })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Ver minhas vagas' })).toHaveAttribute('href', '/vagas')
    expect(ai.decisions.map(d => `${d.id}:${d.decisao}`)).toEqual([
      'sug-resumo:aceitar',
      'sug-conquista-1:aceitar',
      'sug-conquista-2:editar',
      'sug-termos:recusar',
      'sug-habilidade:aceitar'
    ])
    // Diagnosis and versions are refreshed after each change (62 + 4 x 5)
    await expect(page.getByRole('img', { name: /Nota do seu currículo: 82 de 100/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Voltar para esta versão' })).toHaveCount(6)
    await blurActive(page)
    await shot(page, info, '96-ia-sugestoes-revisadas', 'IA no currículo: resumo no fim ("Você revisou 6 sugestões…") com links para seu perfil hoje e vagas', { element: suggestionsSection(page) })

    await page.getByRole('link', { name: 'Ver seu perfil hoje' }).click()
    await expect(h2(page, 'Seu perfil hoje')).toBeInViewport()
    await expect(page).toHaveURL(/#diag-title$/)
  })

  test('ver todas de uma vez: lista por tipo com as mesmas decisões; o modo fica lembrado', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    const ai = useAiResume(api, { consent: true })
    await openReady(page)
    await page.getByRole('button', { name: 'Gerar sugestões' }).click()
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Ver todas de uma vez' }).click()

    await expect(page.getByText('0 de 6 revisadas')).toBeVisible()
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('conecta.iaCurriculo.modoRevisao'))).toBe('todas')
    await expect(suggestionsSection(page).getByRole('heading', { level: 3 })).toHaveText([
      'Seu resumo',
      'Suas experiências como conquistas',
      'Palavras mais atuais',
      'Cuidados com a idade',
      'Habilidades'
    ])
    await expect(suggestionsSection(page).getByRole('article')).toHaveCount(7)

    // Blocked: explanation only, never an accept button
    const blocked = group(page, 'Habilidades').getByRole('article').filter({ hasText: 'Não aplicamos esta sugestão porque' })
    await expect(blocked).toContainText('uma habilidade que você não citou (inglês fluente)')
    await expect(blocked.getByRole('button')).toHaveCount(0)

    // Accept
    const resumo = suggestion(page, 'Seu resumo', 'Resumo')
    await resumo.getByRole('button', { name: 'Aceitar' }).click()
    await expect(resumo).toContainText('Você aceitou esta sugestão. Seu currículo foi atualizado.')
    const updated = page.getByRole('status').filter({ hasText: 'Suas vagas compatíveis foram recalculadas.' })
    await expect(updated).toContainText('Seu currículo foi atualizado.')
    await expect(updated.getByRole('link', { name: 'Ver minhas vagas' })).toHaveAttribute('href', '/vagas')
    expect(api.lastBody(DECISION)).toEqual({ decisao: 'aceitar' })

    // Edit inline
    const older = suggestion(page, 'Suas experiências como conquistas', 'Experiência: Analista contábil')
    await older.getByRole('button', { name: 'Editar' }).click()
    await older.getByRole('textbox', { name: 'Seu texto' }).fill('Cuidei da escrituração de 40 pequenas empresas.')
    await older.getByRole('button', { name: 'Salvar meu texto' }).click()
    await expect(older).toContainText('Você salvou o seu texto. Seu currículo foi atualizado.')
    expect(api.lastBody(DECISION)).toEqual({ decisao: 'editar', texto: 'Cuidei da escrituração de 40 pequenas empresas.' })

    // precisa_info
    const recent = suggestion(page, 'Suas experiências como conquistas', 'Experiência: Contadora sênior')
    await expect(recent.getByRole('button', { name: 'Aceitar' })).toHaveCount(0)
    await recent.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(recent.getByText('Escreva sua resposta para continuar.')).toBeVisible()
    await recent.getByRole('textbox', { name: /Precisamos de uma informação sua/ }).fill('12')
    await recent.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(recent).toContainText('Você aceitou esta sugestão. Seu currículo foi atualizado.')
    expect(api.lastBody(DECISION)).toEqual({ decisao: 'aceitar', texto: '12' })

    // Reject
    const terms = suggestion(page, 'Palavras mais atuais', 'Habilidades')
    await terms.getByRole('button', { name: 'Recusar' }).click()
    await expect(terms).toContainText('Você recusou esta sugestão. O texto original continua no seu currículo.')

    // 409
    api.on(DECISION, ({ params }) => (params.id === 'sug-idade' ? { status: 409, body: { error: 'suggestion already decided' } } : undefined))
    const age = suggestion(page, 'Cuidados com a idade', 'Estudos')
    await age.getByRole('button', { name: 'Aceitar' }).click()
    await expect(age).toContainText('Esta sugestão já tinha sido revisada antes.')

    await expect(page.getByText('5 de 6 revisadas')).toBeVisible()
    expect(ai.decisions.map(d => `${d.id}:${d.decisao}`)).toEqual([
      'sug-resumo:aceitar',
      'sug-conquista-2:editar',
      'sug-conquista-1:aceitar',
      'sug-termos:recusar'
    ])
    await expect(page.getByRole('img', { name: /Nota do seu currículo: 77 de 100/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Voltar para esta versão' })).toHaveCount(5)
    await blurActive(page)
    await shot(page, info, '96b-ia-ver-todas', 'IA no currículo: "Ver todas de uma vez", a lista por tipo com o progresso "5 de 6 revisadas"', { element: suggestionsSection(page) })

    // The mode is remembered: after reloading, the list comes back; and back to one at a time
    await page.reload()
    await expect(h2(page, 'Seu perfil hoje')).toBeVisible()
    await page.getByRole('button', { name: 'Gerar sugestões' }).click()
    await expect(page.getByText('0 de 6 revisadas')).toBeVisible()
    await page.getByRole('button', { name: 'Ver uma de cada vez' }).click()
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('conecta.iaCurriculo.modoRevisao'))).toBe('uma')
  })

  test('IA fora do ar (503): explica e deixa tentar de novo', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useAiResume(api, { consent: true })
    let down = true
    api.on('POST /profiles/me/ai/sugestoes', () => (down ? { status: 503, body: { error: 'ai_unavailable' } } : undefined))
    await openReady(page)

    await page.getByRole('button', { name: 'Gerar sugestões' }).click()
    const alert = page.getByRole('alert').filter({ hasText: 'A ajuda da IA está fora do ar agora' })
    await expect(alert).toContainText('Seu currículo não foi alterado. Tente de novo daqui a pouco ou mais tarde.')
    await blurActive(page)
    await shot(page, info, '97-ia-indisponivel', 'IA no currículo: IA fora do ar (503), currículo não alterado e "Tentar de novo"')

    down = false
    await page.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(page.getByText('Sugestão 1 de 7', { exact: true })).toBeVisible()
    await expect(alert).toHaveCount(0)
  })

  test('sem autorização no servidor (403 consent_required) volta para o consentimento', async ({ page, api }) => {
    await loginAs(page, 'candidate')
    useAiResume(api, { consent: true })
    api.on('POST /profiles/me/ai/sugestoes', () => ({ status: 403, body: { error: 'consent_required' } }))
    await openReady(page)
    await page.getByRole('button', { name: 'Gerar sugestões' }).click()
    await expect(h2(page, 'Antes de começar')).toBeVisible()
  })

  test('histórico de versões: voltar para uma versão com confirmação; desligar a IA', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    const ai = useAiResume(api, { consent: true })
    await openReady(page)

    const items = page.getByRole('region', { name: 'Versões anteriores do seu currículo' }).getByRole('listitem')
    await expect(items).toHaveCount(2)
    await expect(items.first()).toContainText('20 de novembro de 2026, às 09:00')
    await expect(items.first()).toContainText('Você alterou o perfil')
    await expect(items.nth(1)).toContainText('Preenchido pelo currículo em PDF')

    await items.nth(1).getByRole('button', { name: 'Voltar para esta versão' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Voltar para esta versão?' })
    await expect(dialog).toContainText('Seu currículo volta a ficar como estava em 10 de novembro de 2026, às 09:00.')
    await expect(dialog.getByRole('button', { name: 'Sim, voltar' })).toBeFocused()
    await shot(page, info, '98-ia-versoes-confirmar', 'IA no currículo: voltar para uma versão anterior pede confirmação', { fullPage: false })

    // Cancel keeps everything
    await dialog.getByRole('button', { name: 'Não, manter como está' }).click()
    await expect(dialog).toHaveCount(0)
    expect(api.calls.some(c => c.includes('/restaurar'))).toBe(false)

    await items.nth(1).getByRole('button', { name: 'Voltar para esta versão' }).click()
    await dialog.getByRole('button', { name: 'Sim, voltar' }).click()
    await expect(page.getByText('Pronto! Seu currículo voltou a ficar como estava em 10 de novembro de 2026, às 09:00.')).toBeVisible()
    expect(api.calls).toContain('POST /profiles/me/versoes/ver-1/restaurar')
    await expect(items).toHaveCount(3)
    await expect(items.first()).toContainText('Você voltou para uma versão anterior')
    await blurActive(page)
    await shot(page, info, '99-ia-versao-restaurada', 'IA no currículo: versão restaurada e registrada no histórico')

    // Revoke the consent
    await page.getByRole('button', { name: 'Desligar a ajuda da IA' }).click()
    const revoke = page.getByRole('alertdialog', { name: 'Desligar a ajuda da IA?' })
    await expect(revoke.getByRole('button', { name: 'Não, continuar usando' })).toBeFocused()
    await revoke.getByRole('button', { name: 'Sim, desligar' }).click()
    await expect(h2(page, 'Antes de começar')).toBeVisible()
    expect(api.lastBody('PUT /profiles/me/ai/consentimento')).toEqual({ aceito: false, versao_texto: 'ia-curriculo-2026-11' })
    expect(ai.consent.aceito).toBe(false)
  })

  test('empresa não abre a tela de IA do candidato', async ({ page, api }) => {
    await loginAs(page, 'company')
    useAiResume(api)
    await page.goto('/melhorar-curriculo')
    await expect(page).toHaveURL(/\/empresa\/painel$/)
    expect(api.calls.filter(c => c.includes('/ai/') || c.includes('/versoes'))).toEqual([])
  })
})
