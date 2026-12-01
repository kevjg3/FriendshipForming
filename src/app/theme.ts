import { useSyncExternalStore } from 'react'

/**
 * Light or dark, remembered per browser. `data-theme` on <html> is the one source of truth (sheets
 * and toasts render outside the app shell). index.html reads the same key before the first paint.
 */
const THEME_KEY = 'moment.theme'
const listeners = new Set<() => void>()

const isDark = (): boolean => document.documentElement.dataset.theme === 'dark'

export function toggleTheme(): void {
  const root = document.documentElement
  const next = isDark() ? 'light' : 'dark'
  root.dataset.theme = next
  // The phone's browser bar follows the page colour.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--color-canvas').trim())
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {
    // Storage is blocked: the choice lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useIsDark(): boolean {
  return useSyncExternalStore(subscribe, isDark)
}
