/** Mirrors the company search / interest endpoints (CS-1073, CS-1074). */
import type { JobCandidateExperience } from './jobCandidates'

export type InterestStatus = 'pending' | 'accepted' | 'declined'

export type SearchFilters = {
  city: string
  state: string
  /** '' | presencial | remoto | hibrido */
  modality: string
  area: string
}

export type SearchCandidate = {
  profile_id: string
  full_name: string
  headline: string
  city: string
  state: string
  summary: string
  skills: string[]
  experiences: JobCandidateExperience[]
  modality: string
  /** Compatibility 0–100 */
  percent: number
  score: number
  /** '' when the company never showed interest */
  interest_status: InterestStatus | ''
  contact_released: boolean
}

export type SearchResponse = {
  query: string
  filters: SearchFilters
  min_percent: number
  total: number
  candidates: SearchCandidate[]
}

export type InterestJob = { id: string; title: string; location?: string; modality?: string }

export type Interest = {
  id: string
  status: InterestStatus
  job: InterestJob | null
  message: string
  created_at: string
  responded_at: string | null
}

export type ReceivedInterest = Interest & { company: { name: string; website: string } }

export type MyInterestsResponse = {
  pending_count: number
  total: number
  interests: ReceivedInterest[]
}

export type CandidateProfileExperience = {
  role: string
  company: string
  period: string
  current: boolean
  description: string
}

export type CompanyCandidateProfile = {
  profile_id: string
  full_name: string
  headline: string
  city: string
  state: string
  summary: string
  skills: string[]
  experiences: CandidateProfileExperience[]
  education: { course: string; institution: string; end_year: string }[]
  preferences: { modality: string; job_type: string; availability: string; locations: string[] }
  /** Jobs of this company the candidate applied to */
  applied_jobs: { id: string; title: string; applied_at: string }[]
  interest: Interest | null
  /** Compatibility with the job passed in ?job_id= */
  match: { job_id: string; job_title: string; percent: number } | null
  contact_released: boolean
  /** Only after the candidate accepts the interest (or applied to a job of the company) */
  contact: { email: string; phone: string; linkedin: string; photo_url: string } | null
}
