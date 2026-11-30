import { defineConfig, devices } from '@playwright/test'

// E2E with the simulated API (e2e/fixtures/mockApi.ts): no backend, no production.
// The app is built with VITE_API_URL pointing to http://api.test, answered by page.route.
// `npm run e2e:shots` also writes the prints to e2e/shots/<device>/ and e2e/shots/index.html.
const PORT = 5179
const API_URL = 'http://api.test'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/cypress/**',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    reducedMotion: 'reduce',
    colorScheme: 'light',
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
    // Tablet (768 px, retrato): só a fumaça de responsividade (CS-1080), sem capturas.
    { name: 'tablet', testMatch: '**/responsivo.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1, isMobile: false, hasTouch: true } }
  ],
  // Production build + preview: no dependency optimization reloads in the middle of a test.
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir --logLevel warn && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { VITE_API_URL: API_URL }
  }
})
