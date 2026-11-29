import { afterEach, describe, expect, it, vi } from 'vitest'
import { REVIEW_MODE_KEY, loadReviewMode, nextOpenIndex, reviewSummaryText, saveReviewMode } from './suggestionReview'

describe('suggestionReview', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('próxima em aberto depois da atual, voltando ao começo', () => {
    expect(nextOpenIndex([true, false, true], -1)).toBe(0)
    expect(nextOpenIndex([true, false, true], 0)).toBe(2)
    expect(nextOpenIndex([true, false, false], 2)).toBe(0)
    expect(nextOpenIndex([false, false], 0)).toBe(-1)
    expect(nextOpenIndex([], -1)).toBe(-1)
  })

  it('resumo em palavras simples, com singular e plural', () => {
    expect(reviewSummaryText({ aceita: 3, editada: 1, recusada: 2, ja_decidida: 0 })).toBe('Você revisou 6 sugestões: 3 aceitas, 1 editada, 2 recusadas.')
    expect(reviewSummaryText({ aceita: 1, editada: 0, recusada: 0, ja_decidida: 0 })).toBe('Você revisou 1 sugestão: 1 aceita.')
    expect(reviewSummaryText({ aceita: 0, editada: 2, recusada: 1, ja_decidida: 1 })).toBe('Você revisou 4 sugestões: 2 editadas, 1 recusada, 1 já revisada antes.')
    expect(reviewSummaryText({ aceita: 0, editada: 0, recusada: 0, ja_decidida: 0 })).toBe('Você ainda não revisou nenhuma sugestão.')
  })

  it('modo lembrado no localStorage; "uma de cada vez" por padrão e se o armazenamento falhar', () => {
    const store: Record<string, string> = {}
    vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v) })
    expect(loadReviewMode()).toBe('uma')
    saveReviewMode('todas')
    expect(store[REVIEW_MODE_KEY]).toBe('todas')
    expect(loadReviewMode()).toBe('todas')

    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } })
    expect(loadReviewMode()).toBe('uma')
    expect(() => saveReviewMode('todas')).not.toThrow()
  })
})
