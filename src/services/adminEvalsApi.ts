/**
 * Qualidade da IA (Titan CS-0980, CS-1060, CS-1014): relatórios de avaliação gerados no backend por
 * `go run ./cmd/evals` com casos sintéticos (nenhum dado real). Só leitura.
 *
 *   GET /admin/ai/evals            -> { relatorios: EvalReport[] } (mais recentes primeiro)
 *   GET /admin/ai/evals/:arquivo   -> { relatorio: EvalReport, markdown } | 404 relatorio_nao_encontrado
 */
import { AdminApiError } from './adminApi'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

export type EvalCriterion = { criterio: string; descricao: string; media: number; casos: number; falhas: number }

export type EvalLatency = {
  media_ms: number
  p50_ms: number
  p95_ms: number
  max_ms: number
  acima_timeout_producao: number
  timeout_producao_s: number
}

export type EvalReport = {
  arquivo: string
  tipo: 'relatorio' | 'dual'
  suite: string
  provedor: string
  modelo: string
  gerado_em: string
  seco: boolean
  nota_geral: number
  casos: number
  criterios: EvalCriterion[]
  latencia: EvalLatency
  tokens_media: number
  modelo_b: string
  provedor_b: string
  nota_geral_b: number | null
  concordancia_veredito: number | null
  casos_divergentes: number
}

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v && typeof v === 'object' ? (v as Raw) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const nn = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const s = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))

export function toEvalReport(raw: unknown): EvalReport {
  const r = obj(raw)
  const l = obj(r.latencia)
  return {
    arquivo: s(r.arquivo),
    tipo: r.tipo === 'dual' ? 'dual' : 'relatorio',
    suite: s(r.suite),
    provedor: s(r.provedor),
    modelo: s(r.modelo),
    gerado_em: s(r.gerado_em),
    seco: r.seco === true,
    nota_geral: n(r.nota_geral),
    casos: n(r.casos),
    criterios: arr(r.criterios).map(c => {
      const x = obj(c)
      return { criterio: s(x.criterio), descricao: s(x.descricao), media: n(x.media), casos: n(x.casos), falhas: n(x.falhas) }
    }),
    latencia: {
      media_ms: n(l.media_ms),
      p50_ms: n(l.p50_ms),
      p95_ms: n(l.p95_ms),
      max_ms: n(l.max_ms),
      acima_timeout_producao: n(l.acima_timeout_producao),
      timeout_producao_s: n(l.timeout_producao_s)
    },
    tokens_media: n(r.tokens_media),
    modelo_b: s(r.modelo_b),
    provedor_b: s(r.provedor_b),
    nota_geral_b: nn(r.nota_geral_b),
    concordancia_veredito: nn(r.concordancia_veredito),
    casos_divergentes: n(r.casos_divergentes)
  }
}

async function get(path: string): Promise<unknown> {
  const token = localStorage.getItem('token')
  if (!token) throw new AdminApiError('Sua sessão expirou. Entre novamente para continuar.', 401, 'missing token')
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  } catch {
    throw new AdminApiError('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.', 0, 'network')
  }
  if (!res.ok) {
    const body = obj(await res.json().catch(() => ({})))
    const code = s(body.error)
    const message =
      (code === 'relatorio_nao_encontrado' && 'Este relatório não existe mais. Volte para a lista.') ||
      s(body.message) ||
      (res.status === 403 ? 'Sua conta não tem acesso ao painel administrativo.' : 'Não foi possível carregar os relatórios agora. Tente de novo.')
    throw new AdminApiError(message, res.status, code)
  }
  return res.json().catch(() => null)
}

export async function listEvalReports(): Promise<EvalReport[]> {
  return arr(obj(await get('/admin/ai/evals')).relatorios).map(toEvalReport)
}

export async function getEvalReport(arquivo: string): Promise<{ relatorio: EvalReport; markdown: string }> {
  const r = obj(await get(`/admin/ai/evals/${encodeURIComponent(arquivo)}`))
  return { relatorio: toEvalReport(r.relatorio), markdown: s(r.markdown) }
}

/** Nomes das suítes e critérios para a tela. */
export const SUITE_LABEL: Record<string, string> = {
  sugestoes: 'Sugestões do currículo',
  entrevista: 'Entrevista (roteiro)',
  'curriculo-vaga': 'Currículo por vaga e carta'
}

/** "87%" (0 a 1). */
export function formatPct(v: number | null): string {
  return v == null ? '—' : `${Math.round(v * 100)}%`
}
