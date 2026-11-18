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
