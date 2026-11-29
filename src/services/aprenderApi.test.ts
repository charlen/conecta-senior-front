import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aprenderApi, dataBR, duracaoTexto, toAprender } from './aprenderApi'

beforeEach(() => localStorage.setItem('token', 'tkn'))
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('toAprender', () => {
  it('preenche padrões e descarta cursos sem https ou sem título', () => {
    const a = toAprender({
      lacunas: [
        { habilidade: 'Excel', vagas: [{ id: 'j1', titulo: 'Auxiliar' }, { titulo: 'sem id' }], cursos: [
          { id: 'c1', titulo: 'Excel na Prática', url: 'https://www.ev.org.br/cursos/excel-na-pratica', duracao_horas: 16, fonte_nome: 'FB', certificado: true },
          { id: 'c2', titulo: 'Inseguro', url: 'http://exemplo.com' },
          { id: 'c3', url: 'https://x' }
        ] },
        { habilidade: '', cursos: [] },
        { habilidade: 'Digitação', aparece_como: 'Datilografia' }
      ],
      fontes: [{ id: 'evg', nome: 'EVG', url: 'https://www.escolavirtual.gov.br/cursos' }, { id: 'x', nome: 'X', url: 'javascript:alert(1)' }],
      verificado_em: '2026-11-29'
    })
    expect(a.lacunas).toHaveLength(2)
    expect(a.lacunas[0].vagas).toEqual([{ id: 'j1', titulo: 'Auxiliar' }])
    expect(a.lacunas[0].cursos.map(c => c.id)).toEqual(['c1'])
    expect(a.lacunas[0].cursos[0]).toMatchObject({ duracao_horas: 16, certificado: true, nivel: '' })
    expect(a.lacunas[1]).toEqual({ habilidade: 'Digitação', vagas: [], aparece_como: 'Datilografia', cursos: [] })
    expect(a.fontes.map(f => f.id)).toEqual(['evg'])
    expect(a.para_comecar).toEqual([])
    expect(toAprender(null)).toEqual({ lacunas: [], para_comecar: [], fontes: [], catalogo_versao: '', verificado_em: '' })
  })

  it('textos de duração e data', () => {
    expect(duracaoTexto(1)).toBe('1 hora')
    expect(duracaoTexto(16)).toBe('16 horas')
    expect(duracaoTexto(0)).toBe('Carga horária no site do curso')
    expect(dataBR('2026-11-29')).toBe('29/11/2026')
    expect(dataBR('ontem')).toBe('')
  })
})

describe('aprenderApi.get', () => {
  it('envia o token e mapeia a resposta', async () => {
    const fn = vi.fn(async () => new Response(JSON.stringify({ lacunas: [], para_comecar: [], fontes: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fn)
    const a = await aprenderApi.get()
    expect(a.lacunas).toEqual([])
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/profiles\/me\/aprender$/)
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tkn')
  })

  it('erro vira mensagem simples', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'internal error' }), { status: 500 })))
    await expect(aprenderApi.get()).rejects.toThrow('Não conseguimos buscar os cursos agora. Tente novamente em instantes.')
  })
})
