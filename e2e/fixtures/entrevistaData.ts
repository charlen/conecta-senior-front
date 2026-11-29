/**
 * Data and handlers of the voice interview (e2e/entrevista.spec.ts, Titan CS-1031).
 *
 * The backend of /interview/* is being built in parallel (agente B); these handlers follow
 * the shared contract (see src/services/interviewApi.ts):
 *   GET/PUT /interview/consent            -> { accepted, term_version, accepted_at }
 *   POST    /interview/sessions           -> SessionState (resumes the open one) | 412 consent_required | 503 no_script
 *   POST    /interview/sessions/:id/answer { text, source } -> SessionState
 *   POST    /interview/sessions/:id/skip   -> SessionState | 409 required
 *   POST    /interview/sessions/:id/finish -> { session, suggestions_created, review_path, suggestions }
 *   GET     /interview/sessions/:id/turn/audio -> audio of the current turn (CS-1043)
 *   DELETE  /interview/sessions/me         -> { deleted_sessions, discarded_suggestions } (CS-1064)
 *   POST    /voice/synthesize { text, voice_profile_id?, speech_rate? } -> audio bytes (CS-1069; fallback
 *           of the screen when the turn audio route is missing)
 *   GET     /interview/limits (default handler in mockApi.ts)
 *
 * The script has 3 questions in 3 blocks. The first answer to the first question is judged
 * "insufficient" once, so the next turn is a follow-up (aprofundamento).
 *
 * HOW TO EXTEND
 * - `useInterview(api, { consent })` registers every handler and returns the in-memory state
 *   (`iv.answers`, `iv.skipped`, `iv.spoken`...) for assertions.
 * - Override one endpoint after it with `api.on(...)` (the last registered wins).
 */
import type { Page } from '@playwright/test'
import { AI_SUGGESTIONS } from './iaCurriculoData'
import { FIXED_NOW } from './data'
import type { MockApi, MockReply, MockRequest } from './mockApi'

export const INTERVIEW_QUESTIONS = [
  { id: 'dia_a_dia', block_id: 'trajetoria', block_title: 'Sua trajetória', text: 'Conte como era o seu dia a dia no último trabalho.', required: true },
  { id: 'orgulho', block_id: 'conquistas', block_title: 'Suas conquistas', text: 'Do que você mais se orgulha no seu trabalho?', required: false },
  { id: 'procura', block_id: 'objetivo', block_title: 'O que você procura', text: 'Que tipo de trabalho você procura agora?', required: false }
] as const

/** Current version of the voice consent term (CS-1063: says the audio is not kept and how long the text is). */
export const VOICE_TERM = '2026-11-v2'
/** Persona greeting/closing of the mocked session (CS-1038). */
export const GREETING = 'Olá! Eu sou a Lia.'
export const CLOSING = 'Obrigada!'
export const FOLLOWUP_TEXT = 'Que bom! Pode me dar um exemplo de uma tarefa que era sua?'
export const REVIEW_PATH = '/melhorar-curriculo?origem=entrevista'
/** The interview suggestions go to the same review screen as the AI résumé (ids decidable there). */
export const INTERVIEW_SUGGESTIONS = AI_SUGGESTIONS.filter(s => s.id === 'sug-resumo' || s.id === 'sug-conquista-2')

export type InterviewMockState = {
  consent: { accepted: boolean; term_version: string; accepted_at: string | null }
  session: { id: number; index: number; followup: boolean; followupsDone: number; status: 'in_progress' | 'completed'; endedBy?: 'time_limit' | 'turn_limit' } | null
  answers: { question_id: string; kind: string; text: string; source: string }[]
  skipped: string[]
  /** Texts spoken: the current turn of GET .../turn/audio, or the text sent to /voice/synthesize */
  spoken: string[]
  /** Turn audio requests (GET /interview/sessions/:id/turn/audio) */
  turnAudios: number
  /** DELETE /interview/sessions/me calls */
  deletes: number
  /** Full bodies sent to /voice/synthesize (voice profile and speed of the persona, CS-1069) */
  synthesized: Record<string, unknown>[]
  starts: number
}

const err = (status: number, error: string, message?: string): MockReply => ({ status, body: message ? { error, message } : { error } })
const candidateOnly = (req: MockRequest): MockReply | undefined =>
  !req.user ? err(401, 'missing token') : req.role !== 'candidate' ? err(403, 'Disponível apenas para candidatos.') : undefined

export function useInterview(api: MockApi, opts: { consent?: boolean; voice?: string; speechRate?: number } = {}): InterviewMockState {
  const iv: InterviewMockState = {
    consent: opts.consent ? { accepted: true, term_version: VOICE_TERM, accepted_at: FIXED_NOW.toISOString() } : { accepted: false, term_version: VOICE_TERM, accepted_at: null },
    session: null,
    answers: [],
    skipped: [],
    spoken: [],
    synthesized: [],
    turnAudios: 0,
    deletes: 0,
    starts: 0
  }

  const stateOf = (lastEvaluation: { sufficient: boolean; reason: string } | null = null) => {
    const s = iv.session!
    const q = INTERVIEW_QUESTIONS[s.index]
    const done = !q
    return {
      id: s.id,
      status: s.status,
      script_version: 1,
      persona: { agent_name: 'Lia', greeting: GREETING, closing: CLOSING, tone: 'acolhedor', voice: opts.voice ?? '', speech_rate: opts.speechRate ?? 1 },
      turn: done
        ? null
        : {
            question_id: q.id,
            block_id: q.block_id,
            block_title: q.block_title,
            kind: s.followup ? 'followup' : 'question',
            text: s.followup ? FOLLOWUP_TEXT : q.text,
            optional: !q.required,
            followups_done: s.followupsDone
          },
      progress: { answered: Math.min(s.index, INTERVIEW_QUESTIONS.length), total: INTERVIEW_QUESTIONS.length, block_index: Math.min(s.index, INTERVIEW_QUESTIONS.length - 1), block_count: INTERVIEW_QUESTIONS.length },
      last_evaluation: lastEvaluation,
      done,
      ...(s.endedBy ? { ended_by: s.endedBy } : {})
    }
  }
  const next = () => {
    iv.session!.index++
    iv.session!.followup = false
    iv.session!.followupsDone = 0
  }
  const sessionFor = (req: MockRequest) => (iv.session && String(iv.session.id) === req.params.id ? iv.session : null)

  api.on('GET /interview/consent', req => candidateOnly(req) ?? { body: iv.consent })
  api.on('PUT /interview/consent', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const { term_version } = (req.body ?? {}) as { term_version?: string }
    if (!term_version) return err(400, 'invalid_term', 'Informe a versão do termo.')
    iv.consent = { accepted: true, term_version, accepted_at: FIXED_NOW.toISOString() }
    return { body: iv.consent }
  })
  api.on('POST /interview/sessions', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    if (!iv.consent.accepted) return { status: 412, body: { error: 'consent_required' } }
    iv.starts++
    if (!iv.session || iv.session.status !== 'in_progress') iv.session = { id: 12, index: 0, followup: false, followupsDone: 0, status: 'in_progress' }
    return { status: iv.starts === 1 ? 201 : 200, body: stateOf() }
  })
  api.on('POST /interview/sessions/:id/answer', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const s = sessionFor(req)
    if (!s) return err(404, 'not_found')
    const { text, source } = (req.body ?? {}) as { text?: string; source?: string }
    if (!text?.trim() || (source !== 'voice' && source !== 'text')) return err(400, 'invalid_answer', 'Envie o texto da resposta.')
    const q = INTERVIEW_QUESTIONS[s.index]
    iv.answers.push({ question_id: q.id, kind: s.followup ? 'followup' : 'question', text, source })
    // First answer of the first question: not enough yet → one follow-up.
    if (s.index === 0 && !s.followup) {
      s.followup = true
      s.followupsDone = 1
      return { body: stateOf({ sufficient: false, reason: 'faltou uma responsabilidade concreta' }) }
    }
    next()
    return { body: stateOf({ sufficient: true, reason: '' }) }
  })
  api.on('POST /interview/sessions/:id/skip', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const s = sessionFor(req)
    if (!s) return err(404, 'not_found')
    const q = INTERVIEW_QUESTIONS[s.index]
    if (q.required) return err(409, 'required', 'Esta pergunta não pode ser pulada.')
    iv.skipped.push(q.id)
    next()
    return { body: stateOf() }
  })
  api.on('POST /interview/sessions/:id/finish', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const s = sessionFor(req)
    if (!s) return err(404, 'not_found')
    s.status = 'completed'
    return {
      body: {
        session: stateOf(),
        suggestions_created: INTERVIEW_SUGGESTIONS.length,
        review_path: REVIEW_PATH,
        suggestions: { sessao_id: 'entrevista-12', modelo: 'modelo-e2e', criado_em: FIXED_NOW.toISOString(), sugestoes: INTERVIEW_SUGGESTIONS }
      }
    }
  })
  api.on('GET /interview/sessions/:id/turn/audio', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const s = sessionFor(req)
    if (!s) return err(404, 'session_not_found')
    const turn = stateOf().turn
    if (!turn) return err(409, 'no_turn')
    iv.turnAudios++
    iv.spoken.push(turn.text)
    return { body: 'RIFF-e2e', headers: { 'content-type': 'audio/wav' } }
  })
  api.on('DELETE /interview/sessions/me', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    iv.deletes++
    const deleted = iv.session ? 1 : 0
    iv.session = null
    iv.answers = []
    return { body: { deleted_sessions: deleted, discarded_suggestions: deleted } }
  })
  api.on('POST /voice/synthesize', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    iv.spoken.push(String((req.body as { text?: string } | null)?.text ?? ''))
    iv.synthesized.push((req.body ?? {}) as Record<string, unknown>)
    return { body: 'RIFF-e2e', headers: { 'content-type': 'audio/wav' } }
  })
  return iv
}

/**
 * Headless browsers in the container have no speaker: `play()` resolves at once and the
 * audio "ends" right away, so the screen is back to "Ouvir de novo". Calls are counted in
 * window.__plays (one per question spoken).
 */
export async function fakeSpeaker(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __plays: number }
    w.__plays = 0
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__plays++
      queueMicrotask(() => this.dispatchEvent(new Event('ended')))
      return Promise.resolve()
    }
    HTMLMediaElement.prototype.pause = function () {}
  })
}

/** Fake microphone + MediaRecorder (webm/opus like Chrome): stop() delivers a tiny Blob. */
export async function fakeMicrophone(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [] }) as unknown as MediaStream }
    })
    class FakeRecorder {
      static isTypeSupported = (t: string) => t === 'audio/webm;codecs=opus'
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
  })
}
