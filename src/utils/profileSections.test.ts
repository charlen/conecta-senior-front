import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyProfile, type CandidateProfile } from '../types/candidate'
import { defaultSectionOpen, profileSections, readSectionOpen, writeSectionOpen } from './profileSections'

const full: CandidateProfile = {
  ...emptyProfile(),
  full_name: 'Maria Silva', phone: '(11) 98765-4321', city: 'São Paulo', state: 'SP', headline: 'Contadora',
  experiences: [{ role: 'Contadora', company: 'X', start: '1990', end: '', current: true, description: '' }],
  education: [{ course: 'Contábeis', institution: 'USP', end_year: '1985' }],
  skills: ['Excel'],
  preferences: { modality: 'hibrido', job_type: '', availability: '', locations: [] }
}

describe('profileSections', () => {
  it('lists the six sections in order with anchors', () => {
    const s = profileSections(full)
    expect(s.map(x => x.label)).toEqual(['Contato', 'Resumo', 'Experiências', 'Formação', 'Habilidades', 'Preferências'])
    expect(s.map(x => x.anchor)[0]).toBe('secao-personal')
    expect(s.every(x => x.complete)).toBe(true)
  })

  it('marks required sections from missingRequired and optional ones when empty', () => {
    const s = profileSections({ ...full, phone: '', experiences: [], skills: [], preferences: emptyProfile().preferences })
    const byKey = Object.fromEntries(s.map(x => [x.key, x]))
    expect(byKey.personal.complete).toBe(false)
    expect(byKey.profession.complete).toBe(true)
    expect(byKey.experiences.complete).toBe(false)
    expect(byKey.education.complete).toBe(true)
    expect(byKey.skills).toMatchObject({ complete: false, optional: true })
    expect(byKey.preferences.complete).toBe(false)
  })
})

describe('section open state', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  it('defaults: incomplete open; complete closed only on small screens', () => {
    expect(defaultSectionOpen(false, true)).toBe(true)
    expect(defaultSectionOpen(true, true)).toBe(false)
    expect(defaultSectionOpen(true, false)).toBe(true)
  })

  it('remembers per scope and section in sessionStorage', () => {
    expect(readSectionOpen('profile', 'skills')).toBeNull()
    writeSectionOpen('profile', 'skills', false)
    expect(readSectionOpen('profile', 'skills')).toBe(false)
    expect(readSectionOpen('onboarding', 'skills')).toBeNull()
    writeSectionOpen('profile', 'skills', true)
    expect(readSectionOpen('profile', 'skills')).toBe(true)
  })

  it('survives blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(() => writeSectionOpen('profile', 'skills', true)).not.toThrow()
    expect(readSectionOpen('profile', 'skills')).toBeNull()
  })
})
