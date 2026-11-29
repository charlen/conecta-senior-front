/** Helpers of the "uma de cada vez" review of the AI suggestions (Titan CS-1027). */

export type ReviewMode = 'uma' | 'todas'

export const REVIEW_MODE_KEY = 'conecta.iaCurriculo.modoRevisao'

/** The chosen mode ("uma de cada vez" by default); storage may be blocked (private mode). */
export function loadReviewMode(): ReviewMode {
  try {
    return localStorage.getItem(REVIEW_MODE_KEY) === 'todas' ? 'todas' : 'uma'
  } catch {
    return 'uma'
  }
}

export function saveReviewMode(mode: ReviewMode) {
  try {
    localStorage.setItem(REVIEW_MODE_KEY, mode)
  } catch {
    // storage blocked: the mode just isn't remembered
  }
}

/** Index of the next open item after `from`, wrapping to the start; -1 when none is open. */
export function nextOpenIndex(open: boolean[], from: number): number {
  const n = open.length
  for (let k = 1; k <= n; k++) {
    const i = (((from + k) % n) + n) % n
    if (open[i]) return i
  }
  return -1
}

export type ReviewCounts = { aceita: number; editada: number; recusada: number; ja_decidida: number }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "Você revisou 6 sugestões: 3 aceitas, 1 editada, 2 recusadas." */
export function reviewSummaryText(c: ReviewCounts): string {
  const total = c.aceita + c.editada + c.recusada + c.ja_decidida
  if (total === 0) return 'Você ainda não revisou nenhuma sugestão.'
  const parts = [
    c.aceita && plural(c.aceita, 'aceita', 'aceitas'),
    c.editada && plural(c.editada, 'editada', 'editadas'),
    c.recusada && plural(c.recusada, 'recusada', 'recusadas'),
    c.ja_decidida && plural(c.ja_decidida, 'já revisada antes', 'já revisadas antes')
  ].filter(Boolean)
  return `Você revisou ${plural(total, 'sugestão', 'sugestões')}: ${parts.join(', ')}.`
}
