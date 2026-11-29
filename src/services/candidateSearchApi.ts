import type {
  CompanyCandidateProfile,
  Interest,
  MyInterestsResponse,
  ReceivedInterest,
  SearchFilters,
  SearchResponse
} from '../types/candidateSearch'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

/** Error of the search/interest endpoints, with status and API error code. */
export class CandidateSearchError extends Error {
  status: number
  code: string
  body: Record<string, unknown>
  constructor(message: string, status: number, code = '', body: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.body = body
  }
}

const SESSION_EXPIRED = 'Sua sessão expirou. Entre novamente para continuar.'

async function request<T>(path: string, init: RequestInit, fallback: string): Promise<T> {
  const token = localStorage.getItem('token')
  if (!token) throw new CandidateSearchError(SESSION_EXPIRED, 401)
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }
  if (init.body) headers['Content-Type'] = 'application/json'
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new CandidateSearchError('Sem conexão com o servidor. Verifique sua internet e tente novamente.', 0)
  }
  if (res.ok) return (await res.json()) as T
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  const code = typeof body.error === 'string' ? body.error : ''
  const apiMessage = typeof body.message === 'string' ? body.message : ''
  let message = apiMessage || fallback
  if (res.status === 401) message = SESSION_EXPIRED
  else if (res.status === 403) message = typeof body.error === 'string' && body.error.startsWith('Disponível') ? body.error : 'Você não tem acesso a esta página.'
  else if (res.status >= 500 && res.status !== 503) message = fallback
  throw new CandidateSearchError(message, res.status, code, body)
}

/** Builds the query string of GET /companies/me/candidates/search (empty filters are left out). */
export function searchQuery(q: string, filters: Partial<SearchFilters>, minPercent: number, limit?: number): string {
  const params = new URLSearchParams()
  params.set('q', q.trim())
  for (const key of ['city', 'state', 'modality', 'area'] as const) {
    const v = filters[key]?.trim()
    if (v) params.set(key, v)
  }
  if (minPercent > 0) params.set('min_percent', String(minPercent))
  if (limit) params.set('limit', String(limit))
  return params.toString()
}

export const candidateSearchApi = {
  /** Company: candidates ordered by similarity with the free text. */
  async search(q: string, filters: Partial<SearchFilters>, minPercent: number): Promise<SearchResponse> {
    const data = await request<Partial<SearchResponse>>(
      `/companies/me/candidates/search?${searchQuery(q, filters, minPercent)}`,
      { method: 'GET' },
      'Não conseguimos buscar candidatos agora. Tente novamente em instantes.'
    )
    return {
      query: data.query ?? q,
      filters: { city: '', state: '', modality: '', area: '', ...data.filters },
      min_percent: data.min_percent ?? minPercent,
      total: data.total ?? 0,
      candidates: (data.candidates ?? []).map(c => ({
        ...c,
        skills: c.skills ?? [],
        experiences: c.experiences ?? [],
        interest_status: c.interest_status ?? '',
        contact_released: Boolean(c.contact_released)
      }))
    }
  },

  /** Company: candidate profile (contact only after the candidate accepts). */
  async getProfile(profileId: string, jobId?: string): Promise<CompanyCandidateProfile> {
    const qs = jobId ? `?job_id=${encodeURIComponent(jobId)}` : ''
    const p = await request<Partial<CompanyCandidateProfile>>(
      `/companies/me/candidates/${encodeURIComponent(profileId)}${qs}`,
      { method: 'GET' },
      'Não conseguimos carregar este perfil agora.'
    )
    return {
      profile_id: p.profile_id ?? profileId,
      full_name: p.full_name ?? '',
      headline: p.headline ?? '',
      city: p.city ?? '',
      state: p.state ?? '',
      summary: p.summary ?? '',
      skills: p.skills ?? [],
      experiences: p.experiences ?? [],
      education: p.education ?? [],
      preferences: { modality: '', job_type: '', availability: '', locations: [], ...p.preferences },
      applied_jobs: p.applied_jobs ?? [],
      interest: p.interest ?? null,
      match: p.match ?? null,
      contact_released: Boolean(p.contact_released),
      contact: p.contact ?? null
    }
  },

  /** Company: registers interest (409 interest_exists carries the current interest). */
  async sendInterest(profileId: string, input: { job_id?: string; message?: string }): Promise<Interest> {
    const body: Record<string, string> = {}
    if (input.job_id) body.job_id = input.job_id
    if (input.message?.trim()) body.message = input.message.trim()
    const data = await request<{ interest: Interest }>(
      `/companies/me/candidates/${encodeURIComponent(profileId)}/interest`,
      { method: 'POST', body: JSON.stringify(body) },
      'Não conseguimos registrar seu interesse. Tente novamente.'
    )
    return data.interest
  },

  /** Candidate: interests received, pending first. */
  async myInterests(): Promise<MyInterestsResponse> {
    const data = await request<Partial<MyInterestsResponse>>('/profiles/me/interests', { method: 'GET' }, 'Não conseguimos carregar os interesses agora.')
    return { pending_count: data.pending_count ?? 0, total: data.total ?? 0, interests: data.interests ?? [] }
  },

  /** Candidate: accept (releases contact) or decline. */
  async decide(interestId: string, decision: 'accept' | 'decline'): Promise<ReceivedInterest> {
    const data = await request<{ interest: ReceivedInterest }>(
      `/profiles/me/interests/${encodeURIComponent(interestId)}/decision`,
      { method: 'POST', body: JSON.stringify({ decision }) },
      'Não conseguimos salvar sua resposta. Tente novamente.'
    )
    return data.interest
  }
}
