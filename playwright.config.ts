import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

/** End-to-end tests run against the production build, at the two sizes the app is designed for. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    // These scenarios use sample people, even when .env.local configures real accounts.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_SUPABASE_ANON_KEY: '' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // The phone project covers the tap and button paths (which must work without any dragging) and accessibility.
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /fallbacks|post|a11y|clutter|review|journey|removals|map-drilldown|welcome|theme/ },
  ],
})
