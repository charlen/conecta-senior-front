/**
 * Data and handlers of the admin metrics page (e2e/admin-metricas.spec.ts, Titan CS-1057,
 * CS-1058, CS-985). Contract (see src/services/adminMetricsApi.ts), all under RequireAdmin:
 *   GET /admin/metrics/interview?de=&ate=        -> funnel per question and script version
 *   GET /admin/metrics/profile-strength?de=&ate= -> profile score before/after the interview
 *   GET /admin/metrics/suggestions?de=&ate=      -> accepted/edited/refused per type and origin
 * 400 invalid_period when `de` is after `ate`. Aggregates only: no personal data.
 *
 * HOW TO EXTEND
 * - `useAdminMetrics(api)` after `useAdminPanel(api)`; pass `{ empty: true }` for a period with no data.
 * - Override one endpoint with `api.on(...)` (the last registered wins), e.g. a 500.
 */
import type { MockApi, MockReply, MockRequest } from './mockApi'

const err = (status: number, error: string, extra: object = {}): MockReply => ({ status, body: { error, ...extra } })

function needAdmin(req: MockRequest): MockReply | undefined {
  if (!req.user) return err(401, 'invalid token')
  return req.role === 'admin' ? undefined : err(403, 'forbidden', { message: 'Acesso restrito a administradores.' })
}

function period(req: MockRequest): { de: string; ate: string } | MockReply {
  const de = req.query.get('de') ?? '2026-11-02'
  const ate = req.query.get('ate') ?? '2026-12-01'
  if (de > ate) return err(400, 'invalid_period', { message: 'Período inválido.' })
  return { de, ate }
}

const q = (ordem: number, question_id: string, bloco: string, pergunta: string, obrigatoria: boolean, n: Partial<Record<string, number>>) => ({
  ordem,
  question_id,
  bloco,
  pergunta,
  obrigatoria,
  chegaram: 0,
  responderam: 0,
  pularam: 0,
  nao_se_aplica: 0,
  aprofundamentos: 0,
  media_aprofundamentos: 0,
  abandonos: 0,
  taxa_abandono: 0,
  tempo_medio_seg: 0,
  ...n
})

export const INTERVIEW_METRICS = {
  iniciadas: 48,
  concluidas: 31,
  em_andamento: 5,
  abandonadas: 12,
  versoes: [
    {
      script_id: 1,
      versao: 1,
      nome: 'Roteiro padrão 60+',
      iniciadas: 8,
      concluidas: 4,
      em_andamento: 0,
      abandonadas: 4,
      taxa_conclusao: 50,
      perguntas: [
        q(1, 'trajetoria', 'Sua trajetória', 'Conte um pouco da sua trajetória profissional.', true, { chegaram: 8, responderam: 7, aprofundamentos: 5, media_aprofundamentos: 0.7, abandonos: 1, taxa_abandono: 12.5, tempo_medio_seg: 190 }),
        q(2, 'orgulho', 'Conquistas', 'De qual trabalho você mais se orgulha?', false, { chegaram: 7, responderam: 4, pularam: 1, aprofundamentos: 3, media_aprofundamentos: 0.8, abandonos: 2, taxa_abandono: 28.6, tempo_medio_seg: 240 }),
        q(3, 'ferramentas', 'Ferramentas', 'Quais ferramentas e programas você usa?', false, { chegaram: 5, responderam: 4, pularam: 0, abandonos: 1, taxa_abandono: 20, tempo_medio_seg: 75 })
      ]
    },
    {
      script_id: 2,
      versao: 2,
      nome: 'Roteiro padrão 60+',
      iniciadas: 40,
      concluidas: 27,
      em_andamento: 5,
      abandonadas: 8,
      taxa_conclusao: 67.5,
      perguntas: [
        q(1, 'trajetoria', 'Sua trajetória', 'Conte um pouco da sua trajetória profissional.', true, { chegaram: 40, responderam: 39, aprofundamentos: 22, media_aprofundamentos: 0.6, abandonos: 1, taxa_abandono: 2.5, tempo_medio_seg: 165 }),
        q(2, 'orgulho', 'Conquistas', 'De qual trabalho você mais se orgulha?', false, { chegaram: 38, responderam: 30, pularam: 5, aprofundamentos: 26, media_aprofundamentos: 0.9, abandonos: 4, taxa_abandono: 10.5, tempo_medio_seg: 212 }),
        q(3, 'lideranca', 'Conquistas', 'Você já coordenou outras pessoas?', false, { chegaram: 33, responderam: 18, nao_se_aplica: 11, pularam: 2, aprofundamentos: 7, media_aprofundamentos: 0.4, abandonos: 1, taxa_abandono: 3, tempo_medio_seg: 98 }),
        q(4, 'ferramentas', 'Ferramentas', 'Quais ferramentas e programas você usa?', false, { chegaram: 32, responderam: 29, pularam: 1, aprofundamentos: 9, media_aprofundamentos: 0.3, abandonos: 2, taxa_abandono: 6.3, tempo_medio_seg: 81 }),
        q(5, 'preferencias', 'O que você procura', 'Que tipo de trabalho você procura agora?', true, { chegaram: 30, responderam: 27, aprofundamentos: 4, media_aprofundamentos: 0.1, abandonos: 0, tempo_medio_seg: 64 })
      ]
    }
  ]
}

export const PROFILE_STRENGTH = {
  concluidas: 31,
  com_medicao: 29,
  media_antes: 54.3,
  media_depois: 71.8,
  ganho_medio: 17.5,
  melhoraram: 24,
  iguais: 5,
  pioraram: 0,
  secoes: [
    { secao: 'resumo', antes: 38.6, depois: 72.4 },
    { secao: 'experiencias', antes: 51.2, depois: 74.9 },
    { secao: 'habilidades', antes: 44, depois: 70.3 },
    { secao: 'formacao', antes: 62.1, depois: 63.8 },
    { secao: 'contato', antes: 81.4, depois: 81.4 },
    { secao: 'preferencias', antes: 55, depois: 66.2 }
  ]
}

const rate = (tipo: string, origem: string, aceitas: number, editadas: number, recusadas: number, pendentes = 0, bloqueadas = 0) => {
  const d = aceitas + editadas + recusadas
  const p = (x: number) => (d ? Math.round((1000 * x) / d) / 10 : 0)
  return { tipo, origem, total: d + pendentes, aceitas, editadas, recusadas, pendentes, bloqueadas, taxa_aceitacao: p(aceitas), taxa_edicao: p(editadas), taxa_recusa: p(recusadas) }
}

const CROSS = [
  rate('resumo', 'assistente', 21, 9, 4, 2),
  rate('resumo', 'entrevista', 14, 6, 2),
  rate('realizacoes', 'assistente', 12, 11, 6, 1, 2),
  rate('realizacoes', 'entrevista', 25, 8, 3, 3, 1),
  rate('termos', 'assistente', 9, 2, 7),
  rate('etarismo', 'assistente', 15, 3, 1),
  rate('habilidades', 'assistente', 18, 2, 3),
  rate('habilidades', 'entrevista', 22, 1, 2, 1)
]

function sum(rows: ReturnType<typeof rate>[], tipo: string, origem: string) {
  const t = rows.reduce((a, r) => ({ a: a.a + r.aceitas, e: a.e + r.editadas, r: a.r + r.recusadas, p: a.p + r.pendentes, b: a.b + r.bloqueadas }), { a: 0, e: 0, r: 0, p: 0, b: 0 })
  return rate(tipo, origem, t.a, t.e, t.r, t.p, t.b)
}

export const SUGGESTION_METRICS = {
  geral: sum(CROSS, '', ''),
  por_tipo: ['resumo', 'realizacoes', 'termos', 'etarismo', 'habilidades'].map(t => sum(CROSS.filter(r => r.tipo === t), t, '')),
  por_origem: ['assistente', 'entrevista'].map(o => sum(CROSS.filter(r => r.origem === o), '', o)),
  por_tipo_e_origem: CROSS
}

const EMPTY = {
  interview: { iniciadas: 0, concluidas: 0, em_andamento: 0, abandonadas: 0, versoes: [] },
  strength: { concluidas: 0, com_medicao: 0, media_antes: 0, media_depois: 0, ganho_medio: 0, melhoraram: 0, iguais: 0, pioraram: 0, secoes: [] },
  suggestions: { geral: rate('', '', 0, 0, 0), por_tipo: [], por_origem: [], por_tipo_e_origem: [] }
}

export function useAdminMetrics(api: MockApi, opts: { empty?: boolean } = {}) {
  const reply = (body: object) => (req: MockRequest) => {
    const denied = needAdmin(req)
    if (denied) return denied
    const p = period(req)
    if ('status' in p) return p
    return { body: { periodo: p, ...body } }
  }
  api.on('GET /admin/metrics/interview', reply(opts.empty ? EMPTY.interview : INTERVIEW_METRICS))
  api.on('GET /admin/metrics/profile-strength', reply(opts.empty ? EMPTY.strength : PROFILE_STRENGTH))
  api.on('GET /admin/metrics/suggestions', reply(opts.empty ? EMPTY.suggestions : SUGGESTION_METRICS))
}
