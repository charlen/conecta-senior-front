/** JWT payload helpers. The token is never verified here (the API verifies it). */

export type JwtPayload = Record<string, unknown> & { exp?: number; role?: string }

/** Decodes the payload of a JWT (base64url, unpadded, UTF-8) or returns null. */
export function decodeJwtPayload(token: string | null | undefined): JwtPayload | null {
  if (!token) return null
  const part = token.split('.')[1]
  if (!part) return null
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes))
    return payload && typeof payload === 'object' ? (payload as JwtPayload) : null
  } catch {
    return null
  }
}

/** True when the payload has an `exp` (seconds) that is already in the past. */
export function isExpired(payload: JwtPayload | null, nowMs: number = Date.now()): boolean {
  return typeof payload?.exp === 'number' && payload.exp * 1000 <= nowMs
}
