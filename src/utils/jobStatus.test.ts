import { describe, it, expect } from 'vitest'
import { canChangeStatus, statusActions } from './jobStatus'
import { toJobStatus } from './jobLabels'

describe('status da vaga', () => {
  it('ações por status', () => {
    expect(statusActions('open').map(a => a.to)).toEqual(['paused', 'closed'])
    expect(statusActions('paused').map(a => a.to)).toEqual(['open', 'closed'])
    expect(statusActions('closed').map(a => a.label)).toEqual(['Reabrir'])
  })
  it('encerrada só pode ser reaberta', () => {
    expect(canChangeStatus('closed', 'paused')).toBe(false)
    expect(canChangeStatus('closed', 'open')).toBe(true)
    expect(canChangeStatus('paused', 'paused')).toBe(true)
  })
  it('valores legados e vazios', () => {
    expect(toJobStatus('freeze')).toBe('paused')
    expect(toJobStatus('close')).toBe('closed')
    expect(toJobStatus('')).toBe('open')
    expect(toJobStatus(' PAUSED ')).toBe('paused')
    expect(toJobStatus('arquivada')).toBeNull()
  })
})
