import { describe, it, expect } from 'vitest'
import { isValidPhone, validateWizardStep } from './wizardValidation'
import type { Perfil } from '../types/perfil'

const draft = (patch: Partial<Perfil> = {}): Perfil => ({
  dadosBasicos: { nomeCompleto: '', cidade: '', estado: '', telefone: '' },
  experiencias: [],
  formacao: [],
  habilidades: [],
  preferencias: {},
  ...patch
})
const basics = (patch: Partial<Perfil['dadosBasicos']>) => ({ dadosBasicos: { ...draft().dadosBasicos, ...patch } })

describe('validateWizardStep', () => {
  it('passo 1 exige o nome completo', () => {
    expect(validateWizardStep(1, draft())?.field).toBe('nome')
    expect(validateWizardStep(1, draft(basics({ nomeCompleto: '   ' })))?.field).toBe('nome')
    expect(validateWizardStep(1, draft(basics({ nomeCompleto: 'Ana Souza' })))).toBeNull()
  })

  it('passo 2 aceita telefone vazio e recusa telefone sem DDD', () => {
    expect(validateWizardStep(2, draft())).toBeNull()
    expect(validateWizardStep(2, draft(basics({ telefone: '9876-5432' })))?.field).toBe('telefone')
    expect(validateWizardStep(2, draft(basics({ telefone: '(19) 99876-5432' })))).toBeNull()
  })

  it('passo 3 só cobra o cargo de experiências começadas', () => {
    expect(validateWizardStep(3, draft())).toBeNull()
    expect(validateWizardStep(3, draft({ experiencias: [{ cargo: '', empresa: '', inicio: '' }] }))).toBeNull()
    expect(validateWizardStep(3, draft({
      experiencias: [{ cargo: 'Eletricista', empresa: '', inicio: '' }, { cargo: '', empresa: 'Shopping', inicio: '' }]
    }))?.field).toBe('exp-1-role')
  })

  it('passos opcionais nunca bloqueiam', () => {
    for (const step of [4, 5, 6, 7]) expect(validateWizardStep(step, draft())).toBeNull()
  })
})

describe('isValidPhone', () => {
  it('segue a regra do backend (10 a 13 dígitos)', () => {
    expect(isValidPhone('(11) 98765-4321')).toBe(true)
    expect(isValidPhone('+55 11 98765-4321')).toBe(true)
    expect(isValidPhone('98765-4321')).toBe(false)
  })
})
