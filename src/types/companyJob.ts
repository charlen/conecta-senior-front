/** Company side of jobs: mirrors `/companies/me`, `/companies/me/jobs` and `/jobs` in the backend. */

export type JobModality = 'presencial' | 'remoto' | 'hibrido'
export type JobType = '' | 'clt' | 'pj' | 'temporario' | 'voluntario'
/** open = aberta; paused = pausada (sai das buscas, candidaturas mantidas); closed = encerrada (só pode ser reaberta). */
export type JobStatus = 'open' | 'paused' | 'closed'

/** `GET/PUT /companies/me` */
export type Company = {
  id: string
  company_name: string
  cnpj: string
  website: string
  /** Contact of the recruiter responsible for the account (CS-1081); phone as digits */
  recruiter_name?: string
  recruiter_phone?: string
}

export type CompanyInput = Pick<Company, 'company_name' | 'cnpj' | 'website' | 'recruiter_name' | 'recruiter_phone'>

/** Body of `POST /jobs` and `PUT /jobs/:id` */
export type JobInput = {
  title: string
  description: string
  location: string
  modality: JobModality | ''
  job_type: JobType
  skills: string[]
  salary_min: number | null
  salary_max: number | null
  salary_negotiable: boolean
  status: JobStatus
}

/** Item of `GET /companies/me/jobs` (also the `job` of `GET /jobs/:id`) */
export type CompanyJob = Omit<JobInput, 'modality' | 'job_type'> & {
  id: string
  /** Enum value; legacy rows may carry free text such as "Remoto" */
  modality: string
  job_type: string
  created_at: string
  updated_at: string
  applicants_count: number
  /** false while the job is still being embedded for compatibility */
  vector_ready: boolean
}

/** Candidate card of the company panel (no contact data). */
export type DashboardPerson = {
  profile_id: string
  full_name: string
  headline: string
  city: string
  state: string
  photo_url: string
  job_id: string
  job_title: string
}

/** `GET /companies/me/dashboard` */
export type CompanyDashboard = {
  company: { id: string; company_name: string } | null
  jobs: { total: number; open: number; paused: number; closed: number }
  /** `new` = applications since `new_since` (last 7 days) */
  applications: { total: number; new: number; new_since: string }
  open_jobs: {
    id: string
    title: string
    location: string
    modality: string
    applicants_count: number
    new_applicants: number
    vector_ready: boolean
    created_at: string
  }[]
  recent_applications: (DashboardPerson & { applied_at: string })[]
  suggested_candidates: (DashboardPerson & { percent: number })[]
}

/** 422 payload item: `{"field","message"}` */
export type FieldError = { field: string; message: string }

/** Field keys of the job form (same names as the API body) */
export type JobField = keyof JobInput
export type CompanyField = keyof CompanyInput
