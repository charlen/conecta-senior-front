/**
 * Shared `test` for every spec: import { test, expect } from './fixtures/test'.
 *
 * Each test automatically gets:
 * - the simulated API installed (`api` fixture, see mockApi.ts) with fresh state;
 * - a frozen clock at FIXED_NOW (2026-12-01 09:00, America/Sao_Paulo). Timers do NOT run
 *   by themselves, so countdowns ("Reenviar código em 1:00") and dates are identical in
 *   every print. When a screen needs time to pass, call `await page.clock.runFor(ms)`
 *   (e.g. 60_000 to finish the resend countdown) or `await page.clock.resume()`;
 * - empty storage (logged out). Use `loginAs(page, role)` from ./auth to start logged in;
 * - a final check that the front called no endpoint missing from the mock and tried no
 *   external host.
 *
 * HOW TO EXTEND: new spec file `e2e/<group>.spec.ts`, import from here, use `shot()` from
 * ./shots with the number range of your group. Don't change the defaults here for a
 * single group; override per test instead.
 */
import { test as base, expect } from '@playwright/test'
import { FIXED_NOW } from './data'
import { mockApi, type MockApi } from './mockApi'

export const test = base.extend<{ api: MockApi }>({
  // auto: every test uses the mock, even the ones that don't ask for `api`.
  api: [async ({ page }, use) => {
    // Install a minute early: under load the real clock moved past FIXED_NOW between
    // install and pauseAt ("Cannot fast-forward to the past"). No page is open yet,
    // so fast-forwarding that minute fires nothing.
    await page.clock.install({ time: FIXED_NOW.getTime() - 60_000 })
    await page.clock.pauseAt(FIXED_NOW)
    const api = await mockApi(page)
    await use(api)
    expect(api.unhandled, 'endpoints not covered by e2e/fixtures/mockApi.ts').toEqual([])
    expect(api.blocked, 'requests outside the app and the simulated API').toEqual([])
  }, { auto: true }]
})

export { expect }
export const isMobile = (projectName: string) => projectName === 'mobile'
