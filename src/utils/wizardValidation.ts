import type { Perfil } from '../types/perfil'
import { isBlankExperience } from './profileMapping'
import { phoneDigits } from './contact'

export type WizardError = { field: string; message: string }

/** Same rule as backend candidate.Invalid(): DDD + number, 10 to 13 digits. */
export function isValidPhone(phone: string): boolean {
  const n = phoneDigits(phone).length
  return n >= 10 && n <= 13
}

/** Field id of the "Cargo ou função" input of experience `i` in the wizard. */
export const experienceRoleField = (i: number) => `exp-${i}-role`

/**
 * Gentle validation for the manual onboarding: only what is essential (the name)
 * and values the backend would refuse. Optional or still-empty fields never block,
 * because the profile can be completed later in the review.
 */
export function validateWizardStep(step: number, perfil: Perfil): WizardError | null {
  switch (step) {
    case 1:
      if (!perfil.dadosBasicos.nomeCompleto?.trim()) {
        return { field: 'nome', message: 'Escreva seu nome completo para continuar.' }
      }
      return null
    case 2: {
      const phone = perfil.dadosBasicos.telefone?.trim() ?? ''
      if (phone && !isValidPhone(phone)) {
        return { field: 'telefone', message: 'Confira o telefone: use DDD + número, por exemplo (11) 98765-4321.' }
      }
      return null
    }
    case 3: {
      const i = perfil.experiencias.findIndex(e => !isBlankExperience(e) && !e.cargo?.trim())
      if (i >= 0) return { field: experienceRoleField(i), message: 'Informe o cargo ou função desta experiência.' }
      return null
    }
    default:
      return null
  }
}
