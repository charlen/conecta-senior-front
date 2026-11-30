/**
 * Sample data for the simulated API (e2e/fixtures/mockApi.ts).
 *
 * Shapes mirror the real backend (conecta-senior-backend, internal/http/handlers)
 * and the front types in src/types/*. Everything is fixed (ids, dates, percentages)
 * so screenshots are deterministic.
 *
 * HOW TO EXTEND (next agents: "candidato" and "recrutador" groups)
 * - Add new records here (or export a factory) instead of inlining JSON in specs.
 * - Keep ids stable and dates relative to FIXED_NOW: renaming/reordering changes prints.
 * - New login users go in `users`; their candidate profile in `profiles` (by user id),
 *   their company in `companies` (by user id), company jobs in `companyJobs`.
 * - The mock deep-copies everything per test (see `seed()`), so mutating state in one
 *   test never leaks into another.
 */
import type { CandidateProfile, ProfileResponse } from '../../src/types/candidate'
import type { Company, CompanyJob } from '../../src/types/companyJob'
import type { MatchedJob } from '../../src/types/job'
import type { JobCandidate } from '../../src/types/jobCandidates'

/** "Now" for every test: the day of the presentation, 09:00 in São Paulo. */
export const FIXED_NOW = new Date('2026-12-01T09:00:00-03:00')
export const TIMEZONE = 'America/Sao_Paulo'

/** 6-digit code accepted by POST /users/verify-code for any user. */
export const VALID_CODE = '123456'
/** Password of every seeded user. */
export const PASSWORD = 'senha-correta-123'

export type Role = 'candidate' | 'company' | 'admin'

export type MockUser = {
  id: string
  email: string
  password: string
  role: Role
  /** "pending" until the e-mail code is verified (same as the backend) */
  status: 'pending' | 'active'
}

export const CANDIDATE_ID = '0b9f6a52-1c3e-4c58-9f0a-1a2b3c4d5e01'
export const NEW_CANDIDATE_ID = '0b9f6a52-1c3e-4c58-9f0a-1a2b3c4d5e02'
export const COMPANY_USER_ID = '0b9f6a52-1c3e-4c58-9f0a-1a2b3c4d5e03'
export const PENDING_USER_ID = '0b9f6a52-1c3e-4c58-9f0a-1a2b3c4d5e04'

export const users: MockUser[] = [
  { id: CANDIDATE_ID, email: 'maria.souza@example.com', password: PASSWORD, role: 'candidate', status: 'active' },
  { id: NEW_CANDIDATE_ID, email: 'joao.pereira@example.com', password: PASSWORD, role: 'candidate', status: 'active' },
  { id: COMPANY_USER_ID, email: 'rh@padariabomdia.example.com', password: PASSWORD, role: 'company', status: 'active' },
  { id: PENDING_USER_ID, email: 'ana.lima@example.com', password: PASSWORD, role: 'candidate', status: 'pending' }
]

export const candidate = users[0]
export const newCandidate = users[1]
export const companyUser = users[2]
export const pendingUser = users[3]

/** Candidate with every required field filled (backend `complete: true`). */
export const completeProfile: CandidateProfile = {
  full_name: 'Maria Aparecida Souza',
  phone: '(11) 98765-4321',
  city: 'São Paulo',
  state: 'SP',
  headline: 'Contadora',
  email: 'maria.souza@example.com',
  birth_year: 1961,
  summary:
    'Contadora com mais de 30 anos de experiência em escritórios e indústrias. Gosto de organizar processos, treinar equipes e explicar números de forma simples.',
  linkedin: '',
  skills: ['Contabilidade', 'Imposto de Renda', 'Excel', 'Atendimento ao cliente', 'Folha de pagamento'],
  experiences: [
    {
      role: 'Contadora sênior',
      company: 'Indústria Metalúrgica Paulista',
      start: '2005',
      end: '',
      current: true,
      description: 'Responsável pelo fechamento mensal, obrigações fiscais e treinamento de analistas.'
    },
    {
      role: 'Analista contábil',
      company: 'Escritório Souza & Filhos',
      start: '1988',
      end: '2005',
      current: false,
      description: 'Escrituração de pequenas empresas e declarações de Imposto de Renda.'
    }
  ],
  education: [{ course: 'Ciências Contábeis', institution: 'Universidade de São Paulo', end_year: '1985' }],
  preferences: { modality: 'hibrido', job_type: 'clt', availability: 'Meio período', locations: ['São Paulo - SP'] }
}

/** Fresh account: the backend creates an empty profile on the first GET /profiles/me. */
export const emptyProfile: CandidateProfile = {
  full_name: '',
  phone: '',
  city: '',
  state: '',
  headline: '',
  experiences: [],
  email: 'joao.pereira@example.com',
  summary: '',
  linkedin: '',
  skills: [],
  education: [],
  preferences: { modality: '', job_type: '', availability: '', locations: [] }
}

/** Same rule as candidate.Profile.Missing() in the backend. */
export function missingFields(p: CandidateProfile): { field: string; message: string }[] {
  const out: { field: string; message: string }[] = []
  const add = (field: string, message: string) => out.push({ field, message })
  if (!p.full_name) add('full_name', 'Informe seu nome completo.')
  if (!p.phone) add('phone', 'Informe um telefone com DDD.')
  if (!p.city) add('city', 'Informe a cidade onde você mora.')
  if (!p.state) add('state', 'Escolha o estado (UF).')
  if (!p.headline) add('headline', 'Conte em poucas palavras sua área ou profissão, por exemplo "Contadora".')
  if (!p.experiences.length) add('experiences', 'Adicione pelo menos uma experiência de trabalho.')
  return out
}

/** Body of GET/PUT /profiles/me, including the legacy flat fields (name, email, phone, bio). */
export function profileResponse(user: MockUser, profile: CandidateProfile, profileId: string): ProfileResponse & Record<string, unknown> {
  const missing = missingFields(profile)
  return {
    id: profileId,
    user_id: user.id,
    photo_version: 0,
    photo_url: '',
    complete: missing.length === 0,
    missing,
    profile: { ...profile, email: user.email },
    email: user.email,
    name: profile.full_name,
    phone: profile.phone,
    bio: profile.summary
  }
}

export const profiles: Record<string, CandidateProfile> = {
  [CANDIDATE_ID]: completeProfile,
  [NEW_CANDIDATE_ID]: emptyProfile,
  [PENDING_USER_ID]: emptyProfile
}

export const company: Company = {
  id: 'c0ffee00-0000-4000-8000-000000000001',
  company_name: 'Padaria Bom Dia',
  cnpj: '12.345.678/0001-95',
  website: 'https://padariabomdia.example.com',
  recruiter_name: 'Carla Mendes',
  recruiter_phone: '11987650000'
}

export const companies: Record<string, Company> = { [COMPANY_USER_ID]: company }

const day = (offset: number) => new Date(FIXED_NOW.getTime() + offset * 86_400_000).toISOString()

export const JOB_IDS = {
  atendente: 'a0000000-0000-4000-8000-000000000001',
  caixa: 'a0000000-0000-4000-8000-000000000002',
  confeiteira: 'a0000000-0000-4000-8000-000000000003',
  auxiliar: 'a0000000-0000-4000-8000-000000000004',
  contador: 'b0000000-0000-4000-8000-000000000001',
  recepcionista: 'b0000000-0000-4000-8000-000000000002',
  consultora: 'b0000000-0000-4000-8000-000000000003'
} as const

/** Jobs of "Padaria Bom Dia" (GET /companies/me/jobs), most recent first. */
export const companyJobs: CompanyJob[] = [
  {
    id: JOB_IDS.atendente,
    title: 'Atendente de balcão',
    description: 'Atender clientes com simpatia, organizar o balcão e apoiar o caixa nos horários de pico.',
    location: 'São Paulo - SP',
    modality: 'presencial',
    job_type: 'clt',
    skills: ['Atendimento ao cliente', 'Organização'],
    salary_min: 2200,
    salary_max: 2600,
    salary_negotiable: false,
    status: 'open',
    created_at: day(-2),
    updated_at: day(-2),
    applicants_count: 3,
    vector_ready: true
  },
  {
    id: JOB_IDS.caixa,
    title: 'Operador(a) de caixa',
    description: 'Receber pagamentos, fechar o caixa no fim do turno e ajudar no atendimento.',
    location: 'São Paulo - SP',
    modality: 'presencial',
    job_type: 'clt',
    skills: ['Matemática básica', 'Atendimento ao cliente'],
    salary_min: 2000,
    salary_max: 2400,
    salary_negotiable: false,
    status: 'open',
    created_at: day(-5),
    updated_at: day(-4),
    applicants_count: 1,
    vector_ready: true
  },
  {
    id: JOB_IDS.confeiteira,
    title: 'Confeiteira(o)',
    description: 'Produzir bolos e doces finos seguindo as receitas da casa.',
    location: 'São Paulo - SP',
    modality: 'presencial',
    job_type: 'temporario',
    skills: ['Confeitaria'],
    salary_min: null,
    salary_max: null,
    salary_negotiable: true,
    status: 'paused',
    created_at: day(-12),
    updated_at: day(-8),
    applicants_count: 0,
    vector_ready: true
  },
  {
    id: JOB_IDS.auxiliar,
    title: 'Auxiliar administrativo',
    description: 'Controle de notas fiscais, contas a pagar e organização de documentos.',
    location: 'São Paulo - SP',
    modality: 'hibrido',
    job_type: 'pj',
    skills: ['Excel', 'Organização'],
    salary_min: 2800,
    salary_max: 3200,
    salary_negotiable: false,
    status: 'closed',
    created_at: day(-30),
    updated_at: day(-20),
    applicants_count: 5,
    vector_ready: true
  }
]

/**
 * GET /match/me for the complete candidate: most compatible first.
 * `applied_at` (mock only) feeds GET /applications/me (CS-1070).
 */
export const matchedJobs: (MatchedJob & { applied_at?: string })[] = [
  {
    id: JOB_IDS.contador,
    title: 'Contador(a) consultor(a)',
    description: 'Apoiar pequenas empresas clientes no fechamento contábil e em dúvidas fiscais.',
    company: 'Escritório Contábil Horizonte',
    location: 'São Paulo - SP',
    modality: 'hibrido',
    salary_min: 4500,
    salary_max: 6000,
    status: 'open',
    percent: 92,
    applied: true,
    applied_at: day(-3),
    job_type: 'pj',
    skills: ['Contabilidade', 'Imposto de Renda'],
    salary_negotiable: false
  },
  {
    id: JOB_IDS.auxiliar,
    title: 'Auxiliar administrativo',
    description: 'Controle de notas fiscais, contas a pagar e organização de documentos.',
    company: 'Padaria Bom Dia',
    location: 'São Paulo - SP',
    modality: 'hibrido',
    salary_min: 2800,
    salary_max: 3200,
    status: 'open',
    percent: 78,
    applied: false,
    job_type: 'pj',
    skills: ['Excel', 'Organização'],
    salary_negotiable: false
  },
  {
    id: JOB_IDS.consultora,
    title: 'Consultora de atendimento',
    description: 'Orientar clientes por telefone e WhatsApp sobre produtos financeiros.',
    company: 'Banco Amigo',
    location: 'Remoto',
    modality: 'remoto',
    salary_min: null,
    salary_max: null,
    status: 'open',
    percent: 64,
    applied: false,
    job_type: 'clt',
    skills: ['Atendimento ao cliente'],
    salary_negotiable: true
  },
  {
    id: JOB_IDS.atendente,
    title: 'Atendente de balcão',
    description: 'Atender clientes com simpatia, organizar o balcão e apoiar o caixa nos horários de pico.',
    company: 'Padaria Bom Dia',
    location: 'São Paulo - SP',
    modality: 'presencial',
    salary_min: 2200,
    salary_max: 2600,
    status: 'open',
    percent: 41,
    applied: false,
    job_type: 'clt',
    skills: ['Atendimento ao cliente', 'Organização'],
    salary_negotiable: false
  }
]

/** Candidates ranked for a company job (GET /jobs/:id/candidates), by job id. */
export const jobCandidates: Record<string, JobCandidate[]> = {
  [JOB_IDS.atendente]: [
    {
      profile_id: 'p0000000-0000-4000-8000-000000000001',
      full_name: 'Maria Aparecida Souza',
      headline: 'Contadora',
      city: 'São Paulo',
      state: 'SP',
      summary: completeProfile.summary,
      skills: completeProfile.skills,
      experiences: [
        { role: 'Contadora sênior', company: 'Indústria Metalúrgica Paulista', start: '2005', end: '', current: true, period: '2005 – atual' }
      ],
      email: 'maria.souza@example.com',
      phone: '(11) 98765-4321',
      photo_url: '',
      percent: 41,
      score: 0.41,
      contact_released: true,
      interest_status: '',
      applied: true,
      applied_at: day(-1)
    },
    {
      profile_id: 'p0000000-0000-4000-8000-000000000002',
      full_name: 'José Carlos Almeida',
      headline: 'Vendedor e atendente',
      city: 'Guarulhos',
      state: 'SP',
      summary: 'Trinta anos de comércio, sempre no atendimento direto ao cliente.',
      skills: ['Atendimento ao cliente', 'Vendas', 'Organização'],
      experiences: [
        { role: 'Gerente de loja', company: 'Armarinho Central', start: '1995', end: '2022', current: false, period: '1995 – 2022' }
      ],
      email: 'jose.almeida@example.com',
      phone: '(11) 91234-5678',
      photo_url: '',
      percent: 88,
      score: 0.88,
      contact_released: true,
      interest_status: '',
      applied: true,
      applied_at: day(-2)
    },
    {
      profile_id: 'p0000000-0000-4000-8000-000000000003',
      full_name: 'Helena Rocha',
      headline: 'Cozinheira',
      city: 'São Paulo',
      state: 'SP',
      summary: 'Cozinha industrial e atendimento em restaurantes.',
      skills: ['Cozinha', 'Atendimento ao cliente'],
      experiences: [
        { role: 'Cozinheira', company: 'Restaurante Sabor Caseiro', start: '2001', end: '2020', current: false, period: '2001 – 2020' }
      ],
      // Sugerida, sem candidatura nem aceite: o backend não manda contato (CS-1077)
      email: '',
      phone: '',
      photo_url: '',
      percent: 73,
      score: 0.73,
      contact_released: false,
      interest_status: '',
      applied: false
    }
  ]
}

/** Deep copy of every collection; the mock calls it once per test. */
export function seed() {
  return structuredClone({ users, profiles, companies, companyJobs, matchedJobs, jobCandidates })
}
export type Seed = ReturnType<typeof seed>
