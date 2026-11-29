/** Keeps only the digits of a typed or pasted code ("123 456", "123-456", "Seu código é: 123456"), up to `length`. */
export function normalizeCode(raw: string, length = 6): string {
  return raw.replace(/\D/g, '').slice(0, length)
}
