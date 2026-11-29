import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    // Unit tests live in src/; e2e/ is Playwright and .e2e-node_modules/ is the Linux node_modules of the E2E container.
    include: ['src/**/*.test.{ts,tsx}']
  }
})

