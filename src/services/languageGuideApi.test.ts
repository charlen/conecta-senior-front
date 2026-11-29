import { afterEach, describe, expect, it, vi } from 'vitest'
import { applySwap, languageGuideApi, toGuide, toLint } from './languageGuideApi'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

function reply(status: number, body: unknown) {
  const fn = vi.fn(async (...args: [string, RequestInit?]) => {
    expect(args[0]).toContain('http')
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('languageGuideApi (CS-0969)', () => {
  it('toGuide completa campos e descarta termos sem exemplo', () => {
    const g = toGuide({ versao: 'guia-linguagem-v1', termos: [
      { id: 'jovem', termo: 'jovem', publico: 'empresa', nivel: 'evitar', por_que: 'p', em_vez_de: 'e', prefira: 'f', alternativas: ['a', 1, ''] },
      { id: 'x', termo: 'x', publico: 'outro', nivel: 'atencao', por_que: 'p', em_vez_de: 'e', prefira: 'f', troca: 't' },
      { id: 'sem-exemplo', termo: 'y' }
    ] })
    expect(g.versao).toBe('guia-linguagem-v1')
    expect(g.termos).toHaveLength(2)
    expect(g.termos[0].alternativas).toEqual(['a'])
    expect(g.termos[1]).toMatchObject({ publico: 'ambos', nivel: 'atencao', troca: 't' })
    expect(toGuide(null).termos).toEqual([])
  })

  it('toLint ignora achados sem trecho', () => {
    const r = toLint({ versao: 'v', achados: [{ campo: 'title', termo_id: 'jovem', trecho: 'jovem', por_que: 'p' }, { termo_id: 'x' }] })
    expect(r.achados).toEqual([{ campo: 'title', termo_id: 'jovem', termo: '', nivel: 'evitar', trecho: 'jovem', por_que: 'p', alternativas: [] }])
  })

  it('lint manda os campos com o token e publico empresa', async () => {
    localStorage.setItem('token', 'tkn')
    const fn = reply(200, { versao: 'v', achados: [] })
    await languageGuideApi.lint({ title: 'Vendedor jovem' })
    const [url, init] = fn.mock.calls[0]
    expect(url).toMatch(/\/jobs\/lint-linguagem$/)
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer tkn')
    expect(JSON.parse(String(init?.body))).toEqual({ campos: { title: 'Vendedor jovem' }, publico: 'empresa' })
    reply(500, {})
    await expect(languageGuideApi.lint({ title: 'x' })).rejects.toThrow()
  })

  it('getGuide é público e filtra por público', async () => {
    const fn = reply(200, { versao: 'v', termos: [] })
    await languageGuideApi.getGuide('candidato')
    expect(fn.mock.calls[0][0]).toMatch(/\/guia-linguagem\?publico=candidato$/)
    reply(503, {})
    await expect(languageGuideApi.getGuide()).rejects.toThrow('Não conseguimos carregar o guia')
  })

  it('applySwap troca a primeira ocorrência mantendo a maiúscula', () => {
    expect(applySwap('Buscamos nativo digital.', 'nativo digital', 'pessoa com familiaridade com ferramentas digitais')).toBe('Buscamos pessoa com familiaridade com ferramentas digitais.')
    expect(applySwap('Equipe jovem e unida', 'Equipe jovem', 'equipe colaborativa')).toBe('Equipe colaborativa e unida')
    expect(applySwap('nada aqui', 'jovem', 'x')).toBe('nada aqui')
  })
})
