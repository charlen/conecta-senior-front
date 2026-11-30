/** Role-based routing: companies and candidates have separate areas. */

import { decodeJwtPayload } from './jwt'

export type Role = 'company' | 'candidate' | 'admin'

/** Reads `role` from a JWT payload without verifying it (the API verifies). */
export function roleFromToken(token: string | null | undefined): string | null {
  const role = decodeJwtPayload(token)?.role
  return typeof role === 'string' ? role : null
}

/** Default landing page after login for each role (unknown roles are candidates). */
export function homePathFor(role: string | null | undefined): string {
  if (role === 'admin') return '/admin'
  return role === 'company' ? '/empresa/painel' : '/vagas'
}

/** Admin panel screens (CS-1053): only the admin role. */
export function isAdminPath(path: string): boolean {
  return path === '/admin' || path.startsWith('/admin/')
}

/** Screens only companies use */
export function isCompanyOnlyPath(path: string): boolean {
  return (
    path === '/minhas-vagas' ||
    path.startsWith('/empresa/') ||
    path === '/minha-empresa' ||
    path === '/vagas/nova' ||
    path.startsWith('/vagas/editar/') ||
    /^\/vagas\/[^/]+\/candidatos\/?$/.test(path) ||
    path === '/empresa/buscar' ||
    /^\/empresa\/candidatos\/[^/]+\/?$/.test(path)
  )
}

/** "Preparar candidatura" (/vagas/:id/preparar): candidates only. */
export function isJobPrepPath(path: string): boolean {
  return /^\/vagas\/[^/]+\/preparar\/?$/.test(path)
}

/** Screens only candidates use (companies have no candidate profile) */
export function isCandidateOnlyPath(path: string): boolean {
  return path === '/vagas' || path === '/meu-perfil' || path === '/minhas-candidaturas' || path === '/melhorar-curriculo' || path === '/interesses' || path === '/aprender' || path === '/comecar' || path.startsWith('/comecar/') || isJobPrepPath(path)
}

/** Screens that need a session (either role). */
export function isProtectedPath(path: string): boolean {
  return isAdminPath(path) || isCompanyOnlyPath(path) || path === '/vagas' || path === '/meu-perfil' || path === '/minhas-candidaturas' || path === '/melhorar-curriculo' || path === '/interesses' || path === '/aprender' || isJobPrepPath(path)
}

/** Where to go after login: the requested screen if the role may see it, else the role's home. */
export function afterLoginPath(role: string | null | undefined, requested: string | null): string {
  if (requested) {
    const path = requested.split(/[?#]/)[0]
    // Onboarding (/comecar/*) is open without a session, but its voice screen asks to log in and come back.
    if ((isProtectedPath(path) || isCandidateOnlyPath(path)) && redirectFor(path, role) === null) return requested
  }
  return homePathFor(role)
}

/**
 * Where a logged-in user must be sent when opening `path`, or null to stay.
 * Anything outside the role's area (including public entry pages such as
 * /entrar) goes to the role's home, as before.
 */
export function redirectFor(path: string, role: string | null | undefined): string | null {
  const home = homePathFor(role)
  if (role === 'admin') return isAdminPath(path) ? null : home
  if (isAdminPath(path)) return home
  if (role === 'company') return isCompanyOnlyPath(path) ? null : home
  return isCandidateOnlyPath(path) ? null : home
}
