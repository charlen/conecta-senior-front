/**
 * Group "candidato: ajuda e candidaturas": página /ajuda (CS-1075), Minhas candidaturas
 * (CS-1070) e aviso de vagas sugeridas atualizadas ao salvar o perfil (CS-1076).
 * Prints d01–d99 (see fixtures/shots.ts).
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { CANDIDATE_ID, FIXED_NOW, JOB_IDS, candidate, profileResponse } from './fixtures/data'
import type { MockApi } from './fixtures/mockApi'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'
import type { CandidateProfile } from '../src/types/candidate'

const h1 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const dialog = (page: Page) => page.getByRole('alertdialog')
const menu = (page: Page) => page.getByRole('navigation', { name: 'Menu' })
const card = (page: Page, title: string) => page.locator('article').filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) })
const DEFAULT_CONTACT = 'privacidade@zoryuz.com'

test.describe('Ajuda (/ajuda)', () => {
  test('pública: perguntas frequentes e contato', async ({ page }, info) => {
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Ajuda e informações legais' }).getByRole('link', { name: 'Ajuda' }).click()
    await expect(page).toHaveURL(/\/ajuda$/)
    await expect(h1(page, 'Ajuda')).toBeVisible()
    await expect(page).toHaveTitle('Ajuda | Conecta Sênior')
    for (const tema of ['Para quem procura trabalho', 'Para empresas', 'Privacidade e seus dados', 'Fale conosco']) {
      await expect(page.getByRole('heading', { level: 2, name: tema })).toBeVisible()
    }

    // Answers start closed; a tap opens one.
    const answer = page.getByText('Não. A IA só usa o que você escreveu, enviou ou falou.', { exact: false })
    await expect(answer).toBeHidden()
    await page.getByText('A inteligência artificial pode inventar coisas sobre mim?').click()
    await expect(answer).toBeVisible()
    await page.getByText('Como apago meus dados?').click()
    await expect(page.getByText(`escreva para ${DEFAULT_CONTACT} usando o e-mail da sua conta`, { exact: false })).toBeVisible()

    // Contact by e-mail only (no phone number is shown).
    await expect(page.getByText(`E-mail: ${DEFAULT_CONTACT}`)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Escrever um e-mail' })).toHaveAttribute('href', `mailto:${DEFAULT_CONTACT}?subject=Ajuda%20Conecta%20S%C3%AAnior`)
    await expect(page.getByText(/telefone:/i)).toHaveCount(0)
    // Opening the answers scrolled the page: the print starts at the top, so wait for the
    // floating "Voltar ao topo" to go away (it showed up over the title in some runs).
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(page.getByRole('button', { name: 'Voltar ao topo' })).toBeHidden()
    await shot(page, info, 'd01-ajuda', 'Ajuda: perguntas frequentes (duas abertas) e contato por e-mail', {
      change: 'Página nova /ajuda, pública: perguntas frequentes em linguagem simples para candidatos e empresas e contato por e-mail. Link "Ajuda" no rodapé e no menu do candidato.'
    })
  })

  test('logado: abre pelo menu e não redireciona', async ({ page }) => {
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    await menu(page).getByRole('link', { name: 'Ajuda' }).click()
    await expect(page).toHaveURL(/\/ajuda$/)
    await expect(h1(page, 'Ajuda')).toBeVisible()
  })
})

test.describe('Minhas candidaturas (/minhas-candidaturas)', () => {
  /** Contador (open, 3 days ago, from the seed) + auxiliar paused (2 days ago) + atendente closed (1 day ago). */
  function seedApplications(api: MockApi) {
    const day = (n: number) => new Date(FIXED_NOW.getTime() + n * 86_400_000).toISOString()
    const set = (id: string, status: string, appliedAt: string) => {
      const job = api.state.matchedJobs.find(j => j.id === id)!
      Object.assign(job, { applied: true, status, applied_at: appliedAt })
    }
    set(JOB_IDS.auxiliar, 'paused', day(-2))
    set(JOB_IDS.atendente, 'closed', day(-1))
  }

  test('lista com a situação de cada vaga e desistir com confirmação', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    seedApplications(api)
    await page.goto('/vagas')
    await menu(page).getByRole('link', { name: 'Minhas candidaturas' }).click()
    await expect(page).toHaveURL(/\/minhas-candidaturas$/)
    await expect(h1(page, 'Minhas candidaturas')).toBeVisible()
    await expect(menu(page).getByRole('link', { name: 'Minhas candidaturas' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByText('3 candidaturas, da mais recente para a mais antiga.')).toBeVisible()
    await expect(page.locator('article h2')).toHaveText(['Atendente de balcão', 'Auxiliar administrativo', 'Contador(a) consultor(a)'])

    await expect(card(page, 'Atendente de balcão')).toContainText('Vaga encerrada')
    await expect(card(page, 'Atendente de balcão')).toContainText('Esta vaga não recebe mais candidaturas.')
    await expect(card(page, 'Atendente de balcão')).toContainText('Você se candidatou em 30 de novembro de 2026.')
    await expect(card(page, 'Auxiliar administrativo')).toContainText('Vaga pausada')
    await expect(card(page, 'Auxiliar administrativo')).toContainText('Sua candidatura continua valendo.')
    await expect(card(page, 'Contador(a) consultor(a)')).toContainText('Vaga aberta')
    await expect(card(page, 'Contador(a) consultor(a)')).toContainText('Escritório Contábil Horizonte')
    await expect(card(page, 'Contador(a) consultor(a)')).toContainText('Você se candidatou em 28 de novembro de 2026.')
    expect(api.calls).toContain('GET /applications/me')
    await shot(page, info, 'd02-minhas-candidaturas', 'Minhas candidaturas: vagas aberta, pausada e encerrada, com a data da candidatura', {
      change: 'Tela nova: lista as vagas em que a pessoa se candidatou, da mais recente para a mais antiga, com a situação da vaga em texto simples e a data. Cada candidatura tem o link “Ver/editar currículo e carta enviados”.'
    })

    await card(page, 'Auxiliar administrativo').getByRole('button', { name: 'Desistir da candidatura' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Desistir desta candidatura?' })).toBeVisible()
    await expect(dialog(page)).toContainText('A empresa deixará de ver você como candidato para "Auxiliar administrativo".')
    await expect(dialog(page).getByRole('button', { name: 'Não, manter' })).toBeFocused()
    expect(api.calls).not.toContain(`DELETE /jobs/${JOB_IDS.auxiliar}/apply`)
    await shot(page, info, 'd03-minhas-candidaturas-desistir', 'Minhas candidaturas: confirmação antes de desistir', {
      fullPage: false,
      change: 'Desistir pede confirmação; o foco começa em "Não, manter". Cada candidatura tem o link “Ver/editar currículo e carta enviados”.'
    })

    await dialog(page).getByRole('button', { name: 'Sim, desistir' }).click()
    await expect(page.getByText('Sua candidatura para "Auxiliar administrativo" foi cancelada.')).toBeVisible()
    await expect(page.locator('article h2')).toHaveText(['Atendente de balcão', 'Contador(a) consultor(a)'])
    await expect(page.getByText('2 candidaturas, da mais recente para a mais antiga.')).toBeVisible()
    expect(api.calls).toContain(`DELETE /jobs/${JOB_IDS.auxiliar}/apply`)
    await shot(page, info, 'd04-minhas-candidaturas-desistiu', 'Minhas candidaturas: candidatura cancelada e retirada da lista', {
      change: 'Depois de desistir, a vaga sai da lista e aparece a confirmação. Cada candidatura tem o link “Ver/editar currículo e carta enviados”.'
    })

    // "Não, manter" keeps it.
    await card(page, 'Contador(a) consultor(a)').getByRole('button', { name: 'Desistir da candidatura' }).click()
    await dialog(page).getByRole('button', { name: 'Não, manter' }).click()
    await expect(dialog(page)).toBeHidden()
    expect(api.calls).not.toContain(`DELETE /jobs/${JOB_IDS.contador}/apply`)
  })

  test('sem candidaturas', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    for (const j of api.state.matchedJobs) j.applied = false
    await page.goto('/minhas-candidaturas')
    await expect(page.getByRole('heading', { level: 2, name: 'Você ainda não se candidatou a nenhuma vaga' })).toBeVisible()
    await expect(page.locator('article')).toHaveCount(0)
    await shot(page, info, 'd05-minhas-candidaturas-vazio', 'Minhas candidaturas: ainda sem candidaturas', {
      change: 'Estado vazio com botão para ver as vagas sugeridas.'
    })
    await page.getByRole('button', { name: 'Ver vagas sugeridas' }).click()
    await expect(page).toHaveURL(/\/vagas$/)
  })

  test('erro ao carregar e tentar de novo', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    let fail = true
    api.on('GET /applications/me', () => (fail ? { status: 500, body: { error: 'db error' } } : undefined))
    await page.goto('/minhas-candidaturas')
    await expect(page.getByRole('alert')).toContainText('Não conseguimos carregar suas candidaturas agora. Tente novamente em instantes.')
    await shot(page, info, 'd06-minhas-candidaturas-erro', 'Minhas candidaturas: erro ao carregar (API fora do ar)', {
      change: 'Erro em linguagem simples com o botão "Tentar de novo".'
    })
    fail = false
    await page.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(page.locator('article h2')).toHaveText(['Contador(a) consultor(a)'])
  })

  test('empresa não acessa', async ({ page }) => {
    await loginAs(page, 'company')
    await page.goto('/minhas-candidaturas')
    await expect(page).toHaveURL(/\/empresa\/painel$/)
  })

  test('sem login vai para entrar e volta', async ({ page }) => {
    await page.goto('/minhas-candidaturas')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fminhas-candidaturas$/)
  })
})

test.describe('Salvar o perfil atualiza as vagas sugeridas', () => {
  async function savePhone(page: Page, phone: string) {
    await page.goto('/meu-perfil')
    await expect(h1(page, 'Meu perfil')).toBeVisible()
    await page.getByRole('button', { name: 'Alterar: Seus dados' }).click()
    await page.getByLabel('Telefone com DDD').fill(phone)
    await page.getByRole('button', { name: 'Salvar' }).click()
  }

  test('vagas recalculadas na hora, com link para as vagas', async ({ page }) => {
    await loginAs(page, 'candidate')
    await savePhone(page, '(11) 91111-2222')
    await expect(page.getByText('Pronto, alterações salvas.')).toBeVisible()
    await expect(page.getByText('Suas vagas sugeridas foram atualizadas com base no perfil novo.')).toBeVisible()
    await page.getByRole('link', { name: 'Ver vagas sugeridas' }).click()
    await expect(page).toHaveURL(/\/vagas$/)
  })

  test('recalculo pendente: avisa que atualiza em alguns minutos', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    api.on('PUT /profiles/me', ({ body }) => {
      const profile = body as CandidateProfile
      api.state.profiles[CANDIDATE_ID] = profile
      return { body: { ...profileResponse(candidate, profile, `profile-${CANDIDATE_ID}`), matching_updated: false } }
    })
    await savePhone(page, '(11) 93333-4444')
    await expect(page.getByText('Pronto, alterações salvas.')).toBeVisible()
    await expect(page.getByText('Suas vagas sugeridas serão atualizadas em alguns minutos.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver vagas sugeridas' })).toHaveAttribute('href', '/vagas')
    await shot(page, info, 'd07-perfil-salvo-vagas-pendentes', 'Meu perfil salvo: vagas sugeridas serão atualizadas em alguns minutos', {
      change: 'Quando o recálculo da compatibilidade não termina na hora, o aviso diz que as vagas sugeridas serão atualizadas em alguns minutos, com link para as vagas. Novo bloco “Baixar meu currículo” no fim do perfil, com o PDF acessível. Acessibilidade: “Não informado” passou a um cinza mais escuro, com contraste suficiente (antes 2,6:1).'
    })
  })
})
