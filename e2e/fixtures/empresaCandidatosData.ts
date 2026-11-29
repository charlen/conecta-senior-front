/**
 * Data and handlers of the "empresa-candidatos" group (empresa-candidatos.spec.ts, CS-1073/1074):
 * busca por similaridade, perfil do candidato para a empresa e "Demonstrar interesse".
 *
 * `useCandidateSearchLikeBackend(api)` answers the endpoints as candidate_search_handler.go:
 * - GET /companies/me/candidates/search: 422 `invalid_search` for q < 3 letters; filters
 *   city (accent-insensitive, also preferred locations), state, modality (no preference passes),
 *   area (headline, skills, roles); min_percent; never returns contact data.
 * - GET /companies/me/candidates/:id: contact only after the candidate accepts (or applied).
 * - POST /companies/me/candidates/:id/interest: 201, or 409 `interest_exists` with the interest.
 * - GET /profiles/me/interests and POST /profiles/me/interests/:id/decision (candidate only).
 * It returns the in-memory store so a test can seed interests before navigating.
 *
 * HOW TO EXTEND: add records here and register them in the spec; never inline JSON in the spec.
 */
import type { CompanyCandidateProfile, Interest, ReceivedInterest, SearchCandidate } from '../../src/types/candidateSearch'
import { CANDIDATE_ID, FIXED_NOW, JOB_IDS } from './data'
import type { MockApi, MockReply, MockRequest } from './mockApi'

const day = (offset: number) => new Date(FIXED_NOW.getTime() + offset * 86_400_000).toISOString()
const err = (status: number, error: string, extra: object = {}): MockReply => ({ status, body: { error, ...extra } })
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const PROFILE_IDS = {
  jose: 'd0000000-0000-4000-8000-000000000001',
  helena: 'd0000000-0000-4000-8000-000000000002',
  antonio: 'd0000000-0000-4000-8000-000000000003',
  /** Also in the job candidates list of "Atendente de balcão" (data.ts) */
  joseJob: 'p0000000-0000-4000-8000-000000000002',
  missing: 'd0000000-0000-4000-8000-00000000dead'
} as const

/** Profile id of the logged candidate (mockApi.ts: `profile-<userId>`). */
export const MY_PROFILE_ID = `profile-${CANDIDATE_ID}`

/** What the company types in the search. */
export const SEARCH_TEXT = 'Pessoa com experiência em atendimento ao cliente e caixa, que goste de trabalhar com público'

type Person = CompanyCandidateProfile & { percent: number; contactData: NonNullable<CompanyCandidateProfile['contact']> }

function person(p: Partial<Person> & Pick<Person, 'profile_id' | 'full_name' | 'percent'>): Person {
  return {
    headline: '',
    city: '',
    state: '',
    summary: '',
    skills: [],
    experiences: [],
    education: [],
    preferences: { modality: '', job_type: '', availability: '', locations: [] },
    applied_jobs: [],
    interest: null,
    match: null,
    contact_released: false,
    contact: null,
    contactData: { email: '', phone: '', linkedin: '', photo_url: '' },
    ...p
  }
}

export const people: Person[] = [
  person({
    profile_id: PROFILE_IDS.jose,
    full_name: 'José Carlos Almeida',
    headline: 'Vendedor e atendente',
    city: 'Guarulhos',
    state: 'SP',
    percent: 86,
    summary: 'Trinta anos de comércio, sempre no atendimento direto ao cliente. Gosto de resolver problemas e de ensinar quem está começando.',
    skills: ['Atendimento ao cliente', 'Vendas', 'Caixa', 'Organização', 'Estoque'],
    experiences: [
      { role: 'Gerente de loja', company: 'Armarinho Central', period: '1995 – 2022', current: false, description: 'Cuidava do caixa, do estoque e de uma equipe de 6 vendedores.' },
      { role: 'Vendedor', company: 'Magazine Popular', period: '1985 – 1995', current: false, description: 'Atendimento no balcão e montagem de vitrines.' }
    ],
    education: [{ course: 'Técnico em Administração', institution: 'Etec Guarulhos', end_year: '1984' }],
    preferences: { modality: 'presencial', job_type: 'clt', availability: 'Manhãs', locations: ['São Paulo - SP'] },
    contactData: { email: 'jose.almeida@example.com', phone: '(11) 91234-5678', linkedin: '', photo_url: '' }
  }),
  person({
    profile_id: PROFILE_IDS.helena,
    full_name: 'Helena Rocha',
    headline: 'Cozinheira e atendente',
    city: 'São Paulo',
    state: 'SP',
    percent: 71,
    summary: 'Cozinha industrial e atendimento em restaurantes por 20 anos.',
    skills: ['Cozinha', 'Atendimento ao cliente'],
    experiences: [{ role: 'Cozinheira', company: 'Restaurante Sabor Caseiro', period: '2001 – 2020', current: false, description: '' }],
    contactData: { email: 'helena.rocha@example.com', phone: '(11) 99876-1234', linkedin: '', photo_url: '' }
  }),
  person({
    profile_id: PROFILE_IDS.antonio,
    full_name: 'Antônio Ferreira',
    headline: 'Operador de caixa',
    city: 'Recife',
    state: 'PE',
    percent: 64,
    summary: 'Operador de caixa em supermercados, com fechamento diário e conferência de valores.',
    skills: ['Caixa', 'Conferência de valores'],
    preferences: { modality: 'remoto', job_type: '', availability: '', locations: [] },
    contactData: { email: 'antonio.f@example.com', phone: '(81) 98888-7777', linkedin: '', photo_url: '' }
  }),
  person({
    profile_id: PROFILE_IDS.joseJob,
    full_name: 'José Carlos Almeida',
    headline: 'Vendedor e atendente',
    city: 'Guarulhos',
    state: 'SP',
    percent: 88,
    summary: 'Trinta anos de comércio, sempre no atendimento direto ao cliente.',
    skills: ['Atendimento ao cliente', 'Vendas', 'Organização'],
    experiences: [{ role: 'Gerente de loja', company: 'Armarinho Central', period: '1995 – 2022', current: false, description: '' }],
    applied_jobs: [{ id: JOB_IDS.atendente, title: 'Atendente de balcão', applied_at: day(-2) }],
    contactData: { email: 'jose.almeida@example.com', phone: '(11) 91234-5678', linkedin: '', photo_url: '' }
  })
]

/** Interests received by the logged candidate (Maria), for the /interesses prints. */
export function receivedInterests(): ReceivedInterest[] {
  return [
    {
      id: 'e0000000-0000-4000-8000-000000000001',
      status: 'pending',
      company: { name: 'Padaria Bom Dia', website: 'https://padariabomdia.example.com' },
      job: { id: JOB_IDS.auxiliar, title: 'Auxiliar administrativo', location: 'São Paulo - SP', modality: 'hibrido' },
      message: 'Gostamos muito da sua experiência com fechamento mensal. Podemos conversar esta semana?',
      created_at: day(-1),
      responded_at: null
    },
    {
      id: 'e0000000-0000-4000-8000-000000000002',
      status: 'accepted',
      company: { name: 'Escritório Contábil Horizonte', website: '' },
      job: null,
      message: '',
      created_at: day(-6),
      responded_at: day(-5)
    }
  ]
}

export type InterestRow = ReceivedInterest & { profile_id: string }

export type SearchStore = { interests: InterestRow[] }

function companyView(p: Person, store: SearchStore): CompanyCandidateProfile {
  const interest = store.interests.find(i => i.profile_id === p.profile_id && i.company.name === 'Padaria Bom Dia')
  const released = interest?.status === 'accepted' || p.applied_jobs.length > 0
  const { contactData, percent, ...rest } = p
  void percent
  return {
    ...rest,
    interest: interest ? toInterest(interest) : null,
    contact_released: released,
    contact: released ? contactData : null
  }
}

function toInterest(i: InterestRow): Interest {
  return { id: i.id, status: i.status, job: i.job, message: i.message, created_at: i.created_at, responded_at: i.responded_at }
}

function needRole(req: MockRequest, role: 'candidate' | 'company'): MockReply | undefined {
  if (!req.user) return err(401, 'missing token')
  return req.role === role ? undefined : err(403, role === 'company' ? 'Disponível apenas para empresas.' : 'Disponível apenas para candidatos.')
}

export function useCandidateSearchLikeBackend(api: MockApi): SearchStore {
  const store: SearchStore = { interests: [] }

  api.on('GET /companies/me/candidates/search', req => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const q = (req.query.get('q') ?? '').trim()
    if (q.length < 3) return err(422, 'invalid_search', { message: 'Descreva quem você procura com pelo menos 3 letras.' })
    const city = fold(req.query.get('city') ?? '')
    const state = (req.query.get('state') ?? '').toUpperCase()
    const modality = fold(req.query.get('modality') ?? '')
    const area = fold(req.query.get('area') ?? '')
    const min = Number(req.query.get('min_percent') ?? 0)
    const list: SearchCandidate[] = people
      .filter(p => p.profile_id !== PROFILE_IDS.joseJob)
      .filter(p => p.percent >= min)
      .filter(p => !state || p.state === state)
      .filter(p => !city || fold(p.city) === city || p.preferences.locations.some(l => fold(l).includes(city)))
      .filter(p => !modality || !p.preferences.modality || p.preferences.modality === modality)
      .filter(p => !area || [p.headline, ...p.skills, ...p.experiences.map(e => e.role)].some(v => fold(v).includes(area)))
      .sort((a, b) => b.percent - a.percent)
      .map(p => {
        const v = companyView(p, store)
        return {
          profile_id: p.profile_id, full_name: p.full_name, headline: p.headline, city: p.city, state: p.state,
          summary: p.summary, skills: p.skills,
          experiences: p.experiences.slice(0, 3).map(e => ({ role: e.role, company: e.company, start: '', end: '', current: e.current, period: e.period })),
          modality: p.preferences.modality, percent: p.percent, score: p.percent / 100,
          interest_status: v.interest?.status ?? '', contact_released: v.contact_released
        }
      })
    return {
      body: {
        query: q,
        filters: { city: req.query.get('city') ?? '', state, modality, area: req.query.get('area') ?? '' },
        min_percent: min,
        total: list.length,
        candidates: list
      }
    }
  })

  api.on('GET /companies/me/candidates/:id', (req, { state }) => {
    if (req.params.id === 'search') return undefined // static route, answered above (overrides run newest first)
    const denied = needRole(req, 'company')
    if (denied) return denied
    const p = people.find(x => x.profile_id === req.params.id)
    if (!p) return err(404, 'profile_not_found', { message: 'Não encontramos este candidato.' })
    const view = companyView(p, store)
    const jobId = req.query.get('job_id')
    const job = jobId ? state.companyJobs.find(j => j.id === jobId) : undefined
    return { body: { ...view, match: job ? { job_id: job.id, job_title: job.title, percent: p.percent } : null } }
  })

  api.on('POST /companies/me/candidates/:id/interest', (req, { state }) => {
    const denied = needRole(req, 'company')
    if (denied) return denied
    const p = people.find(x => x.profile_id === req.params.id)
    if (!p) return err(404, 'profile_not_found', { message: 'Não encontramos este candidato.' })
    const existing = store.interests.find(i => i.profile_id === p.profile_id)
    if (existing) return err(409, 'interest_exists', { message: 'Sua empresa já demonstrou interesse por este candidato.', interest: toInterest(existing) })
    const body = (req.body ?? {}) as { job_id?: string; message?: string }
    const job = body.job_id ? state.companyJobs.find(j => j.id === body.job_id) : undefined
    if (body.job_id && !job) return err(422, 'invalid_job', { message: 'Escolha uma das vagas da sua empresa.' })
    if ((body.message ?? '').length > 500) return err(422, 'message_too_long', { message: 'A mensagem pode ter no máximo 500 caracteres.' })
    const row: InterestRow = {
      id: `e1000000-0000-4000-8000-00000000000${store.interests.length + 1}`,
      profile_id: p.profile_id,
      status: 'pending',
      company: { name: 'Padaria Bom Dia', website: '' },
      job: job ? { id: job.id, title: job.title, location: job.location, modality: job.modality } : null,
      message: (body.message ?? '').trim(),
      created_at: FIXED_NOW.toISOString(),
      responded_at: null
    }
    store.interests.push(row)
    return { status: 201, body: { interest: toInterest(row) } }
  })

  api.on('GET /profiles/me/interests', req => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const mine = store.interests.filter(i => i.profile_id === MY_PROFILE_ID)
    const sorted = [...mine].sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'))
    return {
      body: {
        pending_count: mine.filter(i => i.status === 'pending').length,
        total: mine.length,
        interests: sorted.map(({ profile_id, ...rest }) => (void profile_id, rest))
      }
    }
  })

  api.on('POST /profiles/me/interests/:id/decision', req => {
    const denied = needRole(req, 'candidate')
    if (denied) return denied
    const decision = (req.body as { decision?: string } | null)?.decision
    if (decision !== 'accept' && decision !== 'decline') return err(422, 'invalid_decision', { message: 'Responda com accept ou decline.' })
    const row = store.interests.find(i => i.id === req.params.id && i.profile_id === MY_PROFILE_ID)
    if (!row) return err(404, 'interest_not_found', { message: 'Não encontramos este interesse.' })
    row.status = decision === 'accept' ? 'accepted' : 'declined'
    row.responded_at = FIXED_NOW.toISOString()
    const { profile_id, ...rest } = row
    void profile_id
    return { body: { interest: rest } }
  })

  return store
}

/** Seeds the logged candidate with the interests of `receivedInterests()`. */
export function seedReceived(store: SearchStore) {
  store.interests.push(...receivedInterests().map(i => ({ ...i, profile_id: MY_PROFILE_ID })))
}
