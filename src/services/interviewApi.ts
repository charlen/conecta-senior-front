/**
 * Entrevista guiada por voz (/comecar/entrevista): every call of the interview contract lives
 * here (Titan CS-1031, agente B no backend). All routes need a candidate session.
 *
 *   GET  /interview/consent                 → { accepted, term_version, accepted_at }
 *   PUT  /interview/consent                 { term_version } → idem
 *   POST /interview/sessions                → SessionState (resumes the open one) | 412 consent_required | 503 no_script
 *   POST /interview/sessions/:id/answer     { text, source } → SessionState
 *   POST /interview/sessions/:id/skip       → SessionState | 409 required
 *   POST /interview/sessions/:id/finish     → { session, suggestions_created, review_path, suggestions? }
 *
 * The question audio uses POST /voice/synthesize (voiceApi.synthesize).
 * Mappers fill defaults so the screen never branches on undefined (backend built in parallel).
 */
import type { SuggestionSession } from '../types/aiResume'
import type { AnswerSource, InterviewConsent, InterviewFinish, InterviewSession, InterviewTurn } from '../types/interview'
import { toSession as toSuggestionSession } from './aiResumeApi'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

/** Version of the voice consent text shown on the interview consent screen (CS-1062). */
export const VOICE_TERM_VERSION = '2026-11-v1'

/** Where the review page finds the suggestions the interview created (see MelhorarCurriculoPage). */
export const INTERVIEW_SUGGESTIONS_KEY = 'cs_entrevista_sugestoes'

export type InterviewErrorKind =
  | 'no_session'
  | 'session_expired'
  | 'consent_required'
  | 'no_script'
  | 'required'
  | 'network'
  | 'other'

const MESSAGES: Record<InterviewErrorKind, string> = {
  no_session: 'Para fazer a entrevista, entre na sua conta.',
  session_expired: 'Sua sessão expirou. Entre de novo para continuar a entrevista.',
  consent_required: 'Antes de começar, precisamos da sua autorização para usar a voz.',
  no_script: 'A entrevista por voz não está disponível agora. Você pode preencher seu perfil digitando.',
  required: 'Esta pergunta é importante para o seu perfil e não pode ser pulada. Responda do jeito que conseguir.',
  network: 'Não conseguimos falar com o servidor. Confira sua internet e tente de novo.',
  other: 'Algo deu errado do nosso lado. Tente de novo em alguns instantes.'
}

export class InterviewError extends Error {
  kind: InterviewErrorKind
  status: number
  constructor(kind: InterviewErrorKind, status = 0, message?: string) {
    super(message || MESSAGES[kind])
    this.name = 'InterviewError'
    this.kind = kind
    this.status = status
  }
}

function errorFor(status: number, code: string, message: string): InterviewError {
  if (status === 401) return new InterviewError('session_expired', status)
  if (code === 'consent_required' || status === 412) return new InterviewError('consent_required', status)
  if (code === 'no_script') return new InterviewError('no_script', status)
  if (code === 'required') return new InterviewError('required', status)
  // Backend pt-BR message when it sent one (e.g. 422), else our generic text.
  return new InterviewError('other', status, message)
}

async function call(method: 'GET' | 'PUT' | 'POST', path: string, body?: unknown): Promise<unknown> {
  const token = localStorage.getItem('token')
  if (!token) throw new InterviewError('no_session')
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new InterviewError('network')
  }
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null
  if (!res.ok) {
    const code = typeof data?.error === 'string' ? data.error : ''
    const message = typeof data?.message === 'string' ? data.message : ''
    throw errorFor(res.status, code, message)
  }
  return data ?? {}
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const str = (v: unknown) => (typeof v === 'string' ? v : '')

export function toConsent(raw: unknown): InterviewConsent {
  const r = (raw ?? {}) as Record<string, unknown>
  return { accepted: r.accepted === true, term_version: str(r.term_version) || VOICE_TERM_VERSION, accepted_at: str(r.accepted_at) || null }
}

function toTurn(raw: unknown): InterviewTurn | null {
  const r = raw as Record<string, unknown> | null | undefined
  if (!r || typeof r !== 'object' || !str(r.text).trim()) return null
  return {
    question_id: str(r.question_id),
    block_id: str(r.block_id),
    block_title: str(r.block_title),
    kind: r.kind === 'followup' ? 'followup' : 'question',
    text: str(r.text).trim(),
    optional: r.optional === true,
    followups_done: num(r.followups_done)
  }
}

export function toInterviewSession(raw: unknown): InterviewSession {
  const r = (raw ?? {}) as Record<string, unknown>
  const p = (r.progress ?? {}) as Record<string, unknown>
  const persona = (r.persona ?? {}) as Record<string, unknown>
  const ev = r.last_evaluation as Record<string, unknown> | null | undefined
  const turn = toTurn(r.turn)
  return {
    id: num(r.id),
    status: r.status === 'completed' || r.status === 'abandoned' ? r.status : 'in_progress',
    script_version: num(r.script_version),
    persona: { ...persona, agent_name: str(persona.agent_name) || 'Lia' },
    turn,
    progress: { answered: num(p.answered), total: num(p.total), block_index: num(p.block_index), block_count: num(p.block_count) },
    last_evaluation: ev && typeof ev === 'object' ? { sufficient: ev.sufficient !== false, reason: str(ev.reason) } : null,
    // No turn left means there is nothing to ask: the front finishes.
    done: r.done === true || turn === null
  }
}

function toFinish(raw: unknown): InterviewFinish {
  const r = (raw ?? {}) as Record<string, unknown>
  const suggestions: SuggestionSession | undefined = r.suggestions && typeof r.suggestions === 'object' ? toSuggestionSession(r.suggestions) : undefined
  const path = str(r.review_path)
  return {
    session: toInterviewSession(r.session),
    suggestions_created: num(r.suggestions_created),
    // Only a path inside this site (never an absolute URL from the response).
    review_path: path.startsWith('/') && !path.startsWith('//') ? path : '/melhorar-curriculo',
    ...(suggestions ? { suggestions } : {})
  }
}

export const interviewApi = {
  async getConsent(): Promise<InterviewConsent> {
    return toConsent(await call('GET', '/interview/consent'))
  },
  async acceptConsent(termVersion = VOICE_TERM_VERSION): Promise<InterviewConsent> {
    return toConsent({ accepted: true, term_version: termVersion, ...((await call('PUT', '/interview/consent', { term_version: termVersion })) as object) })
  },
  async start(): Promise<InterviewSession> {
    return toInterviewSession(await call('POST', '/interview/sessions'))
  },
  async answer(id: number, text: string, source: AnswerSource): Promise<InterviewSession> {
    return toInterviewSession(await call('POST', `/interview/sessions/${id}/answer`, { text, source }))
  },
  async skip(id: number): Promise<InterviewSession> {
    return toInterviewSession(await call('POST', `/interview/sessions/${id}/skip`))
  },
  async finish(id: number): Promise<InterviewFinish> {
    return toFinish(await call('POST', `/interview/sessions/${id}/finish`))
  }
}
