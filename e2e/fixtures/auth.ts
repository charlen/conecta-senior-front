/**
 * Ready-made sessions per role.
 *
 * The front keeps the session only in `localStorage.token` (src/contexts/AuthContext.tsx)
 * and reads `role`, `email` and `name` from the JWT payload without verifying it.
 * The fake JWT below has the same claims as the backend (sub, email, role, exp) and a
 * dummy signature; the simulated API (mockApi.ts) trusts it the same way.
 *
 * HOW TO EXTEND
 * - Logged-in test: `await loginAs(page, 'candidate')` (or 'company', or any MockUser)
 *   BEFORE the first `page.goto`. The token is injected by an init script.
 * - Logged-out test: do nothing (each test starts with empty storage).
 * - To log in through the UI instead, use the /entrar screens; mockApi issues
 *   `tokenFor(user)` on success, so the result is identical.
 */
import type { Page } from '@playwright/test'
import { FIXED_NOW, candidate, companyUser, newCandidate, type MockUser } from './data'

const b64url = (value: string) => Buffer.from(value, 'utf8').toString('base64url')

/** Unsigned-looking HS256 JWT with the backend claims; valid for 24h after FIXED_NOW. */
export function tokenFor(user: Pick<MockUser, 'id' | 'email' | 'role'>): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = b64url(
    JSON.stringify({ sub: user.id, email: user.email, role: user.role, exp: Math.floor(FIXED_NOW.getTime() / 1000) + 86_400 })
  )
  return `${header}.${payload}.e2e-signature`
}

/** Decodes a token issued by `tokenFor` (used by the mock to authorize requests). */
export function claimsOf(token: string): { sub?: string; email?: string; role?: string } | null {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

export const sessions = {
  /** Complete profile, has applications */
  candidate,
  /** Empty profile (just signed up) */
  newCandidate,
  /** Recruiter of "Padaria Bom Dia" */
  company: companyUser
} as const

/** Starts the test logged in. Call before the first navigation. */
export async function loginAs(page: Page, who: keyof typeof sessions | MockUser): Promise<string> {
  const user = typeof who === 'string' ? sessions[who] : who
  const token = tokenFor(user)
  await page.addInitScript(t => {
    // Only once per tab (so "Sair" really logs out) and only on the app origin.
    if (!location.origin.startsWith('http') || sessionStorage.getItem('__e2e_session')) return
    sessionStorage.setItem('__e2e_session', '1')
    window.localStorage.setItem('token', t)
  }, token)
  return token
}
