/**
 * "IA e voz": uso da IA por provedor (CS-1012), linha do tempo do breaker com aviso
 * (CS-1013) e a seção "Custo e alertas" (preço do externo e aviso por e-mail).
 * Prints a80–a82. Data/handlers: fixtures/adminIaData.ts (via useAdminPanel).
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

const uso = (page: Page) => page.getByRole('region', { name: 'Uso da IA' })
const linha = (page: Page) => page.getByRole('region', { name: 'Linha do tempo da IA' })
const custo = (page: Page) => page.getByRole('region', { name: 'Custo e alertas' })

async function setConfig(page: Page, label: string, value: string) {
  const row = custo(page).getByRole('listitem', { name: label })
  await row.getByRole('button', { name: `Alterar ${label}` }).click()
  await row.getByLabel(/Novo valor/).fill(value)
  await row.getByRole('button', { name: 'Salvar' }).click()
  await expect(custo(page).getByRole('status')).toContainText(`${label} agora é`)
}

test.describe('Painel admin: observabilidade da IA', () => {
  test('uso por provedor e por tipo de uso, com custo depois de configurar o preço', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')

    // Padrão: últimos 7 dias, por provedor, sem preço configurado
    await expect(uso(page).getByRole('button', { name: 'Últimos 7 dias' })).toHaveAttribute('aria-pressed', 'true')
    const cards = uso(page).getByTestId('ia-uso-cartoes')
    await expect(cards).toContainText('Chamadas')
    await expect(cards).toContainText('240')
    await expect(uso(page).getByTestId('ia-uso-sem-preco')).toContainText('Custo do externo: não configurado')
    const table = uso(page).getByRole('table', { name: 'Uso da IA por provedor' })
    await expect(table.getByRole('rowheader')).toHaveText(['Provedor externo', 'IA da casa (Ollama)'])
    expect(api.calls).toContain('GET /admin/ai/usage')

    // Por tipo de uso
    await uso(page).getByRole('button', { name: 'Por tipo de uso' }).click()
    const byOp = uso(page).getByRole('table', { name: 'Uso da IA por tipo de uso' })
    await expect(byOp.getByRole('rowheader', { name: 'Carta de apresentação' })).toBeVisible()
    await expect(byOp.getByRole('rowheader', { name: 'Compatibilidade com vagas' })).toBeVisible()

    // Configura o preço do externo: o uso relê e passa a estimar o custo
    await setConfig(page, 'Preço do externo: entrada', '2,5')
    await setConfig(page, 'Preço do externo: saída', '10')
    await uso(page).getByRole('button', { name: 'Por provedor' }).click()
    await expect(cards).toContainText('Custo estimado do externo')
    await expect(cards).toContainText('US$')
    await expect(uso(page).getByTestId('ia-uso-sem-preco')).toHaveCount(0)
    await expect(uso(page).getByRole('columnheader', { name: 'Custo estimado (externo)' })).toBeVisible()
    await shot(page, info, 'a80-admin-ia-uso', 'Painel admin: uso da IA por provedor (chamadas, erros, tempo típico e nos piores casos, tokens e custo estimado do externo)', {
      element: uso(page),
      change: 'Tela nova: cartões e tabela com chamadas, erros, tempo de resposta (p50/p95) e tokens por provedor, tipo de uso ou dia; com o preço do externo configurado, mostra o custo estimado.'
    })

    // Sem chamadas no período
    api.on('GET /admin/ai/usage', () => ({ body: { de: '2026-12-01', ate: '2026-12-01', agrupar: 'provedor', totais: { chamadas: 0 }, grupos: [], preco: { configurado: false } } }))
    await uso(page).getByRole('button', { name: 'Hoje' }).click()
    await expect(uso(page)).toContainText('Nenhuma chamada à IA neste período.')
  })

  test('uso: erro do servidor com "Tentar de novo"', async ({ page, api }) => {
    const admin = useAdminPanel(api)
    admin.ai.usageError = true
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')
    await expect(uso(page).getByRole('alert')).toContainText('Não foi possível calcular o uso da IA agora.')
    admin.ai.usageError = false
    await uso(page).getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(uso(page).getByTestId('ia-uso-cartoes')).toBeVisible()
  })

  test('linha do tempo do breaker e aviso por e-mail ligado em "Custo e alertas"', async ({ page, api }, info) => {
    useAdminPanel(api)
    await loginAs(page, adminUser)
    await page.goto('/admin/ia')

    const items = linha(page).getByRole('list', { name: 'Trocas de provedor' }).getByRole('listitem')
    await expect(items).toHaveCount(4)
    await expect(items.first()).toContainText('Teste com os dois')
    await expect(items.nth(1)).toContainText('Foi para o reserva')
    await expect(items.nth(1)).toContainText('O Ollama falhou 3 vezes seguidas')
    await expect(items.nth(1)).toContainText('Aviso enviado por e-mail.')
    await expect(items.nth(2)).toContainText('Feito por beth@conectasenior.example.com')
    await expect(items.nth(2)).toContainText('já tinha sido avisado há menos de 15 minutos')
    await expect(linha(page).getByTestId('ia-alertas-resumo')).toContainText('Aviso por e-mail desligado')

    // Ligar o aviso por e-mail (0/1, validado)
    const row = custo(page).getByRole('listitem', { name: 'Avisar por e-mail quando a IA trocar de provedor' })
    await expect(row).toContainText('Padrão do sistema')
    await row.getByRole('button', { name: 'Alterar Avisar por e-mail quando a IA trocar de provedor' }).click()
    await row.getByLabel(/Novo valor/).fill('2')
    await row.getByRole('button', { name: 'Salvar' }).click()
    await expect(row.getByRole('alert')).toHaveText('Use um valor entre 0 e 1.')
    await row.getByLabel(/Novo valor/).fill('1')
    await row.getByRole('button', { name: 'Salvar' }).click()
    await expect(custo(page).getByRole('status')).toContainText('agora é 1')
    expect(api.lastBody('PUT /admin/ai/config/:chave')).toEqual({ valor: '1' })
    await expect(linha(page).getByTestId('ia-alertas-resumo')).toContainText('Aviso por e-mail ligado para 2 administradores')
    await shot(page, info, 'a81-admin-ia-linha-do-tempo', 'Painel admin: linha do tempo da IA (quando foi para o reserva, testou os dois e voltou, com o motivo e o aviso enviado)', {
      element: linha(page),
      change: 'Tela nova: cada troca de provedor aparece com data, motivo, quem fez (quando manual) e se o aviso por e-mail ou webhook saiu; o topo resume como os avisos estão configurados.'
    })
    await shot(page, info, 'a82-admin-ia-custo-alertas', 'Painel admin: custo e alertas (preço do provedor externo e aviso por e-mail)', {
      element: custo(page),
      change: 'Tela nova: preço do provedor externo por 1 milhão de tokens (0 = não configurado) para estimar o custo e a chave para ligar o aviso por e-mail, com a mesma validação e histórico das outras configurações.'
    })
  })
})
