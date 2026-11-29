import { describe, expect, it, vi } from 'vitest'
import { installSessionExpiryHandler, keepPageOnSessionExpiry } from './session'

describe('installSessionExpiryHandler', () => {
  it('401 do middleware encerra a sessão, menos nas chamadas marcadas para ficar na tela (CS-1029)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'invalid token' }), { status: 401 })))
    const onExpired = vi.fn()
    installSessionExpiryHandler('http://api', onExpired)
    const auth = { headers: { Authorization: 'Bearer x' } }

    await window.fetch('http://api/voice/talk', keepPageOnSessionExpiry({ ...auth }))
    expect(onExpired).not.toHaveBeenCalled()

    await window.fetch('http://api/profiles/me', { ...auth })
    expect(onExpired).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})
