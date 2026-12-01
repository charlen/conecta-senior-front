import { describe, expect, it } from 'vitest'
import { matchBand, matchLabel, matchTone } from './matchLabel'

describe('matchLabel', () => {
  it('troca o percentual por uma frase, por faixa', () => {
    expect(matchLabel(0)).toBe('Similar ao seu perfil')
    expect(matchLabel(49)).toBe('Similar ao seu perfil')
    expect(matchLabel(50)).toBe('Combina muito com você')
    expect(matchLabel(74)).toBe('Combina muito com você')
    expect(matchLabel(75)).toBe('Vaga perfeita para o seu perfil')
    expect(matchLabel(100)).toBe('Vaga perfeita para o seu perfil')
  })
  it('limites com casas decimais', () => {
    expect(matchBand(49.9)).toBe('similar')
    expect(matchBand(74.9)).toBe('combina')
  })
  it('cor acompanha a faixa', () => {
    expect(matchTone(80)).toContain('emerald')
    expect(matchTone(60)).toContain('blue')
    expect(matchTone(10)).toContain('slate')
  })
})
