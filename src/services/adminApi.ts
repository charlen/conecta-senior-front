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
 * AI without deploy (CS-1007/1008/1009) and interviews (CS-1055):
 *   GET    /admin/ai/config                      -> { itens: AiConfigItem[], cache_segundos }
 *   PUT    /admin/ai/config/:chave               { valor } -> AiConfigItem | 400 invalid_value / secret_key
 *   DELETE /admin/ai/config/:chave               -> AiConfigItem ("voltar ao valor do ambiente")
 *   GET    /admin/ai/config/history              -> { itens: AiHistoryItem[] }
 *   POST   /admin/ai/actions                     { acao, confirmar: true } -> llm.StatusView | 409 fallback_not_configured
 *   GET    /admin/ai/usage                       ?de&ate&agrupar=provedor|operacao|dia -> AiUsageReport (CS-1012)
 *   GET    /admin/ai/breaker/events              ?limite -> { itens: BreakerEvent[], alertas } (CS-1013)
 *   GET    /admin/interview/sessions             ?pagina&por_pagina -> { itens, total, pagina, por_pagina }
 *   GET    /admin/interview/sessions/:id         -> InterviewDetail
 *   GET    /admin/interview/questions/stats      -> { sessoes_consideradas, perguntas: QuestionStat[] }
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
 *   GET    /admin/voice/health                   ?texto -> VoiceHealth (CS-1054: TTS speaks a phrase, STT transcribes it)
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
  not_found: 'Esta voz não existe mais. Atualize a página.',
  fallback_not_configured: 'Não há provedor externo configurado. Preencha o endereço e o modelo do externo primeiro.',
  session_not_found: 'Esta entrevista não existe ou o candidato retirou o consentimento de voz.'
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
    /** '' = automático; 'ollama' | 'externo' = fixado pelo admin (CS-1009) */
    forcado: string
    ultima_acao_manual?: { acao: string; por: string; em: string }
    latencia: Record<string, AiLatency>
  }
  provedor_atual: string
  config_efetiva: Record<string, unknown>
  observacao: string
  externo_configurado: boolean
  gerado_em?: string
}
export type AiLatency = { ultima_ms: number; media_ms: number; amostras: number; ultimo_sucesso_em?: string }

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
      })),
      forcado: str(b.forcado),
      ultima_acao_manual: (() => {
        const m = b.ultima_acao_manual as Record<string, unknown> | undefined
        return m && typeof m === 'object' && m.acao ? { acao: str(m.acao), por: str(m.por), em: str(m.em) } : undefined
      })(),
      latencia: Object.fromEntries(
        Object.entries(b.latencia && typeof b.latencia === 'object' ? (b.latencia as Record<string, Record<string, unknown>>) : {}).map(([k, v]) => [
          k,
          { ultima_ms: num(v?.ultima_ms, 0), media_ms: num(v?.media_ms, 0), amostras: num(v?.amostras, 0), ultimo_sucesso_em: opt(v?.ultimo_sucesso_em) }
        ])
      )
    },
    provedor_atual: str(r.provedor_atual),
    config_efetiva: r.config_efetiva && typeof r.config_efetiva === 'object' ? (r.config_efetiva as Record<string, unknown>) : {},
    observacao: str(r.observacao),
    externo_configurado:
      typeof r.externo_configurado === 'boolean' ? r.externo_configurado : (r.config_efetiva as Record<string, unknown> | undefined)?.fallback_habilitado === true,
    gerado_em: opt(r.gerado_em)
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

/* ---------- Teste rápido da voz (CS-1054) ---------- */

export type VoiceHealthPart = { ok: boolean; url: string; latencia_ms: number; erro: string; detalhe: string }
export type VoiceHealth = { ok: boolean; stt: VoiceHealthPart; tts: VoiceHealthPart; idioma: string; modo: string; tempo_maximo_segundos: number }

const toHealthPart = (raw: unknown): VoiceHealthPart => {
  const r = (raw ?? {}) as Record<string, unknown>
  return { ok: r.ok === true, url: str(r.url), latencia_ms: num(r.latencia_ms, 0), erro: str(r.erro), detalhe: str(r.detalhe) }
}

export function toVoiceHealth(raw: unknown): VoiceHealth {
  const r = (raw ?? {}) as Record<string, unknown>
  const stt = toHealthPart(r.stt)
  const tts = toHealthPart(r.tts)
  return { ok: stt.ok && tts.ok, stt, tts, idioma: str(r.idioma), modo: str(r.modo), tempo_maximo_segundos: num(r.tempo_maximo_segundos, 0) }
}

/** Generates a short phrase on the TTS and transcribes it on the STT, with the settings in use. Nothing is saved. */
export function getVoiceHealth(texto?: string): Promise<VoiceHealth> {
  const q = texto && texto.trim() ? `?texto=${encodeURIComponent(texto.trim())}` : ''
  return request('GET', `/admin/voice/health${q}`, toVoiceHealth, 'Não foi possível testar os serviços de voz.')
}

/* ---------- IA sem deploy: configuração, histórico e ações (CS-1008, CS-1009) ---------- */

export type AiConfigSource = 'banco' | 'ambiente' | 'padrao'
export type AiConfigItem = {
  chave: string
  /** 'ia' (modelo e breaker) | 'entrevista' (limites e privacidade da entrevista) | 'voz' (STT/TTS, CS-1054) | 'custo_alertas' (preço do externo e aviso por e-mail, CS-1012/1013) */
  grupo: 'ia' | 'entrevista' | 'voz' | 'custo_alertas' | 'funcionalidades'
  rotulo: string
  ajuda: string
  tipo: 'url' | 'texto' | 'inteiro' | 'decimal' | 'segredo' | 'opcao' | 'frase'
  unidade: string
  /** Accepted values when tipo is 'opcao'. */
  opcoes: string[]
  /** Ask before saving (service addresses). */
  confirmar: boolean
  minimo?: number
  maximo?: number
  valor: string
  origem: AiConfigSource
  valor_ambiente: string
  valor_padrao: string
  editavel: boolean
  segredo: boolean
  configurado: boolean
  alterado_em?: string
}
export type AiConfig = { itens: AiConfigItem[]; cache_segundos: number }
export type AiHistoryItem = { id: number; chave: string; acao: string; antes: string; depois: string; quem: string; em: string }
export type AiAction = 'forcar_ollama' | 'forcar_externo' | 'resetar'

const TIPOS = ['url', 'texto', 'inteiro', 'decimal', 'segredo', 'opcao', 'frase'] as const
const groupOf = (r: Record<string, unknown>): AiConfigItem['grupo'] => {
  const chave = str(r.chave)
  // CS-1019: interruptores AI_ASSISTANT_ENABLED e INTERVIEW_ENABLED
  if (r.grupo === 'funcionalidades' || chave === 'AI_ASSISTANT_ENABLED' || chave === 'INTERVIEW_ENABLED') return 'funcionalidades'
  if (r.grupo === 'voz' || chave.startsWith('VOICE_')) return 'voz'
  if (r.grupo === 'entrevista' || chave.startsWith('INTERVIEW_')) return 'entrevista'
  if (r.grupo === 'custo_alertas' || /^AI_(ALERT_|FALLBACK_PRICE_)/.test(chave)) return 'custo_alertas'
  return 'ia'
}
const ORIGENS: AiConfigSource[] = ['banco', 'ambiente', 'padrao']

export function toAiConfigItem(raw: unknown): AiConfigItem {
  const r = (raw ?? {}) as Record<string, unknown>
  const tipo = TIPOS.find(t => t === r.tipo) ?? 'texto'
  const segredo = r.segredo === true || tipo === 'segredo'
  return {
    chave: str(r.chave),
    grupo: groupOf(r),
    rotulo: str(r.rotulo) || str(r.chave),
    ajuda: str(r.ajuda),
    tipo,
    unidade: str(r.unidade),
    opcoes: strList(r.opcoes),
    confirmar: r.confirmar === true,
    minimo: typeof r.minimo === 'number' ? r.minimo : undefined,
    maximo: typeof r.maximo === 'number' ? r.maximo : undefined,
    // A secret never leaves this mapper in clear text, whatever the API sends.
    valor: segredo ? (r.configurado === true || str(r.valor) ? '********' : '') : str(r.valor),
    origem: ORIGENS.find(o => o === r.origem) ?? 'padrao',
    valor_ambiente: segredo ? '' : str(r.valor_ambiente),
    valor_padrao: segredo ? '' : str(r.valor_padrao),
    editavel: !segredo && r.editavel !== false,
    segredo,
    configurado: r.configurado === true || (!segredo && str(r.valor) !== ''),
    alterado_em: typeof r.alterado_em === 'string' && r.alterado_em ? r.alterado_em : undefined
  }
}

export function toAiConfig(raw: unknown): AiConfig {
  const r = (raw ?? {}) as Record<string, unknown>
  return { itens: (Array.isArray(r.itens) ? r.itens : []).map(toAiConfigItem), cache_segundos: num(r.cache_segundos, 300) }
}

export function toAiHistory(raw: unknown): AiHistoryItem[] {
  const r = (raw ?? {}) as Record<string, unknown>
  return (Array.isArray(r.itens) ? r.itens : []).map((h: Record<string, unknown>) => ({
    id: num(h?.id, 0),
    chave: str(h?.chave),
    acao: str(h?.acao),
    antes: str(h?.antes),
    depois: str(h?.depois),
    quem: str(h?.quem),
    em: str(h?.em)
  }))
}

export function getAiConfig(): Promise<AiConfig> {
  return request('GET', '/admin/ai/config', toAiConfig, 'Não foi possível ler as configurações da IA.')
}

export function setAiConfig(chave: string, valor: string): Promise<AiConfigItem> {
  return request('PUT', `/admin/ai/config/${encodeURIComponent(chave)}`, toAiConfigItem, 'Não foi possível salvar o valor.', { valor })
}

export function resetAiConfig(chave: string): Promise<AiConfigItem> {
  return request('DELETE', `/admin/ai/config/${encodeURIComponent(chave)}`, toAiConfigItem, 'Não foi possível voltar ao valor do ambiente.')
}

export function getAiHistory(): Promise<AiHistoryItem[]> {
  return request('GET', '/admin/ai/config/history', toAiHistory, 'Não foi possível ler o histórico.')
}

export function runAiAction(acao: AiAction): Promise<AiStatus> {
  return request('POST', '/admin/ai/actions', toAiStatus, 'Não foi possível aplicar a ação.', { acao, confirmar: true })
}

/* ---------- Entrevistas realizadas (CS-1055) ---------- */

export type InterviewSummary = {
  id: number
  candidato: { nome: string; perfil_id: string }
  status: string
  roteiro_id: number
  roteiro_versao: number
  respostas: number
  aprofundamentos: number
  pulos: number
  perguntas: number
  terminou: boolean
  sugestoes: number
  iniciada_em: string
  atualizada_em: string
  concluida_em?: string
}
export type InterviewPage = { itens: InterviewSummary[]; total: number; pagina: number; por_pagina: number }
export type InterviewTurn = { tipo: 'question' | 'followup'; pergunta_feita: string; transcricao: string; origem: string; suficiente: boolean; avaliacao: string; em: string }
export type InterviewQuestion = {
  id: string
  bloco: string
  texto: string
  obrigatoria: boolean
  resultado: 'respondida' | 'pulada' | 'nao_se_aplica' | 'nao_chegou'
  aprofundamentos: number
  falas: InterviewTurn[]
}
export type InterviewSuggestion = { id: string; tipo: string; campo: string; sugerido: string; explicacao: string; decisao: string; bloqueada: boolean }
export type InterviewDetail = InterviewSummary & { entrevistadora: string; perguntas_roteiro: InterviewQuestion[]; sugestoes_geradas: InterviewSuggestion[] }
export type QuestionStat = {
  id: string
  texto: string
  bloco: string
  sessoes: number
  aprofundamentos: number
  pulos: number
  media_aprofundamentos: number
  taxa_pulo: number
  atencao: boolean
}
export type QuestionStats = { sessoes_consideradas: number; perguntas: QuestionStat[] }

const RESULTADOS = ['respondida', 'pulada', 'nao_se_aplica', 'nao_chegou'] as const

export function toInterviewSummary(raw: unknown): InterviewSummary {
  const r = (raw ?? {}) as Record<string, unknown>
  const c = (r.candidato ?? {}) as Record<string, unknown>
  return {
    id: num(r.id, 0),
    // Only name and profile id: the admin panel never shows the candidate's contact.
    candidato: { nome: str(c.nome) || 'Sem nome no perfil', perfil_id: str(c.perfil_id) },
    status: str(r.status),
    roteiro_id: num(r.roteiro_id, 0),
    roteiro_versao: num(r.roteiro_versao, 0),
    respostas: num(r.respostas, 0),
    aprofundamentos: num(r.aprofundamentos, 0),
    pulos: num(r.pulos, 0),
    perguntas: num(r.perguntas, 0),
    terminou: r.terminou === true,
    sugestoes: num(r.sugestoes, 0),
    iniciada_em: str(r.iniciada_em),
    atualizada_em: str(r.atualizada_em),
    concluida_em: typeof r.concluida_em === 'string' && r.concluida_em ? r.concluida_em : undefined
  }
}

export function toInterviewPage(raw: unknown): InterviewPage {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    itens: (Array.isArray(r.itens) ? r.itens : []).map(toInterviewSummary),
    total: num(r.total, 0),
    pagina: num(r.pagina, 1),
    por_pagina: num(r.por_pagina, 20)
  }
}

export function toInterviewDetail(raw: unknown): InterviewDetail {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    ...toInterviewSummary(r),
    entrevistadora: str(r.entrevistadora),
    perguntas_roteiro: (Array.isArray(r.perguntas_roteiro) ? r.perguntas_roteiro : []).map((q: Record<string, unknown>) => ({
      id: str(q?.id),
      bloco: str(q?.bloco),
      texto: str(q?.texto),
      obrigatoria: q?.obrigatoria === true,
      resultado: RESULTADOS.find(x => x === q?.resultado) ?? 'nao_chegou',
      aprofundamentos: num(q?.aprofundamentos, 0),
      falas: (Array.isArray(q?.falas) ? q.falas : []).map((f: Record<string, unknown>) => ({
        tipo: f?.tipo === 'followup' ? 'followup' : 'question',
        pergunta_feita: str(f?.pergunta_feita),
        transcricao: str(f?.transcricao),
        origem: str(f?.origem),
        suficiente: f?.suficiente === true,
        avaliacao: str(f?.avaliacao),
        em: str(f?.em)
      }))
    })),
    sugestoes_geradas: (Array.isArray(r.sugestoes_geradas) ? r.sugestoes_geradas : []).map((s: Record<string, unknown>) => ({
      id: str(s?.id),
      tipo: str(s?.tipo),
      campo: str(s?.campo),
      sugerido: str(s?.sugerido),
      explicacao: str(s?.explicacao),
      decisao: str(s?.decisao),
      bloqueada: s?.bloqueada === true
    }))
  }
}

export function toQuestionStats(raw: unknown): QuestionStats {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    sessoes_consideradas: num(r.sessoes_consideradas, 0),
    perguntas: (Array.isArray(r.perguntas) ? r.perguntas : []).map((q: Record<string, unknown>) => ({
      id: str(q?.id),
      texto: str(q?.texto),
      bloco: str(q?.bloco),
      sessoes: num(q?.sessoes, 0),
      aprofundamentos: num(q?.aprofundamentos, 0),
      pulos: num(q?.pulos, 0),
      media_aprofundamentos: num(q?.media_aprofundamentos, 0),
      taxa_pulo: num(q?.taxa_pulo, 0),
      atencao: q?.atencao === true
    }))
  }
}

export function listInterviews(pagina = 1, porPagina = 20): Promise<InterviewPage> {
  return request('GET', `/admin/interview/sessions?pagina=${pagina}&por_pagina=${porPagina}`, toInterviewPage, 'Não foi possível ler as entrevistas.')
}

export function getInterview(id: number): Promise<InterviewDetail> {
  return request('GET', `/admin/interview/sessions/${id}`, toInterviewDetail, 'Não foi possível abrir a entrevista.')
}

export function getQuestionStats(): Promise<QuestionStats> {
  return request('GET', '/admin/interview/questions/stats', toQuestionStats, 'Não foi possível calcular as perguntas que pedem atenção.')
}

/* ---------- Uso por provedor (CS-1012) e linha do tempo do breaker (CS-1013) ---------- */

export type AiUsageGroupBy = 'provedor' | 'operacao' | 'dia'
export type AiUsageRow = {
  chave: string
  chamadas: number
  sucessos: number
  erros: number
  timeouts: number
  /** (erros + timeouts) / chamadas, 0..1 */
  taxa_erro: number
  /** só respostas com sucesso; null quando não houve nenhuma */
  p50_ms: number | null
  p95_ms: number | null
  tokens_entrada: number
  tokens_saida: number
  chamadas_com_tokens: number
  /** estimativa do externo; null quando o preço não está configurado */
  custo_estimado: number | null
}
export type AiUsagePrice = { entrada_por_milhao: number; saida_por_milhao: number; moeda: string; configurado: boolean }
export type AiUsageReport = { de: string; ate: string; agrupar: AiUsageGroupBy; totais: AiUsageRow; grupos: AiUsageRow[]; preco: AiUsagePrice; observacao: string }

const nullableNum = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function toAiUsageRow(raw: unknown): AiUsageRow {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    chave: str(r.chave),
    chamadas: num(r.chamadas, 0),
    sucessos: num(r.sucessos, 0),
    erros: num(r.erros, 0),
    timeouts: num(r.timeouts, 0),
    taxa_erro: num(r.taxa_erro, 0),
    p50_ms: nullableNum(r.p50_ms),
    p95_ms: nullableNum(r.p95_ms),
    tokens_entrada: num(r.tokens_entrada, 0),
    tokens_saida: num(r.tokens_saida, 0),
    chamadas_com_tokens: num(r.chamadas_com_tokens, 0),
    custo_estimado: nullableNum(r.custo_estimado)
  }
}

export function toAiUsageReport(raw: unknown): AiUsageReport {
  const r = (raw ?? {}) as Record<string, unknown>
  const p = (r.preco ?? {}) as Record<string, unknown>
  const agrupar = (['provedor', 'operacao', 'dia'] as const).find(g => g === r.agrupar) ?? 'provedor'
  return {
    de: str(r.de),
    ate: str(r.ate),
    agrupar,
    totais: toAiUsageRow(r.totais),
    grupos: (Array.isArray(r.grupos) ? r.grupos : []).map(toAiUsageRow),
    preco: {
      entrada_por_milhao: num(p.entrada_por_milhao, 0),
      saida_por_milhao: num(p.saida_por_milhao, 0),
      moeda: str(p.moeda) || 'US$',
      configurado: p.configurado === true
    },
    observacao: str(r.observacao)
  }
}

export function getAiUsage(q: { de?: string; ate?: string; agrupar?: AiUsageGroupBy }): Promise<AiUsageReport> {
  const qs = new URLSearchParams()
  if (q.de) qs.set('de', q.de)
  if (q.ate) qs.set('ate', q.ate)
  if (q.agrupar) qs.set('agrupar', q.agrupar)
  const tail = qs.toString()
  return request('GET', `/admin/ai/usage${tail ? `?${tail}` : ''}`, toAiUsageReport, 'Não foi possível calcular o uso da IA agora. Tente de novo.')
}

export type BreakerEventKind = 'abriu' | 'duplo' | 'voltou'
export type BreakerEvent = {
  id: number
  em: string
  tipo: BreakerEventKind
  de: string
  para: string
  motivo: string
  manual: boolean
  por: string
  instancia: string
  /** 'email' | 'webhook' | 'email+webhook' | 'antispam' | 'desligado' | 'falhou' | '' */
  aviso: string
}
export type AlertSettings = { email_ligado: boolean; destinatarios: number; servico_email_configurado: boolean; webhook_configurado: boolean; intervalo_minutos: number }
export type BreakerEvents = { itens: BreakerEvent[]; alertas: AlertSettings }

export function toBreakerEvents(raw: unknown): BreakerEvents {
  const r = (raw ?? {}) as Record<string, unknown>
  const a = (r.alertas ?? {}) as Record<string, unknown>
  return {
    itens: (Array.isArray(r.itens) ? r.itens : []).map((e: Record<string, unknown>) => {
      const para = str(e?.para)
      const tipo = (['abriu', 'duplo', 'voltou'] as const).find(t => t === e?.tipo) ?? (para === 'OPEN' ? 'abriu' : para === 'DUAL' ? 'duplo' : 'voltou')
      return {
        id: num(e?.id, 0),
        em: str(e?.em),
        tipo,
        de: str(e?.de),
        para,
        motivo: str(e?.motivo),
        manual: e?.manual === true,
        por: str(e?.por),
        instancia: str(e?.instancia),
        aviso: str(e?.aviso)
      }
    }),
    alertas: {
      email_ligado: a.email_ligado === true,
      destinatarios: num(a.destinatarios, 0),
      servico_email_configurado: a.servico_email_configurado === true,
      webhook_configurado: a.webhook_configurado === true,
      intervalo_minutos: num(a.intervalo_minutos, 15)
    }
  }
}

export function getBreakerEvents(limite = 30): Promise<BreakerEvents> {
  return request('GET', `/admin/ai/breaker/events?limite=${limite}`, toBreakerEvents, 'Não foi possível ler a linha do tempo da IA.')
}
