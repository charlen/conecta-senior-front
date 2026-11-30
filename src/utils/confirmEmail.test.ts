import { describe, expect, it } from 'vitest'
import { RESEND_WAIT, emailFromUrl } from './confirmEmail'

describe('confirmEmail (CS-1083)', () => {
  it('lê o e-mail de ?email=, decodificado e sem espaços', () => {
    expect(emailFromUrl('?email=maria%40exemplo.com.br')).toBe('maria@exemplo.com.br')
    expect(emailFromUrl('?email=%20jose%40gmail.com%20')).toBe('jose@gmail.com')
  })

  it('ignora e-mail ausente ou inválido', () => {
    expect(emailFromUrl('')).toBe('')
    expect(emailFromUrl('?email=maria.silva')).toBe('')
    expect(emailFromUrl('?outro=1')).toBe('')
  })

  it('espera 60 segundos entre reenvios', () => {
    expect(RESEND_WAIT).toBe(60)
  })
})
