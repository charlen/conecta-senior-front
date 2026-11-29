/**
 * Entrevista por voz: LGPD e limites (Titan CS-1043, CS-1044, CS-1063, CS-1064).
 * - Meu perfil: "Apagar minhas respostas da entrevista" com confirmação (DELETE /interview/sessions/me);
 * - consentimento: prazo de retenção vindo de GET /interview/limits;
 * - limites: tempo da gravação (aviso e parada automática), entrevistas por dia (429),
 *   fim antecipado por limite (ended_by) e áudio sem som (pede para gravar de novo);
 * - /privacidade com o prazo configurado.
 * Prints i01–i06 (letter prefix i: this group).
 * Data/handlers: fixtures/entrevistaData.ts (+ GET /interview/limits in fixtures/mockApi.ts).
 */
import type { Page } from '@playwright/test'
import { loginAs } from './fixtures/auth'
import { INTERVIEW_QUESTIONS, fakeMicrophone, fakeSpeaker, useInterview } from './fixtures/entrevistaData'
import { INTERVIEW_LIMITS } from './fixtures/mockApi'
import { shot } from './fixtures/shots'
import { expect, test } from './fixtures/test'

const pergunta = (page: Page, n: number) => page.getByRole('heading', { level: 2, name: `Pergunta ${n} de 3` })
const blurActive = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

test.describe.configure({ timeout: 90_000 })

test.describe('Entrevista por voz: apagar respostas (CS-1064)', () => {
  test('Meu perfil: apagar as respostas pede confirmação, permite cancelar e confirma o que foi apagado', async ({ page, api }, info) => {
    await loginAs(page, 'candidate')
    const iv = useInterview(api, { consent: true })
    await page.goto('/meu-perfil')
    const sec = page.getByRole('region', { name: 'Suas respostas da entrevista por voz' })
    await expect(sec).toContainText('A gravação da sua voz não é guardada.')

    // Cancelar volta ao botão, sem chamar a API
    await sec.getByRole('button', { name: 'Apagar minhas respostas da entrevista' }).click()
    await expect(sec.getByRole('heading', { level: 3, name: 'Apagar suas respostas da entrevista?' })).toBeFocused()
    await sec.getByRole('button', { name: 'Cancelar' }).click()
    await expect(sec.getByRole('button', { name: 'Apagar minhas respostas da entrevista' })).toBeFocused()
    expect(iv.deletes).toBe(0)

    await sec.getByRole('button', { name: 'Apagar minhas respostas da entrevista' }).click()
    const grupo = sec.getByRole('group', { name: 'Apagar suas respostas da entrevista?' })
    await expect(grupo).toContainText('O que você já aceitou continua no seu perfil.')
    await expect(grupo).toContainText('As sugestões da entrevista que você ainda não revisou são descartadas.')
    await blurActive(page)
    await shot(page, info, 'i01-perfil-apagar-respostas-entrevista', 'Meu perfil: confirmar antes de apagar as respostas da entrevista por voz', {
      element: sec,
      change: 'Nova parte em Meu perfil para apagar o texto das respostas da entrevista por voz. Antes de apagar, explica o que sai e o que continua no perfil.'
    })

    // Erro na primeira tentativa: mensagem e o painel continua
    let falhar = true
    api.on('DELETE /interview/sessions/me', () => (falhar ? ((falhar = false), { status: 500, body: { error: 'internal error' } }) : undefined))
    await sec.getByRole('button', { name: 'Sim, apagar minhas respostas' }).click()
    await expect(sec.getByRole('alert')).toHaveText('Não conseguimos apagar agora. Tente de novo em alguns instantes.')
    await sec.getByRole('button', { name: 'Sim, apagar minhas respostas' }).click()
    const ok = sec.getByRole('status')
    await expect(ok).toContainText('Pronto. Suas respostas da entrevista foram apagadas.')
    await expect(ok).toBeFocused()
    expect(api.calls.filter(c => c === 'DELETE /interview/sessions/me')).toHaveLength(2)
    expect(iv.deletes).toBe(1)
    await blurActive(page)
    await shot(page, info, 'i02-perfil-respostas-entrevista-apagadas', 'Meu perfil: respostas da entrevista por voz apagadas', {
      element: sec,
      change: 'Confirmação depois de apagar as respostas da entrevista: o que já foi aceito continua no perfil.'
    })
  })
})

test.describe('Entrevista por voz: retenção e limites (CS-1043, CS-1044, CS-1063)', () => {
  test('o termo mostra o prazo configurado e o link para apagar as respostas', async ({ page, api }) => {
    await fakeSpeaker(page)
    await loginAs(page, 'newCandidate')
    useInterview(api)
    api.on('GET /interview/limits', () => ({ body: { ...INTERVIEW_LIMITS, transcript_retention_days: 180, max_answer_seconds: 120 } }))
    await page.goto('/comecar/entrevista')
    const retencao = page.getByTestId('entrevista-retencao')
    await expect(retencao).toContainText('O texto fica guardado por até 6 meses depois da sua última resposta.')
    await expect(retencao.getByRole('link', { name: 'Meu perfil' })).toHaveAttribute('href', '/meu-perfil#entrevista-respostas')
    await expect(page.getByText('Usamos o áudio só para transformar sua fala em texto. Não guardamos a gravação.')).toBeVisible()
    await expect(page.getByText('Cada resposta pode ter até 2 minutos de gravação.')).toBeVisible()
  })

  test('gravação: avisa quando o tempo está acabando e para sozinha no limite', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await fakeMicrophone(page)
    await loginAs(page, 'newCandidate')
    useInterview(api, { consent: true })
    api.on('GET /interview/limits', () => ({ body: { ...INTERVIEW_LIMITS, max_answer_seconds: 60 } }))
    api.on('POST /voice/transcribe', () => ({ body: { text: 'Eu era contador.' } }))
    await page.goto('/comecar/entrevista')
    await expect(pergunta(page, 1)).toBeVisible()
    await expect(page.locator('#entrevista-microfone')).toHaveText('Toque no microfone e fale (até 1 minuto). Você confere o texto antes de enviar.')

    await page.getByRole('button', { name: 'Responder falando' }).click()
    await expect(page.getByRole('button', { name: 'Terminei de falar' })).toBeEnabled()
    await page.clock.runFor(31_000)
    await expect(page.locator('#entrevista-microfone')).toHaveText('Faltam menos de 30 segundos. A gravação para sozinha no fim do tempo.')
    await page.mouse.move(0, 0)
    await shot(page, info, 'i03-entrevista-tempo-acabando', 'Entrevista por voz: aviso de que o tempo da resposta está acabando', {
      change: 'Durante a gravação, a tela avisa quando faltam 30 e 10 segundos para a gravação parar sozinha.'
    })
    await page.clock.runFor(20_000)
    await expect(page.locator('#entrevista-microfone')).toHaveText('Faltam menos de 10 segundos. A gravação para sozinha no fim do tempo.')
    // No fim do tempo a gravação para sozinha e vai para a transcrição
    await page.clock.runFor(10_000)
    await expect(page.locator('#entrevista-resposta')).toHaveValue('Eu era contador.')
    await page.getByRole('button', { name: 'Está certo, enviar' }).click()
    // O tempo gravado vai junto (limite do tempo total)
    await expect.poll(() => api.lastBody('POST /interview/sessions/:id/answer')).toEqual({ text: 'Eu era contador.', source: 'voice', audio_seconds: 60 })
  })

  test('gravação sem som: pede para gravar de novo', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await fakeMicrophone(page)
    await loginAs(page, 'newCandidate')
    useInterview(api, { consent: true })
    api.on('POST /voice/transcribe', () => ({ body: { text: '' } }))
    await page.goto('/comecar/entrevista')
    await page.getByRole('button', { name: 'Responder falando' }).click()
    await page.getByRole('button', { name: 'Terminei de falar' }).click()
    await expect(page.getByRole('alert')).toHaveText('Não ouvimos nada na gravação. Fale mais perto do microfone e grave de novo.')
    await expect(page.getByRole('button', { name: 'Responder falando' })).toBeEnabled()
    expect(api.calls.filter(c => c.startsWith('POST /interview/sessions/12/answer'))).toEqual([])
    await blurActive(page)
    await shot(page, info, 'i04-entrevista-audio-sem-som', 'Entrevista por voz: gravação sem som, com o pedido para gravar de novo', {
      change: 'Quando a gravação vem sem som (ou o serviço só ouviu ruído), a tela pede para gravar de novo em vez de mostrar um texto vazio.'
    })
  })

  test('limite de entrevistas por dia: explica e oferece preencher digitando', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await loginAs(page, 'newCandidate')
    useInterview(api, { consent: true })
    api.on('POST /interview/sessions', () => ({ status: 429, body: { error: 'daily_limit', message: 'x' } }))
    await page.goto('/comecar/entrevista')
    await expect(page.getByRole('alert')).toContainText('Você já começou muitas entrevistas hoje. Amanhã você pode fazer outra.')
    await expect(page.getByRole('link', { name: 'Preencher digitando' })).toHaveAttribute('href', '/comecar/passo/1')
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
    await shot(page, info, 'i05-entrevista-limite-diario', 'Entrevista por voz: limite de entrevistas por dia', {
      change: 'Quem já começou o máximo de entrevistas do dia vê uma explicação simples e o caminho para preencher digitando.'
    })
  })

  test('um limite encerrou as perguntas: avisa e prepara as sugestões com o que foi dito', async ({ page, api }, info) => {
    await fakeSpeaker(page)
    await loginAs(page, 'candidate')
    useInterview(api, { consent: true })
    // The backend ended the questions: total recorded time passed INTERVIEW_MAX_TOTAL_MINUTES.
    api.on('POST /interview/sessions/:id/answer', () => ({
      body: {
        id: 12, status: 'in_progress', script_version: 1, persona: { agent_name: 'Lia' }, turn: null, last_evaluation: null, done: true, ended_by: 'time_limit',
        progress: { answered: 1, total: INTERVIEW_QUESTIONS.length, block_index: INTERVIEW_QUESTIONS.length, block_count: INTERVIEW_QUESTIONS.length }
      }
    }))
    const release = api.hold('POST /interview/sessions/:id/finish')
    await page.goto('/comecar/entrevista')
    await page.getByRole('button', { name: 'Prefiro digitar' }).click()
    await page.getByLabel('Sua resposta').fill('Fui contadora por 30 anos.')
    await page.getByRole('button', { name: 'Enviar resposta' }).click()
    await expect(page.getByText('Já conversamos bastante! Vamos preparar as sugestões com o que você contou até aqui.')).toBeVisible()
    await shot(page, info, 'i06-entrevista-fim-por-limite', 'Entrevista por voz: tempo total atingido, preparando as sugestões', {
      change: 'Quando a entrevista passa do tempo total configurado, as perguntas acabam e a tela explica que as sugestões vêm do que já foi dito.'
    })
    release()
    await expect(page).toHaveURL(/\/melhorar-curriculo\?origem=entrevista$/)
  })

  test('/privacidade usa o prazo configurado', async ({ page, api }) => {
    api.on('GET /interview/limits', () => ({ body: { ...INTERVIEW_LIMITS, transcript_retention_days: 90 } }))
    await page.goto('/privacidade')
    await expect(page.getByText('fica guardado por até 3 meses depois da sua última resposta', { exact: false })).toBeVisible()
    await expect(page.getByText('Apagar as respostas da entrevista por voz, direto em Meu perfil.')).toBeVisible()
  })
})
