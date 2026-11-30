import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_INTERVIEW_LIMITS, InterviewError, interviewApi, retentionText, toInterviewSession, toLimits } from './interviewApi'
import { voiceApi } from './voiceApi'

const API = 'https://senior-api.zoryuz.com'
let calls: { url: string; init?: RequestInit }[] = []

function reply(status: number, body: unknown, type = 'application/json') {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return new Response(type === 'application/json' ? JSON.stringify(body) : (body as string), { status, headers: { 'content-type': type } })
  }))
}

async function failure(p: Promise<unknown>): Promise<InterviewError> {
  try {
    await p
  } catch (e) {
    expect(e).toBeInstanceOf(InterviewError)
    return e as InterviewError
  }
  throw new Error('expected an InterviewError')
}

const state = {
  id: 7, status: 'in_progress', script_version: 1, persona: { agent_name: 'Lia' },
  turn: { question_id: 'dia_a_dia', block_id: 'trajetoria', block_title: 'Sua trajetória', kind: 'question', text: 'Como era seu dia?', optional: true, followups_done: 0 },
  progress: { answered: 0, total: 5, block_index: 0, block_count: 3 }, last_evaluation: null, done: false
}

beforeEach(() => {
  calls = []
  localStorage.setItem('token', 'tkn')
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('toInterviewSession', () => {
  it('preenche padrões e considera encerrada quando não há turno', () => {
    const s = toInterviewSession({ id: 3, turn: null })
    expect(s.done).toBe(true)
    expect(s.persona.agent_name).toBe('Lia')
    expect(s.progress).toEqual({ answered: 0, total: 0, block_index: 0, block_count: 0 })
  })
  it('mantém o turno de aprofundamento', () => {
    const s = toInterviewSession({ ...state, turn: { ...state.turn, kind: 'followup', followups_done: 1 } })
    expect(s.turn?.kind).toBe('followup')
    expect(s.done).toBe(false)
  })
})

describe('interviewApi', () => {
  it('envia a resposta com o texto e a origem', async () => {
    reply(200, state)
    await interviewApi.answer(7, 'Eu era contador', 'voice')
    expect(calls[0].url).toBe(`${API}/interview/sessions/7/answer`)
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ text: 'Eu era contador', source: 'voice' })
    expect(new Headers(calls[0].init?.headers).get('Authorization')).toBe('Bearer tkn')
  })
  it('412 vira consent_required, 503 no_script vira no_script e 409 required vira required', async () => {
    reply(412, { error: 'consent_required' })
    expect((await failure(interviewApi.start())).kind).toBe('consent_required')
    reply(503, { error: 'no_script' })
    expect((await failure(interviewApi.start())).kind).toBe('no_script')
    reply(409, { error: 'required' })
    expect((await failure(interviewApi.skip(7))).message).toMatch(/não pode ser pulada/)
  })
  it('sem token não chama a API', async () => {
    localStorage.clear()
    reply(200, state)
    expect((await failure(interviewApi.start())).kind).toBe('no_session')
    expect(calls).toEqual([])
  })
  it('finish só aceita review_path do próprio site', async () => {
    reply(200, { session: { ...state, turn: null, done: true }, suggestions_created: 2, review_path: 'https://outro.site/x' })
    expect((await interviewApi.finish(7)).review_path).toBe('/melhorar-curriculo')
    reply(200, { session: state, suggestions_created: 1, review_path: '/melhorar-curriculo?origem=entrevista', suggestions: { sessao_id: 's1', sugestoes: [{ id: 'a', tipo: 'resumo', sugerido: 'x' }] } })
    const r = await interviewApi.finish(7)
    expect(r.review_path).toBe('/melhorar-curriculo?origem=entrevista')
    expect(r.suggestions?.sugestoes.map(s => s.id)).toEqual(['a'])
  })
})

describe('limites, retenção e apagar respostas (CS-1043/1044/1063/1064)', () => {
  it('envia audio_seconds só para resposta por voz com 1 segundo ou mais', async () => {
    reply(200, state)
    await interviewApi.answer(7, 'Eu era contador', 'voice', 42.7)
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ text: 'Eu era contador', source: 'voice', audio_seconds: 42 })
    await interviewApi.answer(7, 'Oi', 'voice', 0.4)
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ text: 'Oi', source: 'voice' })
    await interviewApi.answer(7, 'Digitado', 'text', 30)
    expect(JSON.parse(String(calls[2].init?.body))).toEqual({ text: 'Digitado', source: 'text' })
  })
  it('ended_by vem da sessão e 429 vira daily_limit', async () => {
    expect(toInterviewSession({ ...state, turn: null, done: true, ended_by: 'time_limit' }).ended_by).toBe('time_limit')
    expect(toInterviewSession({ ...state, ended_by: 'outra' }).ended_by).toBeNull()
    reply(429, { error: 'daily_limit', message: 'x' })
    const e = await failure(interviewApi.start())
    expect(e.kind).toBe('daily_limit')
    expect(e.message).toMatch(/Amanhã/)
  })
  it('apaga as respostas com DELETE /interview/sessions/me', async () => {
    reply(200, { deleted_sessions: 2, discarded_suggestions: 1 })
    expect(await interviewApi.deleteMyAnswers()).toEqual({ deleted_sessions: 2, discarded_suggestions: 1 })
    expect(calls[0].url).toBe(`${API}/interview/sessions/me`)
    expect(calls[0].init?.method).toBe('DELETE')
  })
  it('áudio do turno: Blob, ou null quando a rota não existe (backend antigo)', async () => {
    reply(200, 'RIFF', 'audio/wav')
    expect((await interviewApi.turnAudio(7))?.type).toBe('audio/wav')
    expect(calls[0].url).toBe(`${API}/interview/sessions/7/turn/audio`)
    // CS-1128: mesma URL em todos os turnos → nunca reaproveitar o áudio guardado pelo navegador
    expect(calls[0].init?.cache).toBe('no-store')
    reply(404, { error: 'not found' })
    expect(await interviewApi.turnAudio(7)).toBeNull()
    reply(503, { error: 'tts_unavailable' })
    expect((await failure(interviewApi.turnAudio(7))).status).toBe(503)
  })
  it('limites: lê a API pública e cai nos padrões quando ela falha', async () => {
    localStorage.clear()
    reply(200, { ...DEFAULT_INTERVIEW_LIMITS, max_answer_seconds: 120, transcript_retention_days: 0 })
    const l = await interviewApi.limits()
    expect(l.max_answer_seconds).toBe(120)
    expect(l.transcript_retention_days).toBe(0)
    expect(new Headers(calls[0].init?.headers).get('Authorization')).toBeNull()
    reply(500, {})
    expect(await interviewApi.limits()).toEqual(DEFAULT_INTERVIEW_LIMITS)
    expect(toLimits({ max_answer_seconds: -1, max_upload_mb: 'x' })).toEqual(DEFAULT_INTERVIEW_LIMITS)
  })
  it('texto do prazo de retenção', () => {
    expect(retentionText(365)).toBe('12 meses')
    expect(retentionText(730)).toBe('2 anos')
    expect(retentionText(180)).toBe('6 meses')
    expect(retentionText(30)).toBe('30 dias')
    expect(retentionText(1)).toBe('1 dia')
    expect(retentionText(0)).toBe('até você apagar')
  })
})

describe('voiceApi.synthesize', () => {
  it('pede o áudio do texto e devolve um Blob', async () => {
    reply(200, 'RIFF', 'audio/wav')
    const blob = await voiceApi.synthesize('Olá')
    expect(calls[0].url).toBe(`${API}/voice/synthesize`)
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ text: 'Olá' })
    expect(blob.type).toBe('audio/wav')
  })
})
