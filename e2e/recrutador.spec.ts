/**
 * Group "recrutador/empresa": Minhas vagas, Dados da empresa, Nova vaga, Editar vaga,
 * Candidatos da vaga, role restrictions and logout. Prints 60–89 (see fixtures/shots.ts).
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
async function shot(page: Page, info: TestInfo, name: string, title: string, opts?: { fullPage?: boolean }) {
  // The hover of the last clicked button (brightness filter) changed the print in WebKit.
  await page.mouse.move(0, 0)
  // Only transitions: spinners (`animate-spin`) are infinite and never finish.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => undefined)))
  )
  await baseShot(page, info, name, title, opts)
}

/**
 * Full-page print of a JobForm screen. The action bar is `sticky bottom-0`: in a full-page
 * capture it lands in the middle of the page, covering fields. Only for the print, it goes
 * back to the normal flow (end of the form).
 */
async function formShot(page: Page, info: TestInfo, name: string, title: string) {
  const style = await page.addStyleTag({ content: '.sticky.bottom-0 { position: static !important; }' })
  await shot(page, info, name, title)
  await style.evaluate(el => (el as Element).remove())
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
  test('lista com vagas abertas, congeladas e fechadas, e filtro por status', async ({ page, api }, info) => {
    await page.goto('/minhas-vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    const jobs = await expectJobsView(page, info, 4)
    await expect(jobs.item('Atendente de balcão')).toContainText('Aberta')
    await expect(jobs.item('Operador(a) de caixa')).toContainText('Aberta')
    await expect(jobs.item('Confeiteira(o)')).toContainText('Congelada')
    await expect(jobs.item('Auxiliar administrativo')).toContainText('Fechada')
    await expect(jobs.item('Auxiliar administrativo')).toContainText('Híbrido')
    const stats = page.locator('dl')
    await expect(stats).toContainText('Vagas4')
    await expect(stats).toContainText('Abertas2')
    await expect(stats).toContainText('Candidaturas9')
    expect(api.calls).toEqual(expect.arrayContaining(['GET /companies/me', 'GET /companies/me/jobs']))
    await shot(page, info, '60-minhas-vagas-lista', 'Minhas vagas: lista com vagas abertas, congelada e fechada')

    const frozen = page.getByRole('group', { name: 'Filtrar por status' }).getByRole('button', { name: /^Congeladas/ })
    await frozen.click()
    await expect(frozen).toHaveAttribute('aria-pressed', 'true')
    await expectJobsView(page, info, 1)
    await expect(jobs.item('Confeiteira(o)')).toBeVisible()
    await shot(page, info, '61-minhas-vagas-filtro-congeladas', 'Minhas vagas: filtro “Congeladas”')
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
})

test.describe('Dados da empresa (/minha-empresa)', () => {
  test('ver, erros de validação, site completado com https:// e salvar', async ({ page, api }, info) => {
    await page.goto('/minha-empresa')
    await expect(heading(page, 'Dados da empresa')).toBeVisible()
    const section = page.getByTestId('company-section')
    await expect(byId(page, 'company-company_name')).toHaveValue('Padaria Bom Dia')
    await expect(byId(page, 'company-cnpj')).toHaveValue('12.345.678/0001-90')
    await expect(byId(page, 'company-website')).toHaveValue('https://padariabomdia.example.com')
    await expect(page.getByTestId('password-section')).toContainText('rh@padariabomdia.example.com')
    await shot(page, info, '65-minha-empresa-dados', 'Dados da empresa: nome, CNPJ, site e acesso à conta')

    // Client validation (utils/jobValidation validateCompany): nothing is sent.
    await byId(page, 'company-company_name').fill('')
    await byId(page, 'company-cnpj').fill('123')
    await byId(page, 'company-website').fill('padaria')
    await section.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(fieldError(page, 'company-company_name')).toHaveText('Informe o nome da empresa.')
    await expect(fieldError(page, 'company-cnpj')).toHaveText('O CNPJ tem 14 números. Confira ou deixe em branco.')
    await expect(fieldError(page, 'company-website')).toHaveText('Informe um endereço como https://suaempresa.com.br')
    await expect(byId(page, 'company-company_name')).toBeFocused()
    expect(api.calls).not.toContain('PUT /companies/me')
    await shot(page, info, '66-minha-empresa-erros', 'Dados da empresa: erros de validação nos campos')

    // "www…" (what people type) is completed with https:// when the field loses focus; the backend requires the scheme.
    await byId(page, 'company-company_name').fill('Padaria Bom Dia Ltda')
    await byId(page, 'company-cnpj').fill('12345678000190')
    await expect(byId(page, 'company-cnpj')).toHaveValue('12.345.678/0001-90')
    await byId(page, 'company-website').fill('www.padariabomdia.com.br')
    await byId(page, 'company-website').blur()
    await expect(byId(page, 'company-website')).toHaveValue('https://www.padariabomdia.com.br')
    await expect(fieldError(page, 'company-website')).toHaveCount(0)
    await shot(page, info, '67-minha-empresa-site-completado', 'Dados da empresa: site digitado sem https:// é completado automaticamente')

    await section.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(section.getByRole('status').filter({ hasText: 'Dados da empresa salvos' })).toHaveText(/Dados da empresa salvos\./)
    await expect(fieldError(page, 'company-website')).toHaveCount(0)
    expect(api.calls.filter(c => c === 'PUT /companies/me')).toHaveLength(1)
    expect(api.lastBody('PUT /companies/me')).toEqual({ company_name: 'Padaria Bom Dia Ltda', cnpj: '12345678000190', website: 'https://www.padariabomdia.com.br' })
    expect(api.state.companies[COMPANY_USER_ID].company_name).toBe('Padaria Bom Dia Ltda')
    await shot(page, info, '68-minha-empresa-salva', 'Dados da empresa: alterações salvas')

    await page.goto('/minhas-vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia Ltda')
  })
})

test.describe('Nova vaga (/vagas/nova)', () => {
  test('validação, Dropdown, habilidades, faixa salarial, prévia e publicação', async ({ page, api }, info) => {
    const mobile = isMobile(info.project.name)
    await page.goto('/vagas/nova')
    await expect(heading(page, 'Nova vaga')).toBeVisible()
    await expect(page.getByTestId('company-name')).toHaveText('Publicando como Padaria Bom Dia')
    const preview = page.getByTestId('job-preview')
    await expect(preview).toContainText('Título da vaga')
    await expect(preview).toContainText('A descrição da vaga aparece aqui.')
    await expect(byId(page, 'job-status')).toContainText('Aberta')
    await formShot(page, info, '69-nova-vaga-vazia', 'Nova vaga: formulário vazio com prévia ao vivo')

    await page.getByRole('button', { name: 'Publicar vaga' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Revise os campos destacados antes de salvar.' })).toBeVisible()
    await expect(fieldError(page, 'job-title')).toHaveText('Informe o título da vaga.')
    await expect(fieldError(page, 'job-modality')).toHaveText('Escolha a modalidade de trabalho.')
    await expect(fieldError(page, 'job-description')).toHaveText('Descreva a vaga: atividades, requisitos e benefícios.')
    await expect(byId(page, 'job-title')).toBeFocused()
    expect(api.calls).not.toContain('POST /jobs')
    await formShot(page, info, '70-nova-vaga-erros', 'Nova vaga: campos obrigatórios destacados')

    await byId(page, 'job-title').fill(newJob.title)
    await expect(preview.getByRole('heading', { name: newJob.title })).toBeVisible()
    await byId(page, 'job-modality').click()
    const listbox = page.getByRole('listbox')
    await expect(listbox).toBeVisible()
    await expect(listbox.getByRole('option')).toHaveCount(3)
    await expect(byId(page, 'job-modality')).toHaveAttribute('aria-expanded', 'true')
    await shot(page, info, '71-nova-vaga-modalidade-aberta', 'Nova vaga: lista de modalidades aberta', { fullPage: false })
    await page.getByRole('option', { name: /^Presencial/ }).click()
    await expect(fieldError(page, 'job-modality')).toHaveCount(0)
    await choose(page, 'job-job-type', newJob.jobTypeLabel)
    await byId(page, 'job-location').fill(newJob.location)

    await byId(page, 'job-description').fill('Atender clientes no balcão')
    await expect(byId(page, 'job-description-count')).toHaveText('26 caracteres · mínimo 30')
    await byId(page, 'job-description').fill(newJob.description)
    await expect(byId(page, 'job-description-count')).toHaveText(`${newJob.description.length} caracteres ✓`)

    // SkillsInput: Enter, comma and the "Adicionar" button add; duplicates are refused.
    const skills = byId(page, 'job-skills')
    await skills.fill(newJob.skills[0])
    await skills.press('Enter')
    await skills.fill(newJob.skills[1])
    await skills.press(',')
    await skills.fill(newJob.skills[2])
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click()
    const chips = page.getByRole('list', { name: 'Habilidades adicionadas' }).getByRole('listitem')
    await expect(chips).toHaveText(newJob.skills)
    await expect(byId(page, 'job-skills-count')).toHaveText('3 de 20 · Enter ou vírgula para adicionar')
    await skills.fill('atendimento ao cliente')
    await skills.press('Enter')
    await expect(byId(page, 'job-skills-local-error')).toHaveText('"atendimento ao cliente" já está na lista.')
    await expect(chips).toHaveCount(3)

    // Salary range typed cents-first (utils/money maskBRL); min > max is refused.
    await byId(page, 'job-salary-min').fill(newJob.salaryMaxDigits)
    await byId(page, 'job-salary-max').fill(newJob.salaryMinDigits)
    await expect(byId(page, 'job-salary-min')).toHaveValue('3.200,00')
    await expect(byId(page, 'job-salary-max')).toHaveValue('2.500,00')
    await page.getByRole('button', { name: 'Publicar vaga' }).click()
    await expect(fieldError(page, 'job-salary-max')).toHaveText('O máximo precisa ser maior ou igual ao mínimo.')
    await expect(byId(page, 'job-salary-max')).toBeFocused()
    expect(api.calls).not.toContain('POST /jobs')
    await formShot(page, info, '72-nova-vaga-salario-invertido', 'Nova vaga: habilidade repetida e salário máximo menor que o mínimo')

    // Typing in the skills field clears its error.
    await skills.fill('x')
    await skills.fill('')
    await expect(byId(page, 'job-skills-local-error')).toHaveCount(0)
    await byId(page, 'job-salary-min').fill(newJob.salaryMinDigits)
    await byId(page, 'job-salary-max').fill(newJob.salaryMaxDigits)
    await expect(byId(page, 'job-salary-min')).toHaveValue('2.500,00')
    await expect(byId(page, 'job-salary-max')).toHaveValue('3.200,00')
    await expect(fieldError(page, 'job-salary-max')).toHaveCount(0)
    await expect(preview).toContainText('Padaria Bom Dia')
    await expect(preview).toContainText(newJob.description)
    await expect(preview).toContainText('R$ 2.500 a R$ 3.200')
    for (const tag of [newJob.location, newJob.modalityLabel, newJob.jobTypeLabel]) await expect(preview).toContainText(tag)
    await expect(preview.getByRole('list', { name: 'Habilidades desejadas' }).getByRole('listitem')).toHaveText(newJob.skills)
    if (!mobile) await expect(page.getByText('Alterações não salvas')).toBeVisible()
    await formShot(page, info, '73-nova-vaga-preenchida', 'Nova vaga: preenchida, com a prévia como o candidato verá')

    await page.getByRole('button', { name: 'Publicar vaga' }).click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    await expect(page.getByRole('status').filter({ hasText: 'Vaga publicada' })).toHaveText(/Vaga publicada\. Em instantes ela será analisada/)
    expect(api.lastBody('POST /jobs')).toEqual(newJobBody)
    const jobs = await expectJobsView(page, info, 5)
    await expect(jobs.items.first()).toContainText(newJob.title)
    await expect(jobs.item(newJob.title)).toContainText('Aberta')
    await expect(jobs.item(newJob.title)).toContainText('Analisando para compatibilidade')
    await shot(page, info, '74-nova-vaga-publicada', 'Nova vaga publicada: aparece em Minhas vagas sendo analisada')
  })

  test('empresa sem cadastro preenche os dados antes de publicar', async ({ page, api }, info) => {
    api.state.companies = {}
    await page.goto('/vagas/nova')
    const block = page.getByTestId('company-block')
    await expect(block).toContainText('Passo 1 de 2')
    await expect(block.getByRole('heading', { name: 'Dados da empresa' })).toBeVisible()
    await expect(page.getByTestId('company-name')).toHaveCount(0)
    await shot(page, info, '75-nova-vaga-sem-empresa', 'Nova vaga: empresa sem cadastro preenche os dados primeiro')

    await byId(page, 'company-company_name').fill('Mercadinho Esperança')
    await block.getByRole('button', { name: 'Salvar dados da empresa' }).click()
    await expect(page.getByTestId('company-name')).toHaveText('Publicando como Mercadinho Esperança')
    await expect(block).toHaveCount(0)
    expect(api.lastBody('PUT /companies/me')).toEqual({ company_name: 'Mercadinho Esperança', cnpj: '', website: '' })
  })
})

test.describe('Editar vaga (/vagas/editar/:id)', () => {
  const editUrl = (id: string) => `/vagas/editar/${id}`

  test('carregar, congelar, aviso de sair sem salvar e salvar', async ({ page, api }, info) => {
    await page.goto(editUrl(JOB_IDS.atendente))
    await expect(heading(page, 'Editar: Atendente de balcão')).toBeVisible()
    await expect(byId(page, 'job-title')).toHaveValue('Atendente de balcão')
    await expect(byId(page, 'job-modality')).toContainText('Presencial')
    await expect(byId(page, 'job-job-type')).toContainText('CLT')
    await expect(byId(page, 'job-salary-min')).toHaveValue('2.200,00')
    await expect(byId(page, 'job-salary-max')).toHaveValue('2.600,00')
    await expect(byId(page, 'job-status')).toContainText('Aberta')
    await expect(page.getByRole('list', { name: 'Habilidades adicionadas' }).getByRole('listitem')).toHaveText(['Atendimento ao cliente', 'Organização'])
    await expect(page.getByText('3 candidaturas')).toBeVisible()
    await expect(page.getByTestId('job-preview')).toContainText('R$ 2.200 a R$ 2.600')
    expect(api.calls).toContain(`GET /jobs/${JOB_IDS.atendente}`)
    await formShot(page, info, '76-editar-vaga', 'Editar vaga: dados carregados')

    await byId(page, 'job-title').fill('Atendente de balcão (manhã)')
    await choose(page, 'job-status', 'Congelada')
    await expect(byId(page, 'job-status-hint')).toHaveText('Pausada: sai da busca, candidaturas mantidas')
    await expect(page.getByText('Com o status “Congelada”, a vaga não aparece para os candidatos.')).toBeVisible()
    await formShot(page, info, '77-editar-vaga-congelar', 'Editar vaga: status “Congelada” avisa que sai da busca')

    await page.getByRole('link', { name: '← Minhas vagas' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Sair sem salvar?' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Continuar editando' })).toBeFocused()
    await shot(page, info, '78-editar-vaga-sair-sem-salvar', 'Editar vaga: aviso de alterações não salvas', { fullPage: false })

    await dialog.getByRole('button', { name: 'Continuar editando' }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`${editUrl(JOB_IDS.atendente)}$`))
    await expect(byId(page, 'job-title')).toHaveValue('Atendente de balcão (manhã)')

    await page.getByRole('button', { name: 'Salvar alterações' }).click()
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
      status: 'freeze'
    })
    expect(api.calls).toContain(`PUT /jobs/${JOB_IDS.atendente}`)
    const jobs = await expectJobsView(page, info, 4)
    await expect(jobs.item('Atendente de balcão (manhã)')).toContainText('Congelada')
    await shot(page, info, '79-editar-vaga-salva', 'Editar vaga: alterações salvas, vaga agora congelada')
  })

  test('sair sem salvar descarta as alterações', async ({ page, api }) => {
    await page.goto(editUrl(JOB_IDS.caixa))
    await expect(heading(page, 'Editar: Operador(a) de caixa')).toBeVisible()
    await byId(page, 'job-location').fill('Guarulhos, SP')
    await page.getByRole('link', { name: '← Minhas vagas' }).click()
    await page.getByRole('alertdialog', { name: 'Sair sem salvar?' }).getByRole('button', { name: 'Sair sem salvar' }).click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    expect(api.calls.filter(c => c.startsWith('PUT /jobs'))).toEqual([])
    expect(api.state.companyJobs.find(j => j.id === JOB_IDS.caixa)!.location).toBe('São Paulo - SP')
  })

  test('vaga congelada a combinar: encerrar', async ({ page, api }, info) => {
    await page.goto(editUrl(JOB_IDS.confeiteira))
    await expect(heading(page, 'Editar: Confeiteira(o)')).toBeVisible()
    await expect(byId(page, 'job-salary-negotiable')).toBeChecked()
    await expect(byId(page, 'job-salary-min')).toBeDisabled()
    await expect(page.getByTestId('job-preview')).toContainText('Salário a combinar')
    await choose(page, 'job-status', 'Fechada')
    await expect(byId(page, 'job-status-hint')).toHaveText('Encerrada: não recebe mais candidaturas')
    await expect(page.getByText('Com o status “Fechada”, a vaga não aparece para os candidatos.')).toBeVisible()
    await formShot(page, info, '80-editar-vaga-encerrar', 'Editar vaga: salário a combinar e status “Fechada”')

    await page.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(page).toHaveURL(/\/minhas-vagas$/)
    expect(api.lastBody('PUT /jobs/:id')).toMatchObject({ status: 'close', salary_min: null, salary_max: null, salary_negotiable: true })
    await expect(jobsView(page, info).item('Confeiteira(o)')).toContainText('Fechada')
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
    // Recruiter shell (EMPRESAS bar with Sair) and enum labels from utils/jobLabels.
    await expect(page.getByRole('banner').getByText('Empresas', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible()
    await expect(page.getByText('São Paulo - SP · Presencial', { exact: true })).toBeVisible()
    await expect(page.getByTestId('candidates-count')).toHaveText('3 candidatos, do mais compatível para o menos')
    await expect(page.getByTestId('applicants-count')).toHaveText('2 pessoas se candidataram a esta vaga.')
    const cards = candidateCards(page)
    await expect(cards).toHaveCount(3)
    await expect(cards.getByRole('heading', { level: 2 })).toHaveText(['José Carlos Almeida', 'Helena Rocha', 'Maria Aparecida Souza'])
    await expect(cards.nth(0)).toContainText('1º mais compatível')
    await expect(cards.nth(0)).toContainText('Candidatou-se em 29/11/2026')
    await expect(cards.nth(0).getByLabel('88% compatível com a vaga')).toContainText('Muito compatível')
    await expect(cards.nth(1).getByLabel('73% compatível com a vaga')).toContainText('Compatível')
    await expect(cards.nth(1)).not.toContainText('Candidatou-se')
    await expect(cards.nth(2).getByLabel('41% compatível com a vaga')).toContainText('Pouco compatível')
    await expect(cards.nth(0).getByRole('link', { name: 'Conversar com José Carlos Almeida pelo WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/5511912345678/)
    await expect(cards.nth(0).getByRole('link', { name: /^Enviar e-mail para José Carlos Almeida/ })).toHaveAttribute('href', /^mailto:jose\.almeida@example\.com/)
    expect(api.calls).toContain(`GET /jobs/${JOB_IDS.atendente}/candidates`)
    await shot(page, info, '82-candidatos-lista', 'Candidatos da vaga: do mais compatível para o menos')

    const filters = page.getByRole('group', { name: 'Filtrar por compatibilidade' })
    await filters.getByRole('button', { name: '80% ou mais' }).click()
    await expect(filters.getByRole('button', { name: '80% ou mais' })).toHaveAttribute('aria-pressed', 'true')
    await expect(cardName(cards.first())).toHaveText('José Carlos Almeida')
    await expect(cards).toHaveCount(1)
    await shot(page, info, '83-candidatos-filtro-80', 'Candidatos da vaga: filtro “80% ou mais”')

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
      await expect(page).toHaveURL(/\/minhas-vagas$/)
      await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    }
    expect(api.calls.filter(c => CANDIDATE_ONLY.test(c))).toEqual([])
    expect(api.calls.every(c => /^(GET|PUT) \/companies\/me|^GET \/jobs\/[^/]+(\/candidates)?$/.test(c))).toBe(true)
  })

  test('sair pede confirmação e encerra a sessão', async ({ page, api }, info) => {
    await page.goto('/minhas-vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    await page.getByRole('button', { name: 'Sair', exact: true }).click()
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
    await shot(page, info, '89-sair-sem-sessao', 'Depois de sair: Minhas vagas sem sessão leva para Entrar')
  })
})
