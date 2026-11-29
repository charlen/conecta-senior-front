import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InterviewError, interviewApi, toInterviewSession } from './interviewApi'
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

describe('voiceApi.synthesize', () => {
  it('pede o áudio do texto e devolve um Blob', async () => {
    reply(200, 'RIFF', 'audio/wav')
    const blob = await voiceApi.synthesize('Olá')
    expect(calls[0].url).toBe(`${API}/voice/synthesize`)
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ text: 'Olá' })
    expect(blob.type).toBe('audio/wav')
  })
})
