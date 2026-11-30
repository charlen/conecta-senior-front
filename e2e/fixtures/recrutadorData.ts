/**
 * Data and handlers of the "recrutador" group (recrutador.spec.ts), kept out of the shared
 * data.ts/mockApi.ts so the candidate group can change those in parallel.
 *
 * - `useBackendRules(api)` swaps the minimal company/job validation of mockApi.ts for the
 *   full rules of the backend (internal/domain/company and internal/domain/job), so a
 *   field the front accepts but the backend rejects shows up as a 422 in the prints.
 * - `useCandidatesLikeBackend(api)` answers GET /jobs/:id/candidates exactly as
 *   job_candidates_handler.go: 404 for a non-UUID id, and `total: 0, candidates: []`
 *   while the job vector is not ready.
 * - `newJob`, `skillsOverflowJob`... ready-made records for single tests.
 *
 * HOW TO EXTEND: add records/handlers here and register them in the spec with `api.on`
 * or `api.state`; never inline JSON in the spec.
 */
import type { CompanyJob } from '../../src/types/companyJob'
import type { JobCandidate } from '../../src/types/jobCandidates'
import { FIXED_NOW, JOB_IDS } from './data'
import type { MockApi, MockReply } from './mockApi'

/** Typed in the "Nova vaga" form. */
export const newJob = {
  title: 'Recepcionista de padaria',
  description: 'Receber clientes, anotar encomendas por telefone e WhatsApp e organizar a agenda de retiradas.',
  location: 'Campinas, SP',
  modalityLabel: 'Presencial',
  jobTypeLabel: 'CLT',
  skills: ['Atendimento ao cliente', 'WhatsApp', 'Organização'],
  /** Typed cents-first (money mask): "250000" → "2.500,00" */
  salaryMinDigits: '250000',
  salaryMaxDigits: '320000'
}

/** Body the front must send for `newJob` (POST /jobs). */
export const newJobBody = {
  title: newJob.title,
  description: newJob.description,
  location: newJob.location,
  modality: 'presencial',
  job_type: 'clt',
  skills: newJob.skills,
  salary_min: 2500,
  salary_max: 3200,
  salary_negotiable: false,
  status: 'open'
}

/** Id that is a UUID but does not exist (backend: 404 "job not found"). */
export const MISSING_JOB_ID = 'a0000000-0000-4000-8000-00000000dead'
/** Job of another company: GET /jobs/:id answers `owned: false`, candidates answer 403. */
export const OTHER_COMPANY_JOB_ID = JOB_IDS.contador

/** Job with a fresh description (vector not computed yet). */
export const analyzingJob: CompanyJob = {
  id: 'a0000000-0000-4000-8000-000000000005',
  title: 'Padeiro(a) da madrugada',
  description: 'Preparar massas, fornear pães franceses e de forma no turno das 3h às 9h.',
  location: 'São Paulo - SP',
  modality: 'presencial',
  job_type: 'clt',
  skills: ['Panificação'],
  salary_min: 2600,
  salary_max: 3000,
  salary_negotiable: false,
  status: 'open',
  created_at: new Date(FIXED_NOW.getTime() - 3_600_000).toISOString(),
  updated_at: new Date(FIXED_NOW.getTime() - 3_600_000).toISOString(),
  applicants_count: 0,
  vector_ready: false
}

const err = (status: number, error: string, extra: object = {}): MockReply => ({ status, body: { error, ...extra } })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type FieldError = { field: string; message: string }

/** domain/company Input.Normalize + Validate. */
export function backendCompanyErrors(body: { company_name?: string; cnpj?: string; website?: string }): FieldError[] {
  const out: FieldError[] = []
  const name = (body.company_name ?? '').replace(/\s+/g, ' ').trim()
  const cnpj = (body.cnpj ?? '').replace(/\D/g, '')
  const website = (body.website ?? '').trim()
  const n = [...name].length
  if (n === 0) out.push({ field: 'company_name', message: 'Informe o nome da empresa.' })
  else if (n < 2) out.push({ field: 'company_name', message: 'O nome da empresa precisa ter pelo menos 2 letras.' })
  else if (n > 120) out.push({ field: 'company_name', message: 'O nome da empresa pode ter no máximo 120 caracteres.' })
  if (cnpj && cnpj.length !== 14) out.push({ field: 'cnpj', message: 'O CNPJ precisa ter 14 números, por exemplo 12.345.678/0001-95.' })
  if (website) {
    const ok = (() => {
      try {
        const u = new URL(website)
        return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.host && !/[ \t\n]/.test(website)
      } catch {
        return false
      }
    })()
    if (!ok) out.push({ field: 'website', message: 'O site precisa começar com http:// ou https://, por exemplo https://suaempresa.com.br.' })
  }
  return out
}

/** domain/job Input.Validate (after Normalize). */
export function backendJobErrors(j: Partial<CompanyJob>): FieldError[] {
  const out: FieldError[] = []
  const add = (field: string, message: string) => out.push({ field, message })
  const len = (s?: string) => [...(s ?? '').trim()].length
  const t = len(j.title)
  if (t === 0) add('title', 'Informe o título da vaga.')
  else if (t < 3) add('title', 'O título precisa ter pelo menos 3 letras.')
  else if (t > 120) add('title', 'O título pode ter no máximo 120 caracteres.')
  const d = len(j.description)
  if (d === 0) add('description', 'Descreva a vaga: atividades, requisitos e o que a empresa oferece.')
  else if (d < 30) add('description', 'A descrição está muito curta. Escreva pelo menos 30 caracteres contando as atividades e requisitos.')
  if (len(j.location) > 120) add('location', 'O local pode ter no máximo 120 caracteres.')
  if (!j.modality) add('modality', 'Escolha a modalidade: presencial, remoto ou híbrido.')
  else if (!['presencial', 'remoto', 'hibrido'].includes(j.modality)) add('modality', 'Modalidade inválida. Escolha presencial, remoto ou híbrido.')
  if (!['', 'clt', 'pj', 'temporario', 'voluntario'].includes(j.job_type ?? '')) add('job_type', 'Tipo de contratação inválido. Escolha CLT, PJ, temporário ou voluntário.')
  if (!['open', 'paused', 'closed'].includes(j.status ?? '')) add('status', 'Situação inválida. Use aberta, pausada ou encerrada.')
  if (j.salary_min != null && j.salary_min < 0) add('salary_min', 'O salário mínimo não pode ser negativo.')
  if (j.salary_max != null && j.salary_max < 0) add('salary_max', 'O salário máximo não pode ser negativo.')
  else if (j.salary_min != null && j.salary_max != null && j.salary_min > j.salary_max) add('salary_max', 'O salário máximo precisa ser maior ou igual ao mínimo.')
  if ((j.skills ?? []).length > 20) add('skills', 'Informe no máximo 20 habilidades.')
  return out
}

/** Full backend validation on PUT /companies/me, POST /jobs and PUT /jobs/:id (falls through when valid). */
export function useBackendRules(api: MockApi) {
  api.on('PUT /companies/me', ({ body }) => {
    const fields = backendCompanyErrors((body ?? {}) as Record<string, string>)
    return fields.length ? err(422, 'validation failed', { fields }) : undefined
  })
  for (const route of ['POST /jobs', 'PUT /jobs/:id']) {
    api.on(route, ({ body }) => {
      const fields = backendJobErrors((body ?? {}) as Partial<CompanyJob>)
      return fields.length ? err(422, 'validation failed', { fields }) : undefined
    })
  }
}

/**
 * GET /jobs/:id and /jobs/:id/candidates as the backend answers them for ids the mock's
 * defaults don't cover: non-UUID → 404, another company's job → owned:false / 403,
 * vector not ready → empty list.
 */
export function useCandidatesLikeBackend(api: MockApi) {
  api.on('GET /jobs/:id', ({ params }) => {
    if (!UUID.test(params.id)) return err(404, 'job not found')
    if (params.id === OTHER_COMPANY_JOB_ID) {
      const m = api.state.matchedJobs.find(j => j.id === params.id)!
      const job: CompanyJob = {
        id: m.id, title: m.title, description: m.description, location: m.location, modality: m.modality,
        job_type: m.job_type ?? '', skills: m.skills ?? [], salary_min: m.salary_min, salary_max: m.salary_max,
        salary_negotiable: Boolean(m.salary_negotiable), status: 'open', created_at: '', updated_at: '',
        applicants_count: 0, vector_ready: true
      }
      return { body: { job, owned: false } }
    }
    return undefined
  })
  api.on('GET /jobs/:id/candidates', ({ params }, { state }) => {
    if (!UUID.test(params.id)) return err(404, 'job not found')
    if (params.id === OTHER_COMPANY_JOB_ID) return err(403, 'only the company that posted this job can see its candidates')
    const job = state.companyJobs.find(j => j.id === params.id)
    if (job && !job.vector_ready) {
      return {
        body: {
          job: { id: job.id, title: job.title, location: job.location, modality: job.modality, status: job.status },
          vector_ready: false,
          total: 0,
          candidates: [] as JobCandidate[]
        }
      }
    }
    return undefined
  })
}
