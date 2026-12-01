/**
 * Group "candidato": onboarding (manual, PDF, voice), Meu perfil (sections, photo,
 * password), Vagas (matching, empty, error, no matching), applications and logout.
 * Prints 30–59 (see fixtures/shots.ts). Group-only data/handlers: fixtures/candidatoData.ts.
 */
import type { Page, Request } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { CANDIDATE_ID, JOB_IDS, NEW_CANDIDATE_ID, PASSWORD, VALID_CODE, candidate, completeProfile, newCandidate } from './fixtures/data'
import { API } from './fixtures/mockApi'
import { fillPassword } from './fixtures/forms'
import { photoDataUrl, photoPng, resumeDraft, resumePdf, useProfileValidation, usePasswordChange, usePhotoStorage, useResumeUpload } from './fixtures/candidatoData'
import { useInterview } from './fixtures/entrevistaData'
import { shot } from './fixtures/shots'
import { expect, isMobile, test } from './fixtures/test'
import type { CandidateProfile } from '../src/types/candidate'

const h1 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name })
const h2 = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 2, name })
const dialog = (page: Page) => page.getByRole('alertdialog')
const wizardStep = (page: Page, n: number) => h2(page, `Passo ${n} de 7`)
const jobCard = (page: Page, title: string) => page.locator('article').filter({ has: page.getByRole('heading', { level: 3, name: title, exact: true }) })
const continuar = (page: Page) => page.getByRole('button', { name: 'Continuar' }).click()
const byId = (page: Page, id: string) => page.locator(`[id="${id}"]`)
/** "Neste perfil" index above the summary cards (ProfileIndex). */
const profileIndex = (page: Page) => page.getByRole('navigation', { name: 'Neste perfil' })
const INDEX_LABELS = ['Contato', 'Resumo', 'Experiências', 'Formação', 'Habilidades', 'Preferências']
/** Disclosure button in the title of a collapsible summary card. */
const cardToggle = (page: Page, title: string) => page.getByRole('button', { name: title, exact: true })
async function expectIndexComplete(page: Page) {
  for (const label of INDEX_LABELS) {
    const item = profileIndex(page).getByRole('listitem').filter({ has: page.getByRole('link', { name: label, exact: true }) })
    await expect(item).toContainText('Completo')
  }
}
/**
 * Fake microphone + MediaRecorder (no real audio in the container). `supported` is what
 * MediaRecorder.isTypeSupported answers: webm/opus like Chrome, or only mp4 like Safari/iOS.
 */
async function fakeMicrophone(page: Page, supported: string[]) {
  await page.addInitScript(types => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [] }) as unknown as MediaStream }
    })
    class FakeRecorder {
      static isTypeSupported = (t: string) => types.includes(t)
      mimeType: string
      ondataavailable: ((e: { data: Blob }) => void) | null = null
      onstop: (() => void) | null = null
      constructor(_stream: unknown, options?: { mimeType?: string }) {
        this.mimeType = options?.mimeType ?? ''
      }
      start() {}
      stop() {
        this.ondataavailable?.({ data: new Blob(['audio'], { type: this.mimeType }) })
        this.onstop?.()
      }
    }
    ;(window as unknown as { MediaRecorder: unknown }).MediaRecorder = FakeRecorder
  }, supported)
}
/** Multipart part `audio` with file name and the recorder's real type. WebKit hides fetch bodies with a Blob, so only Chrome checks it. */
function expectAudioPart(request: Request, project: string, filename: string, type: string) {
  if (isMobile(project)) return
  const body = request.postDataBuffer()?.toString('latin1') ?? ''
  expect(body).toContain(`Content-Disposition: form-data; name="audio"; filename="${filename}"`)
  expect(body).toContain(`Content-Type: ${type}`)
}
/** Opens a Dropdown (WAI-ARIA combobox) and picks the option whose label starts with `label`. */
async function choose(page: Page, comboId: string, label: string) {
  await byId(page, comboId).click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.getByRole('option', { name: new RegExp(`^${label.replace(/[()]/g, '\\$&')}`) }).click()
  await expect(page.getByRole('listbox')).toBeHidden()
  await expect(byId(page, comboId)).toContainText(label)
}
const storage = (page: Page, key: string) => page.evaluate(k => localStorage.getItem(k), key)
/**
 * The submit button is disabled while saving; WebKit sometimes keeps its focus ring after
 * it is re-enabled and sometimes not. Drop focus so the print is the same every run.
 */
const blurActive = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

// Long journeys with full-page prints: WebKit (mobile) under the full parallel run needs >30s.
test.describe.configure({ timeout: 90_000 })

test.describe('Onboarding do candidato novo', () => {
  test('manual: método, passos, revisão e confirmação', async ({ page, api }, info) => {
    await loginAs(page, 'newCandidate')
    useProfileValidation(api)
    // Empty profile: /vagas sends the person to choose how to fill it (HomePage).
    await page.goto('/vagas')
    await expect(page).toHaveURL(/\/comecar\/metodo$/)
    await expect(h1(page, 'Como você prefere preencher?')).toBeVisible()
    // Whole card is the button: accessible name = title + description (CS-1020)
    for (const name of [
      'Enviar currículo em PDF Faça upload do seu currículo e nós extraímos as informações',
      'Preencher digitando Responda as perguntas passo a passo',
      'Responder falando Ouça as perguntas e responda falando, como numa conversa'
    ]) await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
    await shot(page, info, '30-onboarding-metodo', 'Onboarding: como você prefere preencher o perfil')

    await page.getByRole('button', { name: /Preencher digitando/ }).click()
    await expect(page).toHaveURL(/\/comecar\/passo\/1$/)
    await expect(wizardStep(page, 1)).toBeVisible()
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '14')
    // Gentle validation: only the name blocks "Continuar".
    await continuar(page)
    await expect(page).toHaveURL(/\/comecar\/passo\/1$/)
    await expect(page.locator('#nome-error')).toHaveText('Escreva seu nome completo para continuar.')
    await expect(page.getByLabel('Nome completo (obrigatório)', { exact: true })).toBeFocused()
    await shot(page, info, '31-onboarding-nome-obrigatorio', 'Onboarding, passo 1 de 7: nome completo é a única resposta obrigatória')
    await page.getByLabel('Nome completo (obrigatório)', { exact: true }).fill('João Batista Pereira')
    await expect(page.locator('#nome-error')).toHaveCount(0)

    await continuar(page)
    await expect(wizardStep(page, 2)).toBeVisible()
    await page.getByLabel('Telefone com DDD').fill('99876-5432')
    await continuar(page)
    await expect(page.locator('#telefone-error')).toHaveText('Confira o telefone: use DDD + número, por exemplo (11) 98765-4321.')
    await page.getByLabel('Telefone com DDD').fill('(19) 99876-5432')
    await page.getByLabel('Cidade').fill('Campinas')
    await choose(page, 'estado', 'SP')
    await shot(page, info, '32-onboarding-contato', 'Onboarding, passo 2 de 7: telefone, cidade e estado (lista de UF)', { change: 'Acessibilidade: a barra de progresso ganhou nome para o leitor de tela (“Andamento do preenchimento”); a tela não muda.' })

    await continuar(page)
    await expect(wizardStep(page, 3)).toBeVisible()
    const role = page.getByLabel('Cargo ou função (obrigatório)', { exact: true })
    await expect(role).toHaveCount(1)
    await role.nth(0).fill('Eletricista predial')
    await page.getByLabel('Empresa ou lugar (opcional)', { exact: true }).nth(0).fill('Condomínio Parque das Flores')
    await page.getByLabel('Início (opcional)', { exact: true }).nth(0).fill('2009')
    await page.getByLabel('Trabalho aqui atualmente').nth(0).check()
    await expect(page.locator('#exp-0-end')).toHaveCount(0)
    await page.getByRole('button', { name: 'Adicionar outra' }).click()
    await page.getByLabel('Empresa ou lugar (opcional)', { exact: true }).nth(1).fill('Shopping Iguatemi Campinas')
    // A started experience needs a role.
    await continuar(page)
    await expect(page.locator('#exp-1-role-error')).toHaveText('Informe o cargo ou função desta experiência.')
    await expect(role.nth(1)).toBeFocused()
    await role.nth(1).fill('Auxiliar de manutenção')
    await page.getByLabel('Início (opcional)', { exact: true }).nth(1).fill('1995')
    await page.getByLabel('Fim (opcional)', { exact: true }).nth(0).fill('2008')
    await expect(role).toHaveCount(2)
    await shot(page, info, '33-onboarding-experiencias', 'Onboarding, passo 3 de 7: duas experiências, com datas e "Trabalho aqui atualmente"')

    await continuar(page)
    await expect(wizardStep(page, 4)).toBeVisible()
    await page.getByLabel('Curso (opcional)', { exact: true }).nth(0).fill('Técnico em Eletrotécnica')
    await page.getByLabel('Escola ou instituição (opcional)', { exact: true }).nth(0).fill('SENAI Campinas')
    await page.getByRole('button', { name: 'Adicionar outra' }).click()
    await page.getByLabel('Curso (opcional)', { exact: true }).nth(1).fill('NR-10 Segurança em Eletricidade')
    await page.getByLabel('Escola ou instituição (opcional)', { exact: true }).nth(1).fill('SENAI Campinas')

    await continuar(page)
    await expect(wizardStep(page, 5)).toBeVisible()
    await page.getByRole('button', { name: 'Atendimento' }).click()
    await page.getByRole('button', { name: 'Organização' }).click()
    await expect(page.getByRole('button', { name: 'Atendimento' })).toHaveAttribute('aria-pressed', 'true')

    await continuar(page)
    await expect(wizardStep(page, 6)).toBeVisible()
    await choose(page, 'modalidade', 'Presencial')
    await choose(page, 'tipo-vaga', 'Carteira assinada (CLT)')
    await page.getByLabel('Onde gostaria de trabalhar').fill('Campinas - SP')

    await continuar(page)
    await expect(wizardStep(page, 7)).toBeVisible()
    // The headline is suggested from the most recent role.
    await expect(page.getByLabel('Área ou profissão')).toHaveValue('Eletricista predial')
    await page.getByLabel('Sobre você').fill('Trabalhei 35 anos com elétrica predial e gosto de ensinar.')
    await shot(page, info, '34-onboarding-profissao', 'Onboarding, passo 7 de 7: profissão (sugerida pela última experiência) e sobre você')

    // Review: nothing was saved yet; everything required came from the wizard.
    expect(api.calls).not.toContain('PUT /profiles/me')
    await continuar(page)
    await expect(page).toHaveURL(/\/comecar\/revisao$/)
    await expect(h1(page, 'Confira seu perfil')).toBeVisible()
    await expect(page.getByText('Seu perfil está completo')).toBeVisible()
    await expect(page.getByText('João Batista Pereira', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Condomínio Parque das Flores · 2009 – até hoje', { exact: true })).toBeVisible()
    await expect(page.getByText('Shopping Iguatemi Campinas · 1995 – 2008', { exact: true })).toBeVisible()
    await expect(page.getByText('Carteira assinada (CLT)', { exact: true })).toBeVisible()
    // Review: index with status; every card starts open, also on the phone (the point is to check them).
    await expectIndexComplete(page)
    await expect(cardToggle(page, 'Sua profissão')).toHaveAttribute('aria-expanded', 'true')
    await shot(page, info, '35-onboarding-revisao-completa', 'Revisão do onboarding: perfil completo com o que foi respondido nos passos', { change: 'Acessibilidade: “Não informado” passou a um cinza mais escuro, com contraste suficiente (antes 2,6:1).' })

    await page.getByRole('button', { name: 'Concluir' }).click()
    await expect(page).toHaveURL(/\/comecar\/confirmado$/)
    await expect(h1(page, 'Perfil confirmado!')).toBeVisible()
    const body = api.lastBody('PUT /profiles/me') as CandidateProfile
    expect(body).toMatchObject({
      full_name: 'João Batista Pereira',
      phone: '(19) 99876-5432',
      city: 'Campinas',
      state: 'SP',
      headline: 'Eletricista predial',
      summary: 'Trabalhei 35 anos com elétrica predial e gosto de ensinar.',
      skills: ['Atendimento', 'Organização'],
      experiences: [
        { role: 'Eletricista predial', company: 'Condomínio Parque das Flores', start: '2009', end: '', current: true },
        { role: 'Auxiliar de manutenção', company: 'Shopping Iguatemi Campinas', start: '1995', end: '2008', current: false }
      ],
      education: [
        { course: 'Técnico em Eletrotécnica', institution: 'SENAI Campinas' },
        { course: 'NR-10 Segurança em Eletricidade', institution: 'SENAI Campinas' }
      ],
      preferences: { modality: 'presencial', job_type: 'clt', locations: ['Campinas - SP'] }
    })
    expect(api.calls.filter(c => c === 'PUT /profiles/me')).toHaveLength(1)
    await shot(page, info, '36-onboarding-confirmado', 'Onboarding concluído: perfil confirmado', { change: 'Acessibilidade: o título virou o h1 da tela e passou a 30 px, e o texto a 20 px (antes 16 px).' })

    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page).toHaveURL(/\/vagas$/)
    await expect(page.getByRole('heading', { level: 2, name: 'João Batista Pereira' })).toBeVisible()
    await expect(jobCard(page, 'Contador(a) consultor(a)').getByTestId('job-match')).toHaveText('Vaga perfeita para o seu perfil')
  })

  test('currículo em PDF: arquivo inválido, envio e revisão', async ({ page, api }, info) => {
    await loginAs(page, 'newCandidate')
    useResumeUpload(api)
    await page.goto('/comecar/curriculo')
    await expect(h1(page, 'Enviar currículo em PDF')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Enviar' })).toBeDisabled()

    await page.locator('#fileInput').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: photoPng() })
    await expect(page.getByText('Apenas arquivos PDF são aceitos')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Enviar' })).toBeDisabled()

    await page.locator('#fileInput').setInputFiles({ name: 'curriculo-joao-pereira.pdf', mimeType: 'application/pdf', buffer: resumePdf() })
    await expect(page.getByText('curriculo-joao-pereira.pdf')).toBeVisible()
    await expect(page.getByText('Apenas arquivos PDF são aceitos')).toBeHidden()
    await expect(page.getByRole('button', { name: 'Enviar' })).toBeEnabled()
    await shot(page, info, '37-curriculo-arquivo-escolhido', 'Currículo: PDF escolhido, pronto para enviar')

    const upload = page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith(`/profiles/profile-${NEW_CANDIDATE_ID}/resumes`))
    await page.getByRole('button', { name: 'Enviar' }).click()
    const request = await upload
    expect(request.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/)
    expect(request.postDataBuffer()?.toString('latin1')).toContain('filename="curriculo-joao-pereira.pdf"')

    await expect(page).toHaveURL(/\/comecar\/revisao$/)
    await expect(h2(page, 'O que entendemos do seu currículo')).toBeVisible()
    await expect(page.getByText('Estas informações vieram do seu currículo.', { exact: false })).toBeVisible()
    await expect(page.getByText('Seu perfil está completo')).toBeVisible()
    await expect(page.getByText('João Batista Pereira')).toBeVisible()
    await expectIndexComplete(page)
    await expect(cardToggle(page, 'Experiências de trabalho')).toHaveAttribute('aria-expanded', 'true')
    expect(api.calls).not.toContain('PUT /profiles/me')
    await shot(page, info, '38-curriculo-revisao', 'Currículo lido: revisão com o que entendemos do PDF', { change: 'Acessibilidade: “Não informado” passou a um cinza mais escuro, com contraste suficiente (antes 2,6:1).' })

    await page.getByRole('button', { name: 'Concluir' }).click()
    await expect(page).toHaveURL(/\/comecar\/confirmado$/)
    expect(api.lastBody('PUT /profiles/me')).toEqual(resumeDraft)
    expect(await storage(page, 'cs_profile_draft')).toBeNull()
  })

  test('voz: tela inicial (sem simular áudio)', async ({ page }, info) => {
    await loginAs(page, 'newCandidate')
    // "Responder falando" now opens the interview (CS-1051, e2e/entrevista.spec.ts); /comecar/voz still exists.
    await page.goto('/comecar/voz')
    await expect(h1(page, 'Preencher por voz')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Toque para começar a falar' })).toBeEnabled()
    // Continuar waits for a transcription, and says why
    const next = page.getByRole('button', { name: 'Continuar' })
    await expect(next).toBeDisabled()
    await expect(next).toHaveAccessibleDescription('Grave sua fala para continuar.')
    await expect(page.getByRole('listitem')).toHaveText([
      /^1\. Fale com calma/,
      /^2\. Conte onde trabalhou e o que fazia/,
      /^3\. Você pode revisar antes de salvar/
    ])
    await shot(page, info, '39-voz-inicial', 'Preencher por voz: tela inicial')
  })

  test('voz: gravando, processando e transcrição (microfone simulado)', async ({ page, api }, info) => {
    await fakeMicrophone(page, ['audio/webm;codecs=opus', 'audio/mp4'])
    const releaseStt = api.hold('POST /voice/transcribe')
    await loginAs(page, 'newCandidate')
    await page.goto('/comecar/voz')

    await page.getByRole('button', { name: 'Toque para começar a falar' }).click()
    await expect(page.getByRole('button', { name: 'Gravando… pode falar' })).toBeDisabled()
    await expect(page.getByRole('status')).toHaveText('O microfone está ligado.')
    const transcribe = page.waitForRequest(r => r.method() === 'POST' && r.url() === `${API}/voice/transcribe`)
    await page.clock.runFor(5000)
    await expect(page.getByRole('button', { name: 'Escrevendo o que você disse…' })).toBeDisabled()

    // The recording goes to the API host (not the front's /api/stt), as multipart field `audio`
    const request = await transcribe
    expect(request.headers()['authorization']).toMatch(/^Bearer /)
    expect(request.headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/)
    expectAudioPart(request, info.project.name, 'fala.webm', 'audio/webm;codecs=opus')
    releaseStt()

    await expect(page.getByRole('region', { name: 'O que entendemos' })).toContainText('Trabalhei 20 anos como contador na Padaria Central.')
    await expect(page.getByRole('region', { name: 'O que entendemos' })).toContainText('Obrigado! Anotamos sua experiência.')
    expect(api.lastBody('POST /voice/talk')).toEqual({ prompt: 'Trabalhei 20 anos como contador na Padaria Central.' })
    expect(api.calls).not.toContain('POST /api/stt')
    await expect(page.getByRole('button', { name: 'Toque para começar a falar' })).toBeEnabled()
    await page.mouse.move(0, 0) // no hover color on the mic button in the print
    await shot(page, info, '39c-voz-transcricao', 'Preencher por voz: o que entendemos da fala')
    const next = page.getByRole('button', { name: 'Continuar' })
    await expect(next).toBeEnabled()
    useInterview(api, { consent: true })
    await next.click()
    // CS-1051: Continuar opens the voice interview, no longer the old form
    await expect(page).toHaveURL(/\/comecar\/entrevista$/)
  })

  test('voz: Safari grava em mp4 e a resposta falhou, mas a transcrição fica', async ({ page, api }, info) => {
    await fakeMicrophone(page, ['audio/mp4'])
    api.on('POST /voice/talk', () => ({ status: 503, body: { error: 'talker unavailable' } }))
    await loginAs(page, 'newCandidate')
    await page.goto('/comecar/voz')
    const transcribe = page.waitForRequest(r => r.method() === 'POST' && r.url() === `${API}/voice/transcribe`)
    await page.getByRole('button', { name: 'Toque para começar a falar' }).click()
    await expect(page.getByRole('status')).toHaveText('O microfone está ligado.')
    await page.clock.runFor(5000)
    expectAudioPart(await transcribe, info.project.name, 'fala.mp4', 'audio/mp4')

    const region = page.getByRole('region', { name: 'O que entendemos' })
    await expect(region).toContainText('Trabalhei 20 anos como contador na Padaria Central.')
    expect(api.calls).toContain('POST /voice/talk')
    await expect(region).not.toContainText('Obrigado!')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByText(/indisponível/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Continuar' })).toBeEnabled()
  })

  test('voz: gravação longa demais e serviço de voz fora do ar mostram o aviso e permitem gravar de novo', async ({ page, api }) => {
    await fakeMicrophone(page, ['audio/webm;codecs=opus'])
    let status = 413
    api.on('POST /voice/transcribe', () => ({ status, body: { error: 'x' } }))
    await loginAs(page, 'newCandidate')
    await page.goto('/comecar/voz')
    const gravar = page.getByRole('button', { name: 'Toque para começar a falar' })

    await gravar.click()
    await expect(page.getByRole('status')).toHaveText('O microfone está ligado.')
    await page.clock.runFor(5000)
    await expect(page.getByText('A gravação ficou longa demais. Grave de novo, falando um pouco de cada vez.')).toBeVisible()
    await expect(gravar).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Continuar' })).toBeDisabled()

    for (const s of [503, 502]) {
      status = s
      await gravar.click()
      await expect(page.getByRole('status')).toHaveText('O microfone está ligado.')
      await page.clock.runFor(5000)
      await expect(page.getByText('O serviço de voz está indisponível agora. Tente de novo em alguns instantes.')).toBeVisible()
      await expect(gravar).toBeEnabled()
    }
    expect(api.calls).not.toContain('POST /voice/talk')
    await expect(page).toHaveURL(/\/comecar\/voz$/)
  })

  test('voz: sessão expirada fica na tela e oferece entrar de novo', async ({ page, api }) => {
    await fakeMicrophone(page, ['audio/webm;codecs=opus'])
    api.on('POST /voice/transcribe', () => ({ status: 401, body: { error: 'invalid token' } }))
    await loginAs(page, 'newCandidate')
    await page.goto('/comecar/voz')
    await page.getByRole('button', { name: 'Toque para começar a falar' }).click()
    await expect(page.getByRole('status')).toHaveText('O microfone está ligado.')
    await page.clock.runFor(5000)

    await expect(page.getByText('Sua sessão expirou. Entre de novo para continuar usando a voz.')).toBeVisible()
    await expect(page).toHaveURL(/\/comecar\/voz$/)
    await expect(page.getByRole('link', { name: 'Entrar na minha conta' })).toHaveAttribute('href', '/entrar?voltar=%2Fcomecar%2Fvoz&sessao=expirada')
    await expect(page.getByRole('button', { name: 'Toque para começar a falar' })).toBeDisabled()
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull()
  })

  test('voz: sem sessão pede para entrar e volta para a voz depois do login', async ({ page, api }, info) => {
    await page.goto('/comecar/voz')
    await expect(h1(page, 'Preencher por voz')).toBeVisible()
    await expect(page.getByText('Para usar a voz, entre na sua conta.')).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('Entre na sua conta para gravar.')
    await expect(page.getByRole('button', { name: 'Toque para começar a falar' })).toBeDisabled()
    await expect(page.getByRole('link', { name: 'preencha digitando' })).toHaveAttribute('href', '/comecar/passo/1')
    await shot(page, info, '39b-voz-sem-sessao', 'Preencher por voz sem estar logado: pede para entrar')

    await page.getByRole('link', { name: 'Entrar na minha conta' }).click()
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fcomecar%2Fvoz$/)
    await page.getByRole('button', { name: 'Prefiro entrar com minha senha' }).click()
    await page.getByLabel('E-mail').fill(newCandidate.email)
    await fillPassword(page, 'Senha', PASSWORD)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page).toHaveURL(/\/comecar\/voz$/)
    await expect(page.getByRole('button', { name: 'Toque para começar a falar' })).toBeEnabled()
    await expect(page.getByText('Para usar a voz, entre na sua conta.')).toHaveCount(0)
    expect(api.calls.filter(c => c.startsWith('POST /voice/'))).toEqual([])
  })

  test('voz: microfone bloqueado mostra o aviso', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: async () => { throw new DOMException('denied', 'NotAllowedError') } }
      })
    })
    await loginAs(page, 'newCandidate')
    await page.goto('/comecar/voz')
    await page.getByRole('button', { name: 'Toque para começar a falar' }).click()
    await expect(page.getByText(/Não conseguimos usar o microfone/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  })
})

test.describe('Meu perfil (/meu-perfil)', () => {
  test('atualizar o perfil: três formas com caminho direto, inclusive por voz (CS-1030)', async ({ page, api }) => {
    await loginAs(page, 'candidate')
    useInterview(api)
    await page.goto('/meu-perfil')
    const sec = page.getByRole('region', { name: 'Atualizar meu perfil' })
    await expect(sec.getByRole('button', { name: /Enviar currículo em PDF/ })).toBeVisible()
    await expect(sec.getByRole('button', { name: /Responder digitando/ })).toBeVisible()
    await sec.getByRole('button', { name: /Responder falando/ }).click()
    // CS-1051: the voice option opens the interview
    await expect(page).toHaveURL(/\/comecar\/entrevista$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Entrevista por voz' })).toBeVisible()
  })

  test('resumo, erro de validação, salvar e sair sem salvar', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    useProfileValidation(api)
    await page.goto('/meu-perfil')
    await expect(h1(page, 'Meu perfil')).toBeVisible()
    await expect(page.getByText('Seu perfil está completo')).toBeVisible()
    await expectIndexComplete(page)
    // Complete cards start closed on the phone (shorter page) and open on the computer.
    const mobile = isMobile(info.project.name)
    for (const title of ['Seus dados', 'Sua profissão', 'Experiências de trabalho', 'Formação', 'Habilidades', 'Que tipo de vaga você procura?']) {
      await expect(cardToggle(page, title)).toHaveAttribute('aria-expanded', mobile ? 'false' : 'true')
    }
    if (mobile) {
      await expect(page.getByText('Contadora sênior')).toBeHidden()
    } else {
      await expect(page.getByText('Contadora sênior')).toBeVisible()
      await expect(page.getByRole('img', { name: 'Sem foto. Iniciais MS' })).toBeVisible()
    }
    await shot(page, info, '40-perfil-resumo', 'Meu perfil: índice "Neste perfil" com situação de cada parte; no celular, partes completas fechadas', { change: 'Novo cartão "Aprenda algo novo, de graça" no fim do perfil, que leva aos cursos gratuitos em /aprender. Novo bloco “Baixar meu currículo” no fim do perfil, com o PDF acessível. Acessibilidade: “Não informado” passou a um cinza mais escuro, com contraste suficiente (antes 2,6:1).' })

    // An index link jumps to the card and opens it if it was closed.
    await profileIndex(page).getByRole('link', { name: 'Resumo', exact: true }).click()
    await expect(page).toHaveURL(/#secao-profession$/)
    await expect(cardToggle(page, 'Sua profissão')).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#secao-profession').getByText('Contadora', { exact: true })).toBeVisible()
    await expect(page.locator('#secao-profession')).toBeInViewport()

    await page.getByRole('button', { name: 'Alterar: Seus dados' }).click()
    await expect(h1(page, 'Seus dados')).toBeVisible()
    await page.getByLabel('Telefone com DDD').fill('9876')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByText('Uma informação precisa ser corrigida. Ela está marcada em vermelho.')).toBeVisible()
    await expect(page.locator('#phone-error')).toHaveText('Confira o telefone: use DDD + número, por exemplo (11) 98765-4321.')
    // The first invalid field gets focus in a setTimeout(0) (useCandidateProfile); the clock is frozen.
    await page.clock.runFor(10)
    await expect(page.getByLabel('Telefone com DDD')).toBeFocused()
    await expect(page.getByLabel('Telefone com DDD')).toHaveAttribute('aria-invalid', 'true')
    expect(api.state.profiles[CANDIDATE_ID].phone).toBe(completeProfile.phone)
    await shot(page, info, '41-perfil-erro-validacao', 'Meu perfil: telefone inválido recusado pela API (422)', { change: 'Novo cartão "Aprenda algo novo, de graça" no fim do perfil, que leva aos cursos gratuitos em /aprender.' })

    await page.getByLabel('Telefone com DDD').fill('(11) 91111-2222')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByText('Pronto, alterações salvas.')).toBeVisible()
    // The edited card stays open after saving, also where it started closed.
    await expect(cardToggle(page, 'Seus dados')).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('(11) 91111-2222')).toBeVisible()
    await expect(page.getByRole('img', { name: 'Sem foto. Iniciais MS' })).toBeVisible()
    expect(api.lastBody('PUT /profiles/me')).toEqual({ ...completeProfile, phone: '(11) 91111-2222' })
    await shot(page, info, '42-perfil-salvo', 'Meu perfil: telefone alterado e salvo', { change: 'O aviso de salvo agora diz que as vagas sugeridas foram atualizadas com o perfil novo e tem link "Ver vagas sugeridas". Novo cartão "Aprenda algo novo, de graça" no fim do perfil, que leva aos cursos gratuitos em /aprender. Novo bloco “Baixar meu currículo” no fim do perfil, com o PDF acessível. Acessibilidade: “Não informado” passou a um cinza mais escuro, com contraste suficiente (antes 2,6:1).' })

    // Unsaved changes: Cancelar asks before throwing them away; nothing is sent.
    const puts = api.calls.filter(c => c === 'PUT /profiles/me').length
    await page.getByRole('button', { name: 'Alterar: Sua profissão' }).click()
    await expect(h1(page, 'Sua profissão')).toBeVisible()
    await page.getByLabel('Área ou profissão').fill('Contadora e professora')
    await page.getByRole('button', { name: 'Cancelar' }).click()
    await expect(dialog(page)).toBeVisible()
    await expect(dialog(page).getByRole('heading', { name: 'Sair sem salvar?' })).toBeVisible()
    await expect(dialog(page).getByRole('button', { name: 'Continuar editando' })).toBeFocused()
    await shot(page, info, '43-perfil-sair-sem-salvar', 'Meu perfil: aviso de alterações não salvas', { fullPage: false })

    await dialog(page).getByRole('button', { name: 'Continuar editando' }).click()
    await expect(dialog(page)).toBeHidden()
    await expect(page.getByLabel('Área ou profissão')).toHaveValue('Contadora e professora')
    await page.getByRole('button', { name: 'Cancelar' }).click()
    await dialog(page).getByRole('button', { name: 'Sim, sair sem salvar' }).click()
    await expect(h1(page, 'Meu perfil')).toBeVisible()
    await expect(page.locator('section[aria-labelledby="card-profession"]').getByText('Contadora', { exact: true })).toBeVisible()
    expect(api.calls.filter(c => c === 'PUT /profiles/me')).toHaveLength(puts)

    // Open/closed is remembered per card in this tab (sessionStorage), also after reloading.
    const skills = cardToggle(page, 'Habilidades')
    await skills.click()
    await expect(skills).toHaveAttribute('aria-expanded', mobile ? 'true' : 'false')
    await expect(page.getByText('Imposto de Renda', { exact: true })).toBeVisible({ visible: mobile })
    await page.reload()
    await expect(h1(page, 'Meu perfil')).toBeVisible()
    await expect(skills).toHaveAttribute('aria-expanded', mobile ? 'true' : 'false')
    expect(await page.evaluate(() => sessionStorage.getItem('cs_secao_aberta:profile:skills'))).toBe(mobile ? '1' : '0')
    await skills.press('Enter')
    await expect(skills).toHaveAttribute('aria-expanded', mobile ? 'false' : 'true')
  })

  test('perfil incompleto: índice mostra o que falta e as partes incompletas ficam abertas', async ({ page }) => {
    await loginAs(page, 'newCandidate')
    await page.goto('/meu-perfil')
    await expect(h1(page, 'Meu perfil')).toBeVisible()
    for (const label of INDEX_LABELS) {
      const item = profileIndex(page).getByRole('listitem').filter({ has: page.getByRole('link', { name: label, exact: true }) })
      await expect(item).toContainText('Falta preencher')
    }
    await expect(profileIndex(page).getByRole('listitem').filter({ hasText: 'Habilidades' })).toContainText('(opcional)')
    for (const title of ['Seus dados', 'Sua profissão', 'Experiências de trabalho', 'Habilidades']) {
      await expect(cardToggle(page, title)).toHaveAttribute('aria-expanded', 'true')
    }
  })

  test('foto: escolher, recortar, enviar e remover', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    const photo = usePhotoStorage(api)
    await page.goto('/meu-perfil')
    // On the phone the complete "Seus dados" card starts closed.
    if (isMobile(info.project.name)) await cardToggle(page, 'Seus dados').click()
    await page.getByRole('button', { name: 'Adicionar foto' }).click()
    await expect(h1(page, 'Sua foto')).toBeVisible()
    // Nothing to save yet: the main action is choosing the photo.
    await expect(page.getByRole('button', { name: 'Salvar' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Escolher foto' })).toBeVisible()

    await page.locator('#photo-input').setInputFiles({ name: 'maria.png', mimeType: 'image/png', buffer: photoPng() })
    await expect(page.getByText('Assim vai ficar sua foto. Gostou? Toque em Salvar.')).toBeVisible()
    const preview = page.getByRole('img', { name: 'Foto de Maria Aparecida Souza' })
    await expect(preview).toHaveJSProperty('complete', true)
    // Cropped to a centered 512x512 square before upload (utils/image.ts).
    expect(await preview.evaluate(img => [(img as HTMLImageElement).naturalWidth, (img as HTMLImageElement).naturalHeight])).toEqual([512, 512])
    // CS-1024: Salvar, Escolher outra foto, Cancelar, all the same size.
    const actions = page.getByRole('main').getByRole('button')
    await expect(actions).toHaveText(['Salvar', 'Escolher outra foto', 'Cancelar'])
    const boxes = await Promise.all([0, 1, 2].map(i => actions.nth(i).boundingBox()))
    for (const b of boxes) {
      expect(Math.round(b!.width)).toBe(Math.round(boxes[0]!.width))
      expect(Math.abs(b!.height - boxes[0]!.height)).toBeLessThan(3) // secondary has a 1px border
    }
    await shot(page, info, '44-foto-previa', 'Foto: prévia recortada em quadrado antes de salvar')

    await page.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByText('Pronto, sua foto foi atualizada.')).toBeVisible()
    await expect(page.getByRole('img', { name: 'Foto de Maria Aparecida Souza' })).toHaveAttribute('src', photoDataUrl())
    expect(api.calls).toEqual(expect.arrayContaining(['POST /profiles/me/photo/upload-url', 'PUT /media-upload/profiles/e2e/photo.jpg', 'PUT /profiles/me/photo']))
    expect(photo.uploaded?.contentType).toBe('image/jpeg')
    // WebKit doesn't expose Blob request bodies to Playwright; Chrome does.
    if (!isMobile(info.project.name)) expect(photo.uploaded?.bytes).toBeGreaterThan(1000)
    expect(api.lastBody('PUT /profiles/me/photo')).toEqual({ key: 'profiles/e2e/photo.jpg' })
    await expect(page.getByRole('button', { name: 'Alterar foto' })).toBeVisible()
    await shot(page, info, '45-foto-salva', 'Foto: enviada e exibida no perfil', { change: 'Novo cartão "Aprenda algo novo, de graça" no fim do perfil, que leva aos cursos gratuitos em /aprender. Novo bloco “Baixar meu currículo” no fim do perfil, com o PDF acessível. Acessibilidade: “Não informado” passou a um cinza mais escuro, com contraste suficiente (antes 2,6:1).' })

    await page.getByRole('button', { name: 'Alterar foto' }).click()
    await page.getByRole('button', { name: 'Remover foto' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Remover sua foto?' })).toBeVisible()
    await expect(dialog(page).getByRole('button', { name: 'Não, manter' })).toBeFocused()
    await shot(page, info, '46-foto-remover-confirmacao', 'Foto: confirmação antes de remover', { fullPage: false })

    await dialog(page).getByRole('button', { name: 'Sim, remover' }).click()
    await expect(page.getByText('Sua foto foi removida.')).toBeVisible()
    await expect(page.getByRole('img', { name: 'Sem foto. Iniciais MS' })).toBeVisible()
    expect(api.calls).toContain('DELETE /profiles/me/photo')
  })

  test('trocar senha: senha atual errada e certa', async ({ page, api }, info) => {
    const token = await loginAs(page, 'candidate')
    usePasswordChange(api)
    await page.goto('/meu-perfil')
    await page.getByRole('button', { name: 'Trocar senha: Senha de acesso' }).click()
    await expect(h1(page, 'Trocar senha')).toBeVisible()

    await fillPassword(page, 'Senha atual (obrigatório)', 'senha-errada-1')
    await fillPassword(page, 'Nova senha (obrigatório)', 'girassol-1961')
    await fillPassword(page, 'Digite a nova senha de novo (obrigatório)', 'girassol-1961')
    await page.getByRole('button', { name: 'Trocar senha' }).click()
    await expect(page.locator('#current_password-error')).toHaveText('A senha atual não confere.')
    // 401 here means "wrong password", not "session expired": the person stays logged in.
    await expect(page).toHaveURL(/\/meu-perfil$/)
    expect(await storage(page, 'token')).toBe(token)
    await blurActive(page)
    await shot(page, info, '47-senha-atual-errada', 'Trocar senha: senha atual errada (401), continua logada')

    await fillPassword(page, 'Senha atual (obrigatório)', PASSWORD)
    await page.getByRole('button', { name: 'Trocar senha' }).click()
    await expect(page.getByText('Pronto, sua senha foi trocada. Use a nova senha no próximo acesso.')).toBeVisible()
    expect(api.lastBody('PUT /users/me/password')).toEqual({ current_password: PASSWORD, new_password: 'girassol-1961' })
  })

  test('trocar senha pelo código por e-mail: código errado e certo', async ({ page, api }, info) => {
    const token = await loginAs(page, 'candidate')
    usePasswordChange(api)
    await page.goto('/meu-perfil')
    await page.getByRole('button', { name: 'Trocar senha: Senha de acesso' }).click()
    await page.getByRole('button', { name: 'Não lembro minha senha atual' }).click()
    await expect(page.getByText(`Enviamos um código de 6 números para ${candidate.email}. Ele vale por 10 minutos.`)).toBeVisible()
    expect(api.lastBody('POST /users/request-code')).toEqual({ email: candidate.email })

    await page.getByLabel('Código enviado por e-mail').fill('654321')
    await fillPassword(page, 'Nova senha (obrigatório)', 'girassol-1961')
    await fillPassword(page, 'Digite a nova senha de novo (obrigatório)', 'girassol-1961')
    await page.getByRole('button', { name: 'Trocar senha' }).click()
    await expect(page.locator('#code-error')).toHaveText('O código não confere. Confira o último e-mail que enviamos.')
    await expect(page).toHaveURL(/\/meu-perfil$/)
    expect(await storage(page, 'token')).toBe(token)
    await blurActive(page)
    await shot(page, info, '48-senha-codigo-errado', 'Trocar senha pelo código: código errado (401), continua logada')

    await page.getByLabel('Código enviado por e-mail').fill(VALID_CODE)
    await page.getByRole('button', { name: 'Trocar senha' }).click()
    await expect(page.getByText('Pronto, sua senha foi trocada. Use a nova senha no próximo acesso.')).toBeVisible()
    expect(api.lastBody('PUT /users/me/password')).toEqual({ code: VALID_CODE, new_password: 'girassol-1961' })
    await expect(page).toHaveURL(/\/meu-perfil$/)
    await shot(page, info, '49-senha-trocada', 'Trocar senha: senha trocada com sucesso', { change: 'Novo bloco “Baixar meu currículo” no fim do perfil, com o PDF acessível. Acessibilidade: “Não informado” passou a um cinza mais escuro, com contraste suficiente (antes 2,6:1).' })
  })
})

test.describe('Vagas (/vagas)', () => {
  test('lista ordenada pela compatibilidade', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    await expect(page.getByText('Vagas ordenadas da mais compatível para a menos compatível com o seu perfil.')).toBeVisible()
    const titles = page.locator('article h3')
    await expect(titles).toHaveText(['Contador(a) consultor(a)', 'Auxiliar administrativo', 'Consultora de atendimento', 'Atendente de balcão'])
    // Compatibilidade por faixa, sem o percentual (92, 78, 64, 41)
    await expect(page.getByTestId('job-match')).toHaveText(['Vaga perfeita para o seu perfil', 'Vaga perfeita para o seu perfil', 'Combina muito com você', 'Similar ao seu perfil'])
    await expect(page.locator('article').getByText(/^\d+%$/)).toHaveCount(0)
    await expect(jobCard(page, 'Contador(a) consultor(a)').getByText('Você se candidatou a esta vaga')).toBeVisible()
    // Location "Remoto" + modality "remoto" shows a single tag.
    await expect(jobCard(page, 'Consultora de atendimento').getByText('Remoto', { exact: true })).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 2, name: 'Maria Aparecida Souza' })).toBeVisible()
    expect(api.calls).toContain('GET /match/me')
    await shot(page, info, '50-vagas-lista', 'Vagas: ordenadas da mais para a menos compatível', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Os cartões de vaga ganharam o link “Destacar minha experiência para esta vaga” (ajuda da IA focada na vaga, CS-0968). Cada vaga ganhou o link “Adaptar currículo e carta para esta vaga”, que leva para a preparação da candidatura. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })
  })

  test('nenhuma vaga aberta', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    api.state.matchedJobs = []
    await page.goto('/vagas')
    await expect(page.getByText('Nenhuma vaga aberta no momento. Volte em breve!')).toBeVisible()
    await expect(page.locator('article')).toHaveCount(0)
    await shot(page, info, '51-vagas-vazio', 'Vagas: nenhuma vaga aberta no momento', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })
  })

  test('erro ao carregar as vagas', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    api.on('GET /match/me', () => ({ status: 500, body: { error: 'db error' } }))
    await page.goto('/vagas')
    await expect(page.getByRole('alert')).toContainText('Não conseguimos carregar as vagas agora. Tente novamente em instantes.')
    await expect(page.getByRole('alert').getByRole('button', { name: 'Tentar de novo' })).toBeVisible()
    await shot(page, info, '52-vagas-erro', 'Vagas: erro ao carregar (API fora do ar)', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). O erro ganhou o botão "Tentar de novo", que carrega as vagas outra vez sem recarregar a página. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })
  })

  test('perfil sem experiência: compatibilidade indisponível', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    api.state.profiles[CANDIDATE_ID] = { ...completeProfile, experiences: [] }
    await page.goto('/vagas')
    await expect(page.getByRole('heading', { name: 'Quer saber quais vagas combinam com você?' })).toBeVisible()
    await expect(page.locator('article h3')).toHaveText(['Atendente de balcão', 'Auxiliar administrativo', 'Consultora de atendimento', 'Contador(a) consultor(a)'])
    await expect(page.getByTestId('job-match')).toHaveCount(0)
    await shot(page, info, '53-vagas-sem-compatibilidade', 'Vagas: perfil incompleto, sem percentual de compatibilidade', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Os cartões de vaga ganharam o link “Destacar minha experiência para esta vaga” (ajuda da IA focada na vaga, CS-0968). Cada vaga ganhou o link “Adaptar currículo e carta para esta vaga”, que leva para a preparação da candidatura. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })

    await page.getByRole('button', { name: 'Completar meu perfil' }).click()
    await expect(page).toHaveURL(/\/meu-perfil$/)
  })
})

test.describe('Candidatura', () => {
  test('candidatar-se e desistir', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    const auxiliar = jobCard(page, 'Auxiliar administrativo')
    await auxiliar.getByRole('button', { name: 'Candidatar-me' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Candidatar-se a esta vaga?' })).toBeVisible()
    await expect(dialog(page)).toContainText('Padaria Bom Dia vai ver seu perfil, com seu nome, telefone e e-mail, para entrar em contato sobre "Auxiliar administrativo".')
    expect(api.calls).not.toContain(`POST /jobs/${JOB_IDS.auxiliar}/apply`)
    await shot(page, info, '54-candidatura-confirmar', 'Candidatura: confirmação antes de enviar', { fullPage: false, change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Os cartões de vaga ganharam o link “Destacar minha experiência para esta vaga” (ajuda da IA focada na vaga, CS-0968). Ao fundo, os cartões das vagas agora têm o link “Adaptar currículo e carta para esta vaga”. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })

    await dialog(page).getByRole('button', { name: 'Sim, quero me candidatar' }).click()
    await expect(page.getByText('Pronto! Sua candidatura para "Auxiliar administrativo" foi enviada. A empresa já pode ver seu perfil.')).toBeVisible()
    await expect(auxiliar.getByText('Você se candidatou a esta vaga')).toBeVisible()
    expect(api.calls).toContain(`POST /jobs/${JOB_IDS.auxiliar}/apply`)
    await shot(page, info, '55-candidatura-enviada', 'Candidatura enviada: vaga marcada como candidatada', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Os cartões de vaga ganharam o link “Destacar minha experiência para esta vaga” (ajuda da IA focada na vaga, CS-0968). Cada vaga ganhou o link “Adaptar currículo e carta para esta vaga”, que leva para a preparação da candidatura. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })

    const contador = jobCard(page, 'Contador(a) consultor(a)')
    await contador.getByRole('button', { name: 'Desistir da candidatura' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Desistir desta candidatura?' })).toBeVisible()
    await expect(dialog(page).getByRole('button', { name: 'Não, manter' })).toBeFocused()
    await shot(page, info, '56-candidatura-desistir-confirmar', 'Desistir da candidatura: confirmação (ação destrutiva)', { fullPage: false, change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Os cartões de vaga ganharam o link “Destacar minha experiência para esta vaga” (ajuda da IA focada na vaga, CS-0968). Ao fundo, os cartões das vagas agora têm o link “Adaptar currículo e carta para esta vaga”. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })

    await dialog(page).getByRole('button', { name: 'Sim, desistir' }).click()
    await expect(page.getByText('Sua candidatura para "Contador(a) consultor(a)" foi cancelada.')).toBeVisible()
    await expect(contador.getByRole('button', { name: 'Candidatar-me' })).toBeVisible()
    expect(api.calls).toContain(`DELETE /jobs/${JOB_IDS.contador}/apply`)
    expect(api.state.matchedJobs.find(j => j.id === JOB_IDS.contador)?.applied).toBe(false)
  })

  test('vaga pausada e encerrada em que já se candidatou', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    // GET /match/me keeps paused/closed jobs only when the candidate applied, at the end of the list
    const [contador, auxiliar, ...rest] = api.state.matchedJobs
    api.state.matchedJobs = [...rest, { ...contador, status: 'closed', percent: 92 }, { ...auxiliar, status: 'paused', applied: true }]
    await page.goto('/vagas')
    const closed = jobCard(page, 'Contador(a) consultor(a)')
    await expect(closed.getByTestId('job-inactive')).toContainText('Vaga encerrada')
    await expect(closed).toContainText('não recebe mais candidaturas')
    await expect(closed.getByTestId('job-match')).toHaveCount(0)
    await expect(closed.getByRole('button', { name: 'Desistir da candidatura' })).toHaveCount(0)
    await expect(closed.getByText('Você se candidatou a esta vaga')).toBeVisible()
    const paused = jobCard(page, 'Auxiliar administrativo')
    await expect(paused.getByTestId('job-inactive')).toContainText('Vaga pausada')
    await expect(paused.getByRole('button', { name: 'Desistir da candidatura' })).toBeVisible()
    await expect(paused.getByRole('button', { name: 'Candidatar-me' })).toHaveCount(0)
    await shot(page, info, 'b07-vagas-candidatura-encerrada', 'Vagas: candidatura em vaga encerrada e em vaga pausada', {
      change: 'Tela nova: quem já se candidatou continua vendo a vaga, no fim da lista, com o aviso “Vaga encerrada” ou “Vaga pausada” em vez do botão de candidatura. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.'
    })
  })

  test('perfil incompleto não consegue se candidatar (422)', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    api.state.profiles[CANDIDATE_ID] = { ...completeProfile, phone: '' }
    await page.goto('/vagas')
    await jobCard(page, 'Auxiliar administrativo').getByRole('button', { name: 'Candidatar-me' }).click()
    await dialog(page).getByRole('button', { name: 'Sim, quero me candidatar' }).click()
    await expect(page.getByText('Complete seu perfil antes de se candidatar. As empresas precisam dessas informações para entrar em contato.')).toBeVisible()
    await expect(jobCard(page, 'Auxiliar administrativo').getByRole('button', { name: 'Candidatar-me' })).toBeEnabled()
    await shot(page, info, '57-candidatura-perfil-incompleto', 'Candidatura recusada: falta completar o perfil', { change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Os cartões de vaga ganharam o link “Destacar minha experiência para esta vaga” (ajuda da IA focada na vaga, CS-0968). Cada vaga ganhou o link “Adaptar currículo e carta para esta vaga”, que leva para a preparação da candidatura. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })

    await page.getByRole('button', { name: 'Completar meu perfil' }).click()
    await expect(page).toHaveURL(/\/meu-perfil$/)
    await expect(page.getByText('• Falta um telefone com DDD.')).toBeVisible()
  })
})

test.describe('Sair', () => {
  test('sair com confirmação', async ({ page }, info) => {
    await loginAs(page, 'candidate')
    await page.goto('/vagas')
    await expect(page.getByText('Contador(a) consultor(a)')).toBeVisible()
    // CS-1131: "Sair" fica no menu da conta, no nome do usuário (candidato comum: só "Sair")
    await page.getByRole('banner').locator('button[aria-haspopup="menu"]').click()
    await expect(page.getByRole('menuitem')).toHaveText(['Sair'])
    await page.getByRole('menuitem', { name: 'Sair' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Sair' })).toBeVisible()
    await expect(dialog(page)).toContainText('Tem certeza que deseja sair?')
    await shot(page, info, '58-sair-confirmar', 'Sair: confirmação', { fullPage: false, change: 'Novo menu do candidato no topo (Vagas sugeridas, Minhas candidaturas, Interesses recebidos, Meu perfil, Ajuda). Ao fundo, os cartões das vagas agora têm o link “Adaptar currículo e carta para esta vaga”. Acessibilidade: no cartão do perfil, “Olá”, o e-mail e o resumo passaram a 18 px, mais escuros, para ler sem esforço.' })

    await dialog(page).getByRole('button', { name: 'Confirmar' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('button', { name: 'Começar minha jornada' })).toBeVisible()
    expect(await storage(page, 'token')).toBeNull()
    await expect(page.locator('img[src="/assets/hero.jpg"]')).toHaveJSProperty('complete', true)
    await shot(page, info, '59-sair-concluido', 'Depois de sair: volta para a página inicial, sem sessão', { change: 'Acessibilidade: o selo “Plataforma Inclusiva” ganhou fundo escuro e letra de 16 px, para ser lido sobre a foto.' })
  })
})
