import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Unit tests live beside the logic they cover, database rule tests in supabase/tests; end-to-end specs in e2e/ run in Playwright.
  test: { include: ['src/**/*.test.ts', 'supabase/**/*.test.ts'] },
})
