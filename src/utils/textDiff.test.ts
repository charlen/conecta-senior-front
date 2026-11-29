import { describe, expect, it } from 'vitest'
import { diffWords, splitDiff, tokenize } from './textDiff'

describe('textDiff', () => {
  it('separa palavras e espaços', () => {
    expect(tokenize('Fiz  o fechamento\nmensal')).toEqual(['Fiz', '  ', 'o', ' ', 'fechamento', '\n', 'mensal'])
    expect(tokenize('')).toEqual([])
  })

  it('pontuação é separada da palavra', () => {
    expect(tokenize('pagamento, Excel.')).toEqual(['pagamento', ',', ' ', 'Excel', '.'])
    expect(diffWords('Folha de pagamento', 'Folha de pagamento, Treinamento de equipes')).toEqual([
      { kind: 'same', text: 'Folha de pagamento' },
      { kind: 'added', text: ', Treinamento de equipes' }
    ])
  })

  it('textos iguais não têm mudança', () => {
    expect(diffWords('Contadora sênior', 'Contadora sênior')).toEqual([{ kind: 'same', text: 'Contadora sênior' }])
  })

  it('marca palavras trocadas, juntando o espaço entre palavras da mesma mudança', () => {
    expect(diffWords('Responsável pelo fechamento mensal', 'Conduzi o fechamento mensal')).toEqual([
      { kind: 'removed', text: 'Responsável pelo' },
      { kind: 'added', text: 'Conduzi o' },
      { kind: 'same', text: ' fechamento mensal' }
    ])
  })

  it('acréscimo no fim', () => {
    expect(diffWords('Excel', 'Excel avançado')).toEqual([
      { kind: 'same', text: 'Excel' },
      { kind: 'added', text: ' avançado' }
    ])
  })

  it('splitDiff: ANTES sem acréscimos e DEPOIS sem remoções, cada um reconstrói o seu texto', () => {
    const before = 'Treinamento de analistas novos'
    const after = 'Treinei 12 analistas novos'
    const parts = splitDiff(before, after)
    expect(parts.before.map(p => p.text).join('')).toBe(before)
    expect(parts.after.map(p => p.text).join('')).toBe(after)
    expect(parts.before.some(p => p.kind === 'added')).toBe(false)
    expect(parts.after.some(p => p.kind === 'removed')).toBe(false)
    expect(parts.after.filter(p => p.kind === 'added').map(p => p.text.trim())).toEqual(['Treinei 12'])
  })

  it('original vazio: tudo é acréscimo', () => {
    expect(splitDiff('', 'Planilhas eletrônicas')).toEqual({ before: [], after: [{ kind: 'added', text: 'Planilhas eletrônicas' }] })
  })

  it('textos muito longos não travam: troca inteira', () => {
    const long = Array.from({ length: 2000 }, (_, i) => `p${i}`).join(' ')
    expect(diffWords(long, 'curto')).toEqual([
      { kind: 'removed', text: long },
      { kind: 'added', text: 'curto' }
    ])
  })
})
