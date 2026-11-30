import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AI_CONSENT_VERSION, AiResumeError, aiResumeApi, toDiagnosis, toSession, toVersions } from './aiResumeApi'

type Call = { url: string; init?: RequestInit }
let calls: Call[] = []

function reply(status: number, body: unknown) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

beforeEach(() => {
  calls = []
  localStorage.setItem('token', 'tkn')
})
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('aiResumeApi mappers', () => {
  it('toDiagnosis completa campos ausentes e limita a nota', () => {
    const d = toDiagnosis({ score: 132.4, secoes: [{ secao: 'resumo', score: 50 }], lacunas: [{ habilidade: 'Excel', vagas: [{ id: 'j1', titulo: 'Auxiliar' }, { titulo: 'sem id' }] }] })
    expect(d.score).toBe(100)
    expect(d.secoes).toEqual([{ secao: 'resumo', score: 50, faltando: [] }])
    expect(d.lacunas).toEqual([{ habilidade: 'Excel', vagas: [{ id: 'j1', titulo: 'Auxiliar' }] }])
    expect(d.transferiveis).toEqual([])
    expect(d.ia_disponivel).toBe(true)
    expect(toDiagnosis({ ia_disponivel: false }).ia_disponivel).toBe(false)
    expect(toDiagnosis(null).score).toBe(0)
  })

  it('toSession ignora tipos desconhecidos e junta listas em texto', () => {
    const s = toSession({
      sessao_id: 's1',
      modelo: 'm',
      criado_em: '2026-12-01T12:00:00Z',
      sugestoes: [
        { id: 'a', tipo: 'habilidades', campo: 'skills', original: ['Excel', 'Atendimento'], sugerido: ['Excel', 'Atendimento ao cliente'], explicacao: 'x' },
        { id: 'b', tipo: 'outro', campo: 'summary' },
        { id: 'c', tipo: 'resumo', campo: 'summary', original: 'a', sugerido: 'b', explicacao: 'y', precisa_info: { pergunta: 'Quantas pessoas?' }, bloqueada: true, motivo_bloqueio: 'inventaria um número' }
      ]
    })
    expect(s.sugestoes.map(x => x.id)).toEqual(['a', 'c'])
    expect(s.sugestoes[0]).toMatchObject({ original: 'Excel, Atendimento', sugerido: 'Excel, Atendimento ao cliente', bloqueada: false })
    expect(s.sugestoes[0].precisa_info).toBeUndefined()
    expect(s.sugestoes[1]).toMatchObject({ precisa_info: { pergunta: 'Quantas pessoas?' }, bloqueada: true, motivo_bloqueio: 'inventaria um número' })
  })

  it('toVersions aceita lista pura ou { versoes }', () => {
    const v = { id: 'v1', motivo: 'ia_sugestao', created_at: '2026-12-01T12:00:00Z' }
    expect(toVersions([v, { motivo: 'sem id' }])).toEqual([v])
    expect(toVersions({ versoes: [v] })).toEqual([v])
    expect(toVersions(null)).toEqual([])
  })
})

describe('aiResumeApi chamadas', () => {
  it('PUT consentimento envia aceito e a versão do texto', async () => {
    reply(200, { aceito: true, versao_texto: AI_CONSENT_VERSION, aceito_em: '2026-12-01T12:00:00Z' })
    const c = await aiResumeApi.setConsent(true)
    expect(calls[0].url).toMatch(/\/profiles\/me\/ai\/consentimento$/)
    expect(calls[0].init?.method).toBe('PUT')
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ aceito: true, versao_texto: AI_CONSENT_VERSION })
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer tkn')
    expect(c.aceito).toBe(true)
  })

  it('decisão editar envia o texto; aceitar não', async () => {
    reply(200, { perfil: null, versao_id: 'v9', embedding_atualizado: true })
    const r = await aiResumeApi.decide('sug 1', 'editar', 'meu texto')
    expect(calls[0].url).toMatch(/\/profiles\/me\/ai\/sugestoes\/sug%201\/decisao$/)
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ decisao: 'editar', texto: 'meu texto' })
    expect(r).toEqual({ perfil: null, versao_id: 'v9', embedding_atualizado: true })
    await aiResumeApi.decide('x', 'aceitar')
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ decisao: 'aceitar' })
  })

  it('gerar sem tipos manda corpo vazio; com tipos manda a lista', async () => {
    reply(201, { sessao_id: 's', sugestoes: [] })
    await aiResumeApi.generate()
    await aiResumeApi.generate(['resumo'])
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({})
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ tipos: ['resumo'] })
  })

  it('gerar para uma vaga manda vaga_id; 404 job_not_found tem mensagem própria (CS-0968)', async () => {
    reply(201, { sessao_id: 's', sugestoes: [] })
    await aiResumeApi.generate(undefined, 'vaga-1')
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ vaga_id: 'vaga-1' })
    reply(404, { error: 'job_not_found' })
    const err = await aiResumeApi.generate(undefined, 'x').catch(e => e)
    expect(err.status).toBe(404)
    expect(err.message).toContain('Não encontramos esta vaga')
  })

  it('jobTitle lê o título da vaga e devolve vazio quando falha', async () => {
    reply(200, { job: { title: 'Comprador(a)' }, owned: false })
    expect(await aiResumeApi.jobTitle('j1')).toBe('Comprador(a)')
    expect(calls[0].url).toMatch(/\/jobs\/j1$/)
    reply(404, { error: 'job not found' })
    expect(await aiResumeApi.jobTitle('j2')).toBe('')
  })

  it.each([
    [403, { error: 'consent_required' }, 'consent_required'],
    [503, { error: 'ai_unavailable' }, 'ai_unavailable'],
    [409, { error: 'suggestion already decided' }, 'already_decided'],
    [500, { error: 'boom' }, 'other']
  ])('HTTP %i vira erro do tipo certo', async (status, body, kind) => {
    reply(status, body)
    const err = await aiResumeApi.generate().catch(e => e)
    expect(err).toBeInstanceOf(AiResumeError)
    expect(err.kind).toBe(kind)
    expect(err.status).toBe(status)
    expect(err.message).not.toBe('boom')
  })

  it('sem token não chama a API', async () => {
    const fn = reply(200, {})
    localStorage.clear()
    await expect(aiResumeApi.getDiagnosis()).rejects.toThrow('Sua sessão expirou')
    expect(fn).not.toHaveBeenCalled()
  })
})
