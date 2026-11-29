import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatSeconds, getSuggestionMetrics, isoDaysAgo, toInterviewMetrics, toProfileStrength } from './adminMetricsApi'

describe('adminMetricsApi', () => {
  beforeEach(() => localStorage.setItem('token', 'x.e30.sig'))
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('preenche padrões do funil e da força do perfil', () => {
    const m = toInterviewMetrics({ iniciadas: 3, versoes: [{ versao: 2, perguntas: [{ ordem: 1, pergunta: 'Oi?', chegaram: 3 }] }] })
    expect(m.versoes[0].perguntas[0]).toMatchObject({ chegaram: 3, pularam: 0, tempo_medio_seg: 0, obrigatoria: false })
    expect(m.concluidas).toBe(0)
    expect(toProfileStrength(null)).toMatchObject({ com_medicao: 0, secoes: [] })
  })

  it('manda o período e traduz o 400 invalid_period', async () => {
    const fetch = vi.spyOn(window, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'invalid_period', message: 'x' }), { status: 400 }))
    const err = await getSuggestionMetrics({ de: '2026-11-10', ate: '2026-11-01' }).catch(e => e)
    expect(String(fetch.mock.calls[0][0])).toContain('/admin/metrics/suggestions?de=2026-11-10&ate=2026-11-01')
    expect(err).toMatchObject({ status: 400, code: 'invalid_period' })
    expect(err.message).toContain('início precisa vir antes do fim')
  })

  it('formata tempo e datas', () => {
    expect(formatSeconds(0)).toBe('—')
    expect(formatSeconds(45.4)).toBe('45 s')
    expect(formatSeconds(125)).toBe('2 min 5 s')
    expect(formatSeconds(120)).toBe('2 min')
    expect(isoDaysAgo(new Date(2026, 11, 1, 9), 29)).toBe('2026-11-02')
  })
})
