/**
 * Form helpers that keep prints deterministic.
 *
 * HOW TO EXTEND: put here any input trick that a print depends on, so every group uses it.
 */
import type { Page } from '@playwright/test'

/**
 * Fills a password field (found by its exact label) without keystrokes. WebKit (the
 * "mobile" project, iPhone) echoes the last typed character for a moment, which made the
 * same print differ between runs. Always use this instead of `.fill()` for passwords.
 */
export async function fillPassword(page: Page, label: string, value: string) {
  await page.getByLabel(label, { exact: true }).evaluate((el, v) => {
    const input = el as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}
