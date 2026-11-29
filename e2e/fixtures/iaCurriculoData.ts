/**
 * Data and handlers of the "Melhorar meu currículo com IA" group (e2e/ia-curriculo.spec.ts).
 *
 * The backend of /profiles/me/ai/* and /profiles/me/versoes is being built in parallel;
 * these handlers follow the agreed contract (see src/services/aiResumeApi.ts):
 *   GET/PUT /profiles/me/ai/consentimento -> { aceito, versao_texto, aceito_em }
 *   GET  /profiles/me/ai/diagnostico      -> { score, secoes, lacunas, transferiveis, ia_disponivel }
 *   POST /profiles/me/ai/sugestoes        -> 201 { sessao_id, modelo, criado_em, sugestoes } | 403 consent_required | 503 ai_unavailable
 *   POST /profiles/me/ai/sugestoes/:id/decisao -> { perfil, versao_id, embedding_atualizado } | 409
 *   GET  /profiles/me/versoes             -> [{ id, motivo, created_at }]
 *   POST /profiles/me/versoes/:id/restaurar -> { perfil, versao_id }
 *
 * HOW TO EXTEND
 * - `useAiResume(api, { consent })` registers every handler for the current test and returns
 *   the in-memory state (`ai.decisions`, `ai.versions`...) for assertions.
 * - Override one endpoint after it with `api.on(...)` (the last registered wins), e.g. 503.
 */
import type { Diagnosis, ProfileVersion, Suggestion } from '../../src/types/aiResume'
import type { CandidateProfile } from '../../src/types/candidate'
import { FIXED_NOW, JOB_IDS, completeProfile } from './data'
import type { MockApi, MockReply, MockRequest } from './mockApi'

const day = (offset: number) => new Date(FIXED_NOW.getTime() + offset * 86_400_000).toISOString()

export const AI_SUGGESTIONS: Suggestion[] = [
  {
    id: 'sug-resumo',
    tipo: 'resumo',
    campo: 'summary',
    original: completeProfile.summary,
    sugerido:
      'Contadora com experiência em escritórios e indústrias. Organizo o fechamento mensal, treino equipes e explico números de forma simples para quem precisa decidir.',
    explicacao: 'Começa pelo que você faz de melhor e usa verbos de ação. As empresas leem o resumo em poucos segundos.',
    bloqueada: false
  },
  {
    id: 'sug-conquista-1',
    tipo: 'realizacoes',
    campo: 'experiences[0].description',
    original: completeProfile.experiences[0].description,
    sugerido: 'Conduzi o fechamento mensal e as obrigações fiscais sem atrasos e treinei novos analistas.',
    explicacao: 'Mostra o resultado do seu trabalho, não só a tarefa. Um número deixaria ainda mais forte.',
    precisa_info: { pergunta: 'Quantos analistas você treinou, mais ou menos?' },
    bloqueada: false
  },
  {
    id: 'sug-conquista-2',
    tipo: 'realizacoes',
    campo: 'experiences[1].description',
    original: completeProfile.experiences[1].description,
    sugerido: 'Cuidei da escrituração de pequenas empresas clientes e preparei as declarações de Imposto de Renda.',
    explicacao: 'Deixa claro que você era a pessoa responsável pelo trabalho.',
    bloqueada: false
  },
  {
    id: 'sug-termos',
    tipo: 'termos',
    campo: 'skills',
    original: completeProfile.skills.join(', '),
    sugerido: 'Contabilidade, Imposto de Renda, Excel, Atendimento ao cliente, Departamento pessoal (folha de pagamento)',
    explicacao: 'As vagas de hoje costumam chamar a folha de pagamento de "Departamento pessoal".',
    bloqueada: false
  },
  {
    id: 'sug-idade',
    tipo: 'etarismo',
    campo: 'education[0].end_year',
    original: '1985',
    sugerido: '',
    explicacao: 'O ano de conclusão não é obrigatório. Sem ele, a empresa olha primeiro para a sua formação e não para a sua idade.',
    bloqueada: false
  },
  {
    id: 'sug-habilidade',
    tipo: 'habilidades',
    campo: 'skills',
    original: completeProfile.skills.join(', '),
    sugerido: `${completeProfile.skills.join(', ')}, Treinamento de equipes`,
    explicacao: 'Você contou que treinava analistas. Isso é uma habilidade que muitas vagas pedem.',
    bloqueada: false
  },
  {
    id: 'sug-bloqueada',
    tipo: 'habilidades',
    campo: 'skills',
    original: completeProfile.skills.join(', '),
    sugerido: `${completeProfile.skills.join(', ')}, Inglês fluente`,
    explicacao: 'Muitas vagas de contabilidade pedem inglês.',
    bloqueada: true,
    motivo_bloqueio: 'ela colocaria no currículo uma habilidade que você não citou (inglês fluente). A IA não pode inventar informações.'
  }
]

export const AI_DIAGNOSIS: Diagnosis = {
  score: 62,
  secoes: [
    { secao: 'resumo', score: 70, faltando: ['Conte uma conquista sua, de preferência com números.'] },
    { secao: 'experiencias', score: 55, faltando: ['Diga o resultado do seu trabalho, não só as tarefas.', 'Explique o que você fazia na experiência mais antiga.'] },
    { secao: 'contato', score: 100, faltando: [] },
    { secao: 'habilidades', score: 90, faltando: [] },
    { secao: 'formacao', score: 100, faltando: [] }
  ],
  lacunas: [
    { habilidade: 'Excel avançado', vagas: [{ id: JOB_IDS.auxiliar, titulo: 'Auxiliar administrativo' }], aparece_como: 'Excel' },
    {
      habilidade: 'Sistema contábil (ERP)',
      vagas: [
        { id: JOB_IDS.contador, titulo: 'Contador(a) consultor(a)' },
        { id: JOB_IDS.auxiliar, titulo: 'Auxiliar administrativo' }
      ]
    }
  ],
  transferiveis: [
    { habilidade: 'Treinamento de equipes', evidencia: { experiencia_indice: 0, trecho: 'treinamento de analistas' } },
    { habilidade: 'Atendimento a clientes', evidencia: { experiencia_indice: 1, trecho: 'Escrituração de pequenas empresas' } }
  ],
  ia_disponivel: true
}

export const AI_VERSIONS: ProfileVersion[] = [
  { id: 'ver-1', motivo: 'curriculo_pdf', created_at: day(-21) },
  { id: 'ver-2', motivo: 'edicao_manual', created_at: day(-11) }
]

type Decision = { id: string; decisao: string; texto?: string }

export type AiState = {
  consent: { aceito: boolean; versao_texto: string; aceito_em: string | null }
  score: number
  decided: Set<string>
  decisions: Decision[]
  versions: ProfileVersion[]
  snapshots: Record<string, CandidateProfile>
  generated: number
}

/** Writes a decided text into the profile field named by `campo`. */
function applyField(profile: CandidateProfile, campo: string, text: string) {
  const exp = /^experiences\[(\d+)\]\.description$/.exec(campo)
  const edu = /^education\[(\d+)\]\.end_year$/.exec(campo)
  if (campo === 'summary') profile.summary = text
  else if (campo === 'skills') profile.skills = text.split(',').map(s => s.trim()).filter(Boolean)
  else if (exp && profile.experiences[+exp[1]]) profile.experiences[+exp[1]].description = text
  else if (edu && profile.education[+edu[1]]) profile.education[+edu[1]].end_year = text
}

const err = (status: number, error: string): MockReply => ({ status, body: { error } })
const candidateOnly = (req: MockRequest): MockReply | undefined =>
  !req.user ? err(401, 'missing token') : req.role !== 'candidate' ? err(403, 'Disponível apenas para candidatos.') : undefined

export function useAiResume(api: MockApi, opts: { consent?: boolean } = {}): AiState {
  const ai: AiState = {
    consent: opts.consent
      ? { aceito: true, versao_texto: 'ia-curriculo-2026-11', aceito_em: day(-1) }
      : { aceito: false, versao_texto: '', aceito_em: null },
    score: AI_DIAGNOSIS.score,
    decided: new Set(),
    decisions: [],
    versions: structuredClone(AI_VERSIONS),
    snapshots: Object.fromEntries(AI_VERSIONS.map(v => [v.id, structuredClone(completeProfile)])),
    generated: 0
  }
  const profileOf = (req: MockRequest) => (api.state.profiles[req.user!.id] ??= structuredClone(completeProfile))
  const addVersion = (motivo: string, profile: CandidateProfile) => {
    const id = `ver-${ai.versions.length + 1}`
    ai.versions.push({ id, motivo, created_at: FIXED_NOW.toISOString() })
    ai.snapshots[id] = structuredClone(profile)
    return id
  }

  api.on('GET /profiles/me/ai/consentimento', req => candidateOnly(req) ?? { body: ai.consent })
  api.on('PUT /profiles/me/ai/consentimento', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const { aceito, versao_texto } = (req.body ?? {}) as { aceito?: boolean; versao_texto?: string }
    if (typeof aceito !== 'boolean' || !versao_texto) return err(400, 'aceito e versao_texto são obrigatórios')
    ai.consent = { aceito, versao_texto, aceito_em: aceito ? FIXED_NOW.toISOString() : null }
    return { body: ai.consent }
  })
  api.on('GET /profiles/me/ai/diagnostico', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    if (!ai.consent.aceito) return err(403, 'consent_required')
    return { body: { ...AI_DIAGNOSIS, score: ai.score } }
  })
  api.on('POST /profiles/me/ai/sugestoes', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    if (!ai.consent.aceito) return err(403, 'consent_required')
    ai.generated++
    return { status: 201, body: { sessao_id: `sessao-${ai.generated}`, modelo: 'modelo-e2e', criado_em: FIXED_NOW.toISOString(), sugestoes: AI_SUGGESTIONS } }
  })
  api.on('POST /profiles/me/ai/sugestoes/:id/decisao', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const s = AI_SUGGESTIONS.find(x => x.id === req.params.id)
    if (!s) return err(404, 'suggestion not found')
    if (ai.decided.has(s.id)) return err(409, 'suggestion already decided')
    const { decisao, texto } = (req.body ?? {}) as { decisao?: string; texto?: string }
    if (decisao !== 'aceitar' && decisao !== 'editar' && decisao !== 'recusar') return err(400, 'decisao inválida')
    if (decisao === 'editar' && !texto?.trim()) return err(422, 'texto_required')
    if (s.precisa_info && decisao === 'aceitar' && !texto?.trim()) return err(422, 'info_required')
    if (decisao === 'aceitar' && s.bloqueada) return err(422, 'suggestion_blocked')
    ai.decided.add(s.id)
    ai.decisions.push({ id: s.id, decisao, ...(texto !== undefined ? { texto } : {}) })
    const profile = profileOf(req)
    if (decisao === 'recusar') return { body: { perfil: profile, versao_id: '', embedding_atualizado: false } }
    // precisa_info: the answer completes the suggestion; edit: the person's text is used as is
    const text = s.precisa_info ? s.sugerido.replace('novos analistas', `${texto} novos analistas`) : decisao === 'editar' ? texto! : s.sugerido
    applyField(profile, s.campo, text)
    ai.score = Math.min(100, ai.score + 5)
    const versao_id = addVersion('ia_sugestao', profile)
    return { body: { perfil: profile, versao_id, embedding_atualizado: true } }
  })
  api.on('GET /profiles/me/versoes', req => candidateOnly(req) ?? { body: ai.versions })
  api.on('POST /profiles/me/versoes/:id/restaurar', req => {
    const denied = candidateOnly(req)
    if (denied) return denied
    const snap = ai.snapshots[req.params.id]
    if (!snap) return err(404, 'version not found')
    api.state.profiles[req.user!.id] = structuredClone(snap)
    const versao_id = addVersion('restauracao', snap)
    return { body: { perfil: snap, versao_id } }
  })
  return ai
}

