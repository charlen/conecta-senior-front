/** Job card returned by `GET /match/me` (mirrors handlers.MatchedJob in the backend). */
export type MatchedJob = {
  id: string
  title: string
  description: string
  /** Company name */
  company: string
  location: string
  modality: string
  salary_min: number | null
  salary_max: number | null
  /** open; paused/closed only for jobs the candidate already applied to (shown as "Vaga pausada/encerrada") */
  status: string
  /** Compatibility 0–100; null when matching is unavailable or the job has no vector yet */
  percent: number | null
  /** Whether the logged-in candidate already applied to this job */
  applied: boolean
  /** Contract type enum (clt, pj...) — optional, older API versions omit it */
  job_type?: string
  /** Desired skills — optional, older API versions omit it */
  skills?: string[]
  /** Salary "a combinar" */
  salary_negotiable?: boolean
}

export type MatchMeResponse = {
  /** false when the candidate profile has no embedding yet (incomplete profile) */
  matching_available: boolean
  /** Open jobs (most compatible first when matching is available), then paused/closed jobs the candidate applied to */
  jobs: MatchedJob[]
}

/** One row of `GET /applications/me` (mirrors handlers.MyApplication in the backend). */
export type MyApplication = {
  job_id: string
  title: string
  company: string
  location: string
  modality: string
  job_type: string
  /** Current job status: 'open' | 'paused' | 'closed' (older values 'freeze'/'close' are tolerated) */
  job_status: string
  /** ISO date of the application */
  applied_at: string
}
