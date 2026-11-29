import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CandidateSearchError, candidateSearchApi, searchQuery } from './candidateSearchApi'

type Call = { url: string; init?: RequestInit }
let calls: Call[] = []

function reply(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  }))
}

beforeEach(() => {
  calls = []
  localStorage.setItem('token', 'tkn')
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('candidateSearchApi', () => {
  it('monta a busca só com os filtros preenchidos', () => {
    expect(searchQuery(' contador ', { city: 'São Paulo', state: '', modality: 'remoto', area: ' ' }, 60))
      .toBe('q=contador&city=S%C3%A3o+Paulo&modality=remoto&min_percent=60')
    expect(searchQuery('caixa', {}, 0)).toBe('q=caixa')
  })

  it('search completa campos ausentes e envia o token', async () => {
    reply(200, { total: 1, candidates: [{ profile_id: 'p1', full_name: 'Ana', percent: 90 }] })
    const res = await candidateSearchApi.search('atendimento', { state: 'SP' }, 50)
    expect(calls[0].url).toContain('/companies/me/candidates/search?q=atendimento&state=SP&min_percent=50')
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer tkn')
    expect(res.candidates[0]).toMatchObject({ skills: [], experiences: [], interest_status: '', contact_released: false })
    expect(res.filters).toEqual({ city: '', state: '', modality: '', area: '' })
  })

  it('503 mostra a mensagem da API', async () => {
    reply(503, { error: 'embedding_unavailable', message: 'A busca está indisponível agora.' })
    await expect(candidateSearchApi.search('caixa', {}, 0)).rejects.toMatchObject({ status: 503, code: 'embedding_unavailable', message: 'A busca está indisponível agora.' })
  })

  it('getProfile sem contato vira null e preferências completas', async () => {
    reply(200, { profile_id: 'p1', full_name: 'Ana', contact_released: false })
    const p = await candidateSearchApi.getProfile('p1', 'j1')
    expect(calls[0].url).toContain('/companies/me/candidates/p1?job_id=j1')
    expect(p.contact).toBeNull()
    expect(p.preferences.locations).toEqual([])
    expect(p.interest).toBeNull()
  })

  it('sendInterest envia só o que foi preenchido e expõe 409 com o interesse atual', async () => {
    reply(201, { interest: { id: 'i1', status: 'pending' } })
    await candidateSearchApi.sendInterest('p1', { job_id: '', message: '  ' })
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({})
    reply(409, { error: 'interest_exists', message: 'Sua empresa já demonstrou interesse.', interest: { id: 'i1' } })
    const err = (await candidateSearchApi.sendInterest('p1', { message: 'Oi' }).catch(e => e)) as CandidateSearchError
    expect(err).toBeInstanceOf(CandidateSearchError)
    expect(err.code).toBe('interest_exists')
    expect(err.body.interest).toEqual({ id: 'i1' })
  })

  it('decide e myInterests', async () => {
    reply(200, { interest: { id: 'i1', status: 'accepted' } })
    await candidateSearchApi.decide('i1', 'accept')
    expect(calls[0].url).toContain('/profiles/me/interests/i1/decision')
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ decision: 'accept' })
    reply(200, {})
    expect(await candidateSearchApi.myInterests()).toEqual({ pending_count: 0, total: 0, interests: [] })
  })

  it('sem token e 401 pedem para entrar de novo', async () => {
    localStorage.clear()
    await expect(candidateSearchApi.myInterests()).rejects.toMatchObject({ status: 401 })
    localStorage.setItem('token', 'tkn')
    reply(401, { error: 'invalid token' })
    await expect(candidateSearchApi.myInterests()).rejects.toMatchObject({ status: 401, message: 'Sua sessão expirou. Entre novamente para continuar.' })
  })
})
