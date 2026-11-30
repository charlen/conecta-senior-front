/**
 * Acessibilidade das telas da empresa e do painel admin (Titan CS-1079, parte da CS-768,
 * checklist da seção 8 do PLANO.md): axe-core (WCAG 2.0/2.1/2.2 A e AA) em cada tela nos
 * estados principais, em desktop e celular, e os fluxos-chave só com teclado (criar vaga,
 * mudar status, buscar candidatos e demonstrar interesse, editar e publicar roteiro, ações
 * manuais da IA), com o foco preso nos diálogos. Reusa os mocks dos grupos recrutador,
 * empresa-candidatos e admin; não grava prints.
 */
import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page, TestInfo } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { useAdminMetrics } from './fixtures/adminMetricsData'
import { JOB_IDS } from './fixtures/data'
import { PROFILE_IDS, useCandidateSearchLikeBackend } from './fixtures/empresaCandidatosData'
import type { MockApi } from './fixtures/mockApi'
import { newJob, newJobBody, useBackendRules, useCandidatesLikeBackend } from './fixtures/recrutadorData'
import { expect as baseExpect, isMobile, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })
const expect = baseExpect.configure({ timeout: 15_000 })

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/**
 * Targets smaller than 48px (WCAG 2.5.5 asks 44px; the plan asks 48px). Links inside a sentence, checkboxes
 * and radios (their <label> is the target) are left out.
 * Known exception: "Não lembro minha senha atual" (PasswordChangeForm, shared with the candidate
 * screens and outside this task; reported in CS-1079).
 */
const SMALL_TARGET_EXCEPTIONS = ['Não lembro minha senha atual']
async function smallTargets(page: Page) {
  return page.evaluate(exceptions => {
    const els = [...document.querySelectorAll('button, a[href], select, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), [role=combobox]')]
    return els
      .filter(el => {
        const b = el.getBoundingClientRect()
        if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden' || el.closest('.sr-only')) return false
        if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') return false
        const text = (el as HTMLElement).innerText?.trim() ?? ''
        return b.height < 48 && !exceptions.includes(text)
      })
      .map(el => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || (el as HTMLElement).innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50)}" ${Math.round(el.getBoundingClientRect().height)}px`)
  }, SMALL_TARGET_EXCEPTIONS)
}

/** Runs axe (WCAG 2.x A/AA) and the 48px target check; fails listing each violation with its nodes. */
async function audit(page: Page, info: TestInfo, label: string) {
  // Transitions (focus ring, hover) half-way changed the measured colors between runs.
  await page.mouse.move(0, 0)
  await page.evaluate(() =>
    Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => undefined)))
  )
  // target-size counts what the sticky header covers after a scroll (a button half under the
  // header "has 15px"), which depends on where the test stopped, not on the layout: check from the top.
  await page.evaluate(() => window.scrollTo(0, 0))
  // axe uses timers; the fixture's clock is frozen, so let it run in real time from here on.
  await page.clock.resume()
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const report = violations.map(v => `[${v.id}] ${v.help}\n${v.nodes.map(n => `   - ${n.target.join(' ')}: ${n.failureSummary?.replace(/\n/g, ' ')}`).join('\n')}`)
  await info.attach(`axe-${label}`, { body: JSON.stringify(violations, null, 2), contentType: 'application/json' })
  expect.soft(report, `axe: ${label} (${info.project.name})`).toEqual([])
  expect.soft(await smallTargets(page), `alvos menores que 48px: ${label} (${info.project.name})`).toEqual([])
}

const h1 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })

/** Tab until `target` has focus (fails after `max` presses): proves it is reachable by keyboard. */
async function tabTo(page: Page, target: Locator, max = 60, key: 'Tab' | 'Shift+Tab' = 'Tab') {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate(el => el === document.activeElement).catch(() => false)) return
    await page.keyboard.press(key)
  }
  await expect(target).toBeFocused()
}

/** Focus stays inside the dialog after going around it with Tab and Shift+Tab. */
async function expectFocusTrapped(page: Page, dialog: Locator) {
  for (const key of ['Tab', 'Shift+Tab'] as const) {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(key)
      expect(await dialog.evaluate(d => d.contains(document.activeElement)), `foco dentro do diálogo após ${key} x${i + 1}`).toBe(true)
    }
  }
}

function useCompany(api: MockApi) {
  useBackendRules(api)
  useCandidatesLikeBackend(api)
  return useCandidateSearchLikeBackend(api)
}

test.describe('Acessibilidade (axe): telas da empresa', () => {
  test.beforeEach(async ({ page, api }) => {
    await loginAs(page, 'company')
    useCompany(api)
  })

  test('painel da empresa: com dados, carregando e erro', async ({ page, api }, info) => {
    await page.goto('/empresa/painel')
    await expect(h1(page, /./)).toBeVisible()
    await expect(page.getByRole('status').or(page.locator('dl')).first()).toBeVisible()
    await audit(page, info, 'painel')

    const release = api.hold('GET /companies/me/dashboard')
    await page.reload()
    await audit(page, info, 'painel-carregando')
    release()

    api.on('GET /companies/me/dashboard', () => ({ status: 500, body: { error: 'db error' } }))
    await page.reload()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await audit(page, info, 'painel-erro')
  })

  test('minhas vagas: lista, filtro, confirmação e vazio', async ({ page, api }, info) => {
    await page.goto('/minhas-vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    await audit(page, info, 'minhas-vagas')

    const view = page.getByTestId(isMobile(info.project.name) ? 'jobs-list' : 'jobs-table')
    await view.getByRole('button', { name: /^Pausar/ }).first().click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await audit(page, info, 'minhas-vagas-confirmar')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('alertdialog')).toBeHidden()

    api.on('GET /companies/me/jobs', () => ({ body: { items: [] } }))
    await page.reload()
    await audit(page, info, 'minhas-vagas-vazio')

    api.on('GET /companies/me/jobs', () => ({ status: 500, body: { error: 'db error' } }))
    await page.reload()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await audit(page, info, 'minhas-vagas-erro')
  })

  test('nova vaga: passo 1, erros e revisão', async ({ page }, info) => {
    await page.goto('/vagas/nova')
    await expect(h1(page, 'Nova vaga')).toBeVisible()
    await audit(page, info, 'nova-vaga')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.locator('#job-title-error')).toBeVisible()
    await audit(page, info, 'nova-vaga-erros')
  })

  test('editar vaga: revisão e etapa', async ({ page }, info) => {
    await page.goto(`/vagas/editar/${JOB_IDS.atendente}`)
    await expect(h1(page, /./)).toBeVisible()
    await expect(page.getByRole('button', { name: /Salvar/ }).first()).toBeVisible()
    await audit(page, info, 'editar-vaga')
  })

  test('candidatos da vaga (também pelo caminho /empresa/vagas/:id/candidatos)', async ({ page }, info) => {
    await page.goto(`/vagas/${JOB_IDS.atendente}/candidatos`)
    await expect(h1(page, /./)).toBeVisible()
    await expect(page.getByTestId('candidate-card').first()).toBeVisible()
    await audit(page, info, 'candidatos-vaga')
    await page.goto(`/empresa/vagas/${JOB_IDS.atendente}/candidatos`)
    await expect(page.getByTestId('candidate-card').first()).toBeVisible()
    await audit(page, info, 'empresa-vagas-candidatos')
  })

  test('/empresa/vagas abre Minhas vagas', async ({ page }, info) => {
    await page.goto('/empresa/vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    await audit(page, info, 'empresa-vagas')
  })

  test('minha empresa: ver e erros de validação (CNPJ e contato do recrutador)', async ({ page }, info) => {
    await page.goto('/minha-empresa')
    await expect(page.locator('#company-company_name')).toHaveValue('Padaria Bom Dia')
    await audit(page, info, 'minha-empresa')
    await page.locator('#company-company_name').fill('')
    await page.locator('#company-cnpj').fill('123')
    await page.locator('#company-recruiter_phone').fill('11 9876')
    await page.getByTestId('company-section').getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(page.locator('#company-company_name-error')).toBeVisible()
    await audit(page, info, 'minha-empresa-erros')
  })

  test('buscar candidatos: inicial, resultados, vazio e erro', async ({ page, api }, info) => {
    await page.goto('/empresa/buscar')
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'buscar-inicial')

    await page.goto('/empresa/buscar?q=atendimento')
    await expect(page.getByTestId('search-result').first()).toBeVisible()
    await audit(page, info, 'buscar-resultados')

    await page.goto('/empresa/buscar?q=caixa&area=enfermagem&min=80')
    await expect(page.getByTestId('search-result')).toHaveCount(0)
    await audit(page, info, 'buscar-vazio')

    api.on('GET /companies/me/candidates/search', () => ({ status: 503, body: { error: 'embedding_unavailable', message: 'A busca está indisponível agora. Tente novamente em alguns minutos.' } }))
    await page.goto('/empresa/buscar?q=atendimento')
    await expect(page.getByRole('alert').first()).toBeVisible()
    await audit(page, info, 'buscar-erro')
  })

  test('perfil do candidato: contato protegido, diálogo de interesse e não encontrado', async ({ page }, info) => {
    await page.goto(`/empresa/candidatos/${PROFILE_IDS.jose}`)
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'perfil-candidato')

    await page.getByRole('button', { name: 'Demonstrar interesse' }).click()
    await expect(page.getByTestId('interest-form').getByLabel(/Para qual vaga/)).toBeEnabled()
    await audit(page, info, 'perfil-candidato-interesse')

    await page.goto(`/empresa/candidatos/${PROFILE_IDS.missing}`)
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'perfil-candidato-404')
  })
})

test.describe('Acessibilidade (axe): páginas públicas da empresa', () => {
  test('/empresas e cadastro como empresa', async ({ page }, info) => {
    await page.goto('/empresas')
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'empresas-publico')
    await page.goto('/empresas/cadastro')
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'empresas-cadastro')
  })
})

test.describe('Acessibilidade (axe): painel admin', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, adminUser)
  })

  test('roteiros e comparar versões', async ({ page, api }, info) => {
    useAdminPanel(api)
    await page.goto('/admin/roteiros')
    await expect(h1(page, 'Roteiros da entrevista')).toBeVisible()
    await audit(page, info, 'admin-roteiros')

    await page.getByRole('button', { name: 'Comparar com outra versão: a versão 2' }).click()
    await expect(page.getByRole('region', { name: /O que mudou entre/ })).toBeVisible()
    await audit(page, info, 'admin-comparar')
  })

  test('editor do rascunho, erros, testar uma pergunta e publicar', async ({ page, api }, info) => {
    useAdminPanel(api)
    await page.goto('/admin/roteiros')
    await page.getByRole('button', { name: 'Criar rascunho a partir do publicado' }).click()
    await expect(page).toHaveURL(/\/admin\/roteiros\/3$/)
    await expect(page.getByRole('region', { name: /^Bloco 1:/ })).toBeVisible()
    await audit(page, info, 'admin-editor')

    const area = page.getByRole('region', { name: 'Testar uma pergunta' })
    await area.getByRole('button', { name: 'Testar resposta' }).click()
    await expect(area.getByRole('alert')).toBeVisible()
    await audit(page, info, 'admin-editor-testar-erro')

    await page.getByRole('region', { name: 'Ações do rascunho' }).getByRole('button', { name: /Publicar/ }).click()
    await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toBeVisible()
    await audit(page, info, 'admin-editor-publicar')
  })

  test('versão arquivada só leitura', async ({ page, api }, info) => {
    useAdminPanel(api)
    await page.goto('/admin/roteiros/1')
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'admin-arquivada')
  })

  test('IA e voz: situação, ações, configuração e voz da entrevistadora', async ({ page, api }, info) => {
    useAdminPanel(api)
    await page.goto('/admin/ia')
    await expect(page.getByRole('region', { name: 'Ações manuais' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Voz da entrevistadora' })).toBeVisible()
    await audit(page, info, 'admin-ia')
  })

  test('entrevistas: lista, detalhe e vazio', async ({ page, api }, info) => {
    const admin = useAdminPanel(api)
    await page.goto('/admin/entrevistas')
    await expect(page.getByRole('link', { name: /Ver a entrevista de/ }).first()).toBeVisible()
    await audit(page, info, 'admin-entrevistas')
    await page.goto('/admin/entrevistas/300')
    await expect(h1(page, /Entrevista de/)).toBeVisible()
    await audit(page, info, 'admin-entrevista-detalhe')

    admin.interviews.sessions = []
    admin.interviews.stats = { sessoes_consideradas: 0, perguntas: [] }
    await page.goto('/admin/entrevistas')
    await expect(page.getByText('Nenhuma entrevista por aqui ainda.')).toBeVisible()
    await audit(page, info, 'admin-entrevistas-vazio')
  })

  test('métricas: gráficos, tabela alternativa, vazio', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    await page.goto('/admin/metricas')
    await expect(h1(page, 'Métricas')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Onde as pessoas param na entrevista' })).toBeVisible()
    await audit(page, info, 'admin-metricas')

    // Every chart has a table alternative ("Ver em tabela", aria-expanded) with a caption and
    // headers; the table area scrolls sideways on the phone and takes focus for the arrows.
    for (const name of ['A entrevista deixa o perfil mais forte?', 'Onde as pessoas param na entrevista', 'O que as pessoas fazem com as sugestões da IA']) {
      const region = page.getByRole('region', { name })
      const ver = region.getByRole('button', { name: /Ver em tabela/ })
      for (let i = await ver.count(); i > 0; i--) await ver.first().click()
      await expect(region.getByRole('button', { name: /Ver em tabela/ })).toHaveCount(0)
      const tables = region.getByRole('table')
      await expect(tables.first()).toBeVisible()
      for (const t of await tables.all()) {
        await expect(t.locator('caption')).not.toBeEmpty()
        await expect(t.getByRole('columnheader').first()).toBeVisible()
      }
    }
    await audit(page, info, 'admin-metricas-tabelas')

    useAdminMetrics(api, { empty: true })
    api.on('GET /admin/metrics/suggestions', () => ({ status: 500, body: { error: 'internal_error', message: 'Não foi possível carregar as métricas agora. Tente de novo.' } }))
    await page.getByLabel('De', { exact: true }).fill('2026-01-01')
    await page.getByLabel('Até', { exact: true }).fill('2026-01-31')
    await page.getByRole('button', { name: 'Ver números' }).click()
    await expect(page.getByText('Mostrando de 01/01/2026 até 31/01/2026.')).toBeVisible()
    await expect(page.getByRole('region', { name: 'O que as pessoas fazem com as sugestões da IA' }).getByRole('alert')).toBeVisible()
    await audit(page, info, 'admin-metricas-vazio-erro')
  })
})

// Keyboard only. Desktop (Chrome): iOS Safari has no Tab navigation without a hardware
// keyboard and the WebKit Tab order skips buttons/links by default, so the phone project only
// runs the axe checks above.
test.describe('Teclado: fluxos-chave da empresa e do admin', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Tab entre botões e links só no desktop (ver comentário acima).')

  test('criar vaga só com teclado', async ({ page, api }) => {
    await loginAs(page, 'company')
    useCompany(api)
    await page.goto('/vagas/nova')
    await expect(h1(page, 'Nova vaga')).toBeVisible()
    const kb = page.keyboard
    await tabTo(page, page.locator('#job-title'))
    await kb.type(newJob.title)
    await tabTo(page, page.locator('#job-description'))
    await kb.type(newJob.description)
    await tabTo(page, page.getByRole('button', { name: 'Continuar' }))
    await kb.press('Enter')

    await expect(page).toHaveURL(/etapa=2$/)
    await tabTo(page, page.locator('#job-skills'))
    for (const skill of newJob.skills) {
      await kb.type(skill)
      await kb.press('Enter')
    }
    await expect(page.getByRole('list', { name: 'Habilidades adicionadas' }).getByRole('listitem')).toHaveText(newJob.skills)
    await tabTo(page, page.getByRole('button', { name: 'Continuar' }))
    await kb.press('Enter')

    await expect(page).toHaveURL(/etapa=3$/)
    await tabTo(page, page.locator('#job-modality'))
    await kb.press('ArrowDown')
    await expect(page.getByRole('listbox')).toBeVisible()
    await kb.type('Pres')
    await kb.press('Enter')
    await expect(page.locator('#job-modality')).toContainText('Presencial')
    await expect(page.locator('#job-modality')).toBeFocused()
    await tabTo(page, page.locator('#job-location'))
    await kb.type(newJob.location)
    await tabTo(page, page.locator('#job-job-type'))
    await kb.press('Enter')
    await kb.type('CLT')
    await kb.press('Enter')
    await expect(page.locator('#job-job-type')).toContainText('CLT')
    await tabTo(page, page.locator('#job-salary-min'))
    await kb.type(newJob.salaryMinDigits)
    await tabTo(page, page.locator('#job-salary-max'))
    await kb.type(newJob.salaryMaxDigits)
    await tabTo(page, page.getByRole('button', { name: 'Continuar' }))
    await kb.press('Enter')

    await expect(page).toHaveURL(/etapa=4$/)
    await tabTo(page, page.getByRole('button', { name: 'Publicar vaga' }), 80)
    await kb.press('Enter')
    await expect.poll(() => api.lastBody('POST /jobs')).toEqual(newJobBody)
  })

  test('mudar o status da vaga: diálogo prende o foco, Esc cancela e devolve o foco', async ({ page, api }) => {
    await loginAs(page, 'company')
    useCompany(api)
    await page.goto('/minhas-vagas')
    const row = page.getByTestId('jobs-table').locator('tbody > tr').filter({ hasText: 'Operador(a) de caixa' })
    const pausar = row.getByRole('button', { name: /^Pausar/ })
    await tabTo(page, pausar)
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('alertdialog', { name: 'Pausar esta vaga?' })
    await expect(dialog.getByRole('button', { name: 'Sim, pausar' })).toBeFocused()
    await expectFocusTrapped(page, dialog)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(pausar).toBeFocused()
    expect(api.calls).not.toContain('PATCH /jobs/:id/status')

    await page.keyboard.press('Enter')
    await expect(dialog.getByRole('button', { name: 'Sim, pausar' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(row).toContainText('Pausada')
    expect(api.lastBody('PATCH /jobs/:id/status')).toEqual({ status: 'paused' })
  })

  test('buscar candidatos e demonstrar interesse só com teclado', async ({ page, api }) => {
    await loginAs(page, 'company')
    const store = useCompany(api)
    await page.goto('/empresa/buscar')
    await tabTo(page, page.getByLabel(/Quem você procura/))
    await page.keyboard.type('atendimento')
    // The field is a textarea (Enter is a new line): the "Buscar" button sends.
    await tabTo(page, page.getByRole('button', { name: 'Buscar', exact: true }))
    await page.keyboard.press('Enter')
    const first = page.getByTestId('search-result').first()
    await expect(first).toBeVisible()
    await tabTo(page, first.getByRole('link', { name: /Ver perfil/ }), 80)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/empresa/candidatos/${PROFILE_IDS.jose}`))

    await tabTo(page, page.getByRole('button', { name: 'Demonstrar interesse' }), 80)
    await page.keyboard.press('Enter')
    const form = page.getByTestId('interest-form')
    const vaga = form.getByLabel(/Para qual vaga/)
    await expect(vaga).toBeEnabled()
    await tabTo(page, vaga)
    await vaga.selectOption({ label: 'Atendente de balcão' }) // native <select>: the browser's own keyboard handling
    await tabTo(page, form.getByLabel(/Mensagem curta/))
    await page.keyboard.type('Podemos conversar?')
    await tabTo(page, form.getByRole('button', { name: 'Enviar interesse' }))
    await page.keyboard.press('Enter')
    await expect(page.getByText('Pronto! Seu interesse foi registrado.')).toBeVisible()
    expect(store.interests[0]).toMatchObject({ status: 'pending', message: 'Podemos conversar?', job: { id: JOB_IDS.atendente } })
  })

  test('editar e publicar roteiro só com teclado', async ({ page, api }) => {
    const admin = useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/roteiros')
    await tabTo(page, page.getByRole('button', { name: 'Criar rascunho a partir do publicado' }))
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/admin\/roteiros\/3$/)
    const tom = page.getByLabel('Tom de voz')
    await tabTo(page, tom)
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('acolhedor e paciente')
    await tabTo(page, page.getByRole('button', { name: 'Salvar rascunho' }), 200)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('region', { name: 'Ações do rascunho' })).toContainText('Rascunho salvo')
    expect(admin.scripts.find(s => s.id === 3)!.persona.tone).toBe('acolhedor e paciente')

    const publicar = page.getByRole('button', { name: 'Publicar', exact: true })
    await tabTo(page, publicar, 20)
    await page.keyboard.press('Enter')
    const confirm = page.getByRole('alertdialog', { name: 'Publicar este roteiro?' })
    await expect(confirm).toBeVisible()
    await expectFocusTrapped(page, confirm)
    await tabTo(page, confirm.getByRole('button', { name: 'Publicar agora' }), 6)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/admin\/roteiros\?publicado=3$/)
    expect(admin.scripts.find(s => s.id === 3)!.status).toBe('published')
  })

  test('ações manuais da IA só com teclado, com confirmação', async ({ page, api }) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    const acoes = page.getByRole('region', { name: 'Ações manuais' })
    const externo = acoes.getByRole('button', { name: 'Mandar tudo para o externo' })
    await tabTo(page, externo, 80)
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('alertdialog', { name: 'Mandar tudo para o reserva?' })
    await expect(dialog).toBeVisible()
    await expectFocusTrapped(page, dialog)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(externo).toBeFocused()
    expect(api.calls).not.toContain('POST /admin/ai/actions')

    await page.keyboard.press('Enter')
    await tabTo(page, dialog.getByRole('button', { name: 'Usar o externo' }), 6)
    await page.keyboard.press('Enter')
    await expect(acoes.getByRole('status')).toContainText('Pronto: tudo vai para o provedor externo.')
    expect(api.lastBody('POST /admin/ai/actions')).toEqual({ acao: 'forcar_externo', confirmar: true })
  })
})
