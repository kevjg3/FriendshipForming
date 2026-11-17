import { useSyncExternalStore } from 'react'

/** Whether the demo menu (switch person, reset data) is open. Opened from several screens. */
let open = false
const listeners = new Set<() => void>()

function set(next: boolean): void {
  open = next
  listeners.forEach((listener) => listener())
}

export const demoMenu = {
  open: () => set(true),
  close: () => set(false),
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useDemoMenuOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open)
}

/* ── Interest browser (search every interest people have started) ─────────────────────────────── */

let browserOpen = false
const browserListeners = new Set<() => void>()

function setBrowser(next: boolean): void {
  browserOpen = next
  browserListeners.forEach((listener) => listener())
}

export const interestBrowser = {
  open: () => setBrowser(true),
  close: () => setBrowser(false),
}

export function useInterestBrowserOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      browserListeners.add(listener)
      return () => browserListeners.delete(listener)
    },
    () => browserOpen,
  )
}
