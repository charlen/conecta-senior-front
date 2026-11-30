/**
 * Métricas do painel admin (Titan CS-1057, CS-1058, CS-985). Só contagens e médias:
 * nenhuma resposta traz dados pessoais. Filtro `de`/`ate` (AAAA-MM-DD, fim inclusive).
 *
 *   GET /admin/metrics/interview?de=&ate=        -> InterviewMetrics (funil por pergunta e versão do roteiro)
 *   GET /admin/metrics/profile-strength?de=&ate= -> ProfileStrength (força do perfil antes e depois)
 *   GET /admin/metrics/suggestions?de=&ate=      -> SuggestionMetrics (aceitas/editadas/recusadas por tipo e origem)
 *   GET /admin/metrics/impact?de=&ate=           -> ImpactMetrics (matching antes × depois e grupos com × sem melhorias; CS-984/986/1059)
 *
 * Erros `{ error, message }`: 400 invalid_period, 403 forbidden. Os `to*` preenchem padrões.
 */
import { AdminApiError } from './adminApi'

const API_URL = import.meta.env.VITE_API_URL || 'https://senior-api.zoryuz.com'

export type Period = { de: string; ate: string }

export type QuestionFunnel = {
  ordem: number
  question_id: string
  bloco: string
  pergunta: string
  obrigatoria: boolean
  chegaram: number
  responderam: number
  pularam: number
  nao_se_aplica: number
  aprofundamentos: number
  media_aprofundamentos: number
  abandonos: number
  taxa_abandono: number
  tempo_medio_seg: number
}

export type ScriptFunnel = {
  script_id: number
  versao: number
  nome: string
  iniciadas: number
  concluidas: number
  em_andamento: number
  abandonadas: number
  taxa_conclusao: number
  perguntas: QuestionFunnel[]
}

export type InterviewMetrics = {
  periodo: Period
  iniciadas: number
  concluidas: number
  em_andamento: number
  abandonadas: number
  versoes: ScriptFunnel[]
}

export type SectionStrength = { secao: string; antes: number; depois: number }

export type ProfileStrength = {
  periodo: Period
  concluidas: number
  com_medicao: number
  media_antes: number
  media_depois: number
  ganho_medio: number
  melhoraram: number
  iguais: number
  pioraram: number
  secoes: SectionStrength[]
}

export type SuggestionRate = {
  tipo: string
  origem: string
  total: number
  aceitas: number
  editadas: number
  recusadas: number
  pendentes: number
  bloqueadas: number
  taxa_aceitacao: number
  taxa_edicao: number
  taxa_recusa: number
}

export type SuggestionMetrics = {
  periodo: Period
  geral: SuggestionRate
  por_tipo: SuggestionRate[]
  por_origem: SuggestionRate[]
  por_tipo_e_origem: SuggestionRate[]
}

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v && typeof v === 'object' ? (v as Raw) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const s = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
const toPeriod = (v: unknown): Period => ({ de: s(obj(v).de), ate: s(obj(v).ate) })

export function toQuestionFunnel(raw: unknown): QuestionFunnel {
  const r = obj(raw)
  return {
    ordem: n(r.ordem),
    question_id: s(r.question_id),
    bloco: s(r.bloco),
    pergunta: s(r.pergunta),
    obrigatoria: r.obrigatoria === true,
    chegaram: n(r.chegaram),
    responderam: n(r.responderam),
    pularam: n(r.pularam),
    nao_se_aplica: n(r.nao_se_aplica),
    aprofundamentos: n(r.aprofundamentos),
    media_aprofundamentos: n(r.media_aprofundamentos),
    abandonos: n(r.abandonos),
    taxa_abandono: n(r.taxa_abandono),
    tempo_medio_seg: n(r.tempo_medio_seg)
  }
}

export function toInterviewMetrics(raw: unknown): InterviewMetrics {
  const r = obj(raw)
  return {
    periodo: toPeriod(r.periodo),
    iniciadas: n(r.iniciadas),
    concluidas: n(r.concluidas),
    em_andamento: n(r.em_andamento),
    abandonadas: n(r.abandonadas),
    versoes: arr(r.versoes).map(v => {
      const x = obj(v)
      return {
        script_id: n(x.script_id),
        versao: n(x.versao),
        nome: s(x.nome),
        iniciadas: n(x.iniciadas),
        concluidas: n(x.concluidas),
        em_andamento: n(x.em_andamento),
        abandonadas: n(x.abandonadas),
        taxa_conclusao: n(x.taxa_conclusao),
        perguntas: arr(x.perguntas).map(toQuestionFunnel)
      }
    })
  }
}

export function toProfileStrength(raw: unknown): ProfileStrength {
  const r = obj(raw)
  return {
    periodo: toPeriod(r.periodo),
    concluidas: n(r.concluidas),
    com_medicao: n(r.com_medicao),
    media_antes: n(r.media_antes),
    media_depois: n(r.media_depois),
    ganho_medio: n(r.ganho_medio),
    melhoraram: n(r.melhoraram),
    iguais: n(r.iguais),
    pioraram: n(r.pioraram),
    secoes: arr(r.secoes).map(v => ({ secao: s(obj(v).secao), antes: n(obj(v).antes), depois: n(obj(v).depois) }))
  }
}

export function toSuggestionRate(raw: unknown): SuggestionRate {
  const r = obj(raw)
  return {
    tipo: s(r.tipo),
    origem: s(r.origem),
    total: n(r.total),
    aceitas: n(r.aceitas),
    editadas: n(r.editadas),
    recusadas: n(r.recusadas),
    pendentes: n(r.pendentes),
    bloqueadas: n(r.bloqueadas),
    taxa_aceitacao: n(r.taxa_aceitacao),
    taxa_edicao: n(r.taxa_edicao),
    taxa_recusa: n(r.taxa_recusa)
  }
}

export function toSuggestionMetrics(raw: unknown): SuggestionMetrics {
  const r = obj(raw)
  return {
    periodo: toPeriod(r.periodo),
    geral: toSuggestionRate(r.geral),
    por_tipo: arr(r.por_tipo).map(toSuggestionRate),
    por_origem: arr(r.por_origem).map(toSuggestionRate),
    por_tipo_e_origem: arr(r.por_tipo_e_origem).map(toSuggestionRate)
  }
}

async function get<T>(path: string, period: Partial<Period>, map: (raw: unknown) => T): Promise<T> {
  const token = localStorage.getItem('token')
  if (!token) throw new AdminApiError('Sua sessão expirou. Entre novamente para continuar.', 401, 'missing token')
  const q = new URLSearchParams()
  if (period.de) q.set('de', period.de)
  if (period.ate) q.set('ate', period.ate)
  const qs = q.toString()
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ''}`, { headers: { Authorization: `Bearer ${token}` } })
  } catch {
    throw new AdminApiError('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.', 0, 'network')
  }
  if (!res.ok) {
    const body = obj(await res.json().catch(() => ({})))
    const code = s(body.error)
    const message =
      (code === 'invalid_period' && 'Confira as datas: o início precisa vir antes do fim, e o período pode ter no máximo um ano.') ||
      s(body.message) ||
      (res.status === 403 ? 'Sua conta não tem acesso ao painel administrativo.' : 'Não foi possível carregar os números agora. Tente de novo.')
    throw new AdminApiError(message, res.status, code)
  }
  return map(await res.json().catch(() => null))
}

export const getInterviewMetrics = (p: Partial<Period>) => get('/admin/metrics/interview', p, toInterviewMetrics)
export const getProfileStrength = (p: Partial<Period>) => get('/admin/metrics/profile-strength', p, toProfileStrength)
export const getSuggestionMetrics = (p: Partial<Period>) => get('/admin/metrics/suggestions', p, toSuggestionMetrics)

// ---- impacto (CS-984, CS-986, CS-1059) ----

export type MatchingImpact = {
  top_n: number
  com_foto: number
  comparaveis: number
  oculto: boolean
  media_antes: number
  media_depois: number
  variacao: number
  mesmas_vagas: number
  mesmas_media_antes: number
  mesmas_media_depois: number
  posicao_media_antes: number
  posicao_media_depois: number
  melhoraram: number
  iguais: number
  pioraram: number
  desde: string
}

export type ImpactMetric = { chave: string; rotulo: string; total: number; media_por_perfil: number; perfis_com_algum: number; taxa_perfis: number }
export type ImpactGroup = { grupo: string; rotulo: string; n: number; oculto: boolean; metricas: ImpactMetric[]; taxa_aceite_interesse: number }
export type ImpactComparison = { criterio: string; titulo: string; grupos: ImpactGroup[] }

export type ImpactMetrics = {
  periodo: Period
  min_grupo: number
  aviso: string
  visualizacoes_desde: string
  matching: MatchingImpact
  comparacoes: ImpactComparison[]
}

export function toImpactMetrics(raw: unknown): ImpactMetrics {
  const r = obj(raw)
  const m = obj(r.matching)
  return {
    periodo: toPeriod(r.periodo),
    min_grupo: n(r.min_grupo) || 5,
    aviso: s(r.aviso),
    visualizacoes_desde: s(r.visualizacoes_desde),
    matching: {
      top_n: n(m.top_n) || 10,
      com_foto: n(m.com_foto),
      comparaveis: n(m.comparaveis),
      oculto: m.oculto !== false,
      media_antes: n(m.media_antes),
      media_depois: n(m.media_depois),
      variacao: n(m.variacao),
      mesmas_vagas: n(m.mesmas_vagas),
      mesmas_media_antes: n(m.mesmas_media_antes),
      mesmas_media_depois: n(m.mesmas_media_depois),
      posicao_media_antes: n(m.posicao_media_antes),
      posicao_media_depois: n(m.posicao_media_depois),
      melhoraram: n(m.melhoraram),
      iguais: n(m.iguais),
      pioraram: n(m.pioraram),
      desde: s(m.desde)
    },
    comparacoes: arr(r.comparacoes).map(c => {
      const x = obj(c)
      return {
        criterio: s(x.criterio),
        titulo: s(x.titulo),
        grupos: arr(x.grupos).map(g => {
          const y = obj(g)
          return {
            grupo: s(y.grupo),
            rotulo: s(y.rotulo),
            n: n(y.n),
            // sem a marca, esconde: na dúvida não mostra grupo pequeno
            oculto: y.oculto !== false,
            taxa_aceite_interesse: n(y.taxa_aceite_interesse),
            metricas: arr(y.metricas).map(v => {
              const z = obj(v)
              return { chave: s(z.chave), rotulo: s(z.rotulo), total: n(z.total), media_por_perfil: n(z.media_por_perfil), perfis_com_algum: n(z.perfis_com_algum), taxa_perfis: n(z.taxa_perfis) }
            })
          }
        })
      }
    })
  }
}

export const getImpactMetrics = (p: Partial<Period>) => get('/admin/metrics/impact', p, toImpactMetrics)

/** Tempo legível: "45 s", "2 min 5 s"; "—" sem medição. */
export function formatSeconds(sec: number): string {
  if (!sec || sec <= 0) return '—'
  const total = Math.round(sec)
  if (total < 60) return `${total} s`
  const m = Math.floor(total / 60)
  const r = total % 60
  return r ? `${m} min ${r} s` : `${m} min`
}

/** Número em pt-BR com no máximo 1 casa decimal. */
export function formatNumber(v: number): string {
  return v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}

/** "AAAA-MM-DD" de N dias antes de `today`. */
export function isoDaysAgo(today: Date, days: number): string {
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - days * 86_400_000)
  return d.toISOString().slice(0, 10)
}
