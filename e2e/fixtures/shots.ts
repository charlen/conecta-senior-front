/**
 * Screenshots for the approval gallery (titan-gallery).
 *
 * `shot(page, testInfo, '03-cadastro-email', 'Cadastro: qual é o seu e-mail?')` writes
 *   e2e/shots/<device>/03-cadastro-email.png        (device = Playwright project: desktop | mobile)
 *   e2e/shots/<device>/03-cadastro-email.png.title  (readable pt-BR title, with accents)
 * which is exactly the folder layout titan-gallery/scripts/publish.sh expects.
 *
 * HOW TO EXTEND
 * - Name: `NN-slug` (two digits, lowercase ASCII slug with hyphens). The gallery sorts by
 *   name, so the number is the position in the journey. Ranges per spec file:
 *     01–29 public-auth.spec.ts · 30–59 candidate (onboarding, perfil, vagas) · 60–89 recruiter ·
 *     90–99 ia-curriculo.spec.ts · a01–a99 admin.spec.ts (painel /admin) · e01–e99 entrevista.spec.ts · d01–d99 candidato-ajuda.spec.ts · c01–c99 empresa-candidatos.spec.ts (with 01–99 taken, a new group
 *     gets a letter before the number: `e01-...` sorts after every numbered print).
 *   Names must be unique across ALL specs (the second writer fails the test). With a range
 *   full, a new screen goes after an existing one with a letter: `94b-...` sorts right after
 *   `94-...` and leaves the approved names (and their gallery history) untouched.
 * - Title: what a reviewer reads in the gallery, in pt-BR with accents.
 * - `{ change: '...' }` also writes `<name>.png.change`: 1–2 pt-BR sentences on what is new in
 *   this screen (the gallery shows it as the change note of a new or changed print).
 * - Before calling `shot`, wait for the final state with an `expect(...)` (never a sleep):
 *   `shot` only waits for fonts/images and hides the caret; it can't know about your data.
 * - Default is full page; pass `{ fullPage: false }` for the viewport only (e.g. modals), or
 *   `{ element: locator }` for one region of a very long page (full-page prints of the iPhone
 *   project fail above 32767 device pixels, about 10900 CSS px).
 * - `{ fullPage: false, keepScroll: true }` prints the viewport where the test left it (e.g. a
 *   floating button that only shows after scrolling); by default the page goes back to the top.
 */
import type { Locator, Page, TestInfo } from '@playwright/test'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const NAME = /^[a-z]?\d{2}[a-z]?-[a-z0-9]+(-[a-z0-9]+)*$/

export async function shot(page: Page, testInfo: TestInfo, name: string, title: string, opts: { fullPage?: boolean; element?: Locator; fullWidth?: boolean; keepScroll?: boolean; change?: string } = {}) {
  if (!NAME.test(name)) throw new Error(`shot name "${name}" must look like "03-cadastro-email"`)
  const dir = path.join('e2e', 'shots', testInfo.project.name)
  const file = path.join(dir, `${name}.png`)
  if (testInfo.retry === 0 && testInfo.repeatEachIndex === 0 && existsSync(file)) throw new Error(`shot "${name}" already exists for ${testInfo.project.name}: pick another number`)
  mkdirSync(dir, { recursive: true })

  // Focus rings and error borders use `transition-all` (real time, not page.clock): a print
  // taken right after a click or a focus caught them half-way and the PNG varied between runs
  // (e.g. 08-cadastro-senhas-diferentes, 43-perfil-sair-sem-salvar). Only transitions:
  // spinners (`animate-spin`) are infinite and never finish.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => undefined)))
  )

  await page.evaluate(async keepScroll => {
    await document.fonts.ready
    const pending = Array.from(document.images).filter(img => !img.complete)
    await Promise.all(
      pending.map(img => new Promise(done => {
        img.addEventListener('load', done, { once: true })
        img.addEventListener('error', done, { once: true })
      }))
    )
    // Fixed headers come out shifted in full-page prints when the page is scrolled.
    if (!keepScroll) window.scrollTo(0, 0)
  }, opts.keepScroll ?? false)
  if (opts.element) {
    // A tall element is captured while scrolling: sticky headers would be painted over it.
    await page.addStyleTag({ content: '.sticky { position: static !important; }' })
    if (opts.fullWidth) {
      // A section without its own frame, cut at its edges, looks cropped: keep the page gutters.
      const box = await opts.element.boundingBox()
      if (!box) throw new Error(`shot "${name}": element not visible`)
      const { y, width } = await page.evaluate(top => ({ y: top + window.scrollY, width: document.documentElement.clientWidth }), box.y)
      const pad = 16
      await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: Math.max(0, y - pad), width, height: box.height + 2 * pad }, animations: 'disabled', caret: 'hide' })
    }
    else await opts.element.screenshot({ path: file, animations: 'disabled', caret: 'hide' })
    await page.evaluate(() => document.querySelectorAll('style').forEach(s => s.textContent?.includes('.sticky { position: static') && s.remove()))
  }
  else await page.screenshot({ path: file, fullPage: opts.fullPage ?? true, animations: 'disabled', caret: 'hide' })
  writeFileSync(`${file}.title`, `${title}\n`)
  if (opts.change) writeFileSync(`${file}.change`, `${opts.change}\n`)
  await testInfo.attach(name, { path: file, contentType: 'image/png' })
}
