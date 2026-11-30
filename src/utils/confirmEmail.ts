import { isValidEmail } from '../hooks/useFieldError'

/** Seconds between two resends on /confira-seu-email (the backend sends a new code each time). */
export const RESEND_WAIT = 60

/** E-mail passed by the previous screen as `?email=`; empty when it is missing or invalid. */
export function emailFromUrl(search: string): string {
  const email = (new URLSearchParams(search).get('email') ?? '').trim()
  return isValidEmail(email) ? email : ''
}
