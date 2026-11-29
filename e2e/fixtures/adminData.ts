/**
 * Data and handlers of the admin panel group (e2e/admin.spec.ts, Titan CS-1053, CS-1035, CS-1037).
 *
 * The backend of /admin/interview/scripts is being built in parallel; these handlers follow
 * the agreed contract (see src/services/adminApi.ts):
 *   GET    /admin/interview/scripts              -> { items }
 *   GET    /admin/interview/scripts/:id          -> Script | 404
 *   POST   /admin/interview/scripts              { name, from_id? } -> Script (draft)
 *   PUT    /admin/interview/scripts/:id          -> Script | 409 not_draft | 422 invalid_script { details: [{ path, message }] }
 *   POST   /admin/interview/scripts/:id/publish  -> Script (previous published becomes archived)
 *   DELETE /admin/interview/scripts/:id          -> 204 (drafts only)
 *   GET    /admin/ai/status                      -> llm.StatusView
 *   /admin/voice/* (interviewer voice, CS-1069; contract CS-1067): see `useVoiceProfiles` below.
 * Every route answers 403 { error: 'forbidden' } to non-admin tokens (RequireAdmin).
 *
 * HOW TO EXTEND
 * - `loginAs(page, adminUser)` + `useAdminPanel(api)` registers the admin user and every handler;
 *   it returns the in-memory state (`admin.scripts`) for assertions.
 * - Override one endpoint after it with `api.on(...)` (the last registered wins), e.g. a 422.
 */
import type { InterviewScript, ScriptBlock, ScriptQuestion } from '../../src/types/interviewScript'
import { FIXED_NOW, PASSWORD, type MockUser } from './data'
import type { MockApi, MockReply, MockRequest } from './mockApi'
import { useAdminAi, useAdminInterviews } from './adminIaData'

export const adminUser: MockUser = { id: 'u-admin-1', email: 'admin@conectasenior.example.com', password: PASSWORD, role: 'admin', status: 'active' }
const ADMIN_UUID = '7d1e9b0a-4c2f-4b8e-9a51-0e6f3c2d1a10'

const at = (daysAgo: number, hour = 9) => {
  const d = new Date(FIXED_NOW.getTime() - daysAgo * 86_400_000)
  d.setUTCHours(hour + 3, 0, 0, 0)
  return d.toISOString()
}

const q = (id: string, text: string, goal: string, extra: Partial<ScriptQuestion> = {}): ScriptQuestion => ({
  id,
  text,
  goal,
  sufficiency_criteria: [],
  followup_hints: [],
  good_examples: [],
  profile_fields: [],
  max_followups: 2,
  required: false,
  enabled: true,
  condition: '',
  ...extra
})

const BLOCKS_V2: ScriptBlock[] = [
  {
    id: 'trajetoria',
    title: 'Sua trajetória',
    profile_section: 'experiencia',
    enabled: true,
    questions: [
      q('ultimo_trabalho', 'Me conte sobre o seu último trabalho. Onde era e o que você fazia?', 'Empresa, cargo e principais responsabilidades', {
        required: true,
        sufficiency_criteria: ['cita a empresa ou o tipo de empresa', 'cita função/cargo', 'cita pelo menos uma responsabilidade concreta'],
        followup_hints: ['Pode me dar um exemplo de um dia típico?'],
        good_examples: ['Fui auxiliar de contabilidade numa indústria de alimentos por 12 anos. Cuidava do fechamento do mês.'],
        profile_fields: ['experiences[].company', 'experiences[].role', 'experiences[].description']
      }),
      q('dia_a_dia', 'Como era o seu dia a dia nesse trabalho?', 'Tarefas concretas e ferramentas usadas', {
        sufficiency_criteria: ['cita pelo menos duas tarefas'],
        profile_fields: ['experiences[].description']
      }),
      q('lideranca', 'Você já coordenou outras pessoas? Como foi?', 'Experiência de liderança', { condition: 'só se já liderou pessoas', max_followups: 1 })
    ]
  },
  {
    id: 'conquistas',
    title: 'Do que você se orgulha',
    profile_section: 'conquistas',
    enabled: true,
    questions: [
      q('orgulho', 'Conte uma situação no trabalho de que você se orgulha.', 'Uma conquista com resultado', {
        sufficiency_criteria: ['descreve a situação', 'diz o resultado'],
        followup_hints: ['E qual foi o resultado disso?']
      })
    ]
  },
  {
    id: 'objetivo',
    title: 'O que você procura agora',
    profile_section: 'objetivo',
    enabled: true,
    questions: [
      q('busca', 'Que tipo de trabalho você procura agora?', 'Área, formato e carga horária desejados', { profile_fields: ['objective'] }),
      q('horario', 'Prefere trabalhar meio período ou o dia todo?', 'Disponibilidade', { enabled: false })
    ]
  }
]

const PERSONA = {
  agent_name: 'Lia',
  greeting: 'Olá! Eu sou a Lia. Vou fazer algumas perguntas sobre a sua experiência para montar o seu currículo. Pode responder com calma, do seu jeito.',
  closing: 'Muito obrigada! Já tenho o que preciso. Agora você vai ver as sugestões para o seu currículo.',
  tone: 'acolhedor, simples, respeitoso',
  voice: '',
  speech_rate: 0.9
}

function seedScripts(): InterviewScript[] {
  return structuredClone([
    {
      id: 1,
      name: 'Roteiro inicial',
      status: 'archived',
      version: 1,
      persona: { ...PERSONA, speech_rate: 1 },
      blocks: [BLOCKS_V2[0]],
      created_by: ADMIN_UUID,
      published_by: ADMIN_UUID,
      published_at: at(20),
      created_at: at(21),
      updated_at: at(20)
    },
    {
      id: 2,
      name: 'Roteiro padrão 60+',
      status: 'published',
      version: 2,
      persona: PERSONA,
      blocks: BLOCKS_V2,
      created_by: ADMIN_UUID,
      published_by: ADMIN_UUID,
      published_at: at(6, 14),
      created_at: at(7),
      updated_at: at(6, 14)
    }
  ] satisfies InterviewScript[])
}

export const AI_STATUS_OPEN = {
  breaker: {
    estado: 'OPEN',
    aberto_em: at(0, 8),
    aberto_ate: new Date(FIXED_NOW.getTime() + 10 * 60_000).toISOString(),
    falhas_consecutivas: 3,
    falhas_na_janela: 4,
    tamanho_janela: 20,
    sonda_saudavel: false,
    ultima_sonda_em: at(0, 8),
    divergencias_dual: 0,
    ultimas_falhas: [
      { em: at(0, 8), provedor: 'ollama', erro: 'context deadline exceeded (timeout 30s)' },
      { em: at(0, 7), provedor: 'ollama', erro: 'dial tcp 10.0.0.5:11434: connect: connection refused' }
    ]
  },
  provedor_atual: 'externo',
  config_efetiva: {
    AI_PRIMARY_BASE_URL: 'http://ollama.interno:11434',
    AI_PRIMARY_MODEL: 'qwen2.5:14b',
    AI_FALLBACK_BASE_URL: 'https://api.provedor.example.com/v1',
    AI_FALLBACK_MODEL: 'modelo-externo',
    AI_FALLBACK_API_KEY: '***',
    AI_TIMEOUT_SECONDS: 30,
    AI_BREAKER_FAILURE_THRESHOLD: 3,
    fallback_habilitado: true
  },
  observacao: 'Estado do breaker em memória, por instância da API.'
}

const err = (status: number, error: string, extra: object = {}): MockReply => ({ status, body: { error, ...extra } })

function needAdmin(req: MockRequest): MockReply | undefined {
  if (!req.request.headers()['authorization']) return err(401, 'missing token')
  if (!req.user) return err(401, 'invalid token')
  return req.role === 'admin' ? undefined : err(403, 'forbidden', { message: 'Acesso restrito a administradores.' })
}

/** Same checks as the contract: ids unique, text and goal required, max_followups 0..5. */
export function validate(s: Pick<InterviewScript, 'blocks'>, publish: boolean) {
  const details: { path: string; message: string }[] = []
  const ids = new Set<string>()
  let enabled = 0
  s.blocks.forEach((b, bi) =>
    b.questions.forEach((x, qi) => {
      const p = `blocks.${bi}.questions.${qi}`
      if (ids.has(x.id)) details.push({ path: `${p}.id`, message: 'Identificador repetido.' })
      ids.add(x.id)
      if (!x.text?.trim()) details.push({ path: `${p}.text`, message: 'O texto da pergunta é obrigatório.' })
      if (!x.goal?.trim()) details.push({ path: `${p}.goal`, message: 'O objetivo é obrigatório.' })
      if (x.max_followups < 0 || x.max_followups > 5) details.push({ path: `${p}.max_followups`, message: 'Use de 0 a 5.' })
      if (b.enabled && x.enabled) enabled++
    })
  )
  if (publish && enabled === 0) details.push({ path: 'blocks', message: 'Precisa de pelo menos uma pergunta habilitada.' })
  return details
}

export function useAdminPanel(api: MockApi, opts: { scripts?: InterviewScript[]; aiStatus?: unknown } = {}) {
  if (!api.state.users.some(u => u.id === adminUser.id)) api.state.users.push(structuredClone(adminUser))
  const admin = { scripts: opts.scripts ?? seedScripts(), aiStatus: opts.aiStatus ?? AI_STATUS_OPEN }
  let nextId = Math.max(0, ...admin.scripts.map(s => s.id)) + 1
  const find = (id: string) => admin.scripts.find(s => String(s.id) === id)

  api.on('GET /admin/interview/scripts', req => needAdmin(req) ?? { body: { items: admin.scripts } })
  api.on('GET /admin/interview/scripts/:id', req => needAdmin(req) ?? (find(req.params.id) ? { body: find(req.params.id) } : err(404, 'not_found')))
  api.on('POST /admin/interview/scripts', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const body = (req.body ?? {}) as { name?: string; from_id?: number }
    const base = body.from_id ? admin.scripts.find(s => s.id === body.from_id) : admin.scripts.find(s => s.status === 'published')
    const draft: InterviewScript = {
      id: nextId++,
      name: body.name?.trim() || 'Novo roteiro',
      status: 'draft',
      version: 0,
      persona: structuredClone(base?.persona ?? { agent_name: '', greeting: '', closing: '', tone: '', voice: '', speech_rate: 1 }),
      blocks: structuredClone(base?.blocks ?? []),
      created_by: ADMIN_UUID,
      published_by: null,
      published_at: null,
      created_at: FIXED_NOW.toISOString(),
      updated_at: FIXED_NOW.toISOString()
    }
    admin.scripts.push(draft)
    return { status: 201, body: draft }
  })
  api.on('PUT /admin/interview/scripts/:id', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const s = find(req.params.id)
    if (!s) return err(404, 'not_found')
    if (s.status !== 'draft') return err(409, 'not_draft', { message: 'Só rascunhos podem ser alterados.' })
    const body = req.body as Pick<InterviewScript, 'name' | 'persona' | 'blocks'>
    const details = validate(body, false)
    if (details.length) return err(422, 'invalid_script', { message: 'O roteiro tem campos para corrigir.', details })
    Object.assign(s, { name: body.name, persona: body.persona, blocks: body.blocks, updated_at: FIXED_NOW.toISOString() })
    return { body: s }
  })
  api.on('POST /admin/interview/scripts/:id/publish', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const s = find(req.params.id)
    if (!s) return err(404, 'not_found')
    if (s.status !== 'draft') return err(409, 'not_draft', { message: 'Só rascunhos podem ser publicados.' })
    const details = validate(s, true)
    if (details.length) return err(422, 'invalid_script', { message: 'O roteiro tem campos para corrigir.', details })
    for (const o of admin.scripts) if (o.status === 'published') o.status = 'archived'
    Object.assign(s, {
      status: 'published',
      version: Math.max(0, ...admin.scripts.map(o => o.version)) + 1,
      published_by: ADMIN_UUID,
      published_at: FIXED_NOW.toISOString(),
      updated_at: FIXED_NOW.toISOString()
    })
    return { body: s }
  })
  api.on('DELETE /admin/interview/scripts/:id', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const s = find(req.params.id)
    if (!s) return err(404, 'not_found')
    if (s.status !== 'draft') return err(409, 'not_draft')
    admin.scripts = admin.scripts.filter(o => o !== s)
    return { status: 204 }
  })
  api.on('GET /admin/ai/status', req => needAdmin(req) ?? { body: admin.aiStatus })
  // AI config/history/actions (CS-1007/1008/1009) and interviews (CS-1055): fixtures/adminIaData.ts
  const ai = useAdminAi(api, { status: admin.aiStatus as Record<string, unknown> })
  const interviews = useAdminInterviews(api)
  const voice = useVoiceProfiles(api)
  return Object.assign(admin, { voice, ai, interviews })
}

/** Reference voices of the "Voz da entrevistadora" area (the backend is CS-1068). */
export type MockVoiceProfile = {
  id: number
  name: string
  ref_text: string
  audio_mime: string
  duration_ms: number
  active: boolean
  created_by: string
  created_at: string
  updated_at: string
}

export function seedVoiceProfiles(): MockVoiceProfile[] {
  return [
    {
      id: 1,
      name: 'Lia calma',
      ref_text: 'Olá! Eu sou a Lia. Hoje vamos conversar com calma sobre a sua experiência de trabalho.',
      audio_mime: 'audio/wav',
      duration_ms: 8400,
      active: true,
      created_by: 'admin@conectasenior.example.com',
      created_at: at(3, 10),
      updated_at: at(3, 10)
    },
    {
      id: 2,
      name: 'Lia animada',
      ref_text: 'Que bom ter você aqui! Vamos montar juntos um currículo que mostre tudo o que você sabe fazer.',
      audio_mime: 'audio/wav',
      duration_ms: 6200,
      active: false,
      created_by: 'admin@conectasenior.example.com',
      created_at: at(2, 15),
      updated_at: at(2, 15)
    }
  ]
}

/** Fields and files of a multipart body (text decoded as UTF-8). */
export function multipart(req: MockRequest): { fields: Record<string, string>; files: Record<string, { filename: string; type: string; size: number }> } {
  const raw = req.request.postDataBuffer()?.toString('latin1') ?? ''
  const fields: Record<string, string> = {}
  const files: Record<string, { filename: string; type: string; size: number }> = {}
  const re = /name="([^"]+)"(?:; filename="([^"]*)")?\r\n(?:Content-Type: ([^\r]*)\r\n)?\r\n([\s\S]*?)\r\n--/g
  for (const m of raw.matchAll(re)) {
    if (m[2] !== undefined) files[m[1]] = { filename: m[2], type: m[3] ?? '', size: m[4].length }
    else fields[m[1]] = Buffer.from(m[4], 'latin1').toString('utf8')
  }
  return { fields, files }
}

export const TRANSCRIBED_REFERENCE = 'Bom dia! Eu sou a Lia e vou te ajudar a contar a sua história de trabalho.'

/**
 * Handlers of /admin/voice/*. State: `voice.profiles`, `voice.source` (what the server falls
 * back to when no profile is active: 'env_ref' or 'instruct'), `voice.created` (multipart of
 * each POST /admin/voice/profiles) and `voice.previews` (JSON bodies of /admin/voice/preview).
 * The audio routes answer a tiny fake WAV.
 */
export function useVoiceProfiles(api: MockApi, opts: { profiles?: MockVoiceProfile[]; fallback?: 'env_ref' | 'instruct' } = {}) {
  const voice = {
    profiles: opts.profiles ?? seedVoiceProfiles(),
    fallback: opts.fallback ?? ('instruct' as 'env_ref' | 'instruct'),
    created: [] as ReturnType<typeof multipart>[],
    previews: [] as Record<string, unknown>[]
  }
  let nextId = Math.max(0, ...voice.profiles.map(p => p.id)) + 1
  const find = (id: string) => voice.profiles.find(p => String(p.id) === id)
  const wav: MockReply = { body: 'RIFF-e2e', headers: { 'content-type': 'audio/wav' } }
  const activate = (p: MockVoiceProfile) => voice.profiles.forEach(o => (o.active = o === p))

  api.on('GET /admin/voice/profiles', req => needAdmin(req) ?? { body: { items: voice.profiles, active_source: voice.profiles.some(p => p.active) ? 'db' : voice.fallback } })
  api.on('POST /admin/voice/profiles', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const form = multipart(req)
    voice.created.push(form)
    if (!form.files.audio) return err(400, 'invalid_audio', { message: 'Envie o arquivo de áudio.' })
    const p: MockVoiceProfile = {
      id: nextId++,
      name: form.fields.name ?? '',
      ref_text: form.fields.ref_text ?? '',
      audio_mime: 'audio/wav',
      duration_ms: 9100,
      active: false,
      created_by: adminUser.email,
      created_at: FIXED_NOW.toISOString(),
      updated_at: FIXED_NOW.toISOString()
    }
    voice.profiles.push(p)
    if (form.fields.activate === 'true') activate(p)
    return { status: 201, body: p }
  })
  api.on('PUT /admin/voice/profiles/:id', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const p = find(req.params.id)
    if (!p) return err(404, 'not_found')
    const body = (req.body ?? {}) as { name?: string; ref_text?: string }
    Object.assign(p, body.name !== undefined ? { name: body.name } : {}, body.ref_text !== undefined ? { ref_text: body.ref_text } : {}, { updated_at: new Date(FIXED_NOW.getTime() + 60_000).toISOString() })
    return { body: p }
  })
  api.on('POST /admin/voice/profiles/deactivate', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    voice.profiles.forEach(p => (p.active = false))
    return { status: 204 }
  })
  api.on('POST /admin/voice/profiles/:id/activate', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    const p = find(req.params.id)
    if (!p) return err(404, 'not_found')
    activate(p)
    return { body: p }
  })
  api.on('DELETE /admin/voice/profiles/:id', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    if (!find(req.params.id)) return err(404, 'not_found')
    voice.profiles = voice.profiles.filter(p => String(p.id) !== req.params.id)
    return { status: 204 }
  })
  api.on('GET /admin/voice/profiles/:id/audio', req => needAdmin(req) ?? (find(req.params.id) ? wav : err(404, 'not_found')))
  api.on('POST /admin/voice/preview', req => {
    const denied = needAdmin(req)
    if (denied) return denied
    voice.previews.push((req.body ?? {}) as Record<string, unknown>)
    return wav
  })
  api.on('POST /admin/voice/transcribe', req => needAdmin(req) ?? (multipart(req).files.audio ? { body: { text: TRANSCRIBED_REFERENCE } } : err(400, 'invalid_audio')))
  return voice
}
