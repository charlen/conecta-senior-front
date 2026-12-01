import { describe, expect, it } from 'vitest'
import { slugify, uniqueSlugs } from './slug'

describe('slugify', () => {
  it('removes accents and punctuation', () => {
    expect(slugify('Uso de inteligência artificial')).toBe('uso-de-inteligencia-artificial')
    expect(slugify('Lei aplicável e contato')).toBe('lei-aplicavel-e-contato')
    expect(slugify('  E-mails que enviamos!  ')).toBe('e-mails-que-enviamos')
  })

  it('keeps slugs unique within a list', () => {
    expect(uniqueSlugs(['Privacidade', 'Privacidade', '!!!'])).toEqual(['privacidade', 'privacidade-2', 'secao'])
  })
})
