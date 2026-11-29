import type { CandidateProfile } from '../types/candidate'
import { missingRequired, sectionOf, type SectionKey } from './profileValidation'

/** One entry of the "Neste perfil" index (and the status chip of its summary card). */
export type ProfileSectionStatus = {
  key: SectionKey
  /** Short name used in the index */
  label: string
  /** id of the <section> the index links to */
  anchor: string
  complete: boolean
  optional: boolean
}

const order: { key: SectionKey; label: string; optional: boolean }[] = [
  { key: 'personal', label: 'Contato', optional: false },
  { key: 'profession', label: 'Resumo', optional: false },
  { key: 'experiences', label: 'Experiências', optional: false },
  { key: 'education', label: 'Formação', optional: true },
  { key: 'skills', label: 'Habilidades', optional: true },
  { key: 'preferences', label: 'Preferências', optional: true }
]

export const sectionAnchor = (key: SectionKey) => `secao-${key}`

/**
 * Required sections are complete when the backend rule (missingRequired) has nothing left in them;
 * optional ones when the person filled at least something.
 */
export function profileSections(p: CandidateProfile): ProfileSectionStatus[] {
  const missing = missingRequired(p)
  const filledOptional: Partial<Record<SectionKey, boolean>> = {
    education: p.education.length > 0,
    skills: p.skills.length > 0,
    preferences: Boolean(p.preferences.modality || p.preferences.job_type || p.preferences.availability.trim())
  }
  return order.map(({ key, label, optional }) => ({
    key,
    label,
    anchor: sectionAnchor(key),
    optional,
    complete: optional ? Boolean(filledOptional[key]) : !missing.some(m => sectionOf(m.field) === key)
  }))
}

const storageKey = (scope: string, key: SectionKey) => `cs_secao_aberta:${scope}:${key}`

/** Open/closed state the person chose in this tab; null when never toggled (or storage blocked). */
export function readSectionOpen(scope: string, key: SectionKey): boolean | null {
  try {
    const raw = sessionStorage.getItem(storageKey(scope, key))
    return raw === null ? null : raw === '1'
  } catch {
    return null
  }
}

export function writeSectionOpen(scope: string, key: SectionKey, open: boolean) {
  try {
    sessionStorage.setItem(storageKey(scope, key), open ? '1' : '0')
  } catch {
    // Private mode / blocked storage: the choice just isn't remembered.
  }
}

/** Default when the person never toggled: incomplete always open; complete closed only on small screens. */
export const defaultSectionOpen = (complete: boolean, smallScreen: boolean) => !complete || !smallScreen
