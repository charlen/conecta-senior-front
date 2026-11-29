import { describe, expect, it } from 'vitest'
import type { Suggestion } from '../types/aiResume'
import { fieldLabel, formatDateTime, groupSuggestions, scoreLabel, sectionLabel, versionReason } from './aiResumeLabels'

const s = (id: string, tipo: Suggestion['tipo']): Suggestion => ({ id, tipo, campo: 'summary', original: '', sugerido: '', explicacao: '', bloqueada: false })

describe('aiResumeLabels', () => {
  it('nota em palavras simples', () => {
    expect(scoreLabel(20)).toBe('Precisa de atenção')
    expect(scoreLabel(40)).toBe('Bom, pode melhorar')
    expect(scoreLabel(69)).toBe('Bom, pode melhorar')
    expect(scoreLabel(70)).toBe('Muito bom')
    expect(scoreLabel(95)).toBe('Excelente')
  })

  it('agrupa sugestões na ordem fixa e omite grupos vazios', () => {
    const groups = groupSuggestions([s('1', 'habilidades'), s('2', 'resumo'), s('3', 'habilidades')])
    expect(groups.map(g => g.titulo)).toEqual(['Seu resumo', 'Habilidades'])
    expect(groups[1].sugestoes.map(x => x.id)).toEqual(['1', '3'])
  })

  it('nomes de seção e de campo', () => {
    expect(sectionLabel('experiencias')).toBe('Experiências')
    expect(sectionLabel('algo_novo')).toBe('Algo novo')
    expect(fieldLabel('summary')).toBe('Resumo')
    expect(fieldLabel('experiences[0].description', [{ role: 'Contadora sênior' }])).toBe('Experiência: Contadora sênior')
    expect(fieldLabel('experiences[3].description')).toBe('Experiência 4')
    expect(fieldLabel('')).toBe('Currículo')
  })

  it('motivo da versão e data por extenso', () => {
    expect(versionReason('ia_sugestao')).toBe('Sugestão da IA aceita')
    expect(versionReason('restauracao')).toBe('Você voltou para uma versão anterior')
    expect(versionReason('outro motivo')).toBe('outro motivo')
    expect(versionReason('')).toBe('Alteração no currículo')
    expect(formatDateTime('2026-11-20T13:30:00Z')).toBe('20 de novembro de 2026, às 10:30')
    expect(formatDateTime('não é data')).toBe('')
  })
})
