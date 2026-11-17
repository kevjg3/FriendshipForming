import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

/** End-to-end tests run against the production build, at the two sizes the app is designed for. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // The phone project covers the tap and button paths (which must work without any dragging) and accessibility.
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /fallbacks|post|a11y/ },
  ],
})
