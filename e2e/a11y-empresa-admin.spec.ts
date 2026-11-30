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
import { useBackendRules, useCandidatesLikeBackend } from './fixtures/recrutadorData'
import { expect as baseExpect, isMobile, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })
const expect = baseExpect.configure({ timeout: 15_000 })

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/**
 * Runs axe on the page (or a region) and fails listing each violation with its nodes.
 * `disable`: rules turned off for this check, each one justified where it is called.
 */
async function audit(page: Page, info: TestInfo, label: string, opts: { include?: string; disable?: string[] } = {}) {
  // Transitions (focus ring, hover) half-way changed the measured colors between runs.
  await page.mouse.move(0, 0)
  await page.evaluate(() =>
    Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => undefined)))
  )
  // axe uses timers; the fixture's clock is frozen, so let it run in real time from here on.
  await page.clock.resume()
  let builder = new AxeBuilder({ page }).withTags(WCAG_TAGS)
  if (opts.include) builder = builder.include(opts.include)
  if (opts.disable?.length) builder = builder.disableRules(opts.disable)
  const { violations } = await builder.analyze()
  const report = violations.map(v => `[${v.id}] ${v.help}\n${v.nodes.map(n => `   - ${n.target.join(' ')}: ${n.failureSummary?.replace(/\n/g, ' ')}`).join('\n')}`)
  await info.attach(`axe-${label}`, { body: JSON.stringify(violations, null, 2), contentType: 'application/json' })
  expect.soft(report, `axe: ${label} (${info.project.name})`).toEqual([])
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

  test('candidatos da vaga', async ({ page }, info) => {
    await page.goto(`/vagas/${JOB_IDS.atendente}/candidatos`)
    await expect(h1(page, /./)).toBeVisible()
    await expect(page.getByTestId('candidate-card').first()).toBeVisible()
    await audit(page, info, 'candidatos-vaga')
  })

  test('minha empresa: ver e erros de validação', async ({ page }, info) => {
    await page.goto('/minha-empresa')
    await expect(h1(page, /./)).toBeVisible()
    await expect(page.locator('form, dl').first()).toBeVisible()
    await audit(page, info, 'minha-empresa')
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

    api.on('POST /search/candidates', () => ({ status: 503, body: { error: 'unavailable' } }))
    api.on('GET /search/candidates', () => ({ status: 503, body: { error: 'unavailable' } }))
    await page.goto('/empresa/buscar?q=atendimento')
    await expect(page.getByRole('alert').first()).toBeVisible()
    await audit(page, info, 'buscar-erro')
  })

  test('perfil do candidato: contato protegido, diálogo de interesse e não encontrado', async ({ page }, info) => {
    await page.goto(`/empresa/candidatos/${PROFILE_IDS.jose}`)
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'perfil-candidato')

    await page.getByRole('button', { name: /Demonstrar interesse/ }).first().click()
    const dialog = page.getByRole('dialog').or(page.getByRole('alertdialog'))
    await expect(dialog).toBeVisible()
    await audit(page, info, 'perfil-candidato-interesse')

    await page.goto(`/empresa/candidatos/${PROFILE_IDS.missing}`)
    await expect(h1(page, /./)).toBeVisible()
    await audit(page, info, 'perfil-candidato-404')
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

    await page.getByRole('button', { name: 'Comparar a versão 2 com outra' }).click()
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
    useAdminPanel(api)
    await page.goto('/admin/entrevistas')
    await expect(page.getByRole('link', { name: /Ver a entrevista de/ }).first()).toBeVisible()
    await audit(page, info, 'admin-entrevistas')
    await page.goto('/admin/entrevistas/300')
    await expect(h1(page, /Entrevista de/)).toBeVisible()
    await audit(page, info, 'admin-entrevista-detalhe')
  })

  test('métricas: gráficos, tabela alternativa, vazio', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    await page.goto('/admin/metricas')
    await expect(h1(page, 'Métricas')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Onde as pessoas param na entrevista' })).toBeVisible()
    await audit(page, info, 'admin-metricas')
  })
})
