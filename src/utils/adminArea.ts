/**
 * Area the admin is using (CS-1132). ADMIN_EMAILS overwrites the account's original role, so the
 * admin uses the app as candidate or company (to test) besides the admin panel. The choice is
 * per browser; candidate is the default.
 */

export type AdminArea = 'candidate' | 'company'

const KEY = 'cs_admin_area'

export function readAdminArea(): AdminArea {
  try {
    return localStorage.getItem(KEY) === 'company' ? 'company' : 'candidate'
  } catch {
    return 'candidate'
  }
}

export function writeAdminArea(area: AdminArea): void {
  try {
    localStorage.setItem(KEY, area)
  } catch {
    /* private mode / storage off: stays in the default area */
  }
}
