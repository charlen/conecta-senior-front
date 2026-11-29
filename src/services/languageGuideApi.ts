/**
 * Guia de linguagem sem viés de idade (Titan CS-0969). The curated, versioned list lives in
 * the backend (internal/domain/linguagem/termos.json); the front only reads it.
 *
 *   GET  /guia-linguagem?publico=empresa|candidato   public  -> { versao, termos[] }
 *   POST /jobs/lint-linguagem                         login   { campos, publico? } -> { versao, achados[] }
 */
import type { GuideAudience, GuideTerm, LanguageGuide, LintFinding, LintResult } from '../types/languageGuide'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [])
const nivel = (v: unknown): 'evitar' | 'atencao' => (v === 'atencao' ? 'atencao' : 'evitar')

export function toGuide(raw: unknown): LanguageGuide {
  const r = (raw ?? {}) as Record<string, unknown>
  const termos = (Array.isArray(r.termos) ? r.termos : [])
    .map((t: Record<string, unknown>): GuideTerm => ({
      id: str(t.id),
      termo: str(t.termo),
      publico: t.publico === 'empresa' || t.publico === 'candidato' ? t.publico : 'ambos',
      nivel: nivel(t.nivel),
      por_que: str(t.por_que),
      em_vez_de: str(t.em_vez_de),
      prefira: str(t.prefira),
      alternativas: strList(t.alternativas),
      ...(str(t.troca) ? { troca: str(t.troca) } : {})
    }))
    .filter(t => t.id && t.em_vez_de && t.prefira)
  return { versao: str(r.versao), termos }
}

export function toLint(raw: unknown): LintResult {
  const r = (raw ?? {}) as Record<string, unknown>
  const achados = (Array.isArray(r.achados) ? r.achados : [])
    .map((a: Record<string, unknown>): LintFinding => ({
      campo: str(a.campo),
      termo_id: str(a.termo_id),
      termo: str(a.termo),
      nivel: nivel(a.nivel),
      trecho: str(a.trecho),
      por_que: str(a.por_que),
      alternativas: strList(a.alternativas),
      ...(str(a.troca) ? { troca: str(a.troca) } : {})
    }))
    .filter(a => a.trecho && a.termo_id)
  return { versao: str(r.versao), achados }
}

export const languageGuideApi = {
  async getGuide(publico?: GuideAudience): Promise<LanguageGuide> {
    const res = await fetch(`${API_URL}/guia-linguagem${publico ? `?publico=${publico}` : ''}`)
    if (!res.ok) throw new Error('Não conseguimos carregar o guia agora. Tente novamente em instantes.')
    return toGuide(await res.json())
  },

  /** Non-blocking check of job texts. Throws on any failure (the caller just shows nothing). */
  async lint(campos: Record<string, string>, signal?: AbortSignal): Promise<LintResult> {
    const token = localStorage.getItem('token')
    const res = await fetch(`${API_URL}/jobs/lint-linguagem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ campos, publico: 'empresa' }),
      signal
    })
    if (!res.ok) throw new Error('lint indisponível')
    return toLint(await res.json())
  }
}

/** Replaces the first occurrence of `trecho` by `troca`, keeping an initial capital letter. */
export function applySwap(text: string, trecho: string, troca: string): string {
  const i = text.indexOf(trecho)
  if (i < 0) return text
  const first = trecho.charAt(0)
  const capital = first !== first.toLowerCase() && first === first.toUpperCase()
  const swap = capital ? troca.charAt(0).toUpperCase() + troca.slice(1) : troca
  return text.slice(0, i) + swap + text.slice(i + trecho.length)
}
