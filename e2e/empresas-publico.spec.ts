/**
 * Group "lacunas-jornadas" (CS-1081): página pública /empresas para recrutadores, cadastro
 * que já começa como empresa (/empresas/cadastro) e os caminhos /empresa/vagas e
 * /empresa/vagas/:id/candidatos. Prints k01–k99 (see fixtures/shots.ts).
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { fillPassword } from './fixtures/forms'
import { JOB_IDS, VALID_CODE } from './fixtures/data'
import { useCandidatesLikeBackend } from './fixtures/recrutadorData'
import { shot } from './fixtures/shots'
import { expect as baseExpect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
const expect = baseExpect.configure({ timeout: 15_000 })

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })

test.describe('Para empresas (/empresas)', () => {
  test('página pública explica o produto e chama para o cadastro', async ({ page }, info) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Sou empresa e quero contratar' }).click()
    await expect(page).toHaveURL(/\/empresas$/)
    await expect(heading(page, 'Contrate a experiência de quem já fez muito')).toBeVisible()
    await expect(page).toHaveTitle('Para empresas | Conecta Sênior')
    await expect(page.getByRole('heading', { level: 2, name: 'Como funciona' })).toBeVisible()
    await expect(page.getByRole('list').filter({ hasText: 'Cadastre a empresa' }).getByRole('listitem')).toHaveCount(3)
    await expect(page.getByRole('link', { name: 'Cadastrar minha empresa' })).toHaveCount(2)
    await expect(page.getByRole('link', { name: 'Já tenho conta: entrar' })).toHaveAttribute('href', '/entrar')
    await shot(page, info, 'k02-empresas-publica', 'Para empresas: página pública para recrutadores', {
      fullPage: true,
      change: 'Nova página /empresas: explica como funciona para quem contrata e chama para o cadastro da empresa.'
    })
  })

  test('cadastro começa como empresa, confirma pelo código e cai no painel', async ({ page, api }, info) => {
    await page.goto('/empresas')
    await page.getByRole('link', { name: 'Cadastrar minha empresa' }).first().click()
    await expect(page).toHaveURL(/\/empresas\/cadastro$/)
    await expect(heading(page, 'Qual é o e-mail da empresa?')).toBeVisible()
    await expect(page.getByText('Passo 2 de 4', { exact: true })).toBeVisible()
    await shot(page, info, 'k03-empresas-cadastro-email', 'Cadastro pela página para empresas: já começa no e-mail da empresa', {
      change: 'Novo caminho /empresas/cadastro: pula a escolha do tipo de conta e já pede o e-mail da empresa.'
    })

    await page.getByLabel('E-mail').fill('contato@mercadinhoesperanca.example.com')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await fillPassword(page, 'Senha', 'esperanca-2026')
    await fillPassword(page, 'Digite a senha de novo', 'esperanca-2026')
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await page.getByLabel('Código de 6 números').fill(VALID_CODE)
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click()
    await expect(page).toHaveURL(/\/empresa\/painel$/)
    expect(api.lastBody('POST /users/register')).toMatchObject({ role: 'company' })
  })

  test('Voltar no e-mail mostra a escolha com "Quero contratar"', async ({ page }) => {
    await page.goto('/empresas/cadastro')
    await page.getByRole('navigation', { name: 'Navegação da etapa' }).getByRole('button', { name: 'Voltar' }).click()
    await expect(heading(page, 'Como você quer usar o Conecta Sênior?')).toBeVisible()
    await expect(page.getByRole('button', { name: /Quero contratar/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('empresa logada vai para o painel', async ({ page }) => {
    await loginAs(page, 'company')
    await page.goto('/empresas')
    await expect(page).toHaveURL(/\/empresa\/painel$/)
  })
})

test.describe('Caminhos /empresa/vagas', () => {
  test.beforeEach(async ({ page, api }) => {
    await loginAs(page, 'company')
    useCandidatesLikeBackend(api)
  })

  test('/empresa/vagas abre Minhas vagas e /empresa/vagas/:id/candidatos abre os candidatos', async ({ page }) => {
    await page.goto('/empresa/vagas')
    await expect(page.getByTestId('company-title')).toHaveText('Padaria Bom Dia')
    await page.goto(`/empresa/vagas/${JOB_IDS.atendente}/candidatos`)
    await expect(heading(page, 'Atendente de balcão')).toBeVisible()
    await expect(page.getByRole('region', { name: /Quem se candidatou/ })).toBeVisible()
    await expect(page.getByRole('region', { name: /Sugeridos pelo sistema/ })).toBeVisible()
  })
})

test('candidato não abre /empresa/vagas', async ({ page }) => {
  await loginAs(page, 'candidate')
  await page.goto('/empresa/vagas')
  await expect(page).toHaveURL(/\/vagas$/)
})
