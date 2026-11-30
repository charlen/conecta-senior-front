/**
 * Group "Painel administrativo: métricas" (Titan CS-1057, CS-1058, CS-985): força do perfil
 * antes e depois da entrevista, funil da entrevista por pergunta e versão do roteiro, e
 * aceitação das sugestões da IA por tipo e origem, com filtro de período, tabela
 * alternativa aos gráficos e estados de vazio e erro.
 * Impacto (CS-984, CS-986, CS-1059): matching antes × depois e grupos com × sem melhorias,
 * com aviso de correlação e grupos pequenos escondidos.
 * Prints a60–a63b (see fixtures/shots.ts). Data/handlers: fixtures/adminMetricsData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { useAdminMetrics } from './fixtures/adminMetricsData'
import { shot } from './fixtures/shots'
import { expect, isMobile, test } from './fixtures/test'

test.describe.configure({ timeout: 120_000 })
test.use({ actionTimeout: 15_000 })

const section = (page: Page, name: string | RegExp) => page.getByRole('region', { name })
const forca = (page: Page) => section(page, 'A entrevista deixa o perfil mais forte?')
const funil = (page: Page) => section(page, 'Onde as pessoas param na entrevista')
const sugestoes = (page: Page) => section(page, 'O que as pessoas fazem com as sugestões da IA')
const impacto = (page: Page) => section(page, 'Impacto: quem melhora o perfil recebe mais retorno?')

async function open(page: Page) {
  await loginAs(page, adminUser)
  await page.goto('/admin/roteiros')
  await page.getByRole('navigation', { name: 'Menu do painel' }).filter({ visible: true }).getByRole('link', { name: /^Métricas/ }).click()
  await expect(page).toHaveURL(/\/admin\/metricas$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Métricas' })).toBeVisible()
}

test.describe('Painel administrativo: métricas', () => {
  test('mostra força do perfil, funil da entrevista e sugestões do período', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    await open(page)
    // menu sem "em breve" e com a página atual marcada
    const link = page.getByRole('navigation', { name: 'Menu do painel' }).filter({ visible: true }).getByRole('link', { name: /^Métricas/ })
    await expect(link).toHaveAccessibleName('Métricas')
    await expect(link).toHaveAttribute('aria-current', 'page')

    await expect(page.getByText('Mostrando de 02/11/2026 até 01/12/2026.')).toBeVisible()
    expect(api.calls).toContain('GET /admin/metrics/interview')
    await expect(forca(page).getByText('Nota média antes')).toBeVisible()
    await expect(forca(page)).toContainText('54,3')
    await expect(forca(page)).toContainText('+17,5')
    await expect(forca(page)).toContainText('24 de 29')
    await expect(forca(page)).toContainText('2 entrevista(s) terminada(s) antes desta medição')
    // tabela para leitor de tela sempre presente
    await expect(forca(page).getByRole('table', { name: /Nota média de cada parte/ })).toContainText('Resumo')
    await expect(forca(page).getByRole('row', { name: /Resumo/ })).toContainText('+33,8')

    // funil: versão mais recente
    await expect(funil(page).getByRole('heading', { level: 3 })).toHaveText('Roteiro padrão 60+ · versão 2')
    await expect(funil(page)).toContainText('40 começaram · 27 terminaram (67,5%) · 8 desistiram')
    const orgulho = funil(page).getByRole('table').getByRole('row', { name: /De qual trabalho/ })
    await expect(orgulho).toContainText('4 (10,5%)')
    await expect(orgulho).toContainText('3 min 32 s')

    // sugestões
    await expect(sugestoes(page)).toContainText('Ainda sem resposta')
    await expect(sugestoes(page).getByRole('table').getByRole('row', { name: /Cuidados com a idade/ })).toContainText('15 (78,9%)')
    await shot(page, info, 'a60-admin-metricas', 'Painel admin: métricas da entrevista e da IA', {
      change: 'Tela nova: Métricas saiu do "em breve" e mostra se a entrevista deixa o perfil mais forte, onde as pessoas param na entrevista e o que fazem com as sugestões da IA, com gráficos e tabela. No fim, a nova seção Impacto compara quem usou as melhorias com quem não usou.'
    })
  })

  test('troca a versão do roteiro, abre a tabela e filtra sugestões da entrevista', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    await open(page)
    await funil(page).getByLabel('Versão do roteiro').selectOption({ label: 'Roteiro padrão 60+ · versão 1 (8 entrevistas)' })
    await expect(funil(page)).toContainText('8 começaram · 4 terminaram (50%) · 4 desistiram')
    const ver = funil(page).getByRole('button', { name: /Ver em tabela/ })
    await ver.click()
    await expect(funil(page).getByRole('button', { name: /Esconder tabela/ })).toHaveAttribute('aria-expanded', 'true')
    await expect(funil(page).getByRole('table')).toBeVisible()
    await expect(funil(page).getByRole('table').getByRole('row', { name: /De qual trabalho/ })).toContainText('2 (28,6%)')

    await sugestoes(page).getByRole('radio', { name: 'Entrevista por voz' }).check()
    await expect(sugestoes(page).getByRole('heading', { level: 3 })).toHaveText('Por tipo de sugestão · Entrevista por voz')
    await expect(sugestoes(page).getByRole('table').getByRole('row')).toHaveCount(4)
    await expect(sugestoes(page).getByRole('table').getByRole('row', { name: /Habilidades/ })).toContainText('22 (88%)')
    await sugestoes(page).getByRole('button', { name: /Ver em tabela/ }).click()
    await shot(page, info, 'a61-admin-metricas-detalhes', 'Painel admin: métricas com outra versão do roteiro e sugestões da entrevista', {
      element: isMobile(info.project.name) ? sugestoes(page) : undefined,
      fullWidth: true,
      change: 'Tela nova: o funil mostra a versão escolhida do roteiro com a tabela aberta, e as sugestões aparecem filtradas pelas que vieram da entrevista por voz.'
    })
  })

  test('atalho de período, período sem dados e erro ao carregar', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    await open(page)
    await page.getByRole('button', { name: 'Últimos 7 dias' }).click()
    await expect(page.getByText('Mostrando de 25/11/2026 até 01/12/2026.')).toBeVisible()
    await expect.poll(() => api.calls.filter(c => c === 'GET /admin/metrics/suggestions').length).toBe(2)

    useAdminMetrics(api, { empty: true })
    api.on('GET /admin/metrics/suggestions', () => ({ status: 500, body: { error: 'internal_error', message: 'Não foi possível carregar as métricas agora. Tente de novo.' } }))
    await page.getByLabel('De', { exact: true }).fill('2026-01-01')
    await page.getByLabel('Até', { exact: true }).fill('2026-01-31')
    await page.getByRole('button', { name: 'Ver números' }).click()
    await expect(page.getByText('Mostrando de 01/01/2026 até 31/01/2026.')).toBeVisible()
    await expect(forca(page).getByText('Ainda não há dados neste período. Tente um período maior.')).toBeVisible()
    await expect(funil(page).getByText('Ainda não há dados neste período. Tente um período maior.')).toBeVisible()
    await expect(sugestoes(page).getByRole('alert')).toContainText('Não foi possível carregar as sugestões')
    await expect(impacto(page).getByText('Ainda não há dados neste período. Tente um período maior.')).toBeVisible()
    await shot(page, info, 'a62-admin-metricas-vazio-erro', 'Painel admin: métricas sem dados no período e com erro ao carregar', {
      change: 'Tela nova: quando o período não tem entrevistas a página avisa em linguagem simples, e um erro ao carregar aparece só na parte afetada. A seção Impacto também mostra o aviso de período sem dados.'
    })
  })

  test('impacto: matching antes e depois e grupos com e sem melhorias', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    await open(page)
    const sec = impacto(page)
    await expect(sec.getByText('Correlação, não causa', { exact: true })).toBeVisible()
    await expect(sec).toContainText('Grupos com menos de 5 pessoas não mostram números')
    expect(api.calls).toContain('GET /admin/metrics/impact')
    // matching antes × depois
    await expect(sec.getByText('Compatibilidade antes', { exact: true })).toBeVisible()
    await expect(sec).toContainText('61,4%')
    await expect(sec).toContainText('68,9%')
    await expect(sec).toContainText('+7,5')
    await expect(sec).toContainText('26 de 34')
    await expect(sec).toContainText('posição média 5,6ª antes e 3,9ª hoje')
    await expect(sec.getByRole('table', { name: /Compatibilidade média com as vagas abertas/ }).getByRole('row', { name: /Mesmas vagas/ })).toContainText('+6,5')
    // grupos: n de cada um e tabela alternativa ao gráfico
    await expect(sec).toContainText('Aceitou ou editou melhorias: 64 pessoas · Não aceitou melhorias: 182 pessoas')
    const tabela = sec.getByRole('table', { name: /Aceitou melhorias da IA no perfil/ })
    await expect(tabela.getByRole('row', { name: /Candidaturas enviadas/ })).toContainText('1,1 por pessoa · 59,4% com pelo menos 1')
    await expect(tabela.getByRole('row', { name: /Perfil aberto por empresas/ })).toContainText('2,2 por pessoa · 70,3% com pelo menos 1')
    await sec.getByRole('button', { name: /Ver em tabela.*aceitou melhorias/ }).click()
    await expect(tabela).toBeVisible()
    await expect(sec).toContainText('Terminou a entrevista: 29 pessoas')
    await expect(sec).toContainText('contados desde 30/11/2026')
    await shot(page, info, 'a63-admin-metricas-impacto', 'Painel admin: impacto das melhorias no matching e no retorno das empresas', {
      element: sec,
      fullWidth: true,
      change:
        'Seção nova: compara a compatibilidade com as vagas antes e depois da primeira melhoria e o retorno das empresas de quem usou as melhorias ou terminou a entrevista com o de quem não usou, com o tamanho de cada grupo e o aviso de que é correlação, não causa.'
    })
  })

  test('impacto: grupos pequenos ficam escondidos e erro só na seção', async ({ page, api }, info) => {
    useAdminPanel(api)
    useAdminMetrics(api, { impact: 'small' })
    await open(page)
    const sec = impacto(page)
    await expect(sec).toContainText('Só 3 pessoas para comparar. Os números aparecem a partir de 5 pessoas.')
    await expect(sec).toContainText('“Aceitou ou editou melhorias” tem 3 pessoas. A comparação aparece quando cada grupo tiver pelo menos 5 pessoas.')
    await expect(sec).toContainText('“Terminou a entrevista” tem 2 pessoas.')
    await expect(sec.getByRole('table')).toHaveCount(0)
    await expect(sec).toContainText('começaram a ser contados agora')
    await shot(page, info, 'a63b-admin-metricas-impacto-grupos-pequenos', 'Painel admin: impacto com grupos pequenos demais para mostrar', {
      element: sec,
      fullWidth: true,
      change: 'Seção nova: quando um grupo tem menos de 5 pessoas, os números ficam escondidos para proteger a privacidade e a tela diz quantas pessoas há em cada grupo.'
    })

    api.on('GET /admin/metrics/impact', () => ({ status: 500, body: { error: 'internal_error', message: 'Não foi possível carregar as métricas agora. Tente de novo.' } }))
    await page.getByRole('button', { name: 'Últimos 90 dias' }).click()
    await expect(sec.getByRole('alert')).toContainText('Não foi possível carregar o impacto')
    await expect(forca(page).getByText('Nota média antes')).toBeVisible()
  })
})
