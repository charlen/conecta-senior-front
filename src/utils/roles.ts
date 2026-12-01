/** Role-based routing: companies and candidates have separate areas. */

import { decodeJwtPayload } from './jwt'
import { readAdminArea, type AdminArea } from './adminArea'

export type Role = 'company' | 'candidate' | 'admin'

/** Reads `role` from a JWT payload without verifying it (the API verifies). */
export function roleFromToken(token: string | null | undefined): string | null {
  const role = decodeJwtPayload(token)?.role
  return typeof role === 'string' ? role : null
}

/**
 * Role used for the app's areas (CS-1132): the admin uses the area chosen in the user menu
 * (candidate or company); everyone else, their own role.
 */
export function areaRole(role: string | null | undefined, adminArea: AdminArea = readAdminArea()): string | null | undefined {
  return role === 'admin' ? adminArea : role
}

/** Default landing page after login for each role (unknown roles are candidates). The admin lands on the chosen area. */
export function homePathFor(role: string | null | undefined, adminArea?: AdminArea): string {
  return areaRole(role, adminArea) === 'company' ? '/empresa/painel' : '/vagas'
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
export function afterLoginPath(role: string | null | undefined, requested: string | null, adminArea?: AdminArea): string {
  if (requested) {
    const path = requested.split(/[?#]/)[0]
    // Onboarding (/comecar/*) is open without a session, but its voice screen asks to log in and come back.
    if ((isProtectedPath(path) || isCandidateOnlyPath(path)) && redirectFor(path, role, adminArea) === null) return requested
  }
  return homePathFor(role, adminArea)
}

/**
 * Where a logged-in user must be sent when opening `path`, or null to stay.
 * Anything outside the role's area (including public entry pages such as
 * /entrar) goes to the role's home, as before.
 */
export function redirectFor(path: string, role: string | null | undefined, adminArea?: AdminArea): string | null {
  const home = homePathFor(role, adminArea)
  // The admin panel is the admin's only; the admin also uses the chosen area (CS-1132)
  if (isAdminPath(path)) return role === 'admin' ? null : home
  if (areaRole(role, adminArea) === 'company') return isCompanyOnlyPath(path) ? null : home
  return isCandidateOnlyPath(path) ? null : home
}
