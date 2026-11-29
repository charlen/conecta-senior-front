/** Session redirects: protected screens without a valid session go to /entrar. */

const RETURN_PARAM = 'voltar'

/** Login URL that brings the user back to `path` after signing in. */
export function loginPathFor(path: string, expired = false): string {
  const params = new URLSearchParams({ [RETURN_PARAM]: path })
  if (expired) params.set('sessao', 'expirada')
  return `/entrar?${params.toString()}`
}

/** The return path from the current URL, only if it is a same-site path. */
export function returnPathFromUrl(search: string = window.location.search): string | null {
  const value = new URLSearchParams(search).get(RETURN_PARAM)
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null
  return value
}

/** True when /entrar was opened because the previous session expired. */
export function sessionExpiredFromUrl(search: string = window.location.search): boolean {
  return new URLSearchParams(search).get('sessao') === 'expirada'
}

/** Errors the API auth middleware returns for a missing/invalid session token. */
const SESSION_ERRORS = new Set(['missing token', 'invalid token format', 'invalid token', 'invalid claims', 'invalid_token'])

/** Requests whose 401 the caller handles on its own screen (see keepPageOnSessionExpiry). */
const keepPage = new WeakSet<RequestInit>()

/**
 * Marks a request so a 401 does not end the session and leave the screen: the caller
 * shows its own "entre de novo" message and keeps what the person already did
 * (e.g. the voice transcription). Returns the same init object.
 */
export function keepPageOnSessionExpiry<T extends RequestInit>(init: T): T {
  keepPage.add(init)
  return init
}

function hasBearer(init?: RequestInit): boolean {
  const headers = new Headers(init?.headers)
  return (headers.get('Authorization') ?? '').startsWith('Bearer ')
}

/**
 * Wraps fetch once: a 401 from the API auth middleware on an authenticated
 * request ends the session and sends the user to /entrar (back here after).
 * Other 401s (wrong current password, wrong code) and requests marked with
 * keepPageOnSessionExpiry are left to the caller.
 */
export function installSessionExpiryHandler(apiUrl: string, onExpired: () => void): void {
  const w = window as Window & { __sessionExpiryInstalled?: boolean }
  if (w.__sessionExpiryInstalled) return
  w.__sessionExpiryInstalled = true
  const original = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const res = await original(input, init)
    if (res.status !== 401 || !hasBearer(init) || (init && keepPage.has(init))) return res
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (!url.startsWith(apiUrl)) return res
    try {
      const body = (await res.clone().json()) as { error?: unknown }
      if (typeof body.error === 'string' && SESSION_ERRORS.has(body.error)) onExpired()
    } catch {
      // not JSON: not the auth middleware
    }
    return res
  }
}
