import { afterEach, describe, expect, it, vi } from 'vitest'
import { accountMenuItems } from './accountMenu'
import { readAdminArea } from './adminArea'

const labels = (items: { label: string }[]) => items.map(i => i.label)

describe('accountMenuItems (CS-1131)', () => {
  afterEach(() => localStorage.clear())

  it('candidato e empresa só têm "Sair"', () => {
    expect(labels(accountMenuItems({ role: 'candidate', onLogout: () => {} }))).toEqual(['Sair'])
    expect(labels(accountMenuItems({ role: 'company', onLogout: () => {} }))).toEqual(['Sair'])
  })

  it('admin: painel, troca de área e sair; dentro do painel, voltar ao início', () => {
    expect(labels(accountMenuItems({ role: 'admin', onLogout: () => {} }))).toEqual(['Painel administrativo', 'Ver como empresa', 'Sair'])
    expect(labels(accountMenuItems({ role: 'admin', inAdmin: true, onLogout: () => {} }))).toEqual(['Voltar ao início', 'Ver como empresa', 'Sair'])
  })

  it('trocar de área grava a escolha e vai para a home dela', () => {
    const go = vi.fn()
    const items = accountMenuItems({ role: 'admin', go, onLogout: () => {} })
    items.find(i => i.label === 'Ver como empresa')!.onSelect()
    expect(readAdminArea()).toBe('company')
    expect(go).toHaveBeenCalledWith('/empresa/painel')
    const again = accountMenuItems({ role: 'admin', go, onLogout: () => {} })
    expect(labels(again)).toContain('Ver como candidato')
    again.find(i => i.label === 'Ver como candidato')!.onSelect()
    expect(go).toHaveBeenLastCalledWith('/vagas')
  })

  it('"Sair" chama a confirmação', () => {
    const onLogout = vi.fn()
    accountMenuItems({ role: 'admin', onLogout }).find(i => i.label === 'Sair')!.onSelect()
    expect(onLogout).toHaveBeenCalledOnce()
  })
})
