import type { Experiencia, Formacao, Perfil } from '../types/perfil'
import type { CandidateProfile, Modality } from '../types/candidate'
import { emptyProfile } from '../types/candidate'
import { toJobType } from './jobLabels'

function toModality(value?: string): Modality {
  const v = (value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (v.includes('remot')) return 'remoto'
  if (v.includes('hibrid')) return 'hibrido'
  if (v.includes('presencial')) return 'presencial'
  return ''
}

const filled = (v?: string) => Boolean(v && v.trim())

/** A card the person added in the wizard but left untouched. */
export function isBlankExperience(e: Experiencia): boolean {
  return !filled(e.cargo) && !filled(e.empresa) && !filled(e.inicio) && !filled(e.fim) && !filled(e.descricao) && !e.atual
}

export function isBlankEducation(f: Formacao): boolean {
  return !filled(f.curso) && !filled(f.instituicao) && !filled(f.anoConclusao)
}

/** Maps the manual wizard draft (localStorage) into the canonical profile. */
export function fromWizardDraft(perfil: Perfil): CandidateProfile {
  const base = emptyProfile()
  const experiencias = perfil.experiencias.filter(e => !isBlankExperience(e))
  const prefs = perfil.preferencias ?? {}
  return {
    ...base,
    full_name: (perfil.dadosBasicos.nomeCompleto ?? '').trim(),
    phone: perfil.dadosBasicos.telefone ?? '',
    city: perfil.dadosBasicos.cidade ?? '',
    state: (perfil.dadosBasicos.estado ?? '').trim().toUpperCase(),
    birth_year: perfil.dadosBasicos.anoNascimento,
    headline: (perfil.profissao ?? '').trim() || (experiencias[0]?.cargo ?? '').trim(),
    summary: perfil.sobreMim ?? '',
    experiences: experiencias.map(e => ({
      role: e.cargo ?? '',
      company: e.empresa ?? '',
      start: e.inicio ?? '',
      // Current only when the person said so; no end date alone does not mean "até hoje".
      end: e.atual ? '' : (e.fim ?? ''),
      current: Boolean(e.atual),
      description: e.descricao ?? ''
    })),
    education: perfil.formacao.filter(f => !isBlankEducation(f)).map(f => ({
      course: f.curso ?? '',
      institution: f.instituicao ?? '',
      end_year: f.anoConclusao ?? ''
    })),
    skills: perfil.habilidades ?? [],
    preferences: {
      ...base.preferences,
      // Older drafts kept free text in "Tipo de vaga" ("CLT", "Remoto"): use it for whichever enum it matches.
      modality: toModality(prefs.modalidade) || toModality(prefs.tipoVaga),
      job_type: toJobType(prefs.tipoVaga),
      availability: prefs.disponibilidade ?? '',
      locations: filled(prefs.localidade) ? [prefs.localidade!.trim()] : []
    }
  }
}

/** True when the wizard draft has anything worth importing. */
export function wizardHasData(perfil: Perfil): boolean {
  return Boolean(
    perfil.dadosBasicos.nomeCompleto || perfil.dadosBasicos.telefone || perfil.dadosBasicos.cidade ||
      perfil.experiencias.some(e => !isBlankExperience(e))
  )
}

/** localStorage key for the canonical draft returned by the PDF upload. */
export const PROFILE_DRAFT_KEY = 'cs_profile_draft'

/**
 * Client mirror of backend candidate.MergeDraft: what is already saved wins;
 * empty fields and empty lists are filled from the draft.
 */
export function mergeDraft(saved: CandidateProfile, draft: CandidateProfile): CandidateProfile {
  const pick = (a: string, b: string) => (a.trim() ? a : b)
  const skills = [...saved.skills]
  for (const s of draft.skills) if (!skills.some(x => x.toLowerCase() === s.toLowerCase())) skills.push(s)
  return {
    ...saved,
    full_name: pick(saved.full_name, draft.full_name),
    phone: pick(saved.phone, draft.phone),
    city: pick(saved.city, draft.city),
    state: pick(saved.state, draft.state),
    headline: pick(saved.headline, draft.headline),
    summary: pick(saved.summary, draft.summary),
    linkedin: pick(saved.linkedin, draft.linkedin),
    birth_year: saved.birth_year ?? draft.birth_year,
    experiences: saved.experiences.length ? saved.experiences : draft.experiences,
    education: saved.education.length ? saved.education : draft.education,
    skills,
    preferences: {
      ...saved.preferences,
      modality: saved.preferences.modality || draft.preferences.modality,
      job_type: saved.preferences.job_type || draft.preferences.job_type,
      availability: pick(saved.preferences.availability, draft.preferences.availability),
      locations: saved.preferences.locations.length ? saved.preferences.locations : draft.preferences.locations
    }
  }
}
