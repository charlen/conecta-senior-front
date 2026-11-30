/**
 * Grupo "Estados de carregando, vazio e erro" (Titan CS-1080): telas que mostravam o erro
 * sem saída ganharam "Tentar de novo". Cada teste derruba a primeira leitura da API e
 * confere que tentar de novo traz a tela de volta.
 * Prints j01–j99 (see fixtures/shots.ts). Tabela de todas as telas: docs/estados-das-telas.md.
 */
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { useAdminMetrics } from './fixtures/adminMetricsData'
import type { MockApi, MockReply } from './fixtures/mockApi'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

/** The first `times` calls to `route` fail with 500; then the usual handler answers. */
function failFirst(api: MockApi, route: string, times = 1, reply: MockReply = { status: 500, body: { error: 'internal error' } }) {
  let left = times
  api.on(route, () => (left-- > 0 ? reply : undefined))
}

test.describe('Estados de carregando, vazio e erro', () => {
  test('vagas sugeridas: erro ao carregar com "Tentar de novo"', async ({ page, api }, info) => {
    failFirst(api, 'GET /match/me')
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    const alert = page.getByRole('alert').filter({ hasText: 'Não conseguimos carregar as vagas agora' })
    await expect(alert).toBeVisible()
    await expect(alert.getByRole('button', { name: 'Tentar de novo' })).toBeVisible()
    await shot(page, info, 'j01-vagas-erro-tentar-de-novo', 'Vagas sugeridas: erro ao carregar, com "Tentar de novo"', {
      change: 'Tela nova: quando as vagas não carregam, a mensagem fica em destaque com o botão "Tentar de novo", sem precisar recarregar a página. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.'
    })
    await alert.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(alert).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Atendente de balcão' }).first()).toBeVisible()
  })

  test('vagas sugeridas: busca sem resultado oferece ver todas', async ({ page }, info) => {
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    await expect(page.getByRole('heading', { name: 'Atendente de balcão' }).first()).toBeVisible()
    await page.getByPlaceholder('Cargo, empresa ou palavra-chave').fill('astronauta')
    await expect(page.getByText('Nenhuma vaga encontrada para essa busca.')).toBeVisible()
    await shot(page, info, 'j02-vagas-busca-vazia', 'Vagas sugeridas: busca sem resultado', {
      change: 'Tela nova: a busca sem resultado aparece num cartão com o botão "Ver todas as vagas", que limpa a busca. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.'
    })
    await page.getByRole('button', { name: 'Ver todas as vagas' }).click()
    await expect(page.getByPlaceholder('Cargo, empresa ou palavra-chave')).toHaveValue('')
    await expect(page.getByRole('heading', { name: 'Atendente de balcão' }).first()).toBeVisible()
  })

  test('meu perfil: erro ao carregar com "Tentar de novo"', async ({ page, api }, info) => {
    failFirst(api, 'GET /profiles/me')
    await loginAs(page, 'candidate')
    await page.goto('/meu-perfil')
    const alert = page.getByRole('alert').filter({ hasText: 'Não conseguimos carregar seu perfil' })
    await expect(alert).toBeVisible()
    await shot(page, info, 'j03-perfil-erro-tentar-de-novo', 'Meu perfil: erro ao carregar, com "Tentar de novo"', {
      change: 'Tela nova: se o perfil não carrega, aparece a mensagem com o botão "Tentar de novo" (antes a pessoa ficava sem saída).'
    })
    await alert.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Meu perfil' })).toBeVisible()
  })

  test('painel admin: métricas, roteiro e IA tentam de novo depois de um erro', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    failFirst(api, 'GET /admin/metrics/interview')
    failFirst(api, 'GET /admin/interview/scripts/:id')
    failFirst(api, 'GET /admin/ai/status')
    await loginAs(page, adminUser)

    await page.goto('/admin/metricas')
    const funil = page.getByRole('region', { name: 'Onde as pessoas param na entrevista' })
    await expect(funil.getByRole('alert')).toContainText('Não foi possível carregar o funil da entrevista')
    await shot(page, info, 'j04-admin-metricas-erro-tentar-de-novo', 'Painel admin: métricas com erro numa parte, com "Tentar de novo"', {
      element: funil,
      change: 'Tela nova: a parte das métricas que não carregou mostra o erro com o botão "Tentar de novo".'
    })
    await funil.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(funil.getByRole('alert')).toBeHidden()

    await page.goto('/admin/roteiros/1')
    const alert = page.getByRole('alert').filter({ hasText: 'Não foi possível abrir o roteiro' })
    await expect(alert).toBeVisible()
    await shot(page, info, 'j05-admin-roteiro-erro-tentar-de-novo', 'Painel admin: roteiro que não abriu, com "Tentar de novo"', {
      change: 'Tela nova: quando o roteiro não abre por falha da API, aparece o botão "Tentar de novo" (roteiro inexistente continua só com a mensagem).'
    })
    await alert.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(alert).toBeHidden()
    await expect(page.locator('h1').first()).toBeVisible()

    await page.goto('/admin/ia')
    const ia = page.getByRole('alert').filter({ hasText: 'Não foi possível ler o estado da IA' })
    await expect(ia).toBeVisible()
    await ia.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(ia).toBeHidden()
    await expect(page.getByTestId('ia-estado')).toBeVisible()
  })

  test('confirmar conta: link vencido explica e oferece saídas', async ({ page, api }, info) => {
    api.on('GET /users/confirm', () => ({ status: 400, body: { error: 'invalid or expired token' } }))
    await page.goto('/verificar?token=vencido')
    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Ele pode ter vencido ou já ter sido usado.')
    await expect(alert.getByRole('button', { name: 'Tentar de novo' })).toBeVisible()
    await shot(page, info, 'j06-verificar-link-vencido', 'Confirmar conta: link vencido', {
      change: 'Tela nova: o erro do link de confirmação agora está em português simples, com "Tentar de novo" e "Ir para Entrar".'
    })
    await alert.getByRole('button', { name: 'Ir para Entrar' }).click()
    await expect(page).toHaveURL(/\/entrar$/)
  })
})
