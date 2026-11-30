import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthApiError, authApi } from './authApi'

afterEach(() => vi.unstubAllGlobals())

function reply(status: number, body: unknown) {
  const fn = vi.fn(async (...args: [string, RequestInit?]) => {
    expect(args[0]).toContain('http')
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('authApi.resendConfirmation (CS-1083)', () => {
  it('manda POST /users/resend-confirmation com o e-mail', async () => {
    const fn = reply(200, { message: 'confirmation code resent' })
    await expect(authApi.resendConfirmation('maria@exemplo.com.br')).resolves.toEqual({ message: 'confirmation code resent' })
    const [url, init] = fn.mock.calls[0]
    expect(url).toMatch(/\/users\/resend-confirmation$/)
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'maria@exemplo.com.br' })
  })

  it('404 vira mensagem simples em pt-BR', async () => {
    reply(404, { error: 'user not found' })
    const err = await authApi.resendConfirmation('ninguem@exemplo.com').catch(e => e)
    expect(err).toBeInstanceOf(AuthApiError)
    expect(err).toMatchObject({ status: 404, code: 'user not found', message: 'Não encontramos uma conta com este e-mail. Confira se digitou certo.' })
  })

  it('erro do servidor pede para tentar de novo', async () => {
    reply(500, { error: 'db error' })
    await expect(authApi.resendConfirmation('maria@exemplo.com.br')).rejects.toThrow('Não conseguimos reenviar o e-mail agora. Tente de novo em instantes.')
  })
})
