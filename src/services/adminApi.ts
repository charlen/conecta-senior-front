/**
 * Admin panel API (Titan CS-1053, CS-1035, CS-1037): every admin call lives here.
 *
 *   GET    /admin/interview/scripts              -> { items: Script[] }
 *   GET    /admin/interview/scripts/:id          -> Script
 *   POST   /admin/interview/scripts              { name, from_id? } -> Script (draft)
 *   PUT    /admin/interview/scripts/:id          { name, persona, blocks } -> Script | 409 not_draft | 422 invalid_script {details}
 *   POST   /admin/interview/scripts/:id/publish  -> Script | 409 | 422
 *   DELETE /admin/interview/scripts/:id          -> only drafts
 *   POST   /admin/interview/scripts/:id/test-turn { question_id, answer, source, asked?, history?, persona?, blocks? } -> TestTurnResult (CS-1036; nothing is saved)
 *   GET    /admin/ai/status                      -> llm.StatusView (JWT of an admin)
 *
 * Interviewer voice (CS-1069; contract CS-1067, backend CS-1068):
 *   GET    /admin/voice/profiles                 -> { items: VoiceProfile[], active_source: 'db' | 'env_ref' | 'instruct' }
 *   POST   /admin/voice/profiles                 multipart name, ref_text, audio, activate -> VoiceProfile
 *   PUT    /admin/voice/profiles/:id             { name?, ref_text? } -> VoiceProfile
 *   POST   /admin/voice/profiles/:id/activate    -> VoiceProfile
 *   POST   /admin/voice/profiles/deactivate      -> 204 (back to the server default voice)
 *   DELETE /admin/voice/profiles/:id             -> 204
 *   GET    /admin/voice/profiles/:id/audio       -> reference WAV
 *   POST   /admin/voice/preview                  { text, profile_id?, speech_rate? } -> audio
 *   POST   /admin/voice/transcribe               multipart audio -> { text }
 *
 * Errors follow `{ error, message, details? }`. The `to*` mappers fill defaults so the
 * screens never branch on undefined (the backend is built in parallel).
 */
import type { InterviewScript, Persona, ProfileSection, ScriptBlock, ScriptIssue, ScriptQuestion, ScriptStatus } from '../types/interviewScript'
import { PROFILE_SECTIONS } from '../types/interviewScript'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

export class AdminApiError extends Error {
  status: number
  code: string
  details: ScriptIssue[]
  constructor(message: string, status: number, code: string, details: ScriptIssue[] = []) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

const FALLBACK: Record<string, string> = {
  not_draft: 'Este roteiro já foi publicado e não pode mais ser alterado. Crie um rascunho a partir dele.',
  invalid_script: 'O roteiro tem campos para corrigir. Veja os avisos abaixo.',
  forbidden: 'Sua conta não tem acesso ao painel administrativo.',
  ai_unavailable: 'A IA não está configurada nesta instância da API.',
  invalid_audio_duration: 'O áudio precisa ter entre 3 e 30 segundos. O ideal é de 5 a 20 segundos.',
  invalid_audio: 'Não conseguimos ler este áudio. Use um arquivo WAV, MP3, M4A, OGG ou WebM, ou grave de novo.',
  audio_too_large: 'O arquivo passa de 10 MB. Use um trecho menor, de 5 a 20 segundos.',
  voice_unavailable: 'O serviço de voz não respondeu. Tente de novo em alguns instantes.',
  not_found: 'Esta voz não existe mais. Atualize a página.'
}

/** `blocks.0.questions.1.text` and `blocks[0].questions[1].text` -> the bracket form. */
export function normalizePath(path: string): string {
  return path.replace(/\.(\d+)(?=\.|$)/g, '[$1]').replace(/^\$\.?/, '')
}

async function errorFrom(res: Response, fallback: string): Promise<AdminApiError> {
  const body = (await res.json().catch(() => ({}))) as { error?: unknown; message?: unknown; details?: unknown }
  const code = typeof body.error === 'string' ? body.error : ''
  const details = (Array.isArray(body.details) ? body.details : [])
    .map((d: { path?: unknown; field?: unknown; message?: unknown }) => ({
      path: normalizePath(String(d?.path ?? d?.field ?? '')),
      message: String(d?.message ?? '')
    }))
    .filter(d => d.message)
  const message =
    (typeof body.message === 'string' && body.message) ||
    FALLBACK[code] ||
    (res.status === 403 ? FALLBACK.forbidden : fallback)
  return new AdminApiError(message, res.status, code, details)
}

function headers(json = false): Record<string, string> {
  const token = localStorage.getItem('token')
  if (!token) throw new AdminApiError('Sua sessão expirou. Entre novamente para continuar.', 401, 'missing token')
  return json ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { Authorization: `Bearer ${token}` }
}

/** Sends the call; JSON bodies get the JSON header, FormData lets the browser set the boundary. */
async function send(method: string, path: string, fallback: string, body?: unknown): Promise<Response> {
  const form = body instanceof FormData
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: headers(body !== undefined && !form),
      ...(body !== undefined ? { body: form ? body : JSON.stringify(body) } : {})
    })
  } catch (e) {
    if (e instanceof AdminApiError) throw e
    throw new AdminApiError('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.', 0, 'network')
  }
  if (!res.ok) {
    if (res.status === 413) throw new AdminApiError(FALLBACK.audio_too_large, 413, 'audio_too_large')
    if (res.status >= 502 && res.status <= 504) {
      const e = await errorFrom(res, FALLBACK.voice_unavailable)
      throw e.code ? e : new AdminApiError(FALLBACK.voice_unavailable, res.status, 'voice_unavailable')
    }
    throw await errorFrom(res, fallback)
  }
  return res
}

async function request<T>(method: string, path: string, map: (raw: unknown) => T, fallback: string, body?: unknown): Promise<T> {
  const res = await send(method, path, fallback, body)
  if (res.status === 204) return map(null)
  return map(await res.json().catch(() => null))
}

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(s => s.trim() !== '') : [])
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const idOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : typeof v === 'number' ? String(v) : null)
const STATUSES: ScriptStatus[] = ['draft', 'published', 'archived']
const SECTIONS = PROFILE_SECTIONS.map(s => s.value)

export function toPersona(raw: unknown): Persona {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    agent_name: str(r.agent_name),
    greeting: str(r.greeting),
    closing: str(r.closing),
    tone: str(r.tone),
    voice: str(r.voice),
    speech_rate: num(r.speech_rate, 1)
  }
}

export function toQuestion(raw: unknown): ScriptQuestion {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    id: str(r.id),
    text: str(r.text),
    goal: str(r.goal),
    sufficiency_criteria: strList(r.sufficiency_criteria),
    followup_hints: strList(r.followup_hints),
    good_examples: strList(r.good_examples),
    profile_fields: strList(r.profile_fields),
    max_followups: num(r.max_followups, 2),
    required: r.required === true,
    enabled: r.enabled !== false,
    condition: str(r.condition)
  }
}

export function toBlock(raw: unknown): ScriptBlock {
  const r = (raw ?? {}) as Record<string, unknown>
  const section = str(r.profile_section) as ProfileSection
  return {
    id: str(r.id),
    title: str(r.title),
    profile_section: SECTIONS.includes(section) ? section : 'experiencia',
    enabled: r.enabled !== false,
    questions: (Array.isArray(r.questions) ? r.questions : []).map(toQuestion)
  }
}

export function toScript(raw: unknown): InterviewScript {
  const r = (raw ?? {}) as Record<string, unknown>
  const status = str(r.status) as ScriptStatus
  return {
    id: num(r.id, 0),
    name: str(r.name),
    status: STATUSES.includes(status) ? status : 'draft',
    version: num(r.version, 0),
    persona: toPersona(r.persona),
    blocks: (Array.isArray(r.blocks) ? r.blocks : []).map(toBlock),
    created_by: idOrNull(r.created_by),
    published_by: idOrNull(r.published_by),
    published_at: typeof r.published_at === 'string' ? r.published_at : null,
    created_at: str(r.created_at),
    updated_at: str(r.updated_at)
  }
}

export function listScripts(): Promise<InterviewScript[]> {
  return request(
    'GET',
    '/admin/interview/scripts',
    raw => {
      const items = (raw as { items?: unknown } | null)?.items
      return (Array.isArray(items) ? items : []).map(toScript)
    },
    'Não foi possível carregar os roteiros.'
  )
}

export function getScript(id: number | string): Promise<InterviewScript> {
  return request('GET', `/admin/interview/scripts/${id}`, toScript, 'Não foi possível abrir este roteiro.')
}

export function createDraft(name: string, fromId?: number): Promise<InterviewScript> {
  return request('POST', '/admin/interview/scripts', toScript, 'Não foi possível criar o rascunho.', fromId ? { name, from_id: fromId } : { name })
}

export function saveDraft(id: number, data: Pick<InterviewScript, 'name' | 'persona' | 'blocks'>): Promise<InterviewScript> {
  return request('PUT', `/admin/interview/scripts/${id}`, toScript, 'Não foi possível salvar o roteiro.', {
    name: data.name,
    persona: data.persona,
    blocks: data.blocks
  })
}

export function publishScript(id: number): Promise<InterviewScript> {
  return request('POST', `/admin/interview/scripts/${id}/publish`, toScript, 'Não foi possível publicar o roteiro.')
}

export function deleteDraft(id: number): Promise<void> {
  return request('DELETE', `/admin/interview/scripts/${id}`, () => undefined, 'Não foi possível excluir o rascunho.')
}

// ---- testar uma pergunta (CS-1036) ----

export type TestTurnExchange = { asked: string; answer: string }
export type TestTurnInput = {
  question_id: string
  answer: string
  source: 'text' | 'voice'
  /** What was asked in this turn (the question or a follow-up); empty = the question. */
  asked?: string
  /** Earlier exchanges of the same question (simulates follow-ups). */
  history?: TestTurnExchange[]
  /** What is on screen, so unsaved changes are tested too. */
  persona?: Persona
  blocks?: ScriptBlock[]
}
export type TestTurnItem = { tipo: string; campo: string; original: string; sugerido: string; explicacao: string; bloqueada: boolean; motivo_bloqueio: string }
export type TestTurnPrompt = { kind: 'evaluation' | 'extraction'; version: string; system: string; user: string }
export type TestTurnResult = {
  question: { id: string; text: string; block_title: string; profile_section: string; max_followups: number }
  asked: string
  answer: string
  ai_available: boolean
  provider: string
  model: string
  evaluation: { sufficient: boolean; reason: string; generated_followup: string } | null
  next: { action: 'followup' | 'next_question'; followup_text: string; followups_done: number; max_followups: number; note: string }
  extraction: { available: boolean; items: TestTurnItem[] }
  prompts: TestTurnPrompt[]
}

export function toTestTurnResult(raw: unknown): TestTurnResult {
  const r = (raw ?? {}) as Record<string, unknown>
  const q = (r.question ?? {}) as Record<string, unknown>
  const ev = r.evaluation as Record<string, unknown> | null | undefined
  const nx = (r.next ?? {}) as Record<string, unknown>
  const ex = (r.extraction ?? {}) as Record<string, unknown>
  return {
    question: { id: str(q.id), text: str(q.text), block_title: str(q.block_title), profile_section: str(q.profile_section), max_followups: num(q.max_followups, 0) },
    asked: str(r.asked),
    answer: str(r.answer),
    ai_available: r.ai_available === true,
    provider: str(r.provider),
    model: str(r.model),
    evaluation: ev && typeof ev === 'object' ? { sufficient: ev.sufficient === true, reason: str(ev.reason), generated_followup: str(ev.generated_followup) } : null,
    next: {
      action: nx.action === 'followup' ? 'followup' : 'next_question',
      followup_text: str(nx.followup_text),
      followups_done: num(nx.followups_done, 0),
      max_followups: num(nx.max_followups, 0),
      note: str(nx.note)
    },
    extraction: {
      available: ex.available === true,
      items: (Array.isArray(ex.items) ? ex.items : []).map(it => {
        const i = (it ?? {}) as Record<string, unknown>
        return { tipo: str(i.tipo), campo: str(i.campo), original: str(i.original), sugerido: str(i.sugerido), explicacao: str(i.explicacao), bloqueada: i.bloqueada === true, motivo_bloqueio: str(i.motivo_bloqueio) }
      })
    },
    prompts: (Array.isArray(r.prompts) ? r.prompts : []).map(p => {
      const x = (p ?? {}) as Record<string, unknown>
      return { kind: x.kind === 'extraction' ? 'extraction' : 'evaluation', version: str(x.version), system: str(x.system), user: str(x.user) }
    })
  }
}

/** Runs one test turn with the same prompts as the real interview. Nothing is saved. */
export function testTurn(id: number, input: TestTurnInput): Promise<TestTurnResult> {
  return request('POST', `/admin/interview/scripts/${id}/test-turn`, toTestTurnResult, 'Não foi possível testar a pergunta agora.', input)
}

/** GET /admin/ai/status (llm.StatusView; field names in pt-BR as the backend sends them). */
export type AiFailure = { em: string; provedor: string; erro: string }
export type AiStatus = {
  breaker: {
    estado: string
    aberto_em?: string
    aberto_ate?: string
    dual_desde?: string
    dual_ate?: string
    falhas_consecutivas: number
    falhas_na_janela: number
    tamanho_janela: number
    sonda_saudavel: boolean
    ultima_sonda_em?: string
    divergencias_dual: number
    ultimas_falhas: AiFailure[]
  }
  provedor_atual: string
  config_efetiva: Record<string, unknown>
  observacao: string
}

export function toAiStatus(raw: unknown): AiStatus {
  const r = (raw ?? {}) as Record<string, unknown>
  const b = (r.breaker ?? {}) as Record<string, unknown>
  const opt = (v: unknown) => (typeof v === 'string' && v ? v : undefined)
  return {
    breaker: {
      estado: str(b.estado) || 'CLOSED',
      aberto_em: opt(b.aberto_em),
      aberto_ate: opt(b.aberto_ate),
      dual_desde: opt(b.dual_desde),
      dual_ate: opt(b.dual_ate),
      falhas_consecutivas: num(b.falhas_consecutivas, 0),
      falhas_na_janela: num(b.falhas_na_janela, 0),
      tamanho_janela: num(b.tamanho_janela, 0),
      sonda_saudavel: b.sonda_saudavel === true,
      ultima_sonda_em: opt(b.ultima_sonda_em),
      divergencias_dual: num(b.divergencias_dual, 0),
      ultimas_falhas: (Array.isArray(b.ultimas_falhas) ? b.ultimas_falhas : []).map((f: Record<string, unknown>) => ({
        em: str(f?.em),
        provedor: str(f?.provedor),
        erro: str(f?.erro)
      }))
    },
    provedor_atual: str(r.provedor_atual),
    config_efetiva: r.config_efetiva && typeof r.config_efetiva === 'object' ? (r.config_efetiva as Record<string, unknown>) : {},
    observacao: str(r.observacao)
  }
}

export function getAiStatus(): Promise<AiStatus> {
  return request('GET', '/admin/ai/status', toAiStatus, 'Não foi possível ler o estado da IA.')
}

/** Interviewer voice profile (never carries the audio bytes). `id` keeps the JSON type the API sent. */
export type VoiceProfile = {
  id: string
  /** The id exactly as the API sent it (number or string), echoed back in `profile_id`. */
  rawId: string | number
  name: string
  ref_text: string
  audio_mime: string
  duration_ms: number
  active: boolean
  created_by: string
  created_at: string
  updated_at: string
}
export type VoiceSource = 'db' | 'env_ref' | 'instruct'
export type VoiceProfiles = { items: VoiceProfile[]; active_source: VoiceSource }

export function toVoiceProfile(raw: unknown): VoiceProfile {
  const r = (raw ?? {}) as Record<string, unknown>
  const rawId = typeof r.id === 'number' ? r.id : str(r.id)
  return {
    id: String(rawId),
    rawId,
    name: str(r.name),
    ref_text: str(r.ref_text),
    audio_mime: str(r.audio_mime),
    duration_ms: num(r.duration_ms, 0),
    active: r.active === true,
    created_by: str(r.created_by),
    created_at: str(r.created_at),
    updated_at: str(r.updated_at)
  }
}

export function toVoiceProfiles(raw: unknown): VoiceProfiles {
  const r = (raw ?? {}) as Record<string, unknown>
  const items = (Array.isArray(r.items) ? r.items : []).map(toVoiceProfile)
  const source = str(r.active_source) as VoiceSource
  return {
    items,
    active_source: source === 'db' || source === 'env_ref' || source === 'instruct' ? source : items.some(p => p.active) ? 'db' : 'instruct'
  }
}

export function listVoiceProfiles(): Promise<VoiceProfiles> {
  return request('GET', '/admin/voice/profiles', toVoiceProfiles, 'Não foi possível carregar as vozes.')
}

export function createVoiceProfile(data: { name: string; ref_text: string; audio: Blob; fileName: string; activate: boolean }): Promise<VoiceProfile> {
  const form = new FormData()
  form.append('name', data.name)
  form.append('ref_text', data.ref_text)
  form.append('audio', data.audio, data.fileName)
  form.append('activate', data.activate ? 'true' : 'false')
  return request('POST', '/admin/voice/profiles', toVoiceProfile, 'Não foi possível salvar a voz.', form)
}

export function updateVoiceProfile(id: string, data: { name?: string; ref_text?: string }): Promise<VoiceProfile> {
  return request('PUT', `/admin/voice/profiles/${encodeURIComponent(id)}`, toVoiceProfile, 'Não foi possível salvar a voz.', data)
}

export function activateVoiceProfile(id: string): Promise<VoiceProfile> {
  return request('POST', `/admin/voice/profiles/${encodeURIComponent(id)}/activate`, toVoiceProfile, 'Não foi possível ativar a voz.')
}

export function deactivateVoiceProfiles(): Promise<void> {
  return request('POST', '/admin/voice/profiles/deactivate', () => undefined, 'Não foi possível voltar para a voz padrão.')
}

export function deleteVoiceProfile(id: string): Promise<void> {
  return request('DELETE', `/admin/voice/profiles/${encodeURIComponent(id)}`, () => undefined, 'Não foi possível excluir a voz.')
}

/** The reference recording, to listen to in the panel. */
export async function getVoiceProfileAudio(id: string): Promise<Blob> {
  return (await send('GET', `/admin/voice/profiles/${encodeURIComponent(id)}/audio`, 'Não foi possível tocar o áudio de referência.')).blob()
}

/** Speaks `text` with a profile (even if inactive) or, without one, with the voice in use. */
export async function previewVoice(data: { text: string; profile?: VoiceProfile; speech_rate?: number }): Promise<Blob> {
  const body: Record<string, unknown> = { text: data.text }
  if (data.profile) body.profile_id = data.profile.rawId
  if (data.speech_rate && data.speech_rate !== 1) body.speech_rate = data.speech_rate
  return (await send('POST', '/admin/voice/preview', 'Não foi possível gerar o teste de voz.', body)).blob()
}

/** Whisper transcription of the reference audio, to pre-fill `ref_text` (the admin must check it). */
export function transcribeVoiceReference(audio: Blob, fileName: string): Promise<{ text: string }> {
  const form = new FormData()
  form.append('audio', audio, fileName)
  return request('POST', '/admin/voice/transcribe', raw => ({ text: str((raw as { text?: unknown } | null)?.text).trim() }), 'Não foi possível transcrever o áudio.', form)
}
