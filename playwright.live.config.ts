import { defineConfig } from '@playwright/test'

/** The transport tests use fake credentials and intercept every Supabase request in the browser. */
export default defineConfig({
  testDir: 'e2e-live', outputDir: 'test-results-live', timeout: 30_000, workers: 2, reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4174', viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174', reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: 'https://mock.supabase.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'test-public-key', VITE_SUPABASE_ANON_KEY: '' },
  },
})
