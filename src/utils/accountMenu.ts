import type { UserMenuItem } from '../components/molecules/UserMenu'
import { readAdminArea, writeAdminArea } from './adminArea'
import { homePathFor } from './roles'

type AccountMenuOptions = {
  role: string | null | undefined
  /** Opens the "Sair" confirmation */
  onLogout: () => void
  /** In-app navigation (respects unsaved-changes guards); defaults to a full page load */
  go?: (href: string) => void
  /** Inside the admin panel: offers "Voltar ao início" instead of "Painel administrativo" */
  inAdmin?: boolean
}

/**
 * Items of the account menu on the user's name (CS-1131). Everyone gets "Sair"; the admin also
 * gets the panel (or the way back home inside it) and the area switch (candidate ↔ company).
 */
export function accountMenuItems({ role, onLogout, go = href => { window.location.href = href }, inAdmin = false }: AccountMenuOptions): UserMenuItem[] {
  const items: UserMenuItem[] = []
  if (role === 'admin') {
    items.push(inAdmin
      ? { label: 'Voltar ao início', onSelect: () => go(homePathFor('admin')) }
      : { label: 'Painel administrativo', onSelect: () => go('/admin') })
    if (readAdminArea() === 'company') {
      items.push({ label: 'Ver como candidato', onSelect: () => { writeAdminArea('candidate'); go(homePathFor('admin', 'candidate')) } })
    } else {
      items.push({ label: 'Ver como empresa', onSelect: () => { writeAdminArea('company'); go(homePathFor('admin', 'company')) } })
    }
  }
  items.push({ label: 'Sair', onSelect: onLogout, separated: items.length > 0 })
  return items
}
