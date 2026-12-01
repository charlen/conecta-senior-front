/**
 * Simulated conecta-senior API, served by Playwright itself (`page.route`).
 *
 * The app is built with VITE_API_URL=http://api.test (playwright.config.ts), so every
 * API call lands here; nothing reaches the real backend or production (any request to
 * another host is aborted and recorded in `api.blocked`).
 * Status codes, error strings and JSON shapes follow conecta-senior-backend
 * (internal/http/handlers + middleware), because the front branches on them
 * (e.g. `user not found`, `invalid code`, `company_required`, 422 `fields`).
 *
 * State is in memory, per test, seeded from data.ts: writes (register, verify-code,
 * PUT /profiles/me, apply, POST/PUT /jobs, PUT /companies/me) change what later
 * reads return, so multi-step flows work.
 *
 * HOW TO EXTEND
 * - Specs import `test`/`expect` from ./test (it calls `mockApi` for you) and get the
 *   `api` fixture: `test('x', async ({ page, api }) => { ... })`.
 * - Change data before navigating: `api.state.profiles[CANDIDATE_ID] = {...}`,
 *   `api.state.matchedJobs = []`, `api.state.companies = {}` (no company yet)...
 * - Override one endpoint for one test (first match wins, return undefined to fall
 *   through to the default handler):
 *     api.on('POST /users/login', () => ({ status: 500, body: { error: 'db error' } }))
 *     api.on('GET /jobs/:id/candidates', ({ params }) => params.id === 'x' ? { status: 404, body: { error: 'job not found' } } : undefined)
 * - Hold a response to print a loading state: `const release = api.hold('GET /match/me')`
 *   ... shot ... `release()`.
 * - Assert traffic with `api.calls` ("METHOD /path" strings) and `api.lastBody('PUT /profiles/me')`.
 * - A new backend endpoint the front starts using: add a default handler in `routes`
 *   below, mirroring the Go handler. Unknown endpoints answer 404 and are listed in
 *   `api.unhandled` (the shared fixture fails the test if any remain).
 */
import type { Page, Request } from '@playwright/test'
import type { CandidateProfile } from '../../src/types/candidate'
import type { CompanyJob } from '../../src/types/companyJob'
import type { JobCandidate } from '../../src/types/jobCandidates'
import { claimsOf, tokenFor } from './auth'
import { LANGUAGE_GUIDE } from './etarismoData'
import { FIXED_NOW, VALID_CODE, emptyProfile, missingFields, profileResponse, seed, type MockUser, type Seed } from './data'

export const API = 'http://api.test'

/** `raw`: body sent as is (e.g. a PDF), instead of JSON */
export type MockReply = { status?: number; body?: unknown; headers?: Record<string, string>; raw?: string | Buffer }
export type MockRequest = {
  method: string
  path: string
  params: Record<string, string>
  query: URLSearchParams
  body: unknown
  /** Logged-in user from the Bearer token (undefined when missing/unknown) */
  user?: MockUser
  role?: string
  request: Request
}
export type MockHandler = (req: MockRequest, api: MockApi) => MockReply | undefined | Promise<MockReply | undefined>

export type MockApi = {
  state: Seed
  /** Every API call, in order: "POST /users/login" */
  calls: string[]
  /** Calls that no handler answered */
  unhandled: string[]
  /** Requests to hosts other than the app and the mock (aborted) */
  blocked: string[]
  on(route: string, handler: MockHandler): void
  hold(route: string): () => void
  lastBody(route: string): unknown
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'Origin, Content-Type, Authorization',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
}

/** "GET /jobs/:id/apply" -> matcher */
function compile(route: string) {
  const [method, pattern] = route.split(' ')
  const names: string[] = []
  const re = new RegExp(
    '^' + pattern.replace(/:[a-zA-Z_]+/g, m => (names.push(m.slice(1)), '([^/]+)')) + '/?$'
  )
  return (m: string, path: string) => {
    if (m !== method) return null
    const hit = re.exec(path)
    if (!hit) return null
    return Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(hit[i + 1])]))
  }
}

const err = (status: number, error: string, extra: object = {}): MockReply => ({ status, body: { error, ...extra } })
const profileIdOf = (userId: string) => `profile-${userId}`

function needAuth(req: MockRequest): MockReply | undefined {
  if (!req.request.headers()['authorization']) return err(401, 'missing token')
  if (!req.user) return err(401, 'invalid token')
  return undefined
}
function needRole(req: MockRequest, role: 'candidate' | 'company'): MockReply | undefined {
  // CS-1130: the admin also uses the candidate and company areas (RequireRole lets admin through)
  return needAuth(req) ?? (req.role === role || req.role === 'admin' ? undefined : err(403, role === 'company' ? 'Disponível apenas para empresas.' : 'Disponível apenas para candidatos.'))
}

type Default = [string, MockHandler]

const routes: Default[] = [
  // ---- auth (auth_handler.go) ----
  ['POST /users/register', ({ body }, { state }) => {
    const { email, password, role } = (body ?? {}) as { email?: string; password?: string; role?: 'candidate' | 'company' }
    if (!email || !password || password.length < 8) return err(400, "Key: 'RegisterInput.Password' Error:Field validation for 'Password' failed on the 'min' tag")
    const existing = state.users.find(u => u.email === email)
    if (existing?.status === 'pending') return { body: { message: 'code resent for pending account' } }
    if (existing) return err(409, 'email already registered')
    const user: MockUser = { id: `new-${state.users.length + 1}`, email, password, role: role ?? 'candidate', status: 'pending' }
    state.users.push(user)
    if (user.role === 'candidate') state.profiles[user.id] = { ...structuredClone(emptyProfile), email }
    return { status: 201, body: { message: 'registered, confirmation code sent' } }
  }],
  ['POST /users/login', ({ body }, { state }) => {
    const { email, password } = (body ?? {}) as { email?: string; password?: string }
    const user = state.users.find(u => u.email === email)
    if (!user || user.password !== password) return err(401, 'invalid credentials')
    if (user.status !== 'active') return err(403, 'account not confirmed')
    return { body: { message: 'logged in', user_id: user.id, token: tokenFor(user) } }
  }],
  ['POST /users/request-code', ({ body }, { state }) => {
    const user = state.users.find(u => u.email === (body as { email?: string })?.email)
    if (!user) return err(404, 'user not found')
    return { body: { message: user.status === 'pending' ? 'code resent' : 'code sent' } }
  }],
  ['POST /users/verify-code', ({ body }, { state }) => {
    const { email, code } = (body ?? {}) as { email?: string; code?: string }
    const user = state.users.find(u => u.email === email)
    if (!user) return err(404, 'user not found')
    if (code !== VALID_CODE) return err(401, 'invalid code')
    user.status = 'active'
    return { body: { message: 'verified', user_id: user.id, token: tokenFor(user) } }
  }],
  ['GET /users/confirm', () => ({ body: { message: 'account confirmed' } })],
  ['POST /users/resend-confirmation', () => ({ body: { message: 'confirmation resent' } })],
  ['PUT /users/me/password', req => needAuth(req) ?? { body: { message: 'password updated' } }],

  // ---- candidate profile (profile_handler.go, account_handler.go) ----
  ['GET /profiles/me', (req, { state }) => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const user = req.user!
    const profile = (state.profiles[user.id] ??= { ...structuredClone(emptyProfile), email: user.email })
    return { body: profileResponse(user, profile, profileIdOf(user.id)) }
  }],
  ['PUT /profiles/me', (req, { state }) => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const profile = req.body as CandidateProfile
    state.profiles[req.user!.id] = profile
    // CS-1076: the backend recalculates the matching vector during the save (false = pending, retried later)
    return { body: { ...profileResponse(req.user!, profile, profileIdOf(req.user!.id)), matching_updated: true } }
  }],
  ['POST /profiles/me/photo/upload-url', req => needRole(req, 'candidate') ?? { body: { upload_url: `${API}/upload/photo`, key: 'photos/e2e.jpg' } }],
  ['PUT /profiles/me/photo', req => needRole(req, 'candidate') ?? { body: { photo_version: 1, photo_url: '' } }],
  ['DELETE /profiles/me/photo', req => needRole(req, 'candidate') ?? { body: { photo_version: 0, photo_url: '' } }],
  ['POST /profiles/:id/resumes', req => needRole(req, 'candidate') ?? { status: 201, body: { message: 'resume uploaded' } }],

  // ---- voice (voice_handler.go, protected group; CS-1029: transcribe takes multipart field `audio`) ----
  ['POST /voice/transcribe', req => needAuth(req) ?? { body: { text: 'Trabalhei 20 anos como contador na Padaria Central.' } }],
  ['POST /voice/talk', req => needAuth(req) ?? { body: { response: 'Obrigado! Anotamos sua experiência.' } }],

  // ---- candidate jobs (match_me.go, application_handler.go) ----
  // ---- interesses recebidos (candidate_search_handler.go, CS-1073); empresa-candidatos.spec.ts sobrescreve com dados ----
  ['GET /profiles/me/interests', req => needRole(req, 'candidate') ?? { body: { pending_count: 0, total: 0, interests: [] } }],
  ['GET /match/me', (req, { state }) => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const profile = state.profiles[req.user!.id]
    const available = !!profile && profile.experiences.length > 0
    const jobs = state.matchedJobs.map(j => ({ ...j, percent: available ? j.percent : null }))
    return { body: { matching_available: available, jobs: available ? jobs : [...jobs].sort((a, b) => a.title.localeCompare(b.title)) } }
  }],
  ['POST /jobs/:id/apply', (req, { state }) => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const job = state.matchedJobs.find(j => j.id === req.params.id)
    if (!job) return err(404, 'Vaga não encontrada.')
    if (job.status === 'paused') return err(409, 'Esta vaga está pausada pela empresa e não recebe candidaturas no momento.', { status: 'paused' })
    if (job.status !== 'open') return err(409, 'Esta vaga foi encerrada e não recebe mais candidaturas.', { status: 'closed' })
    const missing = missingFields(state.profiles[req.user!.id] ?? emptyProfile)
    if (missing.length) {
      return err(422, 'Complete seu perfil antes de se candidatar. As empresas precisam dessas informações para entrar em contato.', { missing })
    }
    job.applied = true
    job.applied_at ??= FIXED_NOW.toISOString()
    return { body: { applied: true, applied_at: job.applied_at } }
  }],
  ['DELETE /jobs/:id/apply', (req, { state }) => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const job = state.matchedJobs.find(j => j.id === req.params.id)
    if (job) {
      job.applied = false
      delete job.applied_at
    }
    return { body: { applied: false } }
  }],
  // CS-1070: GET /applications/me = the applied jobs of state.matchedJobs (any status), newest first
  ['GET /applications/me', (req, { state }) => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const applications = state.matchedJobs
      .filter(j => j.applied)
      .map(j => ({ job_id: j.id, title: j.title, company: j.company, location: j.location, modality: j.modality,
        job_type: j.job_type ?? '', job_status: j.status || 'open', applied_at: j.applied_at ?? FIXED_NOW.toISOString() }))
      .sort((a, b) => b.applied_at.localeCompare(a.applied_at))
    return { body: { applications } }
  }],

  // ---- company (company_handler.go, job_handler.go, job_candidates_handler.go) ----
  ['GET /companies/me', (req, { state }) => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const company = state.companies[req.user!.id]
    return company ? { body: company } : err(404, 'company_not_found')
  }],
  ['PUT /companies/me', (req, { state }) => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const input = req.body as { company_name?: string; cnpj?: string; website?: string; recruiter_name?: string; recruiter_phone?: string }
    if (!input.company_name?.trim()) return err(422, 'validation failed', { fields: [{ field: 'company_name', message: 'Informe o nome da empresa.' }] })
    const prev = state.companies[req.user!.id]
    const company = {
      id: prev?.id ?? 'c0ffee00-0000-4000-8000-0000000000ff', company_name: input.company_name, cnpj: input.cnpj ?? '', website: input.website ?? '',
      recruiter_name: input.recruiter_name ?? '', recruiter_phone: input.recruiter_phone ?? ''
    }
    state.companies[req.user!.id] = company
    return { body: company }
  }],
  ['GET /companies/me/jobs', (req, { state }) => needRole(req, 'company') ?? { body: { jobs: state.companyJobs } }],
  // company_dashboard.go: derived from companyJobs + jobCandidates, like the backend
  ['GET /companies/me/dashboard', (req, { state }) => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const company = state.companies[req.user!.id]
    const since = new Date(FIXED_NOW.getTime() - 7 * 86400000)
    const jobs = state.companyJobs
    const count = (st: string) => jobs.filter(j => j.status === st).length
    const open = jobs.filter(j => j.status === 'open')
    const person = (c: JobCandidate, j: CompanyJob) => ({
      profile_id: c.profile_id, full_name: c.full_name, headline: c.headline, city: c.city, state: c.state, photo_url: c.photo_url, job_id: j.id, job_title: j.title
    })
    const applied = jobs.flatMap(j => (state.jobCandidates[j.id] ?? []).filter(c => c.applied && c.applied_at).map(c => ({ ...person(c, j), applied_at: c.applied_at! })))
      .sort((a, b) => b.applied_at.localeCompare(a.applied_at))
    const isNew = (iso: string) => new Date(iso) > since
    const best = new Map<string, ReturnType<typeof person> & { percent: number }>()
    for (const j of open) {
      for (const c of state.jobCandidates[j.id] ?? []) {
        if (c.applied || c.percent < 50) continue
        const cur = best.get(c.profile_id)
        if (!cur || cur.percent < c.percent) best.set(c.profile_id, { ...person(c, j), percent: c.percent })
      }
    }
    const totalApps = jobs.reduce((n, j) => n + (j.applicants_count || 0), 0)
    return {
      body: {
        company: company ? { id: company.id, company_name: company.company_name } : null,
        jobs: { total: jobs.length, open: open.length, paused: count('paused'), closed: count('closed') },
        applications: { total: Math.max(totalApps, applied.length), new: applied.filter(a => isNew(a.applied_at)).length, new_since: since.toISOString() },
        open_jobs: open.slice(0, 5).map(j => ({
          id: j.id, title: j.title, location: j.location, modality: j.modality, applicants_count: j.applicants_count,
          new_applicants: applied.filter(a => a.job_id === j.id && isNew(a.applied_at)).length, vector_ready: j.vector_ready, created_at: j.created_at
        })),
        recent_applications: applied.slice(0, 5),
        suggested_candidates: [...best.values()].sort((a, b) => b.percent - a.percent).slice(0, 5)
      }
    }
  }],
  ['PATCH /jobs/:id/status', (req, { state }) => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const job = state.companyJobs.find(j => j.id === req.params.id)
    if (!job) return err(404, 'job not found')
    const to = (req.body as { status?: string })?.status ?? ''
    const fail = (message: string) => err(422, 'validation failed', { fields: [{ field: 'status', message }] })
    if (!['open', 'paused', 'closed'].includes(to)) return fail('Situação inválida. Use aberta, pausada ou encerrada.')
    if (job.status === 'closed' && to === 'paused') return fail('Uma vaga encerrada não pode ser pausada. Para voltar a receber candidaturas, reabra a vaga.')
    const previous = job.status
    job.status = to as CompanyJob['status']
    job.updated_at = FIXED_NOW.toISOString()
    return { body: { id: job.id, status: to, previous_status: previous } }
  }],
  ['GET /jobs/:id/candidates', (req, { state }) => {
    const denied = needAuth(req)
    if (denied) return denied
    const job = state.companyJobs.find(j => j.id === req.params.id)
    if (!job) return err(404, 'job not found')
    if (req.role !== 'company' && req.role !== 'admin') return err(403, 'only the company that posted this job can see its candidates')
    const all = state.jobCandidates[job.id] ?? []
    const onlyApplied = req.query.get('applied') === 'true'
    const candidates = [...(onlyApplied ? all.filter(c => c.applied) : all)].sort((a, b) => b.percent - a.percent)
    return {
      body: {
        job: { id: job.id, title: job.title, location: job.location, modality: job.modality, status: job.status },
        vector_ready: job.vector_ready,
        total: candidates.length,
        applicants_total: all.filter(c => c.applied).length,
        candidates
      }
    }
  }],
  // ---- guia de linguagem (linguagem_handler.go, CS-0969); smarter lint: etarismoData.useLanguageLint ----
  ['GET /guia-linguagem', () => ({ body: LANGUAGE_GUIDE })],
  ['POST /jobs/lint-linguagem', req => needAuth(req) ?? { body: { versao: LANGUAGE_GUIDE.versao, achados: [] } }],
  ['GET /jobs/:id', (req, { state }) => {
    const denied = needAuth(req)
    if (denied) return denied
    const job = state.companyJobs.find(j => j.id === req.params.id)
    return job ? { body: { job, owned: req.role === 'company' } } : err(404, 'job not found')
  }],
  ['POST /jobs', (req, { state }) => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const invalid = jobErrors(req.body as Partial<CompanyJob>)
    if (invalid.length) return err(422, 'validation failed', { fields: invalid })
    if (!state.companies[req.user!.id]) return err(409, 'company_required')
    const id = `a0000000-0000-4000-8000-${String(900 + state.companyJobs.length).padStart(12, '0')}`
    const now = FIXED_NOW.toISOString()
    state.companyJobs.unshift({ ...(req.body as CompanyJob), id, created_at: now, updated_at: now, applicants_count: 0, vector_ready: false })
    return { body: { id } }
  }],
  ['PUT /jobs/:id', (req, { state }) => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const job = state.companyJobs.find(j => j.id === req.params.id)
    if (!job) return err(404, 'job not found')
    const invalid = jobErrors(req.body as Partial<CompanyJob>)
    if (invalid.length) return err(422, 'validation failed', { fields: invalid })
    Object.assign(job, req.body, { updated_at: FIXED_NOW.toISOString() })
    return { body: { id: job.id } }
  }],
  ['GET /jobs', req => needAuth(req) ?? { body: { jobs: [] } }],
  // Public limits and retention of the voice interview (CS-1044/1063): /privacidade and /comecar/entrevista read it.
  ['GET /interview/limits', () => ({ body: INTERVIEW_LIMITS })],
  // Interruptores da IA (CS-1019): tudo ligado por padrão; desligue por teste com api.on('GET /features', ...).
  ['GET /features', () => ({ body: { assistente_ia: true, entrevista: true } })]
]

/** Backend defaults of GET /interview/limits (internal/service/interview_limits.go). */
export const INTERVIEW_LIMITS = {
  max_answer_seconds: 180,
  max_upload_mb: 15,
  max_sessions_per_day: 3,
  max_total_minutes: 45,
  max_turns: 60,
  max_followups_total: 15,
  audio_retention_hours: 0,
  transcript_retention_days: 365
}

/** Minimal version of the backend job validation (title/description/modality). */
function jobErrors(j: Partial<CompanyJob>) {
  const out: { field: string; message: string }[] = []
  if (!j.title?.trim()) out.push({ field: 'title', message: 'Informe o título da vaga.' })
  if (!j.description?.trim()) out.push({ field: 'description', message: 'Descreva a vaga.' })
  if (!j.modality) out.push({ field: 'modality', message: 'Escolha a modalidade.' })
  return out
}

const compiled = routes.map(([route, handler]) => ({ route, match: compile(route), handler }))

/** Installs the simulated API on the page. Returns a handle to tweak state and inspect calls. */
export async function mockApi(page: Page): Promise<MockApi> {
  const overrides: { route: string; match: ReturnType<typeof compile>; handler: MockHandler }[] = []
  const holds = new Map<string, Promise<void>>()
  const bodies = new Map<string, unknown>()
  const api: MockApi = {
    state: seed(),
    calls: [],
    unhandled: [],
    blocked: [],
    on(route, handler) {
      overrides.push({ route, match: compile(route), handler })
    },
    hold(route) {
      let release!: () => void
      holds.set(route, new Promise<void>(r => (release = r)))
      return () => {
        holds.delete(route)
        release()
      }
    },
    lastBody: route => bodies.get(route)
  }

  // Safety net: only the app (localhost) and the mock may be reached. data:/blob: are local
  // (WebKit routes blob: URLs, e.g. the photo preview, through here).
  await page.context().route(url => !/^(http:\/\/(localhost|127\.0\.0\.1)(:\d+)?|http:\/\/api\.test)(\/|$)/.test(url.href) && !/^(data|blob):/.test(url.href), route => {
    api.blocked.push(route.request().url())
    return route.abort('blockedbyclient')
  })

  await page.route(`${API}/**`, async route => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname.replace(/\/$/, '') || '/'
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })

    const bearer = (request.headers()['authorization'] ?? '').replace(/^Bearer\s+/i, '')
    const claims = bearer ? claimsOf(bearer) : null
    const user = claims?.sub ? api.state.users.find(u => u.id === claims.sub) : undefined
    let body: unknown
    try {
      body = request.postDataJSON()
    } catch {
      body = request.postData()
    }
    api.calls.push(`${method} ${path}`)

    let reply: MockReply | undefined
    let matchedRoute = ''
    for (const candidates of [[...overrides].reverse(), compiled]) {
      for (const c of candidates) {
        const params = c.match(method, path)
        if (!params) continue
        const req: MockRequest = { method, path, params, query: url.searchParams, body, user, role: user ? claims?.role ?? 'candidate' : undefined, request }
        reply = await c.handler(req, api)
        if (reply) {
          matchedRoute = c.route
          break
        }
      }
      if (reply) break
    }
    if (!reply) {
      api.unhandled.push(`${method} ${path}`)
      reply = err(404, 'not mocked')
    } else {
      bodies.set(matchedRoute, body)
      await holds.get(matchedRoute)
    }
    return route.fulfill({
      status: reply.status ?? 200,
      headers: { ...CORS, 'content-type': 'application/json', ...reply.headers },
      body: reply.raw ?? (reply.status === 204 ? '' : JSON.stringify(reply.body ?? {}))
    })
  })
  return api
}
