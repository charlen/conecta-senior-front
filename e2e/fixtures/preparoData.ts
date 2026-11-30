/**
 * Data and handlers of "Preparar candidatura" (/vagas/:id/preparar, e2e/preparo.spec.ts),
 * Titan #971 #972 #974. Contract: src/services/jobPrepApi.ts (backend README, "Preparar candidatura").
 *
 * HOW TO EXTEND
 * - `usePreparo(api, { consent })` registers the handlers (and the AI consent ones) for the
 *   current test and returns the in-memory state (`prep.saved`, `prep.letter`...) for assertions.
 * - Override one endpoint after it with `api.on(...)` (the last registered wins), e.g. 503.
 */
import type { CandidateProfile } from '../../src/types/candidate'
import type { TailorItem } from '../../src/types/jobPrep'
import { FIXED_NOW, completeProfile } from './data'
import { useAiResume } from './iaCurriculoData'
import type { MockApi, MockReply, MockRequest } from './mockApi'

export const PREP_ITEMS: TailorItem[] = [
  {
    id: 'vaga-headline',
    campo: 'headline',
    original: completeProfile.headline,
    sugerido: 'Contadora com foco em organização de documentos e notas fiscais',
    explicacao: 'A vaga pede organização e controle de notas fiscais, e isso já está nas suas experiências.',
    bloqueada: false
  },
  {
    id: 'vaga-summary',
    campo: 'summary',
    original: completeProfile.summary,
    sugerido: 'Contadora que usa o sistema SAP no dia a dia.',
    explicacao: 'Cita o sistema que a vaga usa.',
    bloqueada: true,
    motivo_bloqueio: 'A vaga pede "SAP", mas isso não aparece no seu perfil. Para não inventar, a sugestão foi bloqueada. Se você tem essa experiência, inclua no seu perfil primeiro.'
  },
  {
    id: 'vaga-exp-0',
    campo: 'experiences[0].description',
    original: completeProfile.experiences[0].description,
    sugerido: 'Cuidei do fechamento mensal e das obrigações fiscais e treinei [?] analistas.',
    explicacao: 'Põe primeiro o controle fiscal, que é o centro desta vaga.',
    precisa_info: { pergunta: 'Quantos analistas você treinou, mais ou menos?' },
    bloqueada: false
  },
  {
    id: 'vaga-exp-1',
    campo: 'experiences[1].description',
    original: completeProfile.experiences[1].description,
    sugerido: 'Organizava a escrituração de pequenas empresas e preparava as declarações de Imposto de Renda.',
    explicacao: 'Começa pela organização, uma das habilidades que a vaga pede.',
    bloqueada: false
  }
]

export const PREP_SKILLS = ['Excel', 'Contabilidade', 'Imposto de Renda', 'Atendimento ao cliente', 'Folha de pagamento']

export const PREP_LETTER =
  'Olá,\n\nQuero me candidatar à vaga de Auxiliar administrativo na Padaria Bom Dia. Tenho mais de 30 anos de experiência com fechamento mensal, notas fiscais e organização de documentos.\n\nGosto de deixar as contas em dia e explicar os números de forma simples. Fico à disposição para conversar.\n\nAtenciosamente,\nMaria Aparecida Souza'

export const PREP_TERMS = [
  { termo: 'Excel', tem: true, aparece_como: 'Habilidades: Excel' },
  { termo: 'Organização', tem: true, aparece_como: 'Resumo' },
  { termo: 'Contas a pagar', tem: false }
]

/** Minimal valid PDF bytes (the real one comes from the backend). */
export const FAKE_PDF = Buffer.from('%PDF-1.7\n%âãÏÓ\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n', 'latin1')

type Saved = { headline?: string; summary?: string; skills?: string[]; experiencias?: { indice: number; description: string }[] }

export type PrepState = {
  saved: Saved | null
  enviarCurriculo: boolean
  letter: { texto: string; tom: string } | null
  enviarCarta: boolean
  candidatado: boolean
  status: string
}

const err = (status: number, error: string, extra: object = {}): MockReply => ({ status, body: { error, ...extra } })
const candidateOnly = (req: MockRequest): MockReply | undefined =>
  !req.user ? err(401, 'invalid token') : req.role !== 'candidate' ? err(403, 'Disponível apenas para candidatos.') : undefined

export function usePreparo(api: MockApi, opts: { consent?: boolean; saved?: boolean; letter?: boolean } = {}): PrepState {
  const ai = useAiResume(api, { consent: opts.consent })
  const prep: PrepState = {
    saved: opts.saved ? { headline: PREP_ITEMS[0].sugerido, skills: PREP_SKILLS, experiencias: [{ indice: 1, description: PREP_ITEMS[3].sugerido }] } : null,
    enviarCurriculo: !!opts.saved,
    letter: opts.letter ? { texto: PREP_LETTER, tom: 'cordial' } : null,
    enviarCarta: !!opts.letter,
    candidatado: false,
    status: 'open'
  }
  const profileOf = (req: MockRequest): CandidateProfile => api.state.profiles[req.user!.id] ?? structuredClone(completeProfile)
  const jobOf = (id: string) => api.state.matchedJobs.find(j => j.id === id)
  const compose = (base: CandidateProfile, s: Saved): CandidateProfile => {
    const p = structuredClone(base)
    if (s.headline) p.headline = s.headline
    if (s.summary) p.summary = s.summary
    if (s.skills?.length) p.skills = s.skills
    for (const e of s.experiencias ?? []) if (p.experiences[e.indice]) p.experiences[e.indice].description = e.description
    return p
  }
  const view = (req: MockRequest) => {
    const job = jobOf(req.params.id)!
    const base = profileOf(req)
    return {
      vaga: { id: job.id, titulo: job.title, empresa: job.company, status: prep.status },
      candidatado: prep.candidatado || job.applied,
      candidatado_em: prep.candidatado || job.applied ? FIXED_NOW.toISOString() : null,
      termos: PREP_TERMS,
      base,
      curriculo: prep.saved ? { perfil: compose(base, prep.saved), salvo_em: FIXED_NOW.toISOString(), desatualizado: false } : null,
      carta: prep.letter ? { ...prep.letter, salva_em: FIXED_NOW.toISOString(), avisos: [] } : null,
      enviar_curriculo: prep.enviarCurriculo,
      enviar_carta: prep.enviarCarta,
      tons: ['cordial', 'formal', 'direto']
    }
  }
  const withJob = (req: MockRequest): MockReply | undefined =>
    candidateOnly(req) ?? (jobOf(req.params.id) ? undefined : err(404, 'job_not_found', { message: 'Vaga não encontrada.' }))

  const BASE = '/profiles/me/vagas/:id/preparo'
  api.on(`GET ${BASE}`, req => withJob(req) ?? { body: view(req) })
  api.on(`POST ${BASE}/curriculo/sugestao`, req =>
    withJob(req) ?? (!ai.consent.aceito ? err(403, 'consent_required') : {
      status: 201,
      body: { modelo: 'llama3.1', provedor: 'ollama', itens: PREP_ITEMS, habilidades: PREP_SKILLS, termos: PREP_TERMS }
    }))
  api.on(`PUT ${BASE}/curriculo`, req => {
    const denied = withJob(req)
    if (denied) return denied
    const b = (req.body ?? {}) as Saved & { enviar?: boolean }
    if (b.skills && [...b.skills].sort().join('|') !== [...profileOf(req).skills].sort().join('|')) {
      return err(422, 'skills_changed', { message: 'Na versão para a vaga, as habilidades só mudam de ordem. Para incluir ou tirar uma habilidade, edite o seu perfil.' })
    }
    if (JSON.stringify(b).includes('SAP')) return err(422, 'factuality', { itens: ['SAP'] })
    prep.saved = { headline: b.headline, summary: b.summary, skills: b.skills, experiencias: b.experiencias }
    prep.enviarCurriculo = b.enviar === true
    return { body: view(req) }
  })
  api.on(`DELETE ${BASE}/curriculo`, req => {
    const denied = withJob(req)
    if (denied) return denied
    prep.saved = null
    prep.enviarCurriculo = false
    return { body: view(req) }
  })
  api.on(`POST ${BASE}/carta/sugestao`, req =>
    withJob(req) ?? (!ai.consent.aceito ? err(403, 'consent_required') : {
      status: 201,
      body: { modelo: 'llama3.1', provedor: 'ollama', texto: PREP_LETTER, explicacao: 'A carta destaca o fechamento mensal, as notas fiscais e a organização, que a vaga pede.', bloqueada: false, avisos: ['mais de 30 anos de experiência'] }
    }))
  api.on(`PUT ${BASE}/carta`, req => {
    const denied = withJob(req)
    if (denied) return denied
    const b = (req.body ?? {}) as { texto?: string; tom?: string; enviar?: boolean }
    prep.letter = { texto: b.texto ?? '', tom: b.tom ?? '' }
    prep.enviarCarta = b.enviar === true
    return { body: view(req) }
  })
  api.on(`DELETE ${BASE}/carta`, req => {
    const denied = withJob(req)
    if (denied) return denied
    prep.letter = null
    prep.enviarCarta = false
    return { body: view(req) }
  })
  const pdf = (name: string): MockReply => ({
    raw: FAKE_PDF,
    headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${name}"`, 'access-control-expose-headers': 'Content-Disposition' }
  })
  api.on('GET /profiles/me/curriculo.pdf', req => candidateOnly(req) ?? pdf('curriculo-maria-aparecida-souza.pdf'))
  api.on(`GET ${BASE}/curriculo.pdf`, req =>
    withJob(req) ?? (prep.saved ? pdf('curriculo-maria-aparecida-souza-auxiliar-administrativo.pdf') : err(404, 'tailored_not_found')))
  return prep
}
