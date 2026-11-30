/**
 * Interruptores das funcionalidades de IA (Titan CS-1019, plano de reversão do backend em
 * docs/REVERSAO.md): GET /features (público) -> { assistente_ia, entrevista }.
 *
 * Lido uma vez por carregamento da página (cache no módulo). Se a API não responder, responder
 * erro ou for uma versão sem /features, tudo conta como ligado (o comportamento de antes) e o
 * próprio backend ainda responde 503 ai_disabled/interview_disabled se estiver desligado.
 */
const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

export type Features = { assistente_ia: boolean; entrevista: boolean }
export type FeatureName = keyof Features

export const ALL_ON: Features = { assistente_ia: true, entrevista: true }
const TIMEOUT_MS = 4000

/** Só `false` explícito desliga; qualquer outra coisa mantém ligado. */
export function toFeatures(raw: unknown): Features {
  const r = (raw ?? {}) as Record<string, unknown>
  return { assistente_ia: r.assistente_ia !== false, entrevista: r.entrevista !== false }
}

let cached: Promise<Features> | null = null

async function load(): Promise<Features> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null
  try {
    const res = await fetch(`${API_URL}/features`, { signal: ctrl?.signal, cache: 'no-store' })
    if (!res.ok) return ALL_ON
    return toFeatures(await res.json().catch(() => ({})))
  } catch {
    return ALL_ON
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export const featuresApi = {
  get(): Promise<Features> {
    if (!cached) cached = load()
    return cached
  },
  /** Testes: esquece a leitura anterior. */
  reset() {
    cached = null
  }
}
