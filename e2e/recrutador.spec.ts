/**
 * Group "recrutador/empresa": Minhas vagas, Dados da empresa, Nova vaga, Editar vaga,
 * Candidatos da vaga, role restrictions and logout. Prints 60–89 (see fixtures/shots.ts).
 * Nova vaga / Editar vaga are a stepper since CS-1025 (prints 69–80).
 *
 * Group data/handlers live in fixtures/recrutadorData.ts (registered per test with
 * `api.on`), so the shared mockApi.ts/data.ts stay untouched.
 */
import type { Locator, Page, TestInfo } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { COMPANY_USER_ID, JOB_IDS } from './fixtures/data'
import {
  MISSING_JOB_ID,
  OTHER_COMPANY_JOB_ID,
  analyzingJob,
  newJob,
  newJobBody,
  useBackendRules,
  useCandidatesLikeBackend
} from './fixtures/recrutadorData'
import { shot as baseShot } from './fixtures/shots'
import { expect as baseExpect, isMobile, test } from './fixtures/test'

// Long journeys with many clicks: on the shared 4-CPU Docker VM, WebKit (mobile) clicks
// took several seconds each while another group ran, so the defaults (30s/5s) timed out.
test.describe.configure({ timeout: 120_000 })
const expect = baseExpect.configure({ timeout: 15_000 })

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const byId = (page: Page, id: string) => page.locator(`#${id}`)
const fieldError = (page: Page, id: string) => page.locator(`#${id}-error`)

/** Minhas vagas renders a table (desktop) and a list (mobile); both exist, one is hidden by CSS. */
function jobsView(page: Page, info: TestInfo) {
  const mobile = isMobile(info.project.name)
  const view = page.getByTestId(mobile ? 'jobs-list' : 'jobs-table')
  const hidden = page.getByTestId(mobile ? 'jobs-table' : 'jobs-list')
  const items = view.locator(mobile ? ':scope > li' : 'tbody > tr')
  return { view, hidden, items, item: (title: string) => items.filter({ hasText: title }) }
}

async function expectJobsView(page: Page, info: TestInfo, count: number) {
  const jobs = jobsView(page, info)
  await expect(jobs.view).toBeVisible()
  await expect(jobs.hidden).toBeHidden()
  await expect(jobs.items).toHaveCount(count)
  return jobs
}

/** Opens a Dropdown (WAI-ARIA combobox) and picks the option whose label starts with `label`. */
async function choose(page: Page, comboId: string, label: string) {
  await byId(page, comboId).click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.getByRole('option', { name: new RegExp(`^${label}`) }).click()
  await expect(page.getByRole('listbox')).toBeHidden()
  await expect(byId(page, comboId)).toContainText(label)
}

/**
 * `shot` after CSS transitions end: buttons/combos here use `transition-all`, and a print
 * taken right after a click (focus ring, hover, disabled → enabled) caught them half-way, so
 * the same print changed between runs. Transitions run on real time, not page.clock.
 */
async function shot(page: Page, info: TestInfo, name: string, title: string, opts?: { fullPage?: boolean; change?: string }) {
  // The hover of the last clicked button (brightness filter) changed the print in WebKit.
  await page.mouse.move(0, 0)
  // Only transitions: spinners (`animate-spin`) are infinite and never finish.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => undefined)))
  )
  await baseShot(page, info, name, title, opts)
}

const candidateCards = (page: Page) => page.getByTestId('candidate-card')
const cardName = (card: Locator) => card.getByRole('heading', { level: 2 })

/** Endpoints only candidates use: the company must never call them (backend answers 403). */
const CANDIDATE_ONLY = /^(GET|PUT) \/profiles\/me|^GET \/match\/me|\/profiles\/[^/]+\/resumes|\/jobs\/[^/]+\/apply$/

test.beforeEach(async ({ page, api }) => {
  await loginAs(page, 'company')
  useBackendRules(api)
  useCandidatesLikeBackend(api)
})

// Role restriction, asserted on every screen of this group.
test.afterEach(async ({ api }) => {
  expect(api.calls.filter(c => CANDIDATE_ONLY.test(c)), 'company must not call candidate endpoints').toEqual([])
})

test.describe('Minhas vagas (/minhas-vagas)', () => {
  test('lista com vagas abertas, pausadas e encerradas, e filtro por status', async ({ page, api }, info) => {
    await page.goto('/minhas-vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    const jobs = await expectJobsView(page, info, 4)
    await expect(jobs.item('Atendente de balcão')).toContainText('Aberta')
    await expect(jobs.item('Operador(a) de caixa')).toContainText('Aberta')
    await expect(jobs.item('Confeiteira(o)')).toContainText('Pausada')
    await expect(jobs.item('Auxiliar administrativo')).toContainText('Encerrada')
    await expect(jobs.item('Atendente de balcão').getByRole('button', { name: 'Pausar a vaga Atendente de balcão' })).toBeVisible()
    await expect(jobs.item('Auxiliar administrativo').getByRole('button', { name: /^Reabrir/ })).toBeVisible()
    await expect(jobs.item('Auxiliar administrativo').getByRole('button', { name: /^Pausar/ })).toHaveCount(0)
    await expect(jobs.item('Auxiliar administrativo')).toContainText('Híbrido')
    const stats = page.locator('dl')
    await expect(stats).toContainText('Vagas4')
    await expect(stats).toContainText('Abertas2')
    await expect(stats).toContainText('Candidaturas9')
    expect(api.calls).toEqual(expect.arrayContaining(['GET /companies/me', 'GET /companies/me/jobs']))
    await shot(page, info, '60-minhas-vagas-lista', 'Minhas vagas: lista com vagas abertas, pausada e encerrada', {
      change: 'Mudou: os status agora são Aberta, Pausada e Encerrada, e cada vaga tem botões para pausar, encerrar, retomar ou reabrir (com confirmação). Acessibilidade: filtros, “Ver candidatos” e “Editar” com 48px e letra maior; menu com 48px.'
    })

    const frozen = page.getByRole('group', { name: 'Filtrar por status' }).getByRole('button', { name: /^Pausadas/ })
    await frozen.click()
    await expect(frozen).toHaveAttribute('aria-pressed', 'true')
    await expectJobsView(page, info, 1)
    await expect(jobs.item('Confeiteira(o)')).toBeVisible()
    await shot(page, info, '61-minhas-vagas-filtro-congeladas', 'Minhas vagas: filtro “Pausadas”', {
      change: 'Mudou: o filtro “Congeladas” virou “Pausadas” e a vaga pausada mostra os botões Retomar e Encerrar. Acessibilidade: filtros e botões com 48px e letra maior.'
    })
  })

  test('carregando e estado vazio', async ({ page, api }, info) => {
    api.state.companyJobs = []
    const release = api.hold('GET /companies/me/jobs')
    await page.goto('/minhas-vagas')
    await expect(page.getByText('Carregando vagas…')).toBeVisible()
    await shot(page, info, '62-minhas-vagas-carregando', 'Minhas vagas: carregando')

    release()
    await expect(page.getByTestId('jobs-empty')).toBeVisible()
    await expect(page.getByText('Nenhuma vaga publicada ainda')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Publicar primeira vaga' })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Filtrar por status' })).toHaveCount(0)
    await shot(page, info, '63-minhas-vagas-vazio', 'Minhas vagas: nenhuma vaga publicada ainda')
  })

  test('erro da API e tentar novamente', async ({ page, api }, info) => {
    let failing = true
    api.on('GET /companies/me/jobs', () => (failing ? { status: 500, body: { error: 'db error' } } : undefined))
    await page.goto('/minhas-vagas')
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Não conseguimos carregar suas vagas agora.')
    await expect(alert.getByRole('button', { name: 'Tentar novamente' })).toBeVisible()
    await shot(page, info, '64-minhas-vagas-erro', 'Minhas vagas: erro ao carregar, com “Tentar novamente”')

    failing = false
    await alert.getByRole('button', { name: 'Tentar novamente' }).click()
    await expectJobsView(page, info, 4)
    expect(api.calls.filter(c => c === 'GET /companies/me/jobs')).toHaveLength(2)
  })
  test('pausar uma vaga com confirmação e erro de transição', async ({ page, api }, info) => {
    await page.goto('/minhas-vagas')
    const jobs = await expectJobsView(page, info, 4)
    const caixa = jobs.item('Operador(a) de caixa')
    await caixa.getByRole('button', { name: /^Pausar/ }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Pausar esta vaga?' })
    await expect(dialog).toContainText('“Operador(a) de caixa”')
    await expect(dialog.getByRole('button', { name: 'Sim, pausar' })).toBeFocused()
    await shot(page, info, 'b02-minhas-vagas-pausar-confirmar', 'Minhas vagas: confirmação para pausar uma vaga', {
      fullPage: false,
      change: 'Tela nova: pausar, encerrar, retomar ou reabrir uma vaga pede confirmação e explica o que muda para os candidatos.'
    })
    await dialog.getByRole('button', { name: 'Sim, pausar' }).click()
    await expect(caixa).toContainText('Pausada')
    await expect(page.getByRole('status').filter({ hasText: 'Vaga pausada' })).toContainText('Operador(a) de caixa')
    expect(api.lastBody('PATCH /jobs/:id/status')).toEqual({ status: 'paused' })
    await expect(page.locator('dl')).toContainText('Abertas1')

    // The API refuses the change (e.g. another tab closed the job meanwhile)
    api.on('PATCH /jobs/:id/status', () => ({ status: 422, body: { error: 'validation failed', fields: [{ field: 'status', message: 'Uma vaga encerrada não pode ser pausada. Para voltar a receber candidaturas, reabra a vaga.' }] } }))
    await jobs.item('Atendente de balcão').getByRole('button', { name: /^Pausar/ }).click()
    await page.getByRole('alertdialog', { name: 'Pausar esta vaga?' }).getByRole('button', { name: 'Sim, pausar' }).click()
    await expect(page.getByRole('alert')).toContainText('Uma vaga encerrada não pode ser pausada.')
    await expect(jobs.item('Atendente de balcão')).toContainText('Aberta')
  })
})

test.describe('Painel da empresa (/empresa/painel)', () => {
  test('resumos, atalhos e candidatos sugeridos', async ({ page, api }, info) => {
    await page.goto('/empresa/painel')
    await expect(page.getByTestId('panel-title')).toHaveText('Olá, Padaria Bom Dia')
    const stats = page.getByTestId('panel-stats')
    await expect(stats).toContainText('Vagas abertas2de 4 vagas')
    await expect(stats).toContainText('Candidaturas novas2nos últimos 7 dias')
    await expect(stats).toContainText('1 pausada · 1 encerrada')
    const shortcuts = page.getByRole('navigation', { name: 'Atalhos' })
    await expect(shortcuts.getByRole('link', { name: '+ Publicar nova vaga' })).toHaveAttribute('href', '/vagas/nova')
    await expect(shortcuts.getByRole('link', { name: 'Buscar candidatos' })).toHaveAttribute('href', '/empresa/buscar')
    const open = page.getByTestId('panel-open-jobs')
    await expect(open.locator(':scope > li')).toHaveCount(2)
    await expect(open.locator('li').filter({ hasText: 'Atendente de balcão' })).toContainText('2 novas')
    await expect(open.getByRole('link', { name: 'Ver candidatos de Atendente de balcão' })).toHaveAttribute('href', `/vagas/${JOB_IDS.atendente}/candidatos`)
    const recent = page.getByTestId('panel-recent-applications')
    await expect(recent.locator(':scope > li').first()).toContainText('Maria Aparecida Souza')
    await expect(recent).toContainText('José Carlos Almeida')
    const suggested = page.getByTestId('panel-suggested')
    await expect(suggested.locator(':scope > li')).toHaveCount(1)
    await expect(suggested).toContainText('Helena Rocha')
    await expect(suggested).toContainText('73%')
    await expect(suggested.getByRole('link', { name: 'Ver perfil de Helena Rocha' }))
      .toHaveAttribute('href', `/empresa/candidatos/p0000000-0000-4000-8000-000000000003?vaga=${JOB_IDS.atendente}`)
    await expect(page.getByText('helena.rocha@example.com')).toHaveCount(0)
    expect(api.calls).toContain('GET /companies/me/dashboard')
    await shot(page, info, 'b01-painel-empresa', 'Painel da empresa: vagas abertas, candidaturas novas e candidatos sugeridos', {
      change: 'Tela nova: página inicial da empresa com resumo das vagas e candidaturas, atalhos para publicar vaga e buscar candidatos, candidaturas recentes e candidatos sugeridos com a compatibilidade. Acessibilidade: “Ver todas” e “Buscar mais candidatos” com área de toque de 48px e iniciais com mais contraste.'
    })
  })

  test('carregando, sem vagas e erro', async ({ page, api }, info) => {
    api.state.companyJobs = []
    const release = api.hold('GET /companies/me/dashboard')
    await page.goto('/empresa/painel')
    await expect(page.getByText('Carregando o painel…')).toBeVisible()
    release()
    await expect(page.getByTestId('panel-no-open-jobs')).toContainText('Você ainda não publicou vagas.')
    await expect(page.getByText('Nenhuma candidatura ainda.')).toBeVisible()
    await expect(page.getByText('Abra uma vaga para receber sugestões de candidatos.')).toBeVisible()
    await shot(page, info, 'b05-painel-empresa-vazio', 'Painel da empresa: empresa ainda sem vagas', {
      change: 'Tela nova: painel sem vagas explica cada parte vazia e oferece publicar a primeira vaga.'
    })

    let failing = true
    api.on('GET /companies/me/dashboard', () => (failing ? { status: 500, body: { error: 'db error' } } : undefined))
    await page.reload()
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Não conseguimos carregar o painel agora.')
    await shot(page, info, 'b06-painel-empresa-erro', 'Painel da empresa: erro ao carregar, com “Tentar novamente”', {
      change: 'Tela nova: erro do painel com botão para tentar de novo.'
    })
    failing = false
    await alert.getByRole('button', { name: 'Tentar novamente' }).click()
    await expect(page.getByTestId('panel-title')).toHaveText('Olá, Padaria Bom Dia')
  })
})

test.describe('Dados da empresa (/minha-empresa)', () => {
  test('ver, erros de validação, site completado com https:// e salvar', async ({ page, api }, info) => {
    await page.goto('/minha-empresa')
    await expect(heading(page, 'Dados da empresa')).toBeVisible()
    const section = page.getByTestId('company-section')
    await expect(byId(page, 'company-company_name')).toHaveValue('Padaria Bom Dia')
    await expect(byId(page, 'company-cnpj')).toHaveValue('12.345.678/0001-95')
    await expect(byId(page, 'company-website')).toHaveValue('https://padariabomdia.example.com')
    // CS-1081: contato do recrutador
    await expect(page.getByRole('group', { name: 'Contato do recrutador' })).toBeVisible()
    await expect(byId(page, 'company-recruiter_name')).toHaveValue('Carla Mendes')
    await expect(byId(page, 'company-recruiter_phone')).toHaveValue('(11) 98765-0000')
    await expect(page.getByTestId('password-section')).toContainText('rh@padariabomdia.example.com')
    await shot(page, info, '65-minha-empresa-dados', 'Dados da empresa: nome, CNPJ, site, contato do recrutador e acesso à conta', {
      change: 'Ganhou o bloco “Contato do recrutador” (nome e telefone com DDD) e a dica de que o CNPJ é conferido. Acessibilidade: “Não lembro minha senha atual” e “Mostrar a senha” passaram a ter área de toque de 48 px e letra de 16 px.'
    })

    // Client validation (utils/jobValidation validateCompany): nothing is sent.
    await byId(page, 'company-company_name').fill('')
    await byId(page, 'company-cnpj').fill('123')
    await byId(page, 'company-website').fill('padaria')
    await byId(page, 'company-recruiter_phone').fill('11 9876')
    await expect(byId(page, 'company-recruiter_phone')).toHaveValue('(11) 9876')
    await section.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(fieldError(page, 'company-company_name')).toHaveText('Informe o nome da empresa.')
    await expect(fieldError(page, 'company-cnpj')).toHaveText('O CNPJ tem 14 números. Confira ou deixe em branco.')
    await expect(fieldError(page, 'company-website')).toHaveText('Informe um endereço como https://suaempresa.com.br')
    await expect(fieldError(page, 'company-recruiter_phone')).toHaveText('Confira o telefone: use DDD + número, por exemplo (11) 98765-4321.')
    await expect(byId(page, 'company-company_name')).toBeFocused()
    expect(api.calls).not.toContain('PUT /companies/me')
    await shot(page, info, '66-minha-empresa-erros', 'Dados da empresa: erros de validação nos campos', {
      change: 'O telefone do recrutador também é conferido (DDD + número). Acessibilidade: “Não lembro minha senha atual” e “Mostrar a senha” passaram a ter área de toque de 48 px e letra de 16 px.'
    })

    // CS-1081: 14 números, mas dígitos verificadores errados
    await byId(page, 'company-company_name').fill('Padaria Bom Dia Ltda')
    await byId(page, 'company-cnpj').fill('12345678000190')
    await expect(byId(page, 'company-cnpj')).toHaveValue('12.345.678/0001-90')
    await byId(page, 'company-recruiter_phone').fill('')
    await section.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(fieldError(page, 'company-cnpj')).toHaveText('Este CNPJ não existe. Confira os números no cartão CNPJ da empresa.')
    await expect(byId(page, 'company-cnpj')).toBeFocused()
    expect(api.calls).not.toContain('PUT /companies/me')
    await shot(page, info, 'k01-minha-empresa-cnpj-invalido', 'Dados da empresa: CNPJ com dígitos verificadores errados', {
      change: 'Novo: o CNPJ é conferido pelos dígitos verificadores, no navegador e no servidor, com mensagem simples. Acessibilidade: “Não lembro minha senha atual” e “Mostrar a senha” passaram a ter área de toque de 48 px e letra de 16 px.'
    })

    // "www…" (what people type) is completed with https:// when the field loses focus; the backend requires the scheme.
    await byId(page, 'company-company_name').fill('Padaria Bom Dia Ltda')
    await byId(page, 'company-cnpj').fill('12345678000195')
    await expect(byId(page, 'company-cnpj')).toHaveValue('12.345.678/0001-95')
    await byId(page, 'company-recruiter_name').fill('Carla Mendes Souza')
    await byId(page, 'company-recruiter_phone').fill('11987654321')
    await expect(byId(page, 'company-recruiter_phone')).toHaveValue('(11) 98765-4321')
    await byId(page, 'company-website').fill('www.padariabomdia.com.br')
    await byId(page, 'company-website').blur()
    await expect(byId(page, 'company-website')).toHaveValue('https://www.padariabomdia.com.br')
    await expect(fieldError(page, 'company-website')).toHaveCount(0)
    await shot(page, info, '67-minha-empresa-site-completado', 'Dados da empresa: site digitado sem https:// é completado automaticamente', {
      change: 'Mostra também o contato do recrutador preenchido, com o telefone formatado enquanto digita. Acessibilidade: “Não lembro minha senha atual” e “Mostrar a senha” passaram a ter área de toque de 48 px e letra de 16 px.'
    })

    await section.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(section.getByRole('status').filter({ hasText: 'Dados da empresa salvos' })).toHaveText(/Dados da empresa salvos\./)
    await expect(fieldError(page, 'company-website')).toHaveCount(0)
    expect(api.calls.filter(c => c === 'PUT /companies/me')).toHaveLength(1)
    expect(api.lastBody('PUT /companies/me')).toEqual({
      company_name: 'Padaria Bom Dia Ltda', cnpj: '12345678000195', website: 'https://www.padariabomdia.com.br',
      recruiter_name: 'Carla Mendes Souza', recruiter_phone: '11987654321'
    })
    expect(api.state.companies[COMPANY_USER_ID].company_name).toBe('Padaria Bom Dia Ltda')
    await shot(page, info, '68-minha-empresa-salva', 'Dados da empresa: alterações salvas', { change: 'O formulário ganhou o contato do recrutador. Acessibilidade: “Não lembro minha senha atual” e “Mostrar a senha” passaram a ter área de toque de 48 px e letra de 16 px.' })

    await page.goto('/minhas-vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia Ltda')
  })
})

/**
 * Nova vaga / Editar vaga are a stepper (CS-1025): [Empresa] → A vaga → Requisitos e
 * habilidades → Condições → Revisão. Checks "Passo X de N", `aria-current="step"`, the
 * `?etapa=N` in the URL and that the step heading got the focus (only after a move).
 */
async function expectStep(page: Page, n: number, total: number, title: string, short: string, opts: { focused?: boolean } = {}) {
  await expect(page.getByTestId('step-progress')).toContainText(`Passo ${n} de ${total}`)
  await expect(page.getByRole('list', { name: 'Etapas da vaga' }).locator('[aria-current="step"]')).toContainText(`${n}. ${short} (atual)`)
  const h2 = page.getByRole('heading', { level: 2, name: title, exact: true })
  await expect(h2).toBeVisible()
  if (opts.focused !== false) await expect(h2).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`[?&]etapa=${n}$`))
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.describe('Nova vaga (/vagas/nova)', () => {
  test('etapas com validação, Dropdown, habilidades, faixa salarial, revisão e publicação', async ({ page, api }, info) => {
    const mobile = isMobile(info.project.name)
    // A link straight to a later step can't skip unfinished ones.
    await page.goto('/vagas/nova?etapa=3')
    await expect(heading(page, 'Nova vaga')).toBeVisible()
    await expect(page.getByTestId('company-name')).toHaveText('Publicando como Padaria Bom Dia')
    await expectStep(page, 1, 4, 'A vaga', 'A vaga', { focused: false })
    await expect(byId(page, 'job-modality')).toHaveCount(0)
    await shot(page, info, '69-nova-vaga-passo-vaga', 'Nova vaga, passo 1 de 4: título e descrição')

    // Step 1 checks only its own fields (title, description).
    await button(page, 'Continuar').click()
    await expect(page.getByRole('alert').filter({ hasText: 'Revise os campos destacados para continuar.' })).toBeVisible()
    await expect(fieldError(page, 'job-title')).toHaveText('Informe o título da vaga.')
    await expect(fieldError(page, 'job-description')).toHaveText('Descreva a vaga: atividades, requisitos e benefícios.')
    await expect(byId(page, 'job-title')).toBeFocused()
    await expect(page).toHaveURL(/etapa=1$/)
    await shot(page, info, '70-nova-vaga-erros', 'Nova vaga, passo 1: campos obrigatórios destacados')

    await byId(page, 'job-title').fill(newJob.title)
    await expect(fieldError(page, 'job-title')).toHaveCount(0)
    await byId(page, 'job-description').fill('Atender clientes no balcão')
    await expect(byId(page, 'job-description-count')).toHaveText('26 caracteres · mínimo 30')
    await button(page, 'Continuar').click()
    await expect(fieldError(page, 'job-description')).toHaveText('Descreva um pouco mais: faltam 4 caracteres (mínimo 30).')
    await expect(byId(page, 'job-description')).toBeFocused()
    await byId(page, 'job-description').fill(newJob.description)
    await expect(byId(page, 'job-description-count')).toHaveText(`${newJob.description.length} caracteres ✓`)
    await button(page, 'Continuar').click()
    await expectStep(page, 2, 4, 'Requisitos e habilidades', 'Requisitos')

    // SkillsInput: Enter, comma and the "Adicionar" button add; duplicates are refused.
    const skills = byId(page, 'job-skills')
    await skills.fill(newJob.skills[0])
    await skills.press('Enter')
    await skills.fill(newJob.skills[1])
    await skills.press(',')
    await skills.fill(newJob.skills[2])
    await button(page, 'Adicionar').click()
    const chips = page.getByRole('list', { name: 'Habilidades adicionadas' }).getByRole('listitem')
    await expect(chips).toHaveText(newJob.skills)
    await expect(byId(page, 'job-skills-count')).toHaveText('3 de 20 · Enter ou vírgula para adicionar')
    await skills.fill('atendimento ao cliente')
    await skills.press('Enter')
    await expect(byId(page, 'job-skills-local-error')).toHaveText('"atendimento ao cliente" já está na lista.')
    await expect(chips).toHaveCount(3)
    await expect(page).toHaveURL(/etapa=2$/)
    await shot(page, info, '71-nova-vaga-habilidade-repetida', 'Nova vaga, passo 2 de 4: habilidade repetida é recusada')

    // Typing in the skills field clears its error.
    await skills.fill('x')
    await skills.fill('')
    await expect(byId(page, 'job-skills-local-error')).toHaveCount(0)

    // "Voltar" keeps what was typed; the browser back button walks the steps too.
    await button(page, 'Voltar').click()
    await expectStep(page, 1, 4, 'A vaga', 'A vaga')
    await expect(byId(page, 'job-title')).toHaveValue(newJob.title)
    await expect(byId(page, 'job-description')).toHaveValue(newJob.description)
    await page.goBack()
    await expectStep(page, 2, 4, 'Requisitos e habilidades', 'Requisitos')
    await expect(chips).toHaveText(newJob.skills)
    await button(page, 'Continuar').click()
    await expectStep(page, 3, 4, 'Condições de trabalho', 'Condições')

    await button(page, 'Continuar').click()
    await expect(fieldError(page, 'job-modality')).toHaveText('Escolha a modalidade de trabalho.')
    await expect(byId(page, 'job-modality')).toBeFocused()
    await byId(page, 'job-modality').click()
    const listbox = page.getByRole('listbox')
    await expect(listbox).toBeVisible()
    await expect(listbox.getByRole('option')).toHaveCount(3)
    await expect(byId(page, 'job-modality')).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('option', { name: /^Presencial/ }).click()
    await expect(fieldError(page, 'job-modality')).toHaveCount(0)
    await byId(page, 'job-location').fill(newJob.location)
    await choose(page, 'job-job-type', newJob.jobTypeLabel)

    // Salary range typed cents-first (utils/money maskBRL); min > max is refused.
    await byId(page, 'job-salary-min').fill(newJob.salaryMaxDigits)
    await byId(page, 'job-salary-max').fill(newJob.salaryMinDigits)
    await expect(byId(page, 'job-salary-min')).toHaveValue('3.200,00')
    await expect(byId(page, 'job-salary-max')).toHaveValue('2.500,00')
    await button(page, 'Continuar').click()
    await expect(fieldError(page, 'job-salary-max')).toHaveText('O máximo precisa ser maior ou igual ao mínimo.')
    await expect(byId(page, 'job-salary-max')).toBeFocused()
    await expect(page).toHaveURL(/etapa=3$/)
    await shot(page, info, '72-nova-vaga-salario-invertido', 'Nova vaga, passo 3 de 4: salário máximo menor que o mínimo')

    await byId(page, 'job-salary-min').fill(newJob.salaryMinDigits)
    await byId(page, 'job-salary-max').fill(newJob.salaryMaxDigits)
    await expect(fieldError(page, 'job-salary-max')).toHaveCount(0)
    await button(page, 'Continuar').click()
    await expectStep(page, 4, 4, 'Revisão', 'Revisão')

    const summary = page.getByTestId('job-summary')
    await expect(summary).toContainText(newJob.title)
    await expect(summary).toContainText(newJob.skills.join(', '))
    await expect(summary).toContainText(`Presencial · ${newJob.location} · R$ 2.500 a R$ 3.200 · CLT`)
    const preview = page.getByTestId('job-preview')
    await expect(page.getByRole('heading', { name: 'Como o candidato verá' })).toBeVisible()
    await expect(preview).toContainText('Padaria Bom Dia')
    await expect(preview).toContainText(newJob.description)
    await expect(preview).toContainText('R$ 2.500 a R$ 3.200')
    for (const tag of [newJob.location, newJob.modalityLabel, newJob.jobTypeLabel]) await expect(preview).toContainText(tag)
    await expect(preview.getByRole('list', { name: 'Habilidades desejadas' }).getByRole('listitem')).toHaveText(newJob.skills)
    await expect(byId(page, 'job-status')).toContainText('Aberta')
    if (!mobile) await expect(page.getByText('Alterações não salvas')).toBeVisible()
    // Draft kept in sessionStorage while moving between steps (nothing sent yet).
    expect(await page.evaluate(() => sessionStorage.getItem('conecta.vaga.rascunho.nova'))).toContain(newJob.title)
    expect(api.calls).not.toContain('POST /jobs')
    await shot(page, info, '73-nova-vaga-revisao', 'Nova vaga, passo 4 de 4: revisão com a prévia como o candidato verá', {
      change: 'Acessibilidade: a revisão virou uma lista de definição correta para o leitor de tela; menu com 48px de altura.'
    })

    await button(page, 'Publicar vaga').click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    await expect(page.getByRole('status').filter({ hasText: 'Vaga publicada' })).toHaveText(/Vaga publicada\. Em instantes ela será analisada/)
    expect(api.lastBody('POST /jobs')).toEqual(newJobBody)
    expect(await page.evaluate(() => sessionStorage.getItem('conecta.vaga.rascunho.nova'))).toBeNull()
    const jobs = await expectJobsView(page, info, 5)
    await expect(jobs.items.first()).toContainText(newJob.title)
    await expect(jobs.item(newJob.title)).toContainText('Aberta')
    await expect(jobs.item(newJob.title)).toContainText('Analisando para compatibilidade')
    await shot(page, info, '74-nova-vaga-publicada', 'Nova vaga publicada: aparece em Minhas vagas sendo analisada')
  })

  test('empresa sem cadastro preenche os dados no passo 1 antes da vaga', async ({ page, api }, info) => {
    api.state.companies = {}
    await page.goto('/vagas/nova')
    await expectStep(page, 1, 5, 'Dados da empresa', 'Empresa', { focused: false })
    const block = page.getByTestId('company-block')
    await expect(block).toContainText('Antes da primeira vaga, conte qual é a sua empresa.')
    await expect(page.getByTestId('company-name')).toHaveCount(0)
    await shot(page, info, '75-nova-vaga-sem-empresa', 'Nova vaga, passo 1 de 5: empresa sem cadastro preenche os dados primeiro', {
      change: 'O formulário da empresa ganhou o contato do recrutador (nome e telefone, opcionais) e a dica de que o CNPJ é conferido.'
    })

    await block.getByRole('button', { name: 'Salvar e continuar' }).click()
    await expect(fieldError(page, 'company-company_name')).toHaveText('Informe o nome da empresa.')
    await expect(byId(page, 'company-company_name')).toBeFocused()
    expect(api.calls).not.toContain('PUT /companies/me')

    await byId(page, 'company-company_name').fill('Mercadinho Esperança')
    await block.getByRole('button', { name: 'Salvar e continuar' }).click()
    await expectStep(page, 2, 5, 'A vaga', 'A vaga')
    await expect(page.getByTestId('company-name')).toHaveText('Publicando como Mercadinho Esperança')
    await expect(block).toHaveCount(0)
    expect(api.lastBody('PUT /companies/me')).toEqual({ company_name: 'Mercadinho Esperança', cnpj: '', website: '', recruiter_name: '', recruiter_phone: '' })

    await byId(page, 'job-title').fill(newJob.title)
    await byId(page, 'job-description').fill(newJob.description)
    await button(page, 'Continuar').click()
    await expectStep(page, 3, 5, 'Requisitos e habilidades', 'Requisitos')
    await button(page, 'Continuar').click()
    await expectStep(page, 4, 5, 'Condições de trabalho', 'Condições')
    await choose(page, 'job-modality', 'Remoto')
    await byId(page, 'job-salary-negotiable').check()
    await expect(byId(page, 'job-salary-min')).toBeDisabled()
    await button(page, 'Continuar').click()
    await expectStep(page, 5, 5, 'Revisão', 'Revisão')
    await expect(page.getByTestId('job-summary')).toContainText('Mercadinho Esperança')
    await expect(page.getByTestId('job-summary')).toContainText('Nenhuma habilidade listada')
    await expect(page.getByTestId('job-preview')).toContainText('Salário a combinar')
    await button(page, 'Publicar vaga').click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    expect(api.lastBody('POST /jobs')).toEqual({
      ...newJobBody,
      location: '',
      modality: 'remoto',
      job_type: '',
      skills: [],
      salary_min: null,
      salary_max: null,
      salary_negotiable: true
    })
  })
})

test.describe('Editar vaga (/vagas/editar/:id)', () => {
  const editUrl = (id: string) => `/vagas/editar/${id}`

  test('abre na revisão, alterar uma etapa, pausar, aviso de sair sem salvar e salvar', async ({ page, api }, info) => {
    await page.goto(editUrl(JOB_IDS.atendente))
    await expect(heading(page, 'Editar: Atendente de balcão')).toBeVisible()
    await expectStep(page, 4, 4, 'Revisão', 'Revisão', { focused: false })
    const summary = page.getByTestId('job-summary')
    await expect(summary).toContainText('Atendente de balcão')
    await expect(summary).toContainText('Atendimento ao cliente, Organização')
    await expect(summary).toContainText('Presencial · São Paulo - SP · R$ 2.200 a R$ 2.600 · CLT')
    const statusPanel = page.getByTestId('job-status-panel')
    await expect(statusPanel).toContainText('Aberta: aparece para os candidatos')
    await expect(byId(page, 'job-status')).toHaveCount(0)
    await expect(page.getByText('3 candidaturas')).toBeVisible()
    await expect(page.getByTestId('job-preview')).toContainText('R$ 2.200 a R$ 2.600')
    expect(api.calls).toContain(`GET /jobs/${JOB_IDS.atendente}`)
    await shot(page, info, '76-editar-vaga-revisao', 'Editar vaga: abre na revisão, com “Alterar” em cada parte', {
      change: 'Mudou: a situação da vaga saiu do formulário e ganhou um quadro no topo com os botões Pausar e Encerrar, que valem na hora, com confirmação. Acessibilidade: a revisão virou uma lista de definição correta para o leitor de tela; menu com 48px.'
    })

    // "Alterar" opens only that step; its main button goes back to the review.
    await button(page, 'Alterar: A vaga').click()
    await expectStep(page, 1, 4, 'A vaga', 'A vaga')
    await expect(byId(page, 'job-title')).toHaveValue('Atendente de balcão')
    await expect(button(page, 'Continuar')).toHaveCount(0)
    await byId(page, 'job-title').fill('')
    await button(page, 'Voltar à revisão').click()
    await expect(fieldError(page, 'job-title')).toHaveText('Informe o título da vaga.')
    await expect(byId(page, 'job-title')).toBeFocused()
    await byId(page, 'job-title').fill('Atendente de balcão (manhã)')
    await expect(fieldError(page, 'job-title')).toHaveCount(0)
    await shot(page, info, '77-editar-vaga-alterar', 'Editar vaga: “Alterar” abre só a etapa da vaga, com “Voltar à revisão”')

    await button(page, 'Voltar à revisão').click()
    await expectStep(page, 4, 4, 'Revisão', 'Revisão')
    await expect(summary).toContainText('Atendente de balcão (manhã)')
    await statusPanel.getByRole('button', { name: /^Pausar/ }).click()
    const pauseDialog = page.getByRole('alertdialog', { name: 'Pausar esta vaga?' })
    await expect(pauseDialog).toContainText('sai das buscas dos candidatos')
    await shot(page, info, 'b03-editar-vaga-pausar-confirmar', 'Editar vaga: confirmação para pausar a vaga', {
      fullPage: false,
      change: 'Tela nova: antes de pausar, a empresa confirma e lê o que acontece (sai das buscas, candidaturas mantidas).'
    })
    await pauseDialog.getByRole('button', { name: 'Sim, pausar' }).click()
    await expect(statusPanel.getByRole('status')).toHaveText('Vaga pausada. Ela não aparece mais para os candidatos.')
    await expect(statusPanel).toContainText('Pausada: não aparece nas buscas')
    await expect(statusPanel.getByRole('button', { name: /^Retomar/ })).toBeVisible()
    expect(api.lastBody('PATCH /jobs/:id/status')).toEqual({ status: 'paused' })
    await shot(page, info, '78-editar-vaga-congelar', 'Editar vaga: vaga pausada na hora, com Retomar e Encerrar', {
      change: 'Mudou: pausar agora vale na hora (sem precisar salvar o formulário) e o quadro mostra a nova situação com os botões Retomar e Encerrar.'
    })

    await page.getByRole('link', { name: '← Minhas vagas' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Sair sem salvar?' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Continuar editando' })).toBeFocused()
    await shot(page, info, '79-editar-vaga-sair-sem-salvar', 'Editar vaga: aviso de alterações não salvas', { fullPage: false })

    await dialog.getByRole('button', { name: 'Continuar editando' }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`${editUrl(JOB_IDS.atendente)}\\?etapa=4$`))
    await expect(statusPanel).toContainText('Pausada')

    await button(page, 'Salvar alterações').click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toHaveText(/Alterações salvas\./)
    expect(api.lastBody(`PUT /jobs/:id`)).toEqual({
      title: 'Atendente de balcão (manhã)',
      description: 'Atender clientes com simpatia, organizar o balcão e apoiar o caixa nos horários de pico.',
      location: 'São Paulo - SP',
      modality: 'presencial',
      job_type: 'clt',
      skills: ['Atendimento ao cliente', 'Organização'],
      salary_min: 2200,
      salary_max: 2600,
      salary_negotiable: false,
      status: 'paused'
    })
    expect(api.calls).toContain(`PUT /jobs/${JOB_IDS.atendente}`)
    const jobs = await expectJobsView(page, info, 4)
    await expect(jobs.item('Atendente de balcão (manhã)')).toContainText('Pausada')
    await shot(page, info, '80-editar-vaga-salva', 'Editar vaga: alterações salvas, vaga agora pausada', {
      change: 'Mudou: a vaga aparece como “Pausada” (antes “Congelada”), com os botões Retomar e Encerrar na lista.'
    })
  })

  test('voltar do navegador entre etapas e sair sem salvar descarta as alterações', async ({ page, api }) => {
    await page.goto(editUrl(JOB_IDS.caixa))
    await expect(heading(page, 'Editar: Operador(a) de caixa')).toBeVisible()
    await button(page, 'Alterar: Condições').click()
    await expectStep(page, 3, 4, 'Condições de trabalho', 'Condições')
    await byId(page, 'job-location').fill('Guarulhos, SP')
    await page.goBack()
    await expectStep(page, 4, 4, 'Revisão', 'Revisão')
    await expect(page.getByTestId('job-summary')).toContainText('Guarulhos, SP')
    expect(await page.evaluate(id => sessionStorage.getItem(`conecta.vaga.rascunho.${id}`), JOB_IDS.caixa)).toContain('Guarulhos, SP')
    await page.getByRole('link', { name: '← Minhas vagas' }).click()
    await page.getByRole('alertdialog', { name: 'Sair sem salvar?' }).getByRole('button', { name: 'Sair sem salvar' }).click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    expect(api.calls.filter(c => c.startsWith('PUT /jobs'))).toEqual([])
    expect(api.state.companyJobs.find(j => j.id === JOB_IDS.caixa)!.location).toBe('São Paulo - SP')
    expect(await page.evaluate(id => sessionStorage.getItem(`conecta.vaga.rascunho.${id}`), JOB_IDS.caixa)).toBeNull()
  })

  test('vaga pausada a combinar: encerrar e reabrir', async ({ page, api }, info) => {
    await page.goto(editUrl(JOB_IDS.confeiteira))
    await expect(heading(page, 'Editar: Confeiteira(o)')).toBeVisible()
    await expect(page.getByTestId('job-summary')).toContainText('Salário a combinar')
    await expect(page.getByTestId('job-preview')).toContainText('Salário a combinar')
    await button(page, 'Alterar: Condições').click()
    await expect(byId(page, 'job-salary-negotiable')).toBeChecked()
    await expect(byId(page, 'job-salary-min')).toBeDisabled()
    await button(page, 'Voltar à revisão').click()
    await expectStep(page, 4, 4, 'Revisão', 'Revisão')
    const statusPanel = page.getByTestId('job-status-panel')
    await statusPanel.getByRole('button', { name: /^Encerrar/ }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Encerrar esta vaga?' })
    await expect(dialog.getByRole('button', { name: 'Agora não' })).toBeFocused()
    await dialog.getByRole('button', { name: 'Sim, encerrar' }).click()
    await expect(statusPanel).toContainText('Encerrada: não recebe mais candidaturas')
    await expect(statusPanel.getByRole('button', { name: /^Pausar/ })).toHaveCount(0)
    expect(api.lastBody('PATCH /jobs/:id/status')).toEqual({ status: 'closed' })
    await shot(page, info, 'b04-editar-vaga-encerrada', 'Editar vaga: vaga encerrada, só pode ser reaberta', {
      change: 'Tela nova: depois de encerrar, a vaga mostra só o botão Reabrir; encerrada não volta para pausada.'
    })

    await button(page, 'Salvar alterações').click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    expect(api.lastBody('PUT /jobs/:id')).toMatchObject({ status: 'closed', salary_min: null, salary_max: null, salary_negotiable: true })
    const item = jobsView(page, info).item('Confeiteira(o)')
    await expect(item).toContainText('Encerrada')

    await item.getByRole('button', { name: /^Reabrir/ }).click()
    await page.getByRole('alertdialog', { name: 'Reabrir esta vaga?' }).getByRole('button', { name: 'Sim, reabrir' }).click()
    await expect(item).toContainText('Aberta')
    await expect(page.getByRole('status').filter({ hasText: 'Vaga aberta de novo' })).toBeVisible()
    expect(api.lastBody('PATCH /jobs/:id/status')).toEqual({ status: 'open' })
  })

  test('vaga de outra empresa e vaga inexistente', async ({ page }, info) => {
    await page.goto(editUrl(OTHER_COMPANY_JOB_ID))
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Esta vaga pertence a outra empresa. Só quem publicou pode editá-la.')
    await expect(alert.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0)
    await expect(alert.getByRole('button', { name: 'Ver minhas vagas' })).toBeVisible()
    await expect(page.locator('form')).toHaveCount(0)
    await shot(page, info, '81-editar-vaga-outra-empresa', 'Editar vaga: vaga de outra empresa não pode ser editada')

    await page.goto(editUrl(MISSING_JOB_ID))
    await expect(page.getByRole('alert')).toContainText('Não encontramos esta vaga. Ela pode ter sido removida.')
    await expect(page.getByRole('alert').getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0)
  })
})

test.describe('Candidatos da vaga (/vagas/:id/candidatos)', () => {
  const candidatesUrl = (id: string) => `/vagas/${id}/candidatos`

  test('lista por compatibilidade a partir de Minhas vagas, e filtros', async ({ page, api }, info) => {
    await page.goto('/minhas-vagas')
    await jobsView(page, info).view.getByRole('link', { name: 'Ver candidatos de Atendente de balcão' }).click()
    await expect(page).toHaveURL(new RegExp(`${candidatesUrl(JOB_IDS.atendente)}$`))
    await expect(heading(page, 'Atendente de balcão')).toBeVisible()
    // Recruiter shell (EMPRESAS bar with the account menu, CS-1131) and enum labels from utils/jobLabels.
    await expect(page.getByRole('banner').getByText('Empresas', { exact: true })).toBeVisible()
    await expect(page.getByRole('banner').locator('button[aria-haspopup="menu"]')).toBeVisible()
    await expect(page.getByText('São Paulo - SP · Presencial', { exact: true })).toBeVisible()
    await expect(page.getByTestId('candidates-count')).toHaveText('3 candidatos, do mais compatível para o menos')
    await expect(page.getByTestId('applicants-count')).toHaveText('2 pessoas se candidataram a esta vaga.')
    const cards = candidateCards(page)
    await expect(cards).toHaveCount(3)
    // CS-1081: "Quem se candidatou" e "Sugeridos pelo sistema", cada grupo do mais compatível para o menos
    const appliedGroup = page.getByRole('region', { name: 'Quem se candidatou (2)' })
    const suggestedGroup = page.getByRole('region', { name: 'Sugeridos pelo sistema (1)' })
    await expect(appliedGroup.getByTestId('candidate-card').getByRole('heading', { level: 2 })).toHaveText(['José Carlos Almeida', 'Maria Aparecida Souza'])
    await expect(suggestedGroup.getByTestId('candidate-card').getByRole('heading', { level: 2 })).toHaveText(['Helena Rocha'])
    await expect(cards.getByRole('heading', { level: 2 })).toHaveText(['José Carlos Almeida', 'Maria Aparecida Souza', 'Helena Rocha'])
    await expect(cards.nth(0)).toContainText('1º mais compatível')
    await expect(cards.nth(0)).toContainText('Candidatou-se em 29/11/2026')
    await expect(cards.nth(0).getByLabel('88% compatível com a vaga')).toContainText('Muito compatível')
    await expect(cards.nth(1).getByLabel('41% compatível com a vaga')).toContainText('Pouco compatível')
    await expect(cards.nth(1)).toContainText('3º mais compatível')
    await expect(cards.nth(2).getByLabel('73% compatível com a vaga')).toContainText('Compatível')
    await expect(cards.nth(2)).toContainText('2º mais compatível')
    await expect(cards.nth(2)).not.toContainText('Candidatou-se')
    await expect(cards.nth(0).getByRole('link', { name: 'Conversar com José Carlos Almeida pelo WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/5511912345678/)
    await expect(cards.nth(0).getByRole('link', { name: /^Enviar e-mail para José Carlos Almeida/ })).toHaveAttribute('href', /^mailto:jose\.almeida@example\.com/)
    // CS-1077: sugerida sem candidatura nem aceite não mostra contato
    await expect(cards.nth(2).getByTestId('contact-protected')).toContainText('Contato liberado após candidatura ou aceite')
    await expect(cards.nth(2).getByRole('link', { name: /WhatsApp|Ligar|e-mail/ })).toHaveCount(0)
    await expect(cards.nth(2).getByRole('link', { name: 'Ver perfil completo de Helena Rocha' }))
      .toHaveAttribute('href', `/empresa/candidatos/p0000000-0000-4000-8000-000000000003?vaga=${JOB_IDS.atendente}`)
    expect(api.calls).toContain(`GET /jobs/${JOB_IDS.atendente}/candidates`)
    await shot(page, info, '82-candidatos-lista', 'Candidatos da vaga: quem se candidatou e sugeridos pelo sistema', { change: 'A lista foi separada em “Quem se candidatou” e “Sugeridos pelo sistema”, cada grupo do mais compatível para o menos; o número “Nº mais compatível” continua sendo a posição geral. Acessibilidade: “Ver perfil completo” com área de toque de 48px e o telefone lido como “Ligar (11) … para Nome”.' })

    const filters = page.getByRole('group', { name: 'Filtrar por compatibilidade' })
    await filters.getByRole('button', { name: '80% ou mais' }).click()
    await expect(filters.getByRole('button', { name: '80% ou mais' })).toHaveAttribute('aria-pressed', 'true')
    await expect(cardName(cards.first())).toHaveText('José Carlos Almeida')
    await expect(cards).toHaveCount(1)
    await shot(page, info, '83-candidatos-filtro-80', 'Candidatos da vaga: filtro “80% ou mais”', { change: 'A lista agora mostra o grupo “Quem se candidatou” acima de “Sugeridos pelo sistema”; com o filtro, só aparecem os grupos que têm alguém.' })

    await filters.getByRole('button', { name: 'Todos' }).click()
    await filters.getByRole('button', { name: 'Só quem se candidatou' }).click()
    await expect(cards.getByRole('heading', { level: 2 })).toHaveText(['José Carlos Almeida', 'Maria Aparecida Souza'])
  })

  test('vaga ainda em análise (vector_ready=false)', async ({ page, api }, info) => {
    api.state.companyJobs.unshift(structuredClone(analyzingJob))
    await page.goto(candidatesUrl(analyzingJob.id))
    await expect(heading(page, analyzingJob.title)).toBeVisible()
    await expect(page.getByText('Estamos analisando esta vaga')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Atualizar' })).toBeVisible()
    await expect(page.getByTestId('candidates-count')).toHaveCount(0)
    await expect(candidateCards(page)).toHaveCount(0)
    await shot(page, info, '84-candidatos-analisando', 'Candidatos da vaga: vaga ainda em análise')

    api.state.companyJobs[0].vector_ready = true
    await page.getByRole('button', { name: 'Atualizar' }).click()
    await expect(page.getByTestId('candidates-empty')).toBeVisible()
  })

  test('vaga sem candidatos', async ({ page }, info) => {
    await page.goto(candidatesUrl(JOB_IDS.caixa))
    await expect(heading(page, 'Operador(a) de caixa')).toBeVisible()
    await expect(page.getByTestId('candidates-count')).toHaveText('Nenhum candidato encontrado')
    await expect(page.getByTestId('candidates-empty')).toContainText('Ainda não há candidatos para esta vaga')
    await expect(page.getByRole('button', { name: 'Revisar a descrição da vaga' })).toBeVisible()
    await shot(page, info, '85-candidatos-vazio', 'Candidatos da vaga: ainda não há candidatos')
  })

  test('vaga de outra empresa (403) e vaga inexistente (404)', async ({ page }, info) => {
    await page.goto(candidatesUrl(OTHER_COMPANY_JOB_ID))
    await expect(page.getByText('Acesso não permitido')).toBeVisible()
    await expect(page.getByText('Só a empresa que publicou esta vaga pode ver os candidatos.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Ver minhas vagas' })).toBeVisible()
    await shot(page, info, '86-candidatos-sem-permissao', 'Candidatos da vaga: vaga de outra empresa (acesso não permitido)')

    await page.goto(candidatesUrl(MISSING_JOB_ID))
    await expect(page.getByText('Algo deu errado')).toBeVisible()
    await expect(page.getByText('Não encontramos esta vaga. Ela pode ter sido removida.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0)
    await shot(page, info, '87-candidatos-nao-encontrada', 'Candidatos da vaga: vaga não encontrada')
  })
})

test.describe('Restrições de papel e sair', () => {
  test('empresa percorre todas as telas sem chamar endpoints de candidato', async ({ page, api }) => {
    for (const [path, title] of [
      ['/empresa/painel', 'Olá, Padaria Bom Dia'],
      ['/minhas-vagas', 'Padaria Bom Dia'],
      ['/minha-empresa', 'Dados da empresa'],
      ['/vagas/nova', 'Nova vaga'],
      [`/vagas/editar/${JOB_IDS.atendente}`, 'Editar: Atendente de balcão'],
      [`/vagas/${JOB_IDS.atendente}/candidatos`, 'Atendente de balcão']
    ]) {
      await page.goto(path)
      await expect(heading(page, title)).toBeVisible()
    }
    // Candidate screens send the company back to its home.
    for (const path of ['/vagas', '/meu-perfil', '/comecar/metodo']) {
      await page.goto(path)
      await expect(page).toHaveURL(/\/empresa\/painel$/)
      await expect(page.getByTestId('panel-title')).toHaveText('Olá, Padaria Bom Dia')
    }
    expect(api.calls.filter(c => CANDIDATE_ONLY.test(c))).toEqual([])
    expect(api.calls.every(c => /^(GET|PUT) \/companies\/me|^GET \/jobs\/[^/]+(\/candidates)?$/.test(c))).toBe(true)
  })

  test('sair pede confirmação e encerra a sessão', async ({ page, api }, info) => {
    await page.goto('/minhas-vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    // CS-1131: "Sair" fica no menu da conta (empresa comum: só "Sair", sem o painel)
    await page.getByRole('banner').locator('button[aria-haspopup="menu"]').click()
    await expect(page.getByRole('menuitem')).toHaveText(['Sair'])
    await page.getByRole('menuitem', { name: 'Sair' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Sair da conta?' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Você precisará entrar novamente para gerenciar suas vagas.')
    await shot(page, info, '88-sair-confirmar', 'Sair: confirmação antes de encerrar a sessão', { fullPage: false })

    await dialog.getByRole('button', { name: 'Sair', exact: true }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { name: 'Conecta Sênior', level: 1 })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull()

    // Without a session the route guard sends the company screen to /entrar (no API call).
    const before = api.calls.length
    await page.goto('/minhas-vagas')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fminhas-vagas$/)
    expect(api.calls.length).toBe(before)
    // The print right after the redirect sometimes caught the page before it finished: wait for its footer.
    await expect(page.getByRole('link', { name: 'Criar conta' })).toBeVisible()
    await shot(page, info, '89-sair-sem-sessao', 'Depois de sair: Minhas vagas sem sessão leva para Entrar')
  })
})
