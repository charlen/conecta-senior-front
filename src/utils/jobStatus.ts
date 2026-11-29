import type { JobStatus } from '../types/companyJob'

/** A status change the company can make from the current status, with the confirmation texts. */
export type JobStatusAction = {
  to: JobStatus
  /** Button label */
  label: string
  title: string
  message: string
  confirmLabel: string
  tone: 'default' | 'danger'
  /** Success message shown after the change */
  done: string
}

const ACTIONS: Record<'pause' | 'close' | 'reopen' | 'resume', JobStatusAction> = {
  pause: {
    to: 'paused',
    label: 'Pausar',
    title: 'Pausar esta vaga?',
    message: 'A vaga sai das buscas dos candidatos e não recebe novas candidaturas. Quem já se candidatou continua na lista e vê a vaga como pausada. Você pode retomar quando quiser.',
    confirmLabel: 'Sim, pausar',
    tone: 'default',
    done: 'Vaga pausada. Ela não aparece mais para os candidatos.'
  },
  close: {
    to: 'closed',
    label: 'Encerrar',
    title: 'Encerrar esta vaga?',
    message: 'A vaga deixa de receber candidaturas e sai das buscas. Quem já se candidatou verá a vaga como encerrada. Se precisar, você pode reabrir depois.',
    confirmLabel: 'Sim, encerrar',
    tone: 'danger',
    done: 'Vaga encerrada. Quem se candidatou verá que ela foi encerrada.'
  },
  resume: {
    to: 'open',
    label: 'Retomar',
    title: 'Retomar esta vaga?',
    message: 'A vaga volta a aparecer para os candidatos e a receber candidaturas.',
    confirmLabel: 'Sim, retomar',
    tone: 'default',
    done: 'Vaga aberta de novo. Ela já aparece para os candidatos.'
  },
  reopen: {
    to: 'open',
    label: 'Reabrir',
    title: 'Reabrir esta vaga?',
    message: 'A vaga volta a aparecer para os candidatos e a receber candidaturas.',
    confirmLabel: 'Sim, reabrir',
    tone: 'default',
    done: 'Vaga aberta de novo. Ela já aparece para os candidatos.'
  }
}

/** Changes allowed from each status (same rule as the API: a closed job can only be reopened). */
export function statusActions(status: JobStatus): JobStatusAction[] {
  if (status === 'open') return [ACTIONS.pause, ACTIONS.close]
  if (status === 'paused') return [ACTIONS.resume, ACTIONS.close]
  return [ACTIONS.reopen]
}

export function canChangeStatus(from: JobStatus, to: JobStatus): boolean {
  return from === to || statusActions(from).some(a => a.to === to)
}
