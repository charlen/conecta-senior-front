import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatPct, getEvalReport, listEvalReports, toEvalReport } from './adminEvalsApi'

describe('adminEvalsApi', () => {
  beforeEach(() => localStorage.setItem('token', 'x.e30.sig'))
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('preenche padrões do relatório', () => {
    const r = toEvalReport({ suite: 'entrevista', tipo: 'dual', criterios: [{ criterio: 'formato', media: 1 }] })
    expect(r).toMatchObject({ tipo: 'dual', nota_geral: 0, nota_geral_b: null, concordancia_veredito: null })
    expect(r.criterios[0]).toMatchObject({ criterio: 'formato', media: 1, falhas: 0, descricao: '' })
    expect(r.latencia.p95_ms).toBe(0)
  })

  it('lista e abre um relatório; traduz o 404', async () => {
    const fetch = vi
      .spyOn(window, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ relatorios: [{ arquivo: 'a', suite: 'sugestoes', nota_geral: 0.9 }] })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'relatorio_nao_encontrado' }), { status: 404 }))
    const list = await listEvalReports()
    expect(String(fetch.mock.calls[0][0])).toContain('/admin/ai/evals')
    expect(list[0]).toMatchObject({ arquivo: 'a', nota_geral: 0.9 })
    const err = await getEvalReport('x y').catch(e => e)
    expect(String(fetch.mock.calls[1][0])).toContain('/admin/ai/evals/x%20y')
    expect(err).toMatchObject({ status: 404, code: 'relatorio_nao_encontrado' })
  })

  it('formata percentual', () => {
    expect(formatPct(0.836)).toBe('84%')
    expect(formatPct(null)).toBe('—')
  })
})
