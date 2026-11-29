import type { JobField } from '../types/companyJob'
import { firstErrorField, validateJob, type JobErrors, type JobFormValues } from './jobValidation'

/**
 * Steps of the job form (Nova vaga / Editar vaga, CS-1025). "empresa" only exists when the
 * company has no profile yet; it has no job fields (CompanyForm saves it on its own).
 */
export type JobStepKey = 'empresa' | 'vaga' | 'requisitos' | 'condicoes' | 'revisao'

export type JobStep = { key: JobStepKey; title: string; short: string }

export const JOB_STEPS: Record<JobStepKey, JobStep> = {
  empresa: { key: 'empresa', title: 'Dados da empresa', short: 'Empresa' },
  vaga: { key: 'vaga', title: 'A vaga', short: 'A vaga' },
  requisitos: { key: 'requisitos', title: 'Requisitos e habilidades', short: 'Requisitos' },
  condicoes: { key: 'condicoes', title: 'Condições de trabalho', short: 'Condições' },
  revisao: { key: 'revisao', title: 'Revisão', short: 'Revisão' }
}

/** Fields of each step, in screen order (used to focus the first error). */
export const STEP_FIELDS: Record<JobStepKey, JobField[]> = {
  empresa: [],
  vaga: ['title', 'description'],
  requisitos: ['skills'],
  condicoes: ['modality', 'location', 'salary_negotiable', 'salary_min', 'salary_max', 'job_type'],
  revisao: ['status']
}

/** Ordered steps for a flow. */
export function jobSteps(withCompany: boolean): JobStep[] {
  const keys: JobStepKey[] = withCompany ? ['empresa', 'vaga', 'requisitos', 'condicoes', 'revisao'] : ['vaga', 'requisitos', 'condicoes', 'revisao']
  return keys.map(k => JOB_STEPS[k])
}

/** Errors of `values` that belong to one step. */
export function validateStep(step: JobStepKey, values: JobFormValues): JobErrors {
  const all = validateJob(values)
  const out: JobErrors = {}
  for (const f of STEP_FIELDS[step]) if (all[f]) out[f] = all[f]
  return out
}

/** Step that owns a field (server 422 errors send the user back there). */
export function stepOfField(field: JobField): JobStepKey {
  return (Object.keys(STEP_FIELDS) as JobStepKey[]).find(k => STEP_FIELDS[k].includes(field)) ?? 'revisao'
}

/** First field with an error, in the order of the steps. */
export function firstStepError(errors: JobErrors): JobField | null {
  const order = (Object.keys(STEP_FIELDS) as JobStepKey[]).flatMap(k => STEP_FIELDS[k])
  return firstErrorField(errors, order)
}

/**
 * Furthest step the user may open (deep link `?etapa=N`, browser forward): every step
 * before it must be valid, and the company step needs a saved company.
 */
export function furthestReachable(steps: JobStep[], values: JobFormValues, companyReady: boolean): number {
  for (let i = 0; i < steps.length; i++) {
    const key = steps[i].key
    if (key === 'empresa' ? !companyReady : Object.keys(validateStep(key, values)).length > 0) return i
  }
  return steps.length - 1
}

/** `?etapa=N` (1-based) → step index, or null when absent/invalid. */
export function stepFromSearch(search: string, total: number): number | null {
  const raw = new URLSearchParams(search).get('etapa')
  const n = raw && /^\d+$/.test(raw) ? Number(raw) : NaN
  return n >= 1 && n <= total ? n - 1 : null
}

/**
 * Draft of the form kept in sessionStorage while the recruiter moves between steps or reloads
 * the page (nothing goes to the backend before "Publicar"/"Salvar"). `base` ties an edit
 * draft to the job version it started from (`updated_at`), so a stale draft is ignored.
 */
type StoredDraft = { base: string; values: JobFormValues }

export function loadJobDraft(key: string, base = ''): JobFormValues | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const draft = JSON.parse(raw) as StoredDraft
    return draft && draft.base === base && draft.values && typeof draft.values.title === 'string' ? draft.values : null
  } catch {
    return null
  }
}

export function saveJobDraft(key: string, values: JobFormValues, base = '') {
  try {
    sessionStorage.setItem(key, JSON.stringify({ base, values } satisfies StoredDraft))
  } catch {
    // Private mode / storage full: the draft still lives in memory.
  }
}

export function clearJobDraft(key: string) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // ignore
  }
}
