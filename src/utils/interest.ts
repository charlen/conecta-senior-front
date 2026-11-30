import type { InterestStatus } from '../types/candidateSearch'

/** sessionStorage key with the last search URL, so the candidate profile links back to the same results. */
export const LAST_SEARCH_KEY = 'empresa_busca_url'

/** Company side: short status of the interest sent to a candidate. */
export function companyInterestLabel(status: InterestStatus | '' | undefined, contactReleased = false): string {
  if (status === 'accepted') return 'Aceitou seu interesse'
  if (status === 'pending') return 'Interesse enviado, aguardando resposta'
  if (status === 'declined') return 'Preferiu não seguir agora'
  return contactReleased ? 'Candidatou-se a uma vaga sua' : ''
}

/** Candidate side: status of an interest received. */
export function candidateInterestLabel(status: InterestStatus): string {
  if (status === 'accepted') return 'Você aceitou'
  if (status === 'declined') return 'Você recusou'
  return 'Aguardando sua resposta'
}

/** Compatibility tone, the same thresholds as the job candidates list. */
export function percentTone(percent: number): { box: string; label: string } {
  if (percent >= 80) return { box: 'bg-emerald-50 border-emerald-300 text-emerald-900', label: 'Muito compatível' }
  if (percent >= 60) return { box: 'bg-blue-50 border-blue-300 text-blue-900', label: 'Compatível' }
  return { box: 'bg-slate-50 border-slate-300 text-slate-800', label: 'Pouco compatível' }
}

/** Options of the minimum compatibility control. */
export const MIN_PERCENT_OPTIONS = [
  { value: 0, label: 'Todos' },
  { value: 50, label: '50% ou mais' },
  { value: 60, label: '60% ou mais' },
  { value: 70, label: '70% ou mais' },
  { value: 80, label: '80% ou mais' }
]

/** "1 empresa quer" / "3 empresas querem" */
export function pendingInterestsText(n: number): string {
  return n === 1 ? '1 empresa quer conversar com você' : `${n} empresas querem conversar com você`
}

const DATE = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })

/** "29/11/2026"; '' for missing/invalid dates. */
export function shortDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : DATE.format(d)
}
