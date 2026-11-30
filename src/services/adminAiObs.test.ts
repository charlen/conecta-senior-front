import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAiUsage, toAiConfigItem, toAiUsageReport, toBreakerEvents } from './adminApi'
import { fmtCost, fmtMs } from '../components/organisms/AiUsagePanel'
import { noticeText } from '../components/organisms/AiBreakerTimeline'

describe('admin: uso da IA e linha do tempo (CS-1012/1013)', () => {
  beforeEach(() => localStorage.setItem('token', 'x.e30.sig'))
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('lê o relatório de uso com defaults e custo nulo sem preço', () => {
    const r = toAiUsageReport({
      de: '2026-11-24',
      ate: '2026-11-30',
      agrupar: 'operacao',
      totais: { chave: 'total', chamadas: 10, erros: 1, timeouts: 1, taxa_erro: 0.2, p50_ms: 850, p95_ms: null, custo_estimado: null },
      grupos: [{ chave: 'carta', chamadas: 3 }],
      preco: { entrada_por_milhao: 0, saida_por_milhao: 0, configurado: false }
    })
    expect(r.agrupar).toBe('operacao')
    expect(r.totais).toMatchObject({ chamadas: 10, p50_ms: 850, p95_ms: null, custo_estimado: null, tokens_entrada: 0 })
    expect(r.grupos[0]).toMatchObject({ chave: 'carta', chamadas: 3, erros: 0, p50_ms: null })
    expect(r.preco).toEqual({ entrada_por_milhao: 0, saida_por_milhao: 0, moeda: 'US$', configurado: false })
    expect(toAiUsageReport(null)).toMatchObject({ agrupar: 'provedor', grupos: [] })
  })

  it('monta a URL com período e agrupamento', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ totais: {}, grupos: [] }), { status: 200 }))
    await getAiUsage({ de: '2026-11-24', ate: '2026-11-30', agrupar: 'dia' })
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/admin\/ai\/usage\?de=2026-11-24&ate=2026-11-30&agrupar=dia$/)
  })

  it('lê os eventos do breaker e deduz o tipo pelo estado de destino', () => {
    const e = toBreakerEvents({
      itens: [
        { id: 2, em: '2026-11-30T10:00:00Z', tipo: 'voltou', de: 'DUAL', para: 'CLOSED', motivo: 'ok', aviso: 'email' },
        { id: 1, em: '2026-11-30T09:00:00Z', de: 'CLOSED', para: 'OPEN', manual: true, por: 'beth@x' }
      ],
      alertas: { email_ligado: true, destinatarios: 2 }
    })
    expect(e.itens[1]).toMatchObject({ tipo: 'abriu', manual: true, por: 'beth@x', aviso: '' })
    expect(e.alertas).toMatchObject({ email_ligado: true, destinatarios: 2, webhook_configurado: false, intervalo_minutos: 15 })
  })

  it('formata tempos, custo e aviso em pt-BR', () => {
    expect(fmtMs(null)).toBe('—')
    expect(fmtMs(850)).toBe('850 ms')
    expect(fmtMs(3100)).toBe('3,1 s')
    expect(fmtCost(null)).toBe('—')
    expect(fmtCost(12.5)).toBe('US$ 12,50')
    expect(fmtCost(0.0042)).toBe('US$ 0,0042')
    expect(noticeText('antispam')).toContain('15 minutos')
    expect(noticeText('email+webhook')).toBe('Aviso enviado por e-mail e pelo webhook.')
  })

  it('chaves de preço e alerta vão para o grupo "custo_alertas"', () => {
    expect(toAiConfigItem({ chave: 'AI_FALLBACK_PRICE_INPUT_PER_MTOK', tipo: 'decimal' }).grupo).toBe('custo_alertas')
    expect(toAiConfigItem({ chave: 'AI_ALERT_EMAIL_ENABLED', grupo: 'custo_alertas', tipo: 'inteiro' }).grupo).toBe('custo_alertas')
    expect(toAiConfigItem({ chave: 'AI_TIMEOUT_SECONDS' }).grupo).toBe('ia')
  })
})
