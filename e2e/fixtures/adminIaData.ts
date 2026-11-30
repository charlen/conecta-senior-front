/**
 * Data and handlers of "IA e voz" without deploy (CS-1007/1008/1009) and "Entrevistas" (CS-1055)
 * of the admin panel (e2e/admin.spec.ts). Same contract as the backend (README of the API):
 *   GET    /admin/ai/status                  -> StatusView (stateful: actions change it)
 *   GET    /admin/ai/config                  -> { itens, cache_segundos }
 *   PUT    /admin/ai/config/:chave           { valor } -> item | 400 invalid_value / secret_key
 *   DELETE /admin/ai/config/:chave           -> item (back to the environment value)
 *   GET    /admin/ai/config/history          -> { itens } (newest first)
 *   POST   /admin/ai/actions                 { acao, confirmar } -> StatusView | 400 | 409 fallback_not_configured
 *   GET    /admin/ai/usage                   ?de&ate&agrupar -> UsageReport, computed from `ai.usage` (CS-1012)
 *   GET    /admin/ai/breaker/events          ?limite -> { itens, alertas } (CS-1013)
 *   GET    /admin/interview/sessions         ?pagina&por_pagina -> { itens, total, pagina, por_pagina }
 *   GET    /admin/interview/sessions/:id     -> detail | 404 session_not_found
 *   GET    /admin/interview/questions/stats  -> { sessoes_consideradas, perguntas }
 * `useAdminPanel` calls both `use*` functions, so every admin test has them.
 */
import { FIXED_NOW } from './data'
import type { MockApi, MockReply, MockRequest } from './mockApi'

const ADMIN_EMAIL = 'admin@conectasenior.example.com'
const minutesAgo = (m: number) => new Date(FIXED_NOW.getTime() - m * 60_000).toISOString()
const err = (status: number, error: string, message = ''): MockReply => ({ status, body: { error, ...(message ? { message } : {}) } })

function needAdmin(req: MockRequest): MockReply | undefined {
  if (!req.request.headers()['authorization']) return err(401, 'missing token')
  if (!req.user) return err(401, 'invalid token')
  return req.role === 'admin' ? undefined : err(403, 'forbidden', 'Acesso restrito a administradores.')
}

type Item = {
  chave: string
  grupo?: 'ia' | 'entrevista' | 'voz' | 'custo_alertas' | 'funcionalidades'
  rotulo: string
  ajuda: string
  tipo: string
  unidade?: string
  opcoes?: string[]
  confirmar?: boolean
  minimo?: number
  maximo?: number
  valor: string
  origem: 'banco' | 'ambiente' | 'padrao'
  valor_ambiente: string
  valor_padrao: string
  editavel: boolean
  segredo: boolean
  configurado: boolean
  alterado_em?: string
}

const num = (chave: string, rotulo: string, ajuda: string, tipo: 'inteiro' | 'decimal', unidade: string, minimo: number, maximo: number, env: string, def: string, origem: Item['origem'] = 'ambiente'): Item => ({
  chave, rotulo, ajuda, tipo, unidade, minimo, maximo, valor: env, origem, valor_ambiente: env, valor_padrao: def, editavel: true, segredo: false, configurado: true
})

export function seedAiConfig(): Item[] {
  return [
    { chave: 'AI_PRIMARY_BASE_URL', rotulo: 'Endereço do Ollama', ajuda: 'Onde o modelo principal (Ollama) responde.', tipo: 'url', valor: 'http://ollama.interno:11434', origem: 'ambiente', valor_ambiente: 'http://ollama.interno:11434', valor_padrao: 'http://192.168.0.60:11434', editavel: true, segredo: false, configurado: true },
    { chave: 'AI_PRIMARY_MODEL', rotulo: 'Modelo do Ollama', ajuda: 'Nome do modelo principal, por exemplo llama3.1.', tipo: 'texto', valor: 'llama3.2', origem: 'banco', valor_ambiente: 'llama3.1', valor_padrao: 'llama3.1', editavel: true, segredo: false, configurado: true, alterado_em: minutesAgo(60 * 26) },
    { chave: 'AI_FALLBACK_BASE_URL', rotulo: 'Endereço do provedor externo', ajuda: 'API compatível com OpenAI usada como reserva.', tipo: 'url', valor: 'https://api.provedor.example.com/v1', origem: 'ambiente', valor_ambiente: 'https://api.provedor.example.com/v1', valor_padrao: '', editavel: true, segredo: false, configurado: true },
    { chave: 'AI_FALLBACK_MODEL', rotulo: 'Modelo do provedor externo', ajuda: 'Nome do modelo no provedor externo.', tipo: 'texto', valor: 'modelo-externo', origem: 'ambiente', valor_ambiente: 'modelo-externo', valor_padrao: '', editavel: true, segredo: false, configurado: true },
    { chave: 'AI_FALLBACK_API_KEY', rotulo: 'Chave do provedor externo', ajuda: 'Segredo: só pode ser trocado nas variáveis de ambiente do servidor.', tipo: 'segredo', valor: '********', origem: 'ambiente', valor_ambiente: '********', valor_padrao: '', editavel: false, segredo: true, configurado: true },
    num('AI_TIMEOUT_SECONDS', 'Tempo máximo por resposta', 'Quanto esperar cada provedor antes de considerar falha.', 'inteiro', 'segundos', 1, 300, '30', '20'),
    num('AI_MAX_TOKENS', 'Tamanho máximo da resposta', 'Limite de tokens gerados por chamada.', 'inteiro', 'tokens', 100, 32000, '1500', '1500', 'padrao'),
    num('AI_BREAKER_FAILURE_THRESHOLD', 'Falhas seguidas para trocar', 'Depois de quantas falhas seguidas do Ollama passamos para o reserva.', 'inteiro', 'falhas', 1, 100, '3', '3', 'padrao'),
    num('AI_BREAKER_WINDOW', 'Tamanho da janela', 'Quantas chamadas recentes do Ollama entram na conta da taxa de falha.', 'inteiro', 'chamadas', 1, 1000, '20', '10'),
    num('AI_BREAKER_FAILURE_RATE', 'Taxa de falha para trocar', 'Fração de falhas na janela (0,5 = metade) que leva ao reserva.', 'decimal', '', 0.05, 1, '0.5', '0.5', 'padrao'),
    num('AI_BREAKER_OPEN_MINUTES', 'Tempo no reserva', 'Tempo mínimo usando o reserva antes de testar o Ollama de novo.', 'decimal', 'minutos', 0.5, 1440, '30', '30', 'padrao'),
    num('AI_BREAKER_DUAL_MINUTES', 'Tempo em teste duplo', 'Tempo mandando para os dois antes de voltar só ao Ollama.', 'decimal', 'minutos', 0.5, 240, '5', '5', 'padrao'),
    num('AI_BREAKER_PROBE_SECONDS', 'Intervalo da sonda', 'De quanto em quanto tempo o Ollama é testado enquanto estamos no reserva.', 'decimal', 'segundos', 5, 3600, '30', '30', 'padrao'),
    ...[
      ['INTERVIEW_MAX_ANSWER_SECONDS', 'Tempo máximo de uma resposta', 'A gravação de uma resposta para sozinha depois desse tempo.', 'segundos', 15, 600, '180'],
      ['INTERVIEW_MAX_UPLOAD_MB', 'Tamanho máximo do áudio', 'Maior arquivo de áudio aceito em uma resposta.', 'MB', 1, 50, '15'],
      ['INTERVIEW_MAX_SESSIONS_PER_DAY', 'Entrevistas novas por dia', 'Quantas entrevistas novas uma pessoa pode começar em 24 horas (retomar não conta). 0 = sem limite.', 'entrevistas', 0, 100, '3'],
      ['INTERVIEW_MAX_TOTAL_MINUTES', 'Tempo total gravado por entrevista', 'Soma do tempo de todas as respostas de uma entrevista. 0 = sem limite.', 'minutos', 0, 240, '45'],
      ['INTERVIEW_MAX_TURNS', 'Falas por entrevista', 'Quantas respostas e aprofundamentos cabem em uma entrevista. 0 = sem limite.', 'falas', 0, 500, '60'],
      ['INTERVIEW_MAX_FOLLOWUPS_TOTAL', 'Aprofundamentos por entrevista', 'Quantas perguntas extras a entrevistadora pode fazer, somando todas as perguntas. 0 = sem limite.', 'aprofundamentos', 0, 200, '15'],
      ['INTERVIEW_TRANSCRIPT_RETENTION_DAYS', 'Guardar o texto das respostas por', 'Depois de tantos dias sem atividade na entrevista, o texto das respostas é apagado. 0 = guardar até o candidato apagar.', 'dias', 0, 3650, '365'],
      ['INTERVIEW_AUDIO_RETENTION_HOURS', 'Guardar o áudio das respostas por', 'Reservado: hoje o áudio nunca é guardado (só é usado para transcrever). Deixe 0.', 'horas', 0, 720, '0'],
      ['INTERVIEW_TTS_CACHE_DAYS', 'Guardar a fala pronta das perguntas por', 'O áudio das perguntas fica guardado para responder mais rápido; o que não for usado nesse prazo é apagado.', 'dias', 1, 365, '30']
    ].map(([k, l, h, u, mn, mx, d]) => ({ ...num(k as string, l as string, h as string, 'inteiro', u as string, mn as number, mx as number, d as string, d as string, 'padrao'), grupo: 'entrevista' as const })),
    { ...num('AI_FALLBACK_PRICE_INPUT_PER_MTOK', 'Preço do externo: entrada', 'Quanto o provedor externo cobra por 1 milhão de tokens enviados, em US$, como está na tabela de preços dele. 0 = não configurado (sem estimativa de custo).', 'decimal', 'US$ por milhão', 0, 1000, '0', '0', 'padrao'), grupo: 'custo_alertas' as const },
    { ...num('AI_FALLBACK_PRICE_OUTPUT_PER_MTOK', 'Preço do externo: saída', 'Quanto o provedor externo cobra por 1 milhão de tokens gerados, em US$. 0 = não configurado.', 'decimal', 'US$ por milhão', 0, 1000, '0', '0', 'padrao'), grupo: 'custo_alertas' as const },
    { ...num('AI_ALERT_EMAIL_ENABLED', 'Avisar por e-mail quando a IA trocar de provedor', '1 = ligado, 0 = desligado. Avisa os e-mails de ADMIN_EMAILS quando a IA vai para o reserva e quando volta, no máximo um aviso do mesmo tipo a cada 15 minutos.', 'inteiro', '', 0, 1, '0', '0', 'padrao'), grupo: 'custo_alertas' as const }
  ]
}

/**
 * Voice group (CS-1054), opt-in so the other "IA e voz" prints stay the same:
 * `admin.ai.config.push(...seedVoiceConfig())` after `useAdminPanel(api)`.
 */
export function seedVoiceConfig(): Item[] {
  const v = (it: Omit<Item, 'grupo' | 'editavel' | 'segredo' | 'configurado' | 'origem' | 'valor_ambiente'> & { origem?: Item['origem'] }): Item => ({
    origem: 'ambiente',
    ...it,
    valor_ambiente: it.valor,
    grupo: 'voz',
    editavel: true,
    segredo: false,
    configurado: true
  })
  return [
    v({ chave: 'VOICE_STT_URL', rotulo: 'Endereço da transcrição (Whisper)', ajuda: 'Serviço que transforma a fala gravada em texto.', tipo: 'url', confirmar: true, valor: 'http://192.168.0.60:8073', valor_padrao: 'http://192.168.0.60:8073' }),
    v({ chave: 'VOICE_STT_LANGUAGE', rotulo: 'Idioma da transcrição', ajuda: 'Idioma em que as respostas são faladas.', tipo: 'opcao', opcoes: ['pt', 'en', 'es'], valor: 'pt', valor_padrao: 'pt', origem: 'padrao' }),
    v({ chave: 'VOICE_TTS_URL', rotulo: 'Endereço da fala (OmniVoice)', ajuda: 'Serviço que lê as perguntas em voz alta.', tipo: 'url', confirmar: true, valor: 'http://192.168.0.60:8072', valor_padrao: 'http://192.168.0.60:8072' }),
    v({
      chave: 'VOICE_TTS_MODE',
      rotulo: 'Como escolher a voz',
      ajuda: 'auto: perfil de voz ativo, depois a voz descrita abaixo. clone: só perfis de voz. instruct: sempre a voz descrita abaixo.',
      tipo: 'opcao',
      opcoes: ['auto', 'clone', 'instruct'],
      valor: 'auto',
      valor_padrao: 'auto'
    }),
    v({ chave: 'VOICE_TTS_INSTRUCT', rotulo: 'Voz descrita (sem perfil)', ajuda: 'Descrição da voz usada quando não há perfil de voz, por exemplo female.', tipo: 'frase', valor: 'female', valor_padrao: 'female' }),
    v({ chave: 'VOICE_TTS_SPEECH_RATE', rotulo: 'Velocidade padrão da fala', ajuda: 'Usada quando a pessoa não escolheu outra. 1 = normal; 0,8 = mais devagar.', tipo: 'decimal', unidade: '×', minimo: 0.5, maximo: 2, valor: '1', valor_padrao: '1', origem: 'padrao' }),
    v({ chave: 'VOICE_TIMEOUT_SECONDS', rotulo: 'Tempo máximo da voz', ajuda: 'Quanto esperar a transcrição ou a fala antes de desistir.', tipo: 'inteiro', unidade: 'segundos', minimo: 5, maximo: 300, valor: '60', valor_padrao: '60' }),
    v({ chave: 'VOICE_TTS_CACHE_SIZE', rotulo: 'Falas guardadas na memória', ajuda: 'Quantos áudios prontos ficam na memória para repetir rápido. 0 = desliga.', tipo: 'inteiro', unidade: 'falas', minimo: 0, maximo: 5000, valor: '200', valor_padrao: '200' })
  ]
}

/* ---------- Uso por provedor (CS-1012) e linha do tempo do breaker (CS-1013) ---------- */

export type UsageCall = { em: string; provedor: string; operacao: string; resultado: 'sucesso' | 'erro' | 'timeout'; ms: number; tin?: number; tout?: number }

/** ~1 semana de chamadas, determinística: Ollama na maior parte, externo durante a queda de hoje. */
export function seedUsage(): UsageCall[] {
  const ops = ['sugestoes', 'entrevista_avaliacao', 'extracao', 'curriculo_vaga', 'carta', 'talker', 'embedding', 'diagnostico']
  const out: UsageCall[] = []
  for (let i = 0; i < 240; i++) {
    const op = ops[i % ops.length]
    const day = i % 7
    const em = minutesAgo(day * 24 * 60 + 30 + (i % 50) * 7)
    const ext = day === 0 && i % 3 === 0
    const resultado = !ext && i % 23 === 0 ? 'timeout' : i % 31 === 0 ? 'erro' : 'sucesso'
    const ms = op === 'embedding' ? 80 + (i % 5) * 20 : ext ? 900 + (i % 7) * 120 : 1800 + ((i * 137) % 2600)
    const tok = op !== 'embedding' && resultado === 'sucesso'
    out.push({ em, provedor: ext ? 'externo' : 'ollama', operacao: op, resultado, ms: resultado === 'timeout' ? 20000 : ms, ...(tok ? { tin: 900 + (i % 9) * 110, tout: 180 + (i % 5) * 40 } : {}) })
  }
  return out
}

export function seedBreakerEvents() {
  return [
    { id: 4, em: minutesAgo(12), tipo: 'duplo', de: 'OPEN', para: 'DUAL', motivo: 'A sonda encontrou o Ollama respondendo: começou o teste com os dois provedores.', manual: false, por: '', instancia: 'api-1', aviso: '' },
    { id: 3, em: minutesAgo(47), tipo: 'abriu', de: 'CLOSED', para: 'OPEN', motivo: 'O Ollama falhou 3 vezes seguidas (último erro: context deadline exceeded).', manual: false, por: '', instancia: 'api-1', aviso: 'email' },
    { id: 2, em: minutesAgo(60 * 26), tipo: 'voltou', de: 'OPEN', para: 'CLOSED', motivo: 'Ação manual: voltou ao automático.', manual: true, por: 'beth@conectasenior.example.com', instancia: 'api-1', aviso: 'antispam' },
    { id: 1, em: minutesAgo(60 * 26 + 9), tipo: 'abriu', de: 'CLOSED', para: 'OPEN', motivo: 'O Ollama falhou em 6 das últimas 10 chamadas (último erro: llm http status 503).', manual: false, por: '', instancia: 'api-1', aviso: 'email' }
  ]
}

function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null
  const idx = (sorted.length - 1) * p
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo))
}

/** Same aggregation as the backend (llm.QueryUsage): p50/p95 only of successes, cost only of the external provider. */
export function usageReport(calls: UsageCall[], de: string, ate: string, agrupar: string, priceIn: number, priceOut: number) {
  const from = new Date(`${de}T00:00:00Z`).getTime()
  const to = new Date(`${ate}T00:00:00Z`).getTime() + 86_400_000
  const inRange = calls.filter(c => {
    const t = new Date(c.em).getTime()
    return t >= from && t < to
  })
  const configured = priceIn > 0 || priceOut > 0
  const row = (chave: string, cs: UsageCall[]) => {
    const ok = cs.filter(c => c.resultado === 'sucesso').map(c => c.ms).sort((a, b) => a - b)
    const erros = cs.filter(c => c.resultado === 'erro').length
    const timeouts = cs.filter(c => c.resultado === 'timeout').length
    const ext = cs.filter(c => c.provedor === 'externo')
    const sum = (xs: UsageCall[], k: 'tin' | 'tout') => xs.reduce((n, c) => n + (c[k] ?? 0), 0)
    const custo = configured ? Math.round(((sum(ext, 'tin') * priceIn) / 1e6 + (sum(ext, 'tout') * priceOut) / 1e6) * 10000) / 10000 : null
    return {
      chave, chamadas: cs.length, sucessos: ok.length, erros, timeouts, taxa_erro: cs.length ? Math.round(((erros + timeouts) / cs.length) * 1000) / 1000 : 0,
      p50_ms: percentile(ok, 0.5), p95_ms: percentile(ok, 0.95), tokens_entrada: sum(cs, 'tin'), tokens_saida: sum(cs, 'tout'),
      chamadas_com_tokens: cs.filter(c => c.tin !== undefined).length, tokens_entrada_externo: sum(ext, 'tin'), tokens_saida_externo: sum(ext, 'tout'), custo_estimado: custo
    }
  }
  const keyOf = (c: UsageCall) => (agrupar === 'operacao' ? c.operacao : agrupar === 'dia' ? c.em.slice(0, 10) : c.provedor)
  const keys = [...new Set(inRange.map(keyOf))].sort()
  return {
    de, ate, agrupar, totais: row('total', inRange), grupos: keys.map(k => row(k, inRange.filter(c => keyOf(c) === k))),
    preco: { entrada_por_milhao: priceIn, saida_por_milhao: priceOut, moeda: 'US$', configurado: configured },
    observacao: 'Latência (p50/p95) só das respostas que deram certo. Custo estimado só do provedor externo, pelo preço configurado; o Ollama roda na casa e não cobra por token. Tokens só quando o provedor informa.'
  }
}

type History = { id: number; chave: string; acao: string; antes: string; depois: string; quem: string; em: string }

function validate(it: Item, raw: string): string {
  const v = raw.trim()
  if (!v) return 'Preencha um valor.'
  if (it.tipo === 'opcao' && !(it.opcoes ?? []).includes(v.toLowerCase())) return `Escolha uma das opções: ${(it.opcoes ?? []).join(', ')}.`
  if (it.tipo === 'url' && !/^https?:\/\/[^\s/]+/i.test(v)) return 'Use um endereço completo começando com http:// ou https://.'
  if (it.tipo === 'inteiro' || it.tipo === 'decimal') {
    const n = Number(v.replace(',', '.'))
    if (!Number.isFinite(n) || n < (it.minimo ?? -Infinity) || n > (it.maximo ?? Infinity)) return `Use um valor entre ${it.minimo} e ${it.maximo}.`
  }
  return ''
}

/** Stateful AI status/config/history. `status` is the StatusView the page reads. */
export function useAdminAi(api: MockApi, opts: { status: Record<string, unknown> }) {
  const ai = {
    status: structuredClone(opts.status) as Record<string, unknown> & { breaker: Record<string, unknown> },
    config: seedAiConfig(),
    history: [
      { id: 1, chave: 'AI_PRIMARY_MODEL', acao: 'alterar', antes: 'llama3.1', depois: 'llama3.2', quem: 'beth@conectasenior.example.com', em: minutesAgo(60 * 26) }
    ] as History[],
    statusReads: 0,
    usage: seedUsage(),
    events: seedBreakerEvents() as ReturnType<typeof seedBreakerEvents>,
    alertas: { email_ligado: false, destinatarios: 2, servico_email_configurado: true, webhook_configurado: false, intervalo_minutos: 15 },
    usageError: false
  }
  ai.status.breaker.latencia ??= {
    ollama: { ultima_ms: 4200, media_ms: 3100, amostras: 20, ultimo_sucesso_em: minutesAgo(9) },
    externo: { ultima_ms: 950, media_ms: 1100, amostras: 6, ultimo_sucesso_em: minutesAgo(1) }
  }
  ai.status.breaker.forcado ??= ''
  ai.status.externo_configurado ??= true
  let nextId = 2
  const log = (h: Omit<History, 'id' | 'em' | 'quem'>) => ai.history.unshift({ ...h, id: nextId++, quem: ADMIN_EMAIL, em: FIXED_NOW.toISOString() })
  const find = (k: string) => ai.config.find(i => i.chave === k)
  const describe = () => `${ai.status.breaker.estado}${ai.status.breaker.forcado ? ` (fixado em ${ai.status.breaker.forcado})` : ''}`

  api.on('GET /admin/ai/status', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    ai.statusReads++
    return { body: ai.status }
  })
  api.on('GET /admin/ai/config', req => needAdmin(req) ?? { body: { itens: ai.config, cache_segundos: 300 } })
  api.on('GET /admin/ai/usage', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    if (ai.usageError) return err(500, 'internal_error', 'Não foi possível calcular o uso da IA agora. Tente de novo.')
    const q = req.query
    const agrupar = q.get('agrupar') || 'provedor'
    if (!['provedor', 'operacao', 'dia'].includes(agrupar)) return err(400, 'invalid_group', 'Use agrupar=provedor, operacao ou dia.')
    const ate = q.get('ate') || FIXED_NOW.toISOString().slice(0, 10)
    const de = q.get('de') || new Date(new Date(`${ate}T00:00:00Z`).getTime() - 29 * 86_400_000).toISOString().slice(0, 10)
    const price = (k: string) => Number(find(k)?.valor || 0)
    return { body: usageReport(ai.usage, de, ate, agrupar, price('AI_FALLBACK_PRICE_INPUT_PER_MTOK'), price('AI_FALLBACK_PRICE_OUTPUT_PER_MTOK')) }
  })
  api.on('GET /admin/ai/breaker/events', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    return { body: { itens: ai.events, alertas: { ...ai.alertas, email_ligado: find('AI_ALERT_EMAIL_ENABLED')?.valor === '1' } } }
  })
  api.on('GET /admin/ai/config/history', req => needAdmin(req) ?? { body: { itens: ai.history } })
  api.on('PUT /admin/ai/config/:chave', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const it = find(req.params.chave)
    if (!it) return err(404, 'unknown_key', 'Essa configuração não existe.')
    if (it.segredo) return err(400, 'secret_key', 'Chaves secretas só podem ser trocadas nas variáveis de ambiente do servidor.')
    const valor = String((req.body as { valor?: unknown })?.valor ?? '')
    const problem = validate(it, valor)
    if (problem) return err(400, 'invalid_value', problem)
    const v = it.tipo === 'decimal' || it.tipo === 'inteiro' ? String(Number(valor.replace(',', '.'))) : valor.trim()
    log({ chave: it.chave, acao: 'alterar', antes: it.valor, depois: v })
    Object.assign(it, { valor: v, origem: 'banco', alterado_em: FIXED_NOW.toISOString() })
    return { body: it }
  })
  api.on('DELETE /admin/ai/config/:chave', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const it = find(req.params.chave)
    if (!it) return err(404, 'unknown_key')
    if (it.origem === 'banco') {
      log({ chave: it.chave, acao: 'voltar_ambiente', antes: it.valor, depois: it.valor_ambiente })
      Object.assign(it, { valor: it.valor_ambiente, origem: 'ambiente', alterado_em: undefined })
    }
    return { body: it }
  })
  api.on('POST /admin/ai/actions', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const body = (req.body ?? {}) as { acao?: string; confirmar?: boolean }
    if (!body.confirmar) return err(400, 'confirmation_required', 'Confirme a ação antes de continuar.')
    const before = describe()
    const b = ai.status.breaker
    if (body.acao === 'forcar_externo') {
      if (!ai.status.externo_configurado) return err(409, 'fallback_not_configured')
      Object.assign(b, { estado: 'OPEN', forcado: 'externo', aberto_ate: undefined })
      ai.status.provedor_atual = 'externo'
    } else if (body.acao === 'forcar_ollama') {
      Object.assign(b, { estado: 'CLOSED', forcado: 'ollama', aberto_ate: undefined, falhas_consecutivas: 0 })
      ai.status.provedor_atual = 'ollama'
    } else if (body.acao === 'resetar') {
      Object.assign(b, { estado: 'CLOSED', forcado: '', aberto_ate: undefined, falhas_consecutivas: 0, falhas_na_janela: 0, tamanho_janela: 0 })
      ai.status.provedor_atual = 'ollama'
    } else return err(400, 'invalid_action')
    b.ultima_acao_manual = { acao: body.acao, por: ADMIN_EMAIL, em: FIXED_NOW.toISOString() }
    log({ chave: '', acao: body.acao, antes: before, depois: describe() })
    return { body: ai.status }
  })
  return ai
}

/* ---------- Entrevistas (CS-1055) ---------- */

const NAMES = ['Maria Aparecida Souza', 'José Carlos Lima', 'Helena Martins', 'Antônio Ferreira', 'Sueli Nakamura', 'Roberto Alves', 'Teresa Gonçalves', 'Paulo Henrique Costa']

export const QUESTIONS = [
  { id: 'ultimo_trabalho', bloco: 'Experiência', texto: 'Me conta sobre o seu último trabalho: o que você fazia no dia a dia?' },
  { id: 'conquista', bloco: 'Experiência', texto: 'Qual foi uma conquista no trabalho que te deu orgulho?' },
  { id: 'ferramentas', bloco: 'Habilidades', texto: 'Quais ferramentas, máquinas ou programas você sabe usar?' },
  { id: 'disponibilidade', bloco: 'Preferências', texto: 'Que tipo de jornada combina com você hoje?' }
]

export function seedInterviews(total = 23) {
  return Array.from({ length: total }, (_, i) => {
    const status = i % 7 === 3 ? 'in_progress' : i % 9 === 5 ? 'abandoned' : 'completed'
    const started = minutesAgo(45 + i * 190)
    return {
      id: 300 - i,
      candidato: { nome: NAMES[i % NAMES.length], perfil_id: `5b0c${String(1000 + i)}-6a1e-4f2b-9c3d-${String(100000000000 + i * 7919).slice(0, 12)}` },
      status,
      roteiro_id: 2,
      roteiro_versao: i < 10 ? 3 : 2,
      respostas: status === 'completed' ? 4 : 2,
      aprofundamentos: (i * 3) % 5,
      pulos: i % 4 === 1 ? 1 : 0,
      perguntas: 4,
      terminou: status === 'completed',
      sugestoes: status === 'completed' ? 3 : 0,
      iniciada_em: started,
      atualizada_em: started,
      ...(status === 'completed' ? { concluida_em: new Date(new Date(started).getTime() + 14 * 60_000).toISOString() } : {})
    }
  })
}

export function interviewDetail(s: ReturnType<typeof seedInterviews>[number]) {
  const done = s.status === 'completed'
  // Counts match the transcript below (the list keeps its own seeded numbers).
  return {
    ...s,
    respostas: done ? 2 : 1,
    aprofundamentos: 2,
    pulos: 1,
    entrevistadora: 'Lia',
    perguntas_roteiro: [
      {
        ...QUESTIONS[0],
        obrigatoria: true,
        resultado: 'respondida',
        aprofundamentos: 2,
        falas: [
          { tipo: 'question', pergunta_feita: QUESTIONS[0].texto, transcricao: 'Eu trabalhei numa loja de tecidos.', origem: 'voice', suficiente: false, avaliacao: 'Faltou contar o que fazia no dia a dia.', em: s.iniciada_em },
          { tipo: 'followup', pergunta_feita: 'E o que a senhora fazia por lá? Atendia clientes, cuidava do estoque?', transcricao: 'Eu atendia as clientes e cuidava do caixa.', origem: 'voice', suficiente: false, avaliacao: 'Ainda falta o tempo de experiência.', em: s.iniciada_em },
          { tipo: 'followup', pergunta_feita: 'Por quanto tempo trabalhou nessa loja?', transcricao: 'Foram doze anos, até a loja fechar.', origem: 'voice', suficiente: true, avaliacao: 'Tem função, tarefas e tempo.', em: s.iniciada_em }
        ]
      },
      { ...QUESTIONS[1], obrigatoria: false, resultado: 'pulada', aprofundamentos: 0, falas: [] },
      {
        ...QUESTIONS[2],
        obrigatoria: false,
        resultado: done ? 'respondida' : 'nao_chegou',
        aprofundamentos: 0,
        falas: done ? [{ tipo: 'question', pergunta_feita: QUESTIONS[2].texto, transcricao: 'Sei usar a máquina de cartão e o computador do caixa.', origem: 'text', suficiente: true, avaliacao: 'Citou ferramentas concretas.', em: s.iniciada_em }] : []
      },
      { ...QUESTIONS[3], obrigatoria: false, resultado: done ? 'nao_se_aplica' : 'nao_chegou', aprofundamentos: 0, falas: [] }
    ],
    sugestoes_geradas: done
      ? [
          { id: 'sg1', tipo: 'resumo', campo: 'summary', sugerido: 'Atendente com 12 anos de experiência em loja de tecidos, cuidando do atendimento e do caixa.', explicacao: 'Você disse: “Foram doze anos, até a loja fechar.”', decisao: 'aceitar', bloqueada: false },
          { id: 'sg2', tipo: 'habilidades', campo: 'skills', sugerido: 'Atendimento ao cliente, Caixa, Máquina de cartão', explicacao: 'Você disse: “Sei usar a máquina de cartão e o computador do caixa.”', decisao: '', bloqueada: false }
        ]
      : []
  }
}

export const QUESTION_STATS = {
  sessoes_consideradas: 23,
  perguntas: [
    { ...QUESTIONS[1], sessoes: 21, aprofundamentos: 6, pulos: 9, media_aprofundamentos: 0.29, taxa_pulo: 0.43, atencao: true },
    { ...QUESTIONS[0], sessoes: 23, aprofundamentos: 31, pulos: 0, media_aprofundamentos: 1.35, taxa_pulo: 0, atencao: true },
    { ...QUESTIONS[2], sessoes: 18, aprofundamentos: 5, pulos: 2, media_aprofundamentos: 0.28, taxa_pulo: 0.11, atencao: false },
    { ...QUESTIONS[3], sessoes: 15, aprofundamentos: 1, pulos: 0, media_aprofundamentos: 0.07, taxa_pulo: 0, atencao: false }
  ].map(({ texto, bloco, id, ...rest }) => ({ id, texto, bloco, ...rest }))
}

export function useAdminInterviews(api: MockApi, opts: { sessions?: ReturnType<typeof seedInterviews>; stats?: typeof QUESTION_STATS } = {}) {
  const data = { sessions: opts.sessions ?? seedInterviews(), stats: opts.stats ?? QUESTION_STATS }
  api.on('GET /admin/interview/sessions', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const pagina = Math.max(1, Number(req.query.get('pagina')) || 1)
    const por = Math.min(50, Math.max(1, Number(req.query.get('por_pagina')) || 20))
    return { body: { itens: data.sessions.slice((pagina - 1) * por, pagina * por), total: data.sessions.length, pagina, por_pagina: por } }
  })
  api.on('GET /admin/interview/sessions/:id', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const s = data.sessions.find(x => String(x.id) === req.params.id)
    return s ? { body: interviewDetail(s) } : err(404, 'session_not_found', 'Entrevista não encontrada ou sem consentimento de voz.')
  })
  api.on('GET /admin/interview/questions/stats', req => needAdmin(req) ?? { body: data.stats })
  return data
}
