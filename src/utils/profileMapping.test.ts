import { describe, it, expect } from 'vitest'
import { fromWizardDraft, mergeDraft, wizardHasData } from './profileMapping'
import { emptyProfile } from '../types/candidate'
import type { Perfil } from '../types/perfil'

const draft = (patch: Partial<Perfil> = {}): Perfil => ({
  dadosBasicos: { nomeCompleto: '', cidade: '', estado: '', telefone: '' },
  experiencias: [],
  formacao: [],
  habilidades: [],
  preferencias: {},
  ...patch
})

describe('fromWizardDraft', () => {
  it('leva nome, contato, profissão e preferências para o perfil canônico', () => {
    const p = fromWizardDraft(draft({
      dadosBasicos: { nomeCompleto: ' João Batista Pereira ', cidade: 'Campinas', estado: 'sp', telefone: '(19) 99876-5432' },
      profissao: 'Eletricista',
      sobreMim: 'Gosto de ensinar.',
      habilidades: ['Atendimento'],
      preferencias: { modalidade: 'presencial', tipoVaga: 'clt', disponibilidade: 'manhãs', localidade: ' Campinas - SP ' }
    }))
    expect(p).toMatchObject({
      full_name: 'João Batista Pereira',
      phone: '(19) 99876-5432',
      city: 'Campinas',
      state: 'SP',
      headline: 'Eletricista',
      summary: 'Gosto de ensinar.',
      skills: ['Atendimento'],
      preferences: { modality: 'presencial', job_type: 'clt', availability: 'manhãs', locations: ['Campinas - SP'] }
    })
  })

  it('usa o cargo mais recente quando a profissão não foi informada', () => {
    const p = fromWizardDraft(draft({ experiencias: [{ cargo: 'Contadora', empresa: 'X', inicio: '' }] }))
    expect(p.headline).toBe('Contadora')
  })

  it('só marca a experiência como atual quando a pessoa disse que trabalha lá', () => {
    const p = fromWizardDraft(draft({
      experiencias: [
        { cargo: 'Eletricista', empresa: 'A', inicio: '1990', fim: '2020' },
        { cargo: 'Auxiliar', empresa: 'B', inicio: '' },
        { cargo: 'Zelador', empresa: 'C', inicio: '2021', fim: '2022', atual: true }
      ]
    }))
    expect(p.experiences.map(e => [e.start, e.end, e.current])).toEqual([
      ['1990', '2020', false],
      ['', '', false],
      ['2021', '', true]
    ])
  })

  it('ignora cartões de experiência e formação deixados em branco', () => {
    const p = fromWizardDraft(draft({
      experiencias: [{ cargo: '', empresa: '', inicio: '' }, { cargo: 'Cozinheira', empresa: '', inicio: '' }],
      formacao: [{ curso: '', instituicao: '' }, { curso: 'Técnico', instituicao: 'SENAI' }]
    }))
    expect(p.experiences.map(e => e.role)).toEqual(['Cozinheira'])
    expect(p.education.map(e => e.course)).toEqual(['Técnico'])
  })

  it('aproveita o texto livre de rascunhos antigos em "Tipo de vaga"', () => {
    expect(fromWizardDraft(draft({ preferencias: { tipoVaga: 'CLT' } })).preferences).toMatchObject({ job_type: 'clt', modality: '' })
    expect(fromWizardDraft(draft({ preferencias: { tipoVaga: 'Temporário' } })).preferences.job_type).toBe('temporario')
    expect(fromWizardDraft(draft({ preferencias: { tipoVaga: 'Remoto' } })).preferences).toMatchObject({ job_type: '', modality: 'remoto' })
    expect(fromWizardDraft(draft({ preferencias: { tipoVaga: 'qualquer coisa' } })).preferences).toMatchObject({ job_type: '', modality: '' })
  })
})

describe('wizardHasData', () => {
  it('considera o nome e ignora cartões vazios', () => {
    expect(wizardHasData(draft())).toBe(false)
    expect(wizardHasData(draft({ experiencias: [{ cargo: '', empresa: '', inicio: '' }] }))).toBe(false)
    expect(wizardHasData(draft({ dadosBasicos: { nomeCompleto: 'Ana', cidade: '', estado: '', telefone: '' } }))).toBe(true)
  })
})

describe('mergeDraft', () => {
  it('preenche o tipo de contratação vazio e mantém o já salvo', () => {
    const saved = emptyProfile()
    const fromDraft = { ...emptyProfile(), preferences: { ...emptyProfile().preferences, job_type: 'clt' as const } }
    expect(mergeDraft(saved, fromDraft).preferences.job_type).toBe('clt')
    const savedPj = { ...saved, preferences: { ...saved.preferences, job_type: 'pj' as const } }
    expect(mergeDraft(savedPj, fromDraft).preferences.job_type).toBe('pj')
  })
})
