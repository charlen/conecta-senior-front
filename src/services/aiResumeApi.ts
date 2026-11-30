/**
 * "Melhorar meu currículo com IA": every call of the AI résumé contract lives here
 * (Titan CS-0955, CS-0957..0961, CS-0967, CS-0979), so contract changes touch one file.
 *
 *   GET/PUT /profiles/me/ai/consentimento
 *   GET     /profiles/me/ai/diagnostico
 *   POST    /profiles/me/ai/sugestoes  {tipos?, vaga_id?}  201 | 403 consent_required | 404 job_not_found | 503 ai_unavailable
 *   GET     /jobs/:id                                  (title of the job of ?vaga=)
 *   POST    /profiles/me/ai/sugestoes/:id/decisao      200 | 409 already decided
 *   GET     /profiles/me/versoes
 *   POST    /profiles/me/versoes/:id/restaurar
 *
 * The `to*` mappers fill defaults for optional/missing fields so the screens never
 * branch on undefined (the backend is being built in parallel).
 */
import type {
  AiConsent,
  DecisionResult,
  Diagnosis,
  DiagnosisGap,
  DiagnosisSection,
  ProfileVersion,
  RestoreResult,
  Suggestion,
  SuggestionDecision,
  SuggestionSession,
  SuggestionType,
  TransferableSkill
} from '../types/aiResume'
import type { CandidateProfile } from '../types/candidate'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

/** Version of the consent text shown in AiConsentPanel; sent on PUT consentimento. */
export const AI_CONSENT_VERSION = 'ia-curriculo-2026-11'

export type AiErrorKind = 'consent_required' | 'ai_unavailable' | 'already_decided' | 'other'

export class AiResumeError extends Error {
  kind: AiErrorKind
  status: number
  constructor(message: string, kind: AiErrorKind, status: number) {
    super(message)
    this.kind = kind
    this.status = status
  }
}

const MESSAGES: Record<Exclude<AiErrorKind, 'other'>, string> = {
  consent_required: 'Antes de usar a ajuda da IA, precisamos da sua autorização.',
  ai_unavailable: 'A ajuda da IA está fora do ar agora. Seu currículo não foi alterado.',
  already_decided: 'Esta sugestão já tinha sido revisada.'
}

/** Specific backend codes (422/409) with a message that tells what happened and what to do. */
const DETAIL: Record<string, (itens: string) => string> = {
  profile_changed: () => 'Essa parte do seu currículo mudou depois que a sugestão foi feita. Gere novas sugestões para continuar.',
  factuality: (itens) => `Seu texto mantém uma informação que você não nos contou${itens ? ` (${itens})` : ''}. Ajuste o texto e tente de novo.`,
  suggestion_blocked: () => 'Esta sugestão não pode ser aplicada porque trazia uma informação que você não nos contou.',
  info_required: () => 'Escreva a informação pedida para continuar. Se não souber, recuse a sugestão.',
  texto_required: () => 'O texto não pode ficar vazio.',
  job_not_found: () => 'Não encontramos esta vaga. Ela pode ter sido encerrada. Você pode gerar sugestões para o currículo todo.',
}

/** Maps an HTTP error to a typed error with a plain pt-BR message. */
export async function aiErrorFrom(res: Response, fallback: string): Promise<AiResumeError> {
  const body = (await res.json().catch(() => ({}))) as { error?: string; itens?: unknown }
  const code = body.error ?? ''
  // CS-1019: IA desligada pela configuração enquanto a tela estava aberta
  if (code === 'ai_disabled') return new AiResumeError('A ajuda da IA foi desligada no momento. Seu currículo não foi alterado.', 'ai_unavailable', res.status)
  let kind: AiErrorKind = 'other'
  if (code === 'consent_required' || (res.status === 403 && !code)) kind = 'consent_required'
  else if (code === 'ai_unavailable' || res.status === 503) kind = 'ai_unavailable'
  else if (res.status === 409 && code !== 'profile_changed') kind = 'already_decided'
  if (kind === 'other' && DETAIL[code]) {
    const itens = Array.isArray(body.itens) ? body.itens.filter(x => typeof x === 'string').join(', ') : ''
    return new AiResumeError(DETAIL[code](itens), kind, res.status)
  }
  return new AiResumeError(kind === 'other' ? fallback : MESSAGES[kind], kind, res.status)
}

function authHeaders(json = false): Record<string, string> {
  const token = localStorage.getItem('token')
  if (!token) throw new Error('Sua sessão expirou. Entre novamente para continuar.')
  return json ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { Authorization: `Bearer ${token}` }
}

const SUGGESTION_TYPES: SuggestionType[] = ['resumo', 'realizacoes', 'termos', 'etarismo', 'habilidades']

const str = (v: unknown): string => (typeof v === 'string' ? v : Array.isArray(v) ? v.filter(x => typeof x === 'string').join(', ') : v == null ? '' : String(v))
const clampScore = (v: unknown): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : 0
  return Math.min(100, Math.max(0, Math.round(n)))
}

export function toConsent(raw: unknown): AiConsent {
  const r = (raw ?? {}) as Partial<AiConsent>
  return { aceito: r.aceito === true, versao_texto: str(r.versao_texto), aceito_em: r.aceito_em ?? null }
}

export function toDiagnosis(raw: unknown): Diagnosis {
  const r = (raw ?? {}) as Record<string, unknown>
  const secoes = (Array.isArray(r.secoes) ? r.secoes : []).map((s: Partial<DiagnosisSection>) => ({
    secao: str(s.secao),
    score: clampScore(s.score),
    faltando: (s.faltando ?? []).map(str).filter(Boolean)
  }))
  const lacunas = (Array.isArray(r.lacunas) ? r.lacunas : []).map((l: Partial<DiagnosisGap>) => ({
    habilidade: str(l.habilidade),
    vagas: (l.vagas ?? []).filter(v => v && v.id).map(v => ({ id: str(v.id), titulo: str(v.titulo) })),
    ...(l.aparece_como ? { aparece_como: str(l.aparece_como) } : {})
  }))
  const transferiveis = (Array.isArray(r.transferiveis) ? r.transferiveis : []).map((t: Partial<TransferableSkill>) => ({
    habilidade: str(t.habilidade),
    evidencia: { experiencia_indice: Number(t.evidencia?.experiencia_indice ?? -1), trecho: str(t.evidencia?.trecho) }
  }))
  return { score: clampScore(r.score), secoes, lacunas, transferiveis, ia_disponivel: r.ia_disponivel !== false }
}

export function toSuggestion(raw: unknown): Suggestion | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const tipo = r.tipo as SuggestionType
  if (!r.id || !SUGGESTION_TYPES.includes(tipo)) return null
  const pergunta = str((r.precisa_info as { pergunta?: unknown } | undefined)?.pergunta)
  return {
    id: str(r.id),
    tipo,
    campo: str(r.campo),
    original: str(r.original),
    sugerido: str(r.sugerido),
    explicacao: str(r.explicacao),
    ...(pergunta ? { precisa_info: { pergunta } } : {}),
    bloqueada: r.bloqueada === true,
    ...(r.motivo_bloqueio ? { motivo_bloqueio: str(r.motivo_bloqueio) } : {})
  }
}

export function toSession(raw: unknown): SuggestionSession {
  const r = (raw ?? {}) as Record<string, unknown>
  return {
    sessao_id: str(r.sessao_id),
    modelo: str(r.modelo),
    criado_em: str(r.criado_em),
    sugestoes: (Array.isArray(r.sugestoes) ? r.sugestoes : []).map(toSuggestion).filter((s): s is Suggestion => s !== null)
  }
}

export function toVersions(raw: unknown): ProfileVersion[] {
  const list = Array.isArray(raw) ? raw : Array.isArray((raw as { versoes?: unknown })?.versoes) ? (raw as { versoes: unknown[] }).versoes : []
  return (list as Partial<ProfileVersion>[])
    .filter(v => v && v.id)
    .map(v => ({ id: str(v.id), motivo: str(v.motivo), created_at: str(v.created_at) }))
}

async function getJson(path: string, fallback: string): Promise<unknown> {
  const res = await fetch(`${API_URL}${path}`, { headers: authHeaders() })
  if (!res.ok) throw await aiErrorFrom(res, fallback)
  return res.json()
}

async function sendJson(method: 'PUT' | 'POST', path: string, body: unknown, fallback: string): Promise<unknown> {
  const res = await fetch(`${API_URL}${path}`, { method, headers: authHeaders(true), body: JSON.stringify(body ?? {}) })
  if (!res.ok) throw await aiErrorFrom(res, fallback)
  return res.json().catch(() => ({}))
}

export const aiResumeApi = {
  async getConsent(): Promise<AiConsent> {
    return toConsent(await getJson('/profiles/me/ai/consentimento', 'Não conseguimos abrir esta página agora. Tente novamente em instantes.'))
  },

  async setConsent(aceito: boolean): Promise<AiConsent> {
    const data = await sendJson('PUT', '/profiles/me/ai/consentimento', { aceito, versao_texto: AI_CONSENT_VERSION }, 'Não conseguimos guardar sua escolha. Tente novamente.')
    return toConsent({ aceito, versao_texto: AI_CONSENT_VERSION, aceito_em: null, ...(data as object) })
  },

  async getDiagnosis(): Promise<Diagnosis> {
    return toDiagnosis(await getJson('/profiles/me/ai/diagnostico', 'Não conseguimos analisar seu currículo agora. Tente novamente em instantes.'))
  },

  /** `vagaId` (CS-0968): the experience order suggestion puts first what is related to that job. */
  async generate(tipos?: SuggestionType[], vagaId?: string): Promise<SuggestionSession> {
    const body = { ...(tipos?.length ? { tipos } : {}), ...(vagaId ? { vaga_id: vagaId } : {}) }
    return toSession(await sendJson('POST', '/profiles/me/ai/sugestoes', body, 'Não conseguimos criar as sugestões agora. Tente novamente em instantes.'))
  },

  /** Title of a job (GET /jobs/:id), '' when it can't be read. */
  async jobTitle(id: string): Promise<string> {
    try {
      const data = (await getJson(`/jobs/${encodeURIComponent(id)}`, '')) as { job?: { title?: unknown } }
      return str(data.job?.title)
    } catch {
      return ''
    }
  },

  async decide(id: string, decisao: SuggestionDecision, texto?: string): Promise<DecisionResult> {
    const data = (await sendJson(
      'POST',
      `/profiles/me/ai/sugestoes/${encodeURIComponent(id)}/decisao`,
      texto === undefined ? { decisao } : { decisao, texto },
      'Não conseguimos guardar sua escolha. Tente novamente.'
    )) as Partial<DecisionResult>
    return { perfil: (data.perfil as CandidateProfile) ?? null, versao_id: str(data.versao_id), embedding_atualizado: data.embedding_atualizado === true }
  },

  async listVersions(): Promise<ProfileVersion[]> {
    return toVersions(await getJson('/profiles/me/versoes', 'Não conseguimos carregar as versões anteriores agora.'))
  },

  async restoreVersion(id: string): Promise<RestoreResult> {
    const data = (await sendJson('POST', `/profiles/me/versoes/${encodeURIComponent(id)}/restaurar`, {}, 'Não conseguimos voltar para esta versão. Tente novamente.')) as Partial<RestoreResult>
    return { perfil: (data.perfil as CandidateProfile) ?? null, versao_id: str(data.versao_id) }
  }
}
