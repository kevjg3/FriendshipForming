import { useRef, useState } from 'react'
import { z } from 'zod'

/** Session-only drafts stay separated by person and task; storage failures never block editing. */
export function useSessionDraft<T>(key: string, schema: z.ZodType<T>, initial: T) {
  const read = (): T => {
    try {
      const raw = sessionStorage.getItem(key)
      if (raw) {
        const parsed = schema.safeParse(JSON.parse(raw))
        if (parsed.success) return parsed.data
      }
    } catch { /* Use the initial draft when storage is blocked or unreadable. */ }
    return initial
  }
  const [stored, setStored] = useState(() => ({ key, value: read() }))
  const value = stored.key === key ? stored.value : read()
  const latest = useRef(value)
  latest.current = value
  if (stored.key !== key) setStored({ key, value })
  const set = (change: T | ((current: T) => T)) => {
    const next = typeof change === 'function' ? (change as (current: T) => T)(latest.current) : change
    latest.current = next
    setStored({ key, value: next })
    try { sessionStorage.setItem(key, JSON.stringify(next)) } catch { /* Editing still works. */ }
  }
  const clear = () => {
    latest.current = initial
    setStored({ key, value: initial })
    try { sessionStorage.removeItem(key) } catch { /* Nothing to clear. */ }
  }
  return [value, set, clear] as const
}
