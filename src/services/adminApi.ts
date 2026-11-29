/**
 * Admin panel API (Titan CS-1053, CS-1035, CS-1037): every admin call lives here.
 *
 *   GET    /admin/interview/scripts              -> { items: Script[] }
 *   GET    /admin/interview/scripts/:id          -> Script
 *   POST   /admin/interview/scripts              { name, from_id? } -> Script (draft)
 *   PUT    /admin/interview/scripts/:id          { name, persona, blocks } -> Script | 409 not_draft | 422 invalid_script {details}
 *   POST   /admin/interview/scripts/:id/publish  -> Script | 409 | 422
 *   DELETE /admin/interview/scripts/:id          -> only drafts
 *   GET    /admin/ai/status                      -> llm.StatusView (JWT of an admin)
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
  ai_unavailable: 'A IA não está configurada nesta instância da API.'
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

async function request<T>(method: string, path: string, map: (raw: unknown) => T, fallback: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: headers(body !== undefined),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    })
  } catch (e) {
    if (e instanceof AdminApiError) throw e
    throw new AdminApiError('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.', 0, 'network')
  }
  if (!res.ok) throw await errorFrom(res, fallback)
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
