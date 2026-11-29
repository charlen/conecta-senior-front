import { describe, expect, it } from 'vitest'
import { normalizeCode } from './code'

describe('normalizeCode', () => {
  it('keeps digits from pasted codes with spaces, dashes or text', () => {
    expect(normalizeCode('123 456')).toBe('123456')
    expect(normalizeCode('123-456')).toBe('123456')
    expect(normalizeCode(' 12 34-56 ')).toBe('123456')
    expect(normalizeCode('Seu código é: 123456')).toBe('123456')
  })
  it('limits to the code length', () => {
    expect(normalizeCode('1234567890')).toBe('123456')
    expect(normalizeCode('12345', 4)).toBe('1234')
  })
  it('returns empty for no digits', () => {
    expect(normalizeCode('abc')).toBe('')
  })
})
