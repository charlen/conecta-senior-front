/**
 * Group "empresa-candidatos" (CS-1073/1074): busca de candidatos por similaridade, perfil do
 * candidato para a empresa com privacidade do contato, "Demonstrar interesse" e a resposta
 * do candidato em /interesses. Prints c01–c99 (see fixtures/shots.ts).
 * Data and handlers: fixtures/empresaCandidatosData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { JOB_IDS } from './fixtures/data'
import { PROFILE_IDS, SEARCH_TEXT, seedReceived, useCandidateSearchLikeBackend } from './fixtures/empresaCandidatosData'
import { useCandidatesLikeBackend } from './fixtures/recrutadorData'
import { shot as baseShot } from './fixtures/shots'
import { expect as baseExpect, test } from './fixtures/test'
import type { TestInfo } from '@playwright/test'

test.describe.configure({ timeout: 120_000 })
const expect = baseExpect.configure({ timeout: 15_000 })

async function shot(page: Page, info: TestInfo, name: string, title: string, change: string, opts: { fullPage?: boolean } = {}) {
  await page.mouse.move(0, 0)
  await baseShot(page, info, name, title, { ...opts, change })
}

const results = (page: Page) => page.getByTestId('search-result')

test.describe('Empresa: buscar candidatos (/empresa/buscar)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'company')
  })

  test('busca com texto, filtros e percentual mínimo; sem contato nos resultados', async ({ page, api }, info) => {
    useCandidateSearchLikeBackend(api)
    await page.goto('/minhas-vagas')
    await page.getByRole('link', { name: /^Buscar/ }).filter({ visible: true }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'Buscar candidatos' })).toBeVisible()
    await expect(page.getByTestId('search-initial')).toBeVisible()
    await shot(page, info, 'c01-buscar-inicio', 'Buscar candidatos: descrever quem procura, filtros e compatibilidade mínima',
      'Nova tela da empresa: busca livre por similaridade com filtros de cidade, estado, modalidade e área e controle de compatibilidade mínima.')

    // texto curto
    await page.getByLabel(/Quem você procura/).fill('ab')
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expect(page.locator('#busca-texto-error')).toHaveText('Descreva quem você procura com pelo menos 3 letras.')

    await page.getByLabel(/Quem você procura/).fill(SEARCH_TEXT)
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expect(results(page)).toHaveCount(3)
    await expect(results(page).first()).toContainText('José Carlos Almeida')
    await expect(results(page).first()).toContainText('86%')
    await expect(page.getByTestId('search-count')).toHaveText('3 pessoas encontradas, da mais compatível para a menos')
    await expect(page.locator('main')).not.toContainText('@example.com')
    await expect(page.locator('main')).not.toContainText('91234')

    await page.getByLabel('Estado').selectOption('SP')
    await page.getByRole('button', { name: '70% ou mais' }).click()
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expect(results(page)).toHaveCount(2)
    expect(api.calls).toContain('GET /companies/me/candidates/search')
    await expect(page).toHaveURL(/uf=SP/)
    await expect(page).toHaveURL(/min=70/)
    await shot(page, info, 'c02-buscar-resultados', 'Buscar candidatos: resultados com compatibilidade em % e link para o perfil',
      'Resultados ordenados do mais compatível para o menos, com “Ver perfil”; sem e-mail, telefone ou foto.')
  })

  test('nenhum resultado com filtros e busca indisponível', async ({ page, api }, info) => {
    useCandidateSearchLikeBackend(api)
    await page.goto('/empresa/buscar?q=caixa&area=enfermagem&min=80')
    await expect(page.getByTestId('search-empty')).toBeVisible()
    await shot(page, info, 'c03-buscar-vazio', 'Buscar candidatos: nenhuma pessoa com esses critérios',
      'Estado vazio da busca, com dica para descrever de outro jeito e botão “Limpar filtros”.')
    await page.getByRole('button', { name: 'Limpar filtros' }).first().click()
    await expect(results(page)).toHaveCount(3)

    api.on('GET /companies/me/candidates/search', () => ({ status: 503, body: { error: 'embedding_unavailable', message: 'A busca está indisponível agora. Tente novamente em alguns minutos.' } }))
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('A busca está indisponível agora.')
    await shot(page, info, 'c04-buscar-indisponivel', 'Buscar candidatos: serviço de comparação fora do ar',
      'Erro quando o serviço de embeddings não responde, com “Tentar novamente”.')
  })
})

test.describe('Empresa: perfil do candidato e Demonstrar interesse', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'company')
  })

  test('contato protegido, demonstrar interesse com vaga e mensagem, contato após aceite', async ({ page, api }, info) => {
    const store = useCandidateSearchLikeBackend(api)
    await page.goto('/empresa/buscar?q=atendimento')
    await results(page).first().getByRole('link', { name: /Ver perfil/ }).click()
    await expect(page).toHaveURL(new RegExp(`/empresa/candidatos/${PROFILE_IDS.jose}`))
    await expect(page.getByRole('heading', { level: 1, name: 'José Carlos Almeida' })).toBeVisible()
    await expect(page.getByTestId('contact-protected')).toBeVisible()
    await expect(page.locator('main')).not.toContainText('91234')
    await expect(page.getByRole('link', { name: '← Voltar para a busca' })).toHaveAttribute('href', '/empresa/buscar?q=atendimento')
    await shot(page, info, 'c05-perfil-contato-protegido', 'Perfil do candidato: contato protegido até a pessoa aceitar',
      'Nova tela da empresa com o perfil completo (resumo, experiências, formação, habilidades, preferências); e-mail, telefone e foto ficam ocultos.')

    await page.getByRole('button', { name: 'Demonstrar interesse' }).click()
    const form = page.getByTestId('interest-form')
    await expect(form.getByLabel(/Para qual vaga/)).toBeEnabled()
    await form.getByLabel(/Para qual vaga/).selectOption({ label: 'Atendente de balcão' })
    await form.getByLabel(/Mensagem curta/).fill('Gostamos da sua experiência com caixa. Podemos conversar?')
    await expect(form).toContainText('57 de 500 caracteres')
    await shot(page, info, 'c06-perfil-demonstrar-interesse', 'Perfil do candidato: demonstrar interesse com vaga e mensagem curta',
      'Formulário de interesse com vaga opcional da empresa e mensagem de até 500 caracteres.')

    await form.getByRole('button', { name: 'Enviar interesse' }).click()
    await expect(page.getByText('Pronto! Seu interesse foi registrado.')).toBeVisible()
    await expect(page.getByText('Interesse enviado para a vaga “Atendente de balcão”')).toBeVisible()
    expect(api.lastBody('POST /companies/me/candidates/:id/interest')).toEqual({ job_id: JOB_IDS.atendente, message: 'Gostamos da sua experiência com caixa. Podemos conversar?' })
    expect(store.interests[0]).toMatchObject({ status: 'pending', message: 'Gostamos da sua experiência com caixa. Podemos conversar?', job: { id: JOB_IDS.atendente } })
    await expect(page.getByRole('button', { name: 'Demonstrar interesse' })).toHaveCount(0)
    await shot(page, info, 'c07-perfil-interesse-enviado', 'Perfil do candidato: interesse enviado, aguardando resposta',
      'Depois de enviar, a tela mostra a data, a vaga e a mensagem, e o botão some.')

    // candidato aceitou (simulado): contato liberado
    store.interests[0].status = 'accepted'
    store.interests[0].responded_at = '2026-12-01T12:00:00.000Z'
    await page.reload()
    await expect(page.getByTestId('contact-block')).toBeVisible()
    await expect(page.getByRole('link', { name: /Ligar .* para José Carlos Almeida/ })).toBeVisible()
    await expect(page.getByText('jose.almeida@example.com')).toBeVisible()
    await shot(page, info, 'c08-perfil-contato-liberado', 'Perfil do candidato: a pessoa aceitou e o contato foi liberado',
      'Com o aceite, aparecem WhatsApp, telefone e e-mail do candidato.')
  })

  test('a partir dos candidatos da vaga: compatibilidade com a vaga e voltar', async ({ page, api }, info) => {
    useCandidatesLikeBackend(api)
    useCandidateSearchLikeBackend(api)
    await page.goto(`/vagas/${JOB_IDS.atendente}/candidatos`)
    const card = page.getByTestId('candidate-card').filter({ hasText: 'José Carlos Almeida' })
    await card.getByRole('link', { name: /Ver perfil completo/ }).click()
    await expect(page).toHaveURL(new RegExp(`/empresa/candidatos/${PROFILE_IDS.joseJob}\\?vaga=${JOB_IDS.atendente}`))
    await expect(page.getByLabel('88% compatível com a vaga Atendente de balcão')).toBeVisible()
    await expect(page.getByText(/Candidatou-se a “Atendente de balcão”/)).toBeVisible()
    await expect(page.getByTestId('contact-block')).toBeVisible()
    await expect(page.getByRole('link', { name: '← Candidatos da vaga' })).toHaveAttribute('href', `/vagas/${JOB_IDS.atendente}/candidatos`)
    await shot(page, info, 'c09-perfil-pela-vaga', 'Perfil do candidato aberto pelos candidatos da vaga',
      'Mostra a compatibilidade com a vaga e, como a pessoa se candidatou, o contato já aparece.')
  })

  test('perfil não encontrado', async ({ page, api }, info) => {
    useCandidateSearchLikeBackend(api)
    await page.goto(`/empresa/candidatos/${PROFILE_IDS.missing}`)
    await expect(page.getByRole('alert')).toContainText('Perfil não encontrado')
    await shot(page, info, 'c10-perfil-nao-encontrado', 'Perfil do candidato: não encontrado', 'Erro para um perfil que não existe, com “Buscar candidatos”.')
  })

})

test.describe('Candidato: interesses recebidos (/interesses)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'candidate')
  })

  test('aviso no início, aceitar com confirmação e mudar de ideia', async ({ page, api }, info) => {
    const store = useCandidateSearchLikeBackend(api)
    seedReceived(store)
    await page.goto('/vagas')
    const notice = page.getByTestId('interests-notice')
    await expect(notice).toContainText('1 empresa quer conversar com você')
    await shot(page, info, 'c11-inicio-aviso-interesses', 'Vagas sugeridas: aviso de empresa interessada',
      'Aviso no início quando há interesse aguardando resposta, com “Ver interesses”; o menu ganhou “Interesses recebidos”. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.')

    await notice.getByRole('link', { name: 'Ver interesses' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Empresas interessadas em você' })).toBeVisible()
    const cards = page.getByTestId('interest-card')
    await expect(cards).toHaveCount(2)
    await expect(cards.first()).toContainText('Padaria Bom Dia')
    await expect(cards.first()).toContainText('Auxiliar administrativo')
    await expect(cards.first()).toContainText('Aguardando sua resposta')
    await expect(cards.nth(1)).toContainText('Você aceitou')
    await expect(page.getByRole('link', { name: 'Interesses recebidos' })).toHaveAttribute('aria-current', 'page')
    await shot(page, info, 'c12-interesses-lista', 'Interesses recebidos: pendente primeiro, com mensagem e vaga',
      'Nova tela do candidato com os interesses das empresas, a mensagem e os botões aceitar e recusar.')

    await cards.first().getByRole('button', { name: 'Aceitar e liberar meu contato' }).click()
    const dialog = page.getByRole('alertdialog')
    await expect(dialog).toContainText('Padaria Bom Dia vai ver seu nome, e-mail, telefone e foto')
    await shot(page, info, 'c13-interesses-confirmar-aceite', 'Interesses recebidos: confirmação antes de liberar o contato',
      'Antes de aceitar, o candidato confirma que a empresa verá e-mail, telefone e foto.', { fullPage: false })
    await dialog.getByRole('button', { name: 'Sim, liberar meu contato' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Pronto! Padaria Bom Dia agora pode ver seu contato' })).toBeVisible()
    await expect(cards.first()).toContainText('Você aceitou')
    expect(api.lastBody('POST /profiles/me/interests/:id/decision')).toEqual({ decision: 'accept' })
    expect(store.interests[0].status).toBe('accepted')
    await expect(page.getByTestId('pending-count')).toHaveCount(0)
    await shot(page, info, 'c14-interesses-aceito', 'Interesses recebidos: contato liberado para a empresa',
      'Depois do aceite, a resposta fica registrada com a data e dá para voltar atrás com “Não quero mais”.')

    await cards.first().getByRole('button', { name: 'Não quero mais' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Sim, recusar' }).click()
    await expect(cards.first()).toContainText('Você recusou')
    expect(store.interests[0].status).toBe('declined')
  })

  test('sem interesses e erro ao carregar', async ({ page, api }, info) => {
    useCandidateSearchLikeBackend(api)
    await page.goto('/interesses')
    await expect(page.getByTestId('interests-empty')).toBeVisible()
    await shot(page, info, 'c15-interesses-vazio', 'Interesses recebidos: nenhuma empresa ainda',
      'Estado vazio com convite para completar o perfil.')

    api.on('GET /profiles/me/interests', () => ({ status: 500, body: { error: 'db error' } }))
    await page.reload()
    await expect(page.getByRole('alert')).toContainText('Não conseguimos carregar os interesses agora.')
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible()
  })
})

test('papéis: candidato não acessa a busca; empresa não chama interesses do candidato', async ({ page, api }) => {
  await loginAs(page, 'candidate')
  useCandidateSearchLikeBackend(api)
  await page.goto('/empresa/buscar')
  await expect(page).toHaveURL(/\/vagas$/)
  await page.goto(`/empresa/candidatos/${PROFILE_IDS.jose}`)
  await expect(page).toHaveURL(/\/vagas$/)
  expect(api.calls.filter(c => c.includes('/companies/me/candidates'))).toEqual([])
})
