import { describe, expect, it } from 'vitest'
import { candidateInterestLabel, companyInterestLabel, pendingInterestsText, percentTone, shortDate } from './interest'

describe('interest labels', () => {
  it('rótulos do lado da empresa', () => {
    expect(companyInterestLabel('pending')).toBe('Interesse enviado, aguardando resposta')
    expect(companyInterestLabel('accepted')).toBe('Aceitou seu interesse')
    expect(companyInterestLabel('declined')).toBe('Preferiu não seguir agora')
    expect(companyInterestLabel('', true)).toBe('Candidatou-se a uma vaga sua')
    expect(companyInterestLabel('')).toBe('')
  })
  it('rótulos do lado do candidato', () => {
    expect(candidateInterestLabel('pending')).toBe('Aguardando sua resposta')
    expect(candidateInterestLabel('accepted')).toBe('Você aceitou')
    expect(candidateInterestLabel('declined')).toBe('Você recusou')
  })
  it('plural, faixas e datas', () => {
    expect(pendingInterestsText(1)).toBe('1 empresa quer conversar com você')
    expect(pendingInterestsText(3)).toBe('3 empresas querem conversar com você')
    expect(percentTone(85).label).toBe('Muito compatível')
    expect(percentTone(60).label).toBe('Compatível')
    expect(percentTone(59).label).toBe('Pouco compatível')
    expect(shortDate('2026-11-29T12:00:00Z')).toBe('29/11/2026')
    expect(shortDate(null)).toBe('')
    expect(shortDate('x')).toBe('')
  })
})
