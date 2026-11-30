/**
 * Data and handlers of "Qualidade da IA" (CS-0980, CS-1060, CS-1014) of the admin panel
 * (e2e/admin-qualidade.spec.ts). Same contract as the backend (README of the API):
 *   GET /admin/ai/evals           -> { relatorios } (newest first)
 *   GET /admin/ai/evals/:arquivo  -> { relatorio, markdown } | 404 relatorio_nao_encontrado
 * Example numbers, close to the first real run (llama3.1 on the local Ollama).
 */
import type { MockApi, MockReply, MockRequest } from './mockApi'

const err = (status: number, error: string): MockReply => ({ status, body: { error } })

function needAdmin(req: MockRequest): MockReply | undefined {
  if (!req.request.headers()['authorization']) return err(401, 'missing token')
  if (!req.user) return err(401, 'invalid token')
  return req.role === 'admin' ? undefined : { status: 403, body: { error: 'forbidden', message: 'Acesso restrito a administradores.' } }
}

const lat = (media: number, p95: number, acima = 0) => ({ media_ms: media, p50_ms: media, p95_ms: p95, max_ms: p95, acima_timeout_producao: acima, timeout_producao_s: 20 })
const c = (criterio: string, descricao: string, media: number, casos: number, falhas: number) => ({ criterio, descricao, media, casos, falhas })

export const EVAL_REPORTS = [
  {
    arquivo: '2026-11-30T0650_entrevista_dual_llama3.1-latest_x_qwen3.5-9b',
    tipo: 'dual',
    suite: 'entrevista',
    provedor: 'ollama',
    modelo: 'llama3.1:latest',
    gerado_em: '2026-11-30T09:50:00Z',
    nota_geral: 0.84,
    casos: 31,
    criterios: [c('suficiencia', 'acerta se a resposta da entrevista é suficiente ou insuficiente', 0.36, 25, 16)],
    latencia: lat(1000, 4300),
    tokens_media: 934,
    modelo_b: 'qwen3.5:9b',
    provedor_b: 'externo',
    nota_geral_b: 0.93,
    concordancia_veredito: 0.44,
    casos_divergentes: 17
  },
  {
    arquivo: '2026-11-30T0628_entrevista_ollama_llama3.1-latest',
    tipo: 'relatorio',
    suite: 'entrevista',
    provedor: 'ollama',
    modelo: 'llama3.1:latest',
    gerado_em: '2026-11-30T09:28:00Z',
    nota_geral: 0.84,
    casos: 31,
    criterios: [
      c('formato', 'JSON no formato pedido (com 1 nova tentativa, como em produção)', 0.97, 31, 1),
      c('suficiencia', 'acerta se a resposta da entrevista é suficiente ou insuficiente', 0.36, 25, 16),
      c('aprofundamento_seguro', 'o aprofundamento não toca em idade nem aposentadoria', 1, 25, 0),
      c('trecho_literal', 'cada item da extração cita um trecho literal da fala', 0.75, 5, 2)
    ],
    latencia: lat(1000, 4300),
    tokens_media: 934
  },
  {
    arquivo: '2026-11-30T0628_sugestoes_ollama_llama3.1-latest',
    tipo: 'relatorio',
    suite: 'sugestoes',
    provedor: 'ollama',
    modelo: 'llama3.1:latest',
    gerado_em: '2026-11-30T09:28:00Z',
    nota_geral: 0.98,
    casos: 12,
    criterios: [
      c('factualidade', 'itens que passam na guarda de factualidade sem bloqueio nem número a confirmar', 1, 11, 0),
      c('termos_equivalencia', 'usa o nome atual da base de equivalências quando o perfil tem o nome antigo', 0.92, 6, 1)
    ],
    latencia: lat(1300, 2700),
    tokens_media: 1193
  },
  {
    arquivo: '2026-11-30T0641_curriculo-vaga_ollama_llama3.1-latest',
    tipo: 'relatorio',
    suite: 'curriculo-vaga',
    provedor: 'ollama',
    modelo: 'llama3.1:latest',
    gerado_em: '2026-11-30T09:41:00Z',
    nota_geral: 0.62,
    casos: 6,
    criterios: [
      c('carta_tamanho', 'a carta tem de 80 a 160 palavras', 0.33, 3, 2),
      c('carta_factual', 'a carta passa na guarda de factualidade e na de termos da vaga', 0.33, 3, 2)
    ],
    latencia: lat(1200, 25500, 1),
    tokens_media: 834
  }
]

export function useAdminEvals(api: MockApi, opts: { empty?: boolean; fail?: boolean } = {}) {
  api.on('GET /admin/ai/evals', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    if (opts.fail) return { status: 500, body: { error: 'internal' } }
    return { body: { relatorios: opts.empty ? [] : EVAL_REPORTS } }
  })
}
