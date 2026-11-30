/** Friendly texts for the job status in "Minhas candidaturas" (CS-1070). */

export type ApplicationJobState = 'open' | 'paused' | 'closed'

/** Normalizes the job status from the API; older names (freeze/close) and unknown values are tolerated. */
export function applicationJobState(status: string | null | undefined): ApplicationJobState {
  const s = (status ?? '').trim().toLowerCase()
  if (s === '' || s === 'open') return 'open'
  if (s === 'paused' || s === 'freeze' || s === 'frozen') return 'paused'
  return 'closed'
}

export const APPLICATION_STATUS_TEXT: Record<ApplicationJobState, { label: string; detail: string }> = {
  open: { label: 'Vaga aberta', detail: 'A empresa está recebendo candidaturas e pode ver o seu perfil.' },
  paused: { label: 'Vaga pausada', detail: 'A empresa pausou esta vaga por enquanto. Sua candidatura continua valendo.' },
  closed: { label: 'Vaga encerrada', detail: 'Esta vaga não recebe mais candidaturas.' }
}

const longDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })

/** "28 de novembro de 2026"; '' for an invalid date. */
export function appliedOn(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : longDate.format(d)
}
