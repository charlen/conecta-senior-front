import { describe, expect, it } from 'vitest'
import { APPLICATION_STATUS_TEXT, applicationJobState, appliedOn } from './applicationStatus'

describe('applicationJobState', () => {
  it('maps the three API values', () => {
    expect(applicationJobState('open')).toBe('open')
    expect(applicationJobState('paused')).toBe('paused')
    expect(applicationJobState('closed')).toBe('closed')
  })
  it('treats empty as open and tolerates the older names', () => {
    expect(applicationJobState('')).toBe('open')
    expect(applicationJobState(undefined)).toBe('open')
    expect(applicationJobState('freeze')).toBe('paused')
    expect(applicationJobState('close')).toBe('closed')
    expect(applicationJobState('OPEN ')).toBe('open')
  })
  it('has friendly labels', () => {
    expect(APPLICATION_STATUS_TEXT.paused.label).toBe('Vaga pausada')
    expect(APPLICATION_STATUS_TEXT.closed.label).toBe('Vaga encerrada')
  })
})

describe('appliedOn', () => {
  it('formats in pt-BR, São Paulo time', () => {
    expect(appliedOn('2026-11-28T12:00:00Z')).toBe('28 de novembro de 2026')
    expect(appliedOn('2026-12-01T01:00:00Z')).toBe('30 de novembro de 2026')
  })
  it('returns empty for missing or invalid dates', () => {
    expect(appliedOn('')).toBe('')
    expect(appliedOn('x')).toBe('')
  })
})
