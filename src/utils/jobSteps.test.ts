import { describe, expect, it } from 'vitest'
import { EMPTY_JOB_FORM, JOB_FIELD_ORDER, type JobFormValues } from './jobValidation'
import { firstStepError, furthestReachable, jobSteps, STEP_FIELDS, stepFromSearch, stepOfField, validateStep } from './jobSteps'

const valid: JobFormValues = {
  ...EMPTY_JOB_FORM,
  title: 'Recepcionista',
  modality: 'presencial',
  description: 'Atender pacientes na recepção e organizar a agenda da clínica.'
}

describe('jobSteps', () => {
  it('empresa só entra quando falta o cadastro', () => {
    expect(jobSteps(false).map(s => s.key)).toEqual(['vaga', 'requisitos', 'condicoes', 'revisao'])
    expect(jobSteps(true).map(s => s.key)).toEqual(['empresa', 'vaga', 'requisitos', 'condicoes', 'revisao'])
  })
  it('cada campo do formulário pertence a exatamente uma etapa', () => {
    const all = Object.values(STEP_FIELDS).flat()
    expect([...all].sort()).toEqual([...JOB_FIELD_ORDER].sort())
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('validateStep', () => {
  it('valida só os campos da etapa', () => {
    expect(Object.keys(validateStep('vaga', EMPTY_JOB_FORM)).sort()).toEqual(['description', 'title'])
    expect(validateStep('requisitos', EMPTY_JOB_FORM)).toEqual({})
    expect(Object.keys(validateStep('condicoes', EMPTY_JOB_FORM))).toEqual(['modality'])
  })
  it('salário máximo menor que o mínimo fica nas condições', () => {
    const e = validateStep('condicoes', { ...valid, salaryMin: '3.000,00', salaryMax: '2.000,00' })
    expect(e.salary_max).toMatch(/maior ou igual/)
  })
})

describe('stepOfField / firstStepError', () => {
  it('leva o erro do servidor para a etapa certa', () => {
    expect(stepOfField('title')).toBe('vaga')
    expect(stepOfField('skills')).toBe('requisitos')
    expect(stepOfField('salary_max')).toBe('condicoes')
    expect(stepOfField('status')).toBe('revisao')
  })
  it('primeiro erro na ordem das etapas', () => {
    expect(firstStepError({ modality: 'x', description: 'y' })).toBe('description')
    expect(firstStepError({})).toBeNull()
  })
})

describe('furthestReachable', () => {
  const steps = jobSteps(false)
  it('para na primeira etapa incompleta', () => {
    expect(furthestReachable(steps, EMPTY_JOB_FORM, true)).toBe(0)
    expect(furthestReachable(steps, { ...valid, modality: '' }, true)).toBe(2)
    expect(furthestReachable(steps, valid, true)).toBe(3)
  })
  it('sem empresa salva não passa da etapa empresa', () => {
    expect(furthestReachable(jobSteps(true), valid, false)).toBe(0)
    expect(furthestReachable(jobSteps(true), valid, true)).toBe(4)
  })
})

describe('stepFromSearch', () => {
  it('lê ?etapa=N (1 a N)', () => {
    expect(stepFromSearch('?etapa=2', 4)).toBe(1)
    expect(stepFromSearch('?etapa=5', 4)).toBeNull()
    expect(stepFromSearch('?etapa=0', 4)).toBeNull()
    expect(stepFromSearch('?etapa=abc', 4)).toBeNull()
    expect(stepFromSearch('', 4)).toBeNull()
  })
})
