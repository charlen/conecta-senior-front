/**
 * Group "Entrevista por voz" (/comecar/entrevista, Titan CS-1031: CS-1046..1051, CS-1062):
 * consent, question spoken and shown, record → check → re-record → send, follow-up
 * (aprofundamento), type at any time, skip, "continuar depois" resumes, finish → review of
 * the suggestions, microphone blocked, no published script, no session, and the new
 * destinations of "Responder falando" (método, perfil) and of Continuar in /comecar/voz.
 * Prints e01–e09 (letter prefix: 01–99 are taken, see fixtures/shots.ts).
 * Data/handlers: fixtures/entrevistaData.ts.
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { CLOSING, FOLLOWUP_TEXT, GREETING, INTERVIEW_QUESTIONS, REVIEW_PATH, VOICE_TERM, fakeMicrophone, fakeSpeaker, useInterview } from './fixtures/entrevistaData'
import { useAiResume } from './fixtures/iaCurriculoData'
import { API } from './fixtures/mockApi'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

const h1 = (page: Page) => page.getByRole('heading', { level: 1, name: 'Entrevista por voz' })
const pergunta = (page: Page, n: number, detalhe = false) =>
  page.getByRole('heading', { level: 2, name: detalhe ? `Pergunta ${n} de 3: só mais um detalhe` : `Pergunta ${n} de 3` })
const turno = (page: Page) => page.getByTestId('entrevista-turno')
const plays = (page: Page) => page.evaluate(() => (window as unknown as { __plays: number }).__plays)
const resposta = (page: Page) => page.locator('#entrevista-resposta')
const blurActive = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

test.describe.configure({ timeout: 90_000 })

test.describe('Entrevista por voz', () => {
  test('método → entrevista: consentimento de voz e a primeira pergunta falada e escrita', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await loginAs(page, 'newCandidate')
    const iv = useInterview(api)
    await page.goto('/comecar/metodo')
    await page.getByRole('button', { name: 'Responder falando Ouça as perguntas e responda falando, como numa conversa', exact: true }).click()
    await expect(page).toHaveURL(/\/comecar\/entrevista$/)
    await expect(h1(page)).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Antes de começar' })).toBeVisible()
    await expect(page.getByText('O microfone só liga quando você toca no botão de gravar.')).toBeVisible()
    // Nothing starts before the consent
    expect(api.calls.filter(c => c.startsWith('POST /interview') || c.startsWith('POST /voice'))).toEqual([])
    await shot(page, info, 'e01-entrevista-consentimento', 'Entrevista por voz: autorização para usar a voz antes de começar', {
      change: 'O termo agora diz que a gravação não é guardada, o tempo máximo de cada resposta, por quanto tempo o texto fica guardado e onde apagar as respostas.'
    })

    await page.getByRole('button', { name: 'Começar a entrevista' }).click()
    await expect(page.getByText('Marque a caixa acima para começar.')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: 'Li e concordo em usar minha voz e minhas respostas nesta entrevista.' })).toBeFocused()
    expect(api.calls).not.toContain('PUT /interview/consent')

    await page.getByRole('checkbox', { name: 'Li e concordo em usar minha voz e minhas respostas nesta entrevista.' }).check()
    await page.getByRole('button', { name: 'Começar a entrevista' }).click()
    await expect(pergunta(page, 1)).toBeVisible()
    expect(api.lastBody('PUT /interview/consent')).toEqual({ term_version: VOICE_TERM })
    await expect(turno(page)).toHaveText(`Lia pergunta:${INTERVIEW_QUESTIONS[0].text}`)
    await expect(turno(page)).toHaveAttribute('aria-live', 'polite')
    await expect(page.getByRole('progressbar', { name: 'Andamento da entrevista' })).toHaveAttribute('aria-valuetext', '0 de 3 perguntas respondidas')
    await expect(page.getByText('Parte 1 de 3: Sua trajetória')).toBeVisible()
    // The agent speaks the question (GET /interview/sessions/:id/turn/audio, CS-1043)
    await expect.poll(() => plays(page)).toBe(1)
    // A new session opens with the persona's greeting, shown and spoken before the question (CS-1038)
    await expect(page.getByTestId('entrevista-saudacao')).toHaveText(GREETING)
    expect(iv.spoken).toEqual([`${GREETING} ${INTERVIEW_QUESTIONS[0].text}`])
    // Greeting + question go together through /voice/synthesize; the next turns use the turn audio (CS-1043)
    // Required question: no "Pular"
    await expect(page.getByRole('button', { name: 'Pular esta pergunta' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Ouvir de novo' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Responder falando' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Prefiro digitar' })).toBeEnabled()
    await blurActive(page)
    await shot(page, info, 'e02-entrevista-pergunta', 'Entrevista por voz: a pergunta em letra grande, ouvir de novo, responder falando ou digitando', {
      change: 'Mudou: na primeira pergunta de uma entrevista nova, a saudação da entrevistadora (definida no roteiro) aparece acima da pergunta e é falada antes dela.'
    })

    // "Ouvir de novo" plays again without asking the server for the audio again
    await page.getByRole('button', { name: 'Ouvir de novo' }).click()
    await expect.poll(() => plays(page)).toBe(2)
    expect(iv.spoken).toHaveLength(1)
  })

  test('responder falando: gravar, conferir, gravar de novo, corrigir, enviar e o aprofundamento', async ({ page, api }, info) => {
    // CS-1128: records the cache mode of each turn audio fetch (routing disables the HTTP cache in the test)
    await page.addInitScript(() => {
      const w = window as unknown as { __turnAudioCache: string[] }
      w.__turnAudioCache = []
      const original = window.fetch.bind(window)
      window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes('/turn/audio')) w.__turnAudioCache.push(init?.cache ?? 'default')
        return original(input, init)
      }
    })
    await fakeSpeaker(page)
    await fakeMicrophone(page)
    await loginAs(page, 'newCandidate')
    const iv = useInterview(api, { consent: true })
    const falas = ['Eu era contador.', 'Eu era contador na Padaria Centrall.']
    api.on('POST /voice/transcribe', () => ({ body: { text: falas.shift() ?? 'Eu cuidava do caixa e dos impostos.' } }))
    const releaseStt = api.hold('POST /voice/transcribe')
    await page.goto('/comecar/entrevista')
    await expect(pergunta(page, 1)).toBeVisible()

    await page.getByRole('button', { name: 'Responder falando' }).click()
    const gravando = page.getByRole('button', { name: 'Terminei de falar' })
    await expect(gravando).toBeEnabled()
    await expect(page.locator('#entrevista-microfone')).toHaveText('O microfone está ligado. Fale com calma e toque no botão quando terminar.')
    await expect(page.getByRole('button', { name: 'Continuar depois' })).toBeDisabled()
    await page.mouse.move(0, 0)
    await shot(page, info, 'e03-entrevista-gravando', 'Entrevista por voz: gravando a resposta, com o botão "Terminei de falar"', {
      change: 'Mudou: a saudação da entrevistadora aparece acima da primeira pergunta.'
    })

    const transcribe = page.waitForRequest(r => r.method() === 'POST' && r.url() === `${API}/voice/transcribe`)
    await gravando.click()
    await expect(page.getByRole('button', { name: 'Escrevendo o que você disse…' })).toBeDisabled()
    expect((await transcribe).headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/)
    releaseStt()

    const conferir = page.getByRole('region', { name: 'O que entendemos' })
    await expect(resposta(page)).toHaveValue('Eu era contador.')
    await expect(resposta(page)).toBeFocused()
    await expect(conferir.getByRole('button', { name: 'Está certo, enviar' })).toBeVisible()

    // Gravar de novo replaces the text
    await conferir.getByRole('button', { name: 'Gravar de novo' }).click()
    await page.getByRole('button', { name: 'Terminei de falar' }).click()
    await expect(resposta(page)).toHaveValue('Eu era contador na Padaria Centrall.')
    await blurActive(page)
    await shot(page, info, 'e04-entrevista-conferir', 'Entrevista por voz: confira o que entendemos, corrija se precisar, envie ou grave de novo', {
      change: 'Mudou: a saudação da entrevistadora aparece acima da primeira pergunta.'
    })

    // A wrong word is fixed by typing in the same box
    await resposta(page).fill('Eu era contador na Padaria Central.')
    await page.getByRole('button', { name: 'Está certo, enviar' }).click()

    // The answer was not enough: the agent asks for a bit more (follow-up)
    await expect(pergunta(page, 1, true)).toBeVisible()
    await expect(turno(page)).toHaveText(`Lia quer saber um pouco mais:${FOLLOWUP_TEXT}`)
    await expect(pergunta(page, 1, true)).toBeFocused()
    expect(api.lastBody('POST /interview/sessions/:id/answer')).toMatchObject({ text: 'Eu era contador na Padaria Central.', source: 'voice' })
    await expect.poll(() => iv.spoken).toEqual([`${GREETING} ${INTERVIEW_QUESTIONS[0].text}`, FOLLOWUP_TEXT])
    await expect(page.getByTestId('entrevista-saudacao')).toHaveCount(0)
    expect(iv.turnAudios).toBe(1)
    await blurActive(page)
    await shot(page, info, 'e05-entrevista-aprofundamento', 'Entrevista por voz: a Lia pede um exemplo quando a resposta ficou curta')

    await page.getByRole('button', { name: 'Responder falando' }).click()
    await page.getByRole('button', { name: 'Terminei de falar' }).click()
    await expect(resposta(page)).toHaveValue('Eu cuidava do caixa e dos impostos.')
    await page.getByRole('button', { name: 'Está certo, enviar' }).click()
    await expect(pergunta(page, 2)).toBeVisible()
    await expect(page.getByRole('progressbar', { name: 'Andamento da entrevista' })).toHaveAttribute('aria-valuetext', '1 de 3 perguntas respondidas')
    expect(iv.answers.map(a => [a.kind, a.source])).toEqual([['question', 'voice'], ['followup', 'voice']])
    // CS-1128: every turn fetches its own audio, bypassing the browser cache (same URL on every turn)
    await expect.poll(() => iv.spoken.at(-1)).toBe(INTERVIEW_QUESTIONS[1].text)
    expect(iv.turnAudios).toBe(2)
    expect(await page.evaluate(() => (window as unknown as { __turnAudioCache: string[] }).__turnAudioCache)).toEqual(['no-store', 'no-store'])
  })

  test('digitar a qualquer momento, pular uma pergunta e, no fim, revisar as sugestões', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await loginAs(page, 'candidate')
    const iv = useInterview(api, { consent: true })
    const ai = useAiResume(api, { consent: true })
    await page.goto('/comecar/entrevista')
    await expect(pergunta(page, 1)).toBeVisible()

    await page.getByRole('button', { name: 'Prefiro digitar' }).click()
    await expect(page.getByRole('region', { name: 'Responder digitando' })).toBeVisible()
    await expect(page.getByLabel('Sua resposta')).toBeFocused()
    await page.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(page.getByRole('alert')).toHaveText('Escreva sua resposta antes de enviar.')
    expect(api.calls).not.toContain('POST /interview/sessions/12/answer')
    await page.getByLabel('Sua resposta').fill('Fui contadora por 30 anos.')
    await blurActive(page)
    await shot(page, info, 'e06-entrevista-digitando', 'Entrevista por voz: responder digitando, com a opção de voltar a falar', {
      change: 'Mudou: a saudação da entrevistadora aparece acima da primeira pergunta.'
    })
    await page.getByRole('button', { name: 'Enviar resposta' }).click()

    await expect(pergunta(page, 1, true)).toBeVisible()
    await page.getByRole('button', { name: 'Prefiro digitar' }).click()
    await page.getByLabel('Sua resposta').fill('Eu fechava o balanço todo mês.')
    await page.getByRole('button', { name: 'Enviar resposta' }).click()

    // Optional question: "Pular esta pergunta"
    await expect(pergunta(page, 2)).toBeVisible()
    await expect(page.getByText('Parte 2 de 3: Suas conquistas')).toBeVisible()
    await page.getByRole('button', { name: 'Pular esta pergunta' }).click()
    await expect(pergunta(page, 3)).toBeVisible()
    expect(iv.skipped).toEqual(['orgulho'])

    await page.getByRole('button', { name: 'Prefiro digitar' }).click()
    await page.getByLabel('Sua resposta').fill('Meio período, perto de casa.')
    await page.getByRole('button', { name: 'Enviar resposta' }).click()

    // Last answer → finish → the review screen with the interview suggestions
    await expect(page).toHaveURL(new RegExp(`${REVIEW_PATH.replace('?', '\\?')}$`))
    expect(api.calls).toContain('POST /interview/sessions/12/finish')
    // The persona's closing was spoken before the review opened (CS-1038)
    expect(iv.spoken.at(-1)).toBe(CLOSING)
    expect(iv.answers.map(a => a.source)).toEqual(['text', 'text', 'text'])
    await expect(page.getByText('Estas sugestões vêm das respostas da sua entrevista.', { exact: false })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Sugestões para o seu currículo' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Gerar sugestões' })).toHaveCount(0)
    expect(ai.generated).toBe(0)
    await expect(page.getByText('Analisando seu currículo…')).toHaveCount(0)
    await expect(page.getByText('Carregando versões…')).toHaveCount(0)
    await blurActive(page)
    await shot(page, info, 'e07-entrevista-revisao', 'Entrevista por voz: ao terminar, a revisão das sugestões que vieram da entrevista')
    // The stored suggestions are used once
    expect(await page.evaluate(() => sessionStorage.getItem('cs_entrevista_sugestoes'))).toBeNull()
  })

  test('continuar depois: sai e, ao voltar, a entrevista retoma de onde parou', async ({ page, api }) => {
    await fakeSpeaker(page)
    await loginAs(page, 'candidate')
    const iv = useInterview(api, { consent: true })
    await page.goto('/comecar/entrevista')
    for (const texto of ['Fui contadora.', 'Eu fechava o balanço.']) {
      await page.getByRole('button', { name: 'Prefiro digitar' }).click()
      await page.getByLabel('Sua resposta').fill(texto)
      await page.getByRole('button', { name: 'Enviar resposta' }).click()
      await expect(page.getByRole('button', { name: 'Prefiro digitar' })).toBeVisible()
    }
    await expect(pergunta(page, 2)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continuar depois' })).toHaveAccessibleDescription('Suas respostas ficam guardadas. Quando voltar, continuamos de onde você parou.')
    await page.getByRole('button', { name: 'Continuar depois' }).click()
    await expect(page).toHaveURL(/\/meu-perfil$/)

    await page.goto('/comecar/entrevista')
    await expect(pergunta(page, 2)).toBeVisible()
    await expect(turno(page)).toContainText(INTERVIEW_QUESTIONS[1].text)
    expect(iv.starts).toBe(2)
    expect(api.calls).not.toContain('PUT /interview/consent')
  })

  test('microfone bloqueado explica como liberar e deixa responder digitando', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: async () => { throw new DOMException('denied', 'NotAllowedError') } }
      })
    })
    await loginAs(page, 'newCandidate')
    useInterview(api, { consent: true })
    await page.goto('/comecar/entrevista')
    await page.getByRole('button', { name: 'Responder falando' }).click()
    await expect(page.getByRole('alert')).toContainText('O navegador não deixou usar o microfone.')
    await expect(page.getByRole('alert')).toContainText('Se preferir, responda digitando.')
    await expect(page.getByRole('button', { name: 'Prefiro digitar' })).toBeEnabled()
    expect(api.calls).not.toContain('POST /voice/transcribe')
    await blurActive(page)
    await shot(page, info, 'e08-entrevista-microfone-bloqueado', 'Entrevista por voz: microfone bloqueado, com o passo a passo para liberar')
  })

  test('backend sem o áudio do turno: a pergunta é falada pelo synthesize com a voz e a velocidade do roteiro', async ({ page, api }) => {
    await fakeSpeaker(page)
    await loginAs(page, 'newCandidate')
    const iv = useInterview(api, { consent: true, voice: '12', speechRate: 0.9 })
    // Older backend: the turn audio route does not exist (CS-1043 fallback).
    api.on('GET /interview/sessions/:id/turn/audio', () => ({ status: 404, body: { error: 'not found' } }))
    await page.goto('/comecar/entrevista')
    await expect(pergunta(page, 1)).toBeVisible()
    await expect.poll(() => iv.synthesized.length).toBe(1)
    expect(iv.synthesized[0]).toEqual({ text: `${GREETING} ${INTERVIEW_QUESTIONS[0].text}`, voice_profile_id: '12', speech_rate: 0.9 })
  })

  test('sem roteiro publicado: avisa e oferece preencher digitando', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await loginAs(page, 'newCandidate')
    useInterview(api, { consent: true })
    api.on('POST /interview/sessions', () => ({ status: 503, body: { error: 'no_script' } }))
    await page.goto('/comecar/entrevista')
    await expect(page.getByRole('alert')).toContainText('A entrevista por voz não está disponível agora.')
    await expect(page.getByRole('link', { name: 'Preencher digitando' })).toHaveAttribute('href', '/comecar/passo/1')
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
    await shot(page, info, 'e09-entrevista-indisponivel', 'Entrevista por voz: entrevista indisponível, com o caminho para preencher digitando')
  })

  test('sem sessão vai para o login e volta para a entrevista', async ({ page, api }) => {
    useInterview(api, { consent: true })
    await page.goto('/comecar/entrevista')
    await expect(page).toHaveURL(/\/entrar\?voltar=%2Fcomecar%2Fentrevista$/)
    expect(api.calls.filter(c => c.includes('/interview'))).toEqual([])
  })

  test('erro ao enviar a resposta mantém o texto para tentar de novo', async ({ page, api }) => {
    await fakeSpeaker(page)
    await loginAs(page, 'candidate')
    useInterview(api, { consent: true })
    await page.goto('/comecar/entrevista')
    await page.getByRole('button', { name: 'Prefiro digitar' }).click()
    await page.getByLabel('Sua resposta').fill('Fui contadora.')
    let falhar = true
    api.on('POST /interview/sessions/:id/answer', () => (falhar ? ((falhar = false), { status: 500, body: { error: 'db error' } }) : undefined))
    await page.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(page.getByRole('alert')).toHaveText('Algo deu errado do nosso lado. Tente de novo em alguns instantes.')
    await expect(page.getByLabel('Sua resposta')).toHaveValue('Fui contadora.')
    await page.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(pergunta(page, 1, true)).toBeVisible()
  })
})

test.describe('Novos destinos da voz (CS-1051)', () => {
  test('Meu perfil: "Responder falando" abre a entrevista', async ({ page, api }) => {
    await fakeSpeaker(page)
    await loginAs(page, 'candidate')
    useInterview(api)
    await page.goto('/meu-perfil')
    const sec = page.getByRole('region', { name: 'Atualizar meu perfil' })
    await sec.getByRole('button', { name: 'Responder falando Ouça as perguntas e responda falando, como numa conversa', exact: true }).click()
    await expect(page).toHaveURL(/\/comecar\/entrevista$/)
    await expect(h1(page)).toBeVisible()
  })

  test('/comecar/voz: Continuar leva para a entrevista (não mais para o formulário antigo)', async ({ page, api }) => {
    await fakeSpeaker(page)
    await fakeMicrophone(page)
    await loginAs(page, 'newCandidate')
    useInterview(api, { consent: true })
    await page.goto('/comecar/voz')
    await page.getByRole('button', { name: 'Toque para começar a falar' }).click()
    await expect(page.getByRole('status')).toHaveText('O microfone está ligado.')
    await page.clock.runFor(5000)
    await expect(page.getByRole('region', { name: 'O que entendemos' })).toBeVisible()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page).toHaveURL(/\/comecar\/entrevista$/)
    await expect(pergunta(page, 1)).toBeVisible()
  })
})
