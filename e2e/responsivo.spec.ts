/**
 * Fumaça de responsividade (Titan CS-1080): abre cada tela de src/App.tsx e de
 * src/pages/admin/AdminApp.tsx e confere que não há rolagem horizontal
 * (document.scrollingElement.scrollWidth <= innerWidth).
 * Roda nos projetos desktop, mobile (iPhone 13, 390 px) e tablet (768 px; o projeto
 * "tablet" do playwright.config.ts roda só este arquivo). Sem capturas.
 * Tabela de estados de cada tela: docs/estados-das-telas.md.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { adminUser, useAdminPanel } from './fixtures/adminData'
import { useAdminMetrics } from './fixtures/adminMetricsData'
import { useAprender } from './fixtures/aprenderData'
import { JOB_IDS } from './fixtures/data'
import { PROFILE_IDS, useCandidateSearchLikeBackend } from './fixtures/empresaCandidatosData'
import { useInterview } from './fixtures/entrevistaData'
import { useAiResume } from './fixtures/iaCurriculoData'
import { usePreparo } from './fixtures/preparoData'
import { useCandidatesLikeBackend } from './fixtures/recrutadorData'
import { expect, test } from './fixtures/test'

test.describe.configure({ timeout: 180_000 })
test.use({ actionTimeout: 15_000 })

/** Espera a tela assentar: um título visível e nenhum "Carregando" na tela. */
async function settle(page: Page) {
  await expect(page.getByRole('heading').first()).toBeVisible()
  await expect(page.getByText(/^Carregando/).filter({ visible: true })).toHaveCount(0)
}

async function noHorizontalScroll(page: Page, path: string) {
  const { scrollWidth, innerWidth, wide } = await page.evaluate(() => {
    const root = document.scrollingElement ?? document.documentElement
    // O que passa da largura da tela, para a mensagem de erro dizer o que quebrou.
    // (só os que não estão dentro de uma caixa que corta ou rola o conteúdo)
    const clipped = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p)
        if (s.overflowX !== 'visible' || s.clip !== 'auto' || s.clipPath !== 'none') return true
      }
      return false
    }
    const wide = Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter(el => el.getBoundingClientRect().right > window.innerWidth + 1 && !clipped(el))
      .slice(0, 3)
      .map(el => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 3).join('.')}`)
    return { scrollWidth: root.scrollWidth, innerWidth: window.innerWidth, wide }
  })
  expect(scrollWidth, `${path}: rolagem horizontal (${wide.join(', ')})`).toBeLessThanOrEqual(innerWidth)
}

async function visitAll(page: Page, paths: string[]) {
  for (const path of paths) {
    await test.step(path, async () => {
      await page.goto(path)
      await settle(page)
      await noHorizontalScroll(page, path)
    })
  }
}

test.describe('Responsividade: sem rolagem horizontal em nenhuma tela', () => {
  test('telas públicas', async ({ page }) => {
    await visitAll(page, [
      '/',
      '/entrar',
      '/cadastro',
      '/confira-seu-email?email=maria%40exemplo.com.br',
      '/privacidade',
      '/termos',
      '/ajuda',
      '/guia-linguagem',
      '/empresas',
      '/empresas/cadastro'
    ])
  })

  test('telas do candidato', async ({ page, api }) => {
    useAprender(api)
    useAiResume(api, { consent: true })
    usePreparo(api)
    useInterview(api)
    useCandidateSearchLikeBackend(api)
    await loginAs(page, 'candidate')
    await visitAll(page, [
      '/vagas',
      '/meu-perfil',
      '/minhas-candidaturas',
      '/melhorar-curriculo',
      '/aprender',
      '/interesses',
      `/vagas/${JOB_IDS.auxiliar}/preparar`,
      '/comecar/metodo',
      '/comecar/curriculo',
      '/comecar/passo/1',
      '/comecar/revisao',
      '/comecar/confirmado',
      '/comecar/entrevista'
    ])
  })

  test('telas da empresa', async ({ page, api }) => {
    useCandidatesLikeBackend(api)
    useCandidateSearchLikeBackend(api)
    await loginAs(page, 'company')
    await visitAll(page, [
      '/empresa/painel',
      '/minhas-vagas',
      '/minha-empresa',
      '/vagas/nova',
      `/vagas/editar/${JOB_IDS.atendente}`,
      `/vagas/${JOB_IDS.atendente}/candidatos`,
      '/empresa/buscar',
      `/empresa/candidatos/${PROFILE_IDS.jose}`,
      '/empresa/vagas',
      `/empresa/vagas/${JOB_IDS.atendente}/candidatos`
    ])
  })

  test('painel administrativo', async ({ page, api }) => {
    useAdminPanel(api)
    useAdminMetrics(api)
    await loginAs(page, adminUser)
    await visitAll(page, [
      '/admin/roteiros',
      '/admin/roteiros/1',
      '/admin/ia',
      '/admin/entrevistas',
      '/admin/entrevistas/300',
      '/admin/metricas'
    ])
  })
})
