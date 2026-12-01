/**
 * Faixa de compatibilidade da vaga para o candidato: em vez do percentual, uma frase.
 * Abaixo de 50%: "Similar ao seu perfil"; de 50% a 74%: "Combina muito com você";
 * de 75% em diante: "Vaga perfeita para o seu perfil".
 */
export type MatchBand = 'similar' | 'combina' | 'perfeita'

export function matchBand(percent: number): MatchBand {
  if (percent >= 75) return 'perfeita'
  if (percent >= 50) return 'combina'
  return 'similar'
}

const LABELS: Record<MatchBand, string> = {
  similar: 'Similar ao seu perfil',
  combina: 'Combina muito com você',
  perfeita: 'Vaga perfeita para o seu perfil',
}

const TONES: Record<MatchBand, string> = {
  perfeita: 'bg-emerald-100 text-emerald-900 border-emerald-700',
  combina: 'bg-blue-50 text-blue-900 border-blue-700',
  similar: 'bg-slate-100 text-slate-900 border-slate-600',
}

export function matchLabel(percent: number): string {
  return LABELS[matchBand(percent)]
}

export function matchTone(percent: number): string {
  return TONES[matchBand(percent)]
}
