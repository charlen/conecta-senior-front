/**
 * Group "Painel administrativo: qualidade da IA" (Titan CS-0980, CS-1060, CS-1014): últimos
 * relatórios de avaliação por suíte (nota geral, tempo de resposta, critérios), comparação
 * Ollama × externo, e estados de vazio e erro. Só leitura.
 * Prints q01–q02 (see fixtures/shots.ts). Data/handlers: fixtures/adminEvalsData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { useAdminEvals } from './fixtures/adminEvalsData'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

async function open(page: Page) {
  await loginAs(page, adminUser)
  await page.goto('/admin/roteiros')
  await page.getByRole('navigation', { name: 'Menu do painel' }).filter({ visible: true }).getByRole('link', { name: 'Qualidade da IA' }).click()
  await expect(page).toHaveURL(/\/admin\/qualidade$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Qualidade da IA' })).toBeVisible()
}

test.describe('Painel administrativo: qualidade da IA', () => {
  test('mostra a nota de cada suíte, os critérios e a comparação', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminEvals(api)
    await open(page)
    const entrevista = page.getByRole('region', { name: 'Entrevista (roteiro)' })
    await expect(entrevista).toContainText('Mais recente: llama3.1:latest (IA da casa)')
    await expect(entrevista).toContainText('84%')
    await expect(entrevista.getByRole('row', { name: /comparação/ })).toContainText('84% × 93%')

    const vaga = page.getByRole('region', { name: 'Currículo por vaga e carta' })
    await expect(vaga).toContainText('1 resposta(s) passaram de 20 s e iriam para o reserva.')

    const row = entrevista.getByRole('row', { name: /comparação/ })
    await row.getByRole('button', { name: 'Ver critérios' }).click()
    await expect(entrevista.getByText('Os dois concordaram 44% das vezes')).toBeVisible()
    const crit = entrevista.getByRole('row').filter({ has: page.getByRole('button', { name: 'Fechar' }) })
    await expect(crit.getByRole('button', { name: 'Fechar' })).toHaveAttribute('aria-expanded', 'true')
    await expect(entrevista.getByRole('list').first()).toContainText('Acerta se a resposta basta')
    await shot(page, info, 'q01-admin-qualidade-ia', 'Painel admin: qualidade da IA', {
      change: 'Tela nova: mostra as notas dos testes automáticos da IA por suíte (sugestões, entrevista, currículo por vaga), com tempo de resposta, critérios e a comparação entre a IA da casa e o provedor externo.'
    })
  })

  test('mostra vazio e erro com tentar de novo', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminEvals(api, { empty: true })
    await open(page)
    await expect(page.getByText('Ainda não há relatórios.')).toBeVisible()

    useAdminEvals(api, { fail: true })
    await page.reload()
    await expect(page.getByRole('alert')).toContainText('Não foi possível carregar os relatórios')
    await shot(page, info, 'q02-admin-qualidade-ia-erro', 'Painel admin: qualidade da IA com erro ao carregar', {
      change: 'Tela nova: se os relatórios não carregam, aparece o aviso e o botão "Tentar de novo".'
    })
    useAdminEvals(api)
    await page.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(page.getByRole('region', { name: 'Sugestões do currículo' })).toContainText('98%')
  })
})
