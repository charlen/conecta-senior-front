import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runAiAction, setAiConfig, toAiConfigItem, toAiStatus, toInterviewDetail, toInterviewPage, toQuestionStats } from './adminApi'
import { validateConfigValue } from '../components/organisms/AiConfigPanel'

describe('admin: IA sem deploy (CS-1007/1008/1009)', () => {
  beforeEach(() => localStorage.setItem('token', 'x.e30.sig'))
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('segredo nunca sai em texto claro, mesmo se a API mandar', () => {
    const it = toAiConfigItem({ chave: 'AI_FALLBACK_API_KEY', tipo: 'segredo', segredo: true, valor: 'sk-vazou', valor_ambiente: 'sk-vazou', configurado: true, editavel: true })
    expect(it).toMatchObject({ valor: '********', valor_ambiente: '', editavel: false, configurado: true })
    expect(JSON.stringify(it)).not.toContain('sk-vazou')
    expect(toAiConfigItem({ chave: 'AI_FALLBACK_API_KEY', tipo: 'segredo', valor: '' })).toMatchObject({ valor: '', configurado: false })
  })

  it('lê latência, modo forçado e última ação do status', () => {
    const s = toAiStatus({
      breaker: { estado: 'OPEN', forcado: 'externo', ultima_acao_manual: { acao: 'forcar_externo', por: 'a@b', em: '2026-12-01T12:00:00Z' }, latencia: { ollama: { ultima_ms: 900, media_ms: 700, amostras: 3 } } },
      provedor_atual: 'externo',
      externo_configurado: true
    })
    expect(s.breaker.forcado).toBe('externo')
    expect(s.breaker.ultima_acao_manual?.por).toBe('a@b')
    expect(s.breaker.latencia.ollama).toMatchObject({ ultima_ms: 900, media_ms: 700, amostras: 3 })
    expect(s.externo_configurado).toBe(true)
    expect(toAiStatus({}).breaker).toMatchObject({ forcado: '', latencia: {} })
  })

  it('valida antes de enviar (mesmas regras do backend)', () => {
    const num = toAiConfigItem({ chave: 'AI_TIMEOUT_SECONDS', tipo: 'inteiro', minimo: 1, maximo: 300 })
    expect(validateConfigValue(num, '')).toMatch(/Preencha/)
    expect(validateConfigValue(num, '2,5')).toMatch(/inteiro/)
    expect(validateConfigValue(num, '999')).toBe('Use um valor entre 1 e 300.')
    expect(validateConfigValue(num, '45')).toBe('')
    const rate = toAiConfigItem({ chave: 'AI_BREAKER_FAILURE_RATE', tipo: 'decimal', minimo: 0.05, maximo: 1 })
    expect(validateConfigValue(rate, '0,5')).toBe('')
    expect(validateConfigValue(rate, '1,5')).toBe('Use um valor entre 0,05 e 1.')
    const url = toAiConfigItem({ chave: 'AI_PRIMARY_BASE_URL', tipo: 'url' })
    expect(validateConfigValue(url, 'ollama:11434')).toMatch(/http/)
    expect(validateConfigValue(url, 'http://ollama:11434')).toBe('')
    const model = toAiConfigItem({ chave: 'AI_PRIMARY_MODEL', tipo: 'texto' })
    expect(validateConfigValue(model, 'llama 3')).toMatch(/sem espaços/)
  })

  it('PUT da configuração e ação com confirmação', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ chave: 'AI_TIMEOUT_SECONDS', valor: '60', origem: 'banco' }), { status: 200 }))
    const it = await setAiConfig('AI_TIMEOUT_SECONDS', '60')
    expect(it.origem).toBe('banco')
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/admin\/ai\/config\/AI_TIMEOUT_SECONDS$/)
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body))).toEqual({ valor: '60' })

    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ error: 'fallback_not_configured' }), { status: 409 }))
    await expect(runAiAction('forcar_externo')).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/provedor externo/) })
    expect(JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body))).toEqual({ acao: 'forcar_externo', confirmar: true })
  })
})

describe('admin: entrevistas realizadas (CS-1055)', () => {
  it('lista só com nome e id do perfil', () => {
    const p = toInterviewPage({ itens: [{ id: 3, candidato: { nome: '', perfil_id: 'p1', email: 'x@y' }, terminou: true, respostas: 4 }], total: 41 })
    expect(p.itens[0].candidato).toEqual({ nome: 'Sem nome no perfil', perfil_id: 'p1' })
    expect(p).toMatchObject({ total: 41, pagina: 1, por_pagina: 20 })
  })

  it('detalhe com falas, avaliações e sugestões', () => {
    const d = toInterviewDetail({
      id: 1,
      perguntas_roteiro: [{ id: 'q1', resultado: 'xyz', falas: [{ tipo: 'followup', transcricao: 'Dez anos', suficiente: true }] }],
      sugestoes_geradas: [{ id: 's1', campo: 'summary', sugerido: 'Vendedora há 10 anos' }]
    })
    expect(d.perguntas_roteiro[0].resultado).toBe('nao_chegou')
    expect(d.perguntas_roteiro[0].falas[0]).toMatchObject({ tipo: 'followup', transcricao: 'Dez anos', suficiente: true })
    expect(d.sugestoes_geradas[0].sugerido).toBe('Vendedora há 10 anos')
  })

  it('agregado por pergunta', () => {
    const s = toQuestionStats({ sessoes_consideradas: 5, perguntas: [{ id: 'q1', media_aprofundamentos: 1.4, taxa_pulo: 0.2, atencao: true }] })
    expect(s.perguntas[0]).toMatchObject({ id: 'q1', media_aprofundamentos: 1.4, atencao: true, sessoes: 0 })
  })
})
