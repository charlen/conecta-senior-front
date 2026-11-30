/**
 * Group "Preparar candidatura" (/vagas/:id/preparar), Titan #971 #972 #974: link from the job
 * card, job terms the candidate has (or not), résumé adapted to the job (diff, accept / edit /
 * keep, blocked item, [?] number, skills order, consent), cover letter (tone, edit, age warning,
 * send with the application), accessible PDF (adapted and base, also from /meu-perfil) and the
 * loading / AI down / unknown job states. Prints f01–f12 (see fixtures/shots.ts).
 * Data/handlers: fixtures/preparoData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { JOB_IDS, completeProfile } from './fixtures/data'
import { PREP_LETTER, PREP_SKILLS, usePreparo } from './fixtures/preparoData'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

const PREP_URL = `/vagas/${JOB_IDS.auxiliar}/preparar`
const PREP_API = `/profiles/me/vagas/${JOB_IDS.auxiliar}/preparo`
/** lastBody() is keyed by the registered route (with :id) */
const PREP_ROUTE = '/profiles/me/vagas/:id/preparo'
const h2 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 2, name })
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const item = (page: Page, where: string) =>
  section(page, 'Currículo para esta vaga').getByRole('article').filter({ has: page.getByRole('heading', { level: 4, name: where, exact: true }) })
const jobCard = (page: Page, title: string) => page.locator('article').filter({ has: page.getByRole('heading', { level: 3, name: title }) })

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

test.describe('Preparar candidatura', () => {
  test.beforeEach(async ({ page, api }) => {
    await loginAs(page, 'candidate')
    const aux = api.state.matchedJobs.find(j => j.id === JOB_IDS.auxiliar)!
    aux.skills = ['Excel', 'Organização', 'Contas a pagar']
  })

  test('da vaga ao currículo adaptado: consentimento, diff, decisões e PDF', async ({ page, api }, info) => {
    const prep = usePreparo(api)

    await page.goto('/vagas')
    const card = jobCard(page, 'Auxiliar administrativo')
    const link = card.getByRole('link', { name: 'Adaptar currículo e carta para esta vaga' })
    await expect(link).toHaveAttribute('href', PREP_URL)
    await shot(page, info, 'f01-vagas-link-preparar', 'Vagas: link “Adaptar currículo e carta para esta vaga” no cartão da vaga', {
      element: card, change: 'Novo link no cartão da vaga que leva para a preparação da candidatura (currículo e carta só para esta vaga). Acessibilidade: só desloca alguns pixels porque o resumo no cartão do perfil ficou maior; esta área não mudou.'
    })

    await link.click()
    await expect(page).toHaveURL(new RegExp(`${PREP_URL}$`))
    await expect(page.getByRole('heading', { level: 1, name: 'Preparar candidatura' })).toBeVisible()
    await expect(page.getByText('Vaga: Auxiliar administrativo — Padaria Bom Dia')).toBeVisible()
    const terms = page.getByRole('list', { name: 'Habilidades que a vaga pede' }).getByRole('listitem')
    await expect(terms).toHaveText(['✓Excel: você tem. Aparece em “Habilidades: Excel”.', '✓Organização: você tem. Aparece em “Resumo”.', '–Contas a pagar: não aparece no seu perfil.'])
    await expect(page.getByRole('link', { name: 'inclua no seu perfil' })).toHaveAttribute('href', '/meu-perfil')
    await shot(page, info, 'f02-preparo-inicio', 'Preparar candidatura: o que a vaga pede e você tem, currículo, carta e PDF', {
      change: 'Nova tela da vaga: mostra o que a vaga pede e o que já está no perfil, e oferece adaptar o currículo, escrever a carta e baixar o PDF.'
    })

    // Consent before the first AI call; nothing is sent before it
    await page.getByRole('button', { name: 'Adaptar meu currículo para esta vaga' }).click()
    await expect(h2(page, 'Antes de começar')).toBeVisible()
    await page.getByRole('checkbox', { name: 'Li e concordo em usar a ajuda da IA no meu currículo.' }).check()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByRole('heading', { level: 3, name: 'Revise cada mudança' })).toBeFocused()
    expect(api.calls.filter(c => c === `POST ${PREP_API}/curriculo/sugestao`)).toHaveLength(2)

    await expect(item(page, 'Resumo')).toContainText('Não usamos esta sugestão porque a vaga pede "SAP", mas isso não aparece no seu perfil.')
    await expect(item(page, 'Experiência: Contadora sênior').getByLabel('Precisamos de uma informação sua: Quantos analistas você treinou, mais ou menos?')).toHaveValue(/treinei \[\?\] analistas/)
    await shot(page, info, 'f03-preparo-curriculo-proposta', 'Currículo para esta vaga: hoje × para esta vaga, com o motivo de cada mudança', {
      element: section(page, 'Currículo para esta vaga'),
      change: 'A IA reordena e realça só o que já está no perfil; cada mudança mostra antes e depois e pode ser aceita, editada ou recusada. Sugestão que cita algo fora do perfil vem bloqueada.'
    })

    // Every item needs a decision
    await page.getByRole('button', { name: 'Salvar o currículo desta vaga' }).click()
    await expect(section(page, 'Currículo para esta vaga').getByRole('alert')).toHaveText('Faltam decidir 5 itens acima.')
    expect(api.calls).not.toContain(`PUT ${PREP_API}/curriculo`)

    await item(page, 'Profissão').getByRole('button', { name: 'Aceitar' }).click()
    await item(page, 'Resumo').getByRole('button', { name: 'Entendi' }).click()
    const exp0 = item(page, 'Experiência: Contadora sênior')
    await exp0.getByRole('button', { name: 'Usar meu texto' }).click()
    await expect(exp0.getByText('Troque [?] pelo número certo ou apague esse trecho.')).toBeVisible()
    await exp0.getByRole('textbox').fill('Cuidei do fechamento mensal e das obrigações fiscais e treinei 6 analistas.')
    await exp0.getByRole('button', { name: 'Usar meu texto' }).click()
    await item(page, 'Experiência: Analista contábil').getByRole('button', { name: 'Manter o original' }).click()
    await page.getByRole('button', { name: 'Aceitar a nova ordem' }).click()
    await page.getByRole('checkbox', { name: 'Enviar este currículo junto com a minha candidatura' }).check()
    await expect(item(page, 'Profissão').getByRole('status')).toHaveText('✓ Você aceitou. Vai para o currículo desta vaga.')
    await shot(page, info, 'f04-preparo-curriculo-decidido', 'Currículo para esta vaga: decisões tomadas e “enviar junto com a candidatura” marcado', {
      element: section(page, 'Currículo para esta vaga'),
      change: 'Depois de decidir cada item, o candidato escolhe se o currículo vai junto com a candidatura e salva. O perfil base não muda.'
    })

    await page.getByRole('button', { name: 'Salvar o currículo desta vaga' }).click()
    await expect(page.getByText('Pronto! O currículo para esta vaga foi salvo. Seu perfil continua como estava.')).toBeVisible()
    expect(api.lastBody(`PUT ${PREP_ROUTE}/curriculo`)).toEqual({
      enviar: true,
      headline: 'Contadora com foco em organização de documentos e notas fiscais',
      experiencias: [{ indice: 0, description: 'Cuidei do fechamento mensal e das obrigações fiscais e treinei 6 analistas.' }],
      skills: PREP_SKILLS
    })
    expect(prep.enviarCurriculo).toBe(true)
    expect(api.calls).not.toContain('PUT /profiles/me')
    await expect(page.getByRole('checkbox', { name: 'Enviar este currículo junto com a minha candidatura' })).toBeChecked()
    await shot(page, info, 'f05-preparo-curriculo-salvo', 'Currículo para esta vaga salvo: resumo da versão, PDF, adaptar de novo e descartar', {
      element: section(page, 'Currículo para esta vaga'),
      change: 'A versão salva fica ligada à vaga, com opção de baixar em PDF, adaptar de novo ou descartar.'
    })

    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Baixar este currículo em PDF' }).click()
    expect((await download).suggestedFilename()).toBe('curriculo-maria-aparecida-souza-auxiliar-administrativo.pdf')
    await expect(page.getByText('Pronto! O arquivo curriculo-maria-aparecida-souza-auxiliar-administrativo.pdf foi baixado.')).toBeVisible()
  })

  test('carta de apresentação: tom, sugestão editável, aviso de idade e envio', async ({ page, api }, info) => {
    const prep = usePreparo(api, { consent: true })
    await page.goto(PREP_URL)
    const carta = section(page, 'Carta de apresentação')
    await expect(carta.getByRole('radio', { name: /Cordial/ })).toBeChecked()
    await carta.getByRole('radio', { name: /Formal/ }).check()
    await carta.getByRole('button', { name: 'Sugerir uma carta' }).click()
    const text = carta.getByRole('textbox', { name: 'Sua carta' })
    await expect(text).toHaveValue(PREP_LETTER)
    expect(api.lastBody(`POST ${PREP_ROUTE}/carta/sugestao`)).toEqual({ tom: 'formal' })
    await expect(carta.getByText('Sugerimos tirar “mais de 30 anos de experiência”: fala da idade e não da sua experiência.')).toBeVisible()
    await shot(page, info, 'f06-preparo-carta-sugerida', 'Carta de apresentação: sugestão no tom formal, editável, com aviso sobre linguagem de idade', {
      element: carta,
      change: 'A IA sugere uma carta curta no tom escolhido, sem inventar fatos; o candidato edita à vontade e é avisado de expressões que falam da idade.'
    })

    const edited = PREP_LETTER.replace('Tenho mais de 30 anos de experiência com', 'Tenho experiência com')
    await text.fill(edited)
    await carta.getByRole('checkbox', { name: 'Enviar esta carta junto com a minha candidatura' }).check()
    await carta.getByRole('button', { name: 'Salvar a carta' }).click()
    await expect(carta.getByText('Pronto! A carta foi salva.')).toBeVisible()
    expect(api.lastBody(`PUT ${PREP_ROUTE}/carta`)).toEqual({ texto: edited, tom: 'formal', enviar: true })
    expect(prep.enviarCarta).toBe(true)
    await expect(carta.getByText('Esta carta vai junto com a sua candidatura.')).toBeVisible()
    await shot(page, info, 'f07-preparo-carta-salva', 'Carta de apresentação salva: vai junto com a candidatura', {
      element: carta, change: 'Carta salva para esta vaga, com editar e descartar.'
    })

    await carta.getByRole('button', { name: 'Descartar a carta' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Sim, descartar' }).click()
    await expect(carta.getByText('A carta foi descartada.')).toBeVisible()
    expect(prep.letter).toBeNull()
  })

  test('estados: carregando, IA fora do ar, vaga inexistente e tudo pronto', async ({ page, api }, info) => {
    const prep = usePreparo(api, { consent: true, saved: true, letter: true })
    const release = api.hold(`GET /profiles/me/vagas/:id/preparo`)
    await page.goto(PREP_URL)
    await expect(page.getByText('Carregando…')).toBeVisible()
    await shot(page, info, 'f08-preparo-carregando', 'Preparar candidatura: carregando', { change: 'Estado de carregamento da nova tela.' })
    release()

    await expect(h2(page, 'Currículo para esta vaga')).toBeVisible()
    await expect(page.getByText('Esta carta vai junto com a sua candidatura.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Baixar o currículo desta vaga' })).toBeVisible()
    await shot(page, info, 'f09-preparo-tudo-pronto', 'Preparar candidatura: currículo e carta já salvos para esta vaga', {
      change: 'Quando o candidato volta à vaga, vê o currículo e a carta que salvou e o que vai junto com a candidatura.'
    })

    // Descartar a versão adaptada
    await page.getByRole('button', { name: 'Descartar esta versão' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Sim, descartar' }).click()
    await expect(page.getByText('O currículo desta vaga foi descartado. Seu perfil continua como estava.')).toBeVisible()
    expect(prep.saved).toBeNull()

    // IA fora do ar
    api.on(`POST /profiles/me/vagas/:id/preparo/curriculo/sugestao`, () => ({ status: 503, body: { error: 'ai_unavailable' } }))
    await page.getByRole('button', { name: 'Adaptar meu currículo para esta vaga' }).click()
    const alert = section(page, 'Currículo para esta vaga').getByRole('alert')
    await expect(alert).toHaveText('A ajuda da IA está fora do ar agora. Seu currículo não foi alterado.')
    await shot(page, info, 'f10-preparo-ia-indisponivel', 'Currículo para esta vaga: IA fora do ar', {
      element: section(page, 'Currículo para esta vaga'), change: 'Mensagem simples quando a IA não responde; nada muda no currículo.'
    })

    await page.goto('/vagas/00000000-0000-4000-8000-00000000dead/preparar')
    await expect(page.getByRole('alert')).toHaveText('Não encontramos esta vaga. Ela pode ter sido retirada.')
    await shot(page, info, 'f11-preparo-vaga-inexistente', 'Preparar candidatura: vaga não encontrada', {
      change: 'Vaga retirada ou link errado: mensagem e caminho de volta para as vagas.'
    })
  })

  test('meu perfil: baixar o currículo em PDF acessível', async ({ page, api }, info) => {
    usePreparo(api)
    await page.goto('/meu-perfil')
    const region = section(page, 'Baixar meu currículo')
    await expect(region).toBeVisible()
    const download = page.waitForEvent('download')
    await region.getByRole('button', { name: 'Baixar meu currículo em PDF' }).click()
    expect((await download).suggestedFilename()).toBe('curriculo-maria-aparecida-souza.pdf')
    await expect(region.getByText('Pronto! O arquivo curriculo-maria-aparecida-souza.pdf foi baixado.')).toBeVisible()
    await shot(page, info, 'f12-perfil-baixar-pdf', 'Meu perfil: baixar o currículo em PDF acessível', {
      element: region, change: 'Novo bloco no fim do perfil para baixar o currículo em PDF com letra grande, legível por leitores de tela e programas de seleção.'
    })
  })

  test('minhas candidaturas: link para ver e editar o que foi enviado', async ({ page, api }, info) => {
    usePreparo(api)
    await page.goto('/minhas-candidaturas')
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { level: 2, name: 'Contador(a) consultor(a)' }) })
    const link = card.getByRole('link', { name: 'Ver/editar currículo e carta enviados' })
    await expect(link).toHaveAttribute('href', `/vagas/${JOB_IDS.contador}/preparar`)
    await shot(page, info, 'f13-minhas-candidaturas-preparo', 'Minhas candidaturas: link “Ver/editar currículo e carta enviados”', {
      element: card, change: 'Cada candidatura ganhou o link para ver ou editar o currículo adaptado e a carta enviados para aquela vaga.'
    })
    await link.click()
    await expect(page).toHaveURL(new RegExp(`/vagas/${JOB_IDS.contador}/preparar$`))
    await expect(page.getByRole('heading', { level: 1, name: 'Preparar candidatura' })).toBeVisible()
  })
})

test.describe('Empresa: currículo e carta enviados', () => {
  test('candidato que se candidatou com material: ver currículo e carta', async ({ page, api }, info) => {
    await loginAs(page, 'company')
    const maria = api.state.jobCandidates[JOB_IDS.atendente].find(c => c.full_name === 'Maria Aparecida Souza')!
    maria.material_enviado = true
    api.on('GET /jobs/:id/candidates/:profileId/material', req =>
      req.role !== 'company' ? { status: 403, body: { error: 'Disponível apenas para empresas.' } } : {
        body: { carta: PREP_LETTER, curriculo: { ...completeProfile, birth_year: undefined, headline: 'Contadora com foco em organização de documentos e notas fiscais', skills: PREP_SKILLS } }
      })
    await page.goto(`/vagas/${JOB_IDS.atendente}/candidatos`)
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { level: 2, name: 'Maria Aparecida Souza' }) })
    const others = page.getByRole('article').filter({ has: page.getByRole('heading', { level: 2, name: 'José Carlos Almeida' }) })
    await expect(others.getByRole('button', { name: 'Ver currículo e carta enviados' })).toHaveCount(0)
    const btn = card.getByRole('button', { name: 'Ver currículo e carta enviados' })
    await expect(btn).toHaveAttribute('aria-expanded', 'false')
    expect(api.calls.some(c => c.endsWith('/material'))).toBe(false)
    await btn.click()
    await expect(card.getByRole('heading', { level: 4, name: 'Carta de apresentação' })).toBeVisible()
    await expect(card.getByText('Contadora com foco em organização de documentos e notas fiscais')).toBeVisible()
    expect(api.calls).toContain(`GET /jobs/${JOB_IDS.atendente}/candidates/${maria.profile_id}/material`)
    await shot(page, info, 'f14-empresa-curriculo-carta-enviados', 'Candidatos da vaga: currículo e carta que o candidato enviou com a candidatura', {
      element: card, change: 'No cartão de quem se candidatou e mandou material, a empresa abre o currículo adaptado à vaga e a carta de apresentação.'
    })
  })
})
