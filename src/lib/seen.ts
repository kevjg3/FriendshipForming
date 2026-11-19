import { useCallback, useState } from 'react'

/** One-time things a person has already seen or dismissed: the welcome, the map tip, the guide. */
export type SeenName = 'welcome' | 'map-coach'

/** The parts of Storage the flags use, so tests can pass a stand-in. */
export type FlagStore = Pick<Storage, 'getItem' | 'setItem'>

const YES = 'yes'

/** Per person, so a second account on the same browser still gets its own welcome. */
export const seenKey = (name: SeenName, userId: string): string => `moment.seen.${name}.${userId}`

/* Reading `localStorage` itself can throw when site data is blocked, so it is looked up inside the try. */
const browserStore = (): FlagStore => globalThis.localStorage

export function readFlag(key: string, store: () => FlagStore = browserStore): boolean {
  try {
    return store().getItem(key) === YES
  } catch {
    return false
  }
}

/** Returns false when storage is blocked: the flag then lasts only until the page is reloaded. */
export function writeFlag(key: string, store: () => FlagStore = browserStore): boolean {
  try {
    store().setItem(key, YES)
    return true
  } catch {
    return false
  }
}

/** Whether this person has seen `name`, and a way to mark it seen that also updates the screen. */
export function useSeen(name: SeenName, userId: string): [seen: boolean, markSeen: () => void] {
  const key = seenKey(name, userId)
  // Keyed by the storage key, so switching people re-reads the flag instead of keeping the last one's.
  const [marked, setMarked] = useState<{ key: string; seen: boolean } | null>(null)
  const seen = marked?.key === key ? marked.seen : readFlag(key)
  const markSeen = useCallback(() => {
    writeFlag(key)
    setMarked({ key, seen: true })
  }, [key])
  return [seen, markSeen]
}
