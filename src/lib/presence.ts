import { useCallback, useEffect, useRef, useState } from 'react'
import type { Id } from '../data/types'

/**
 * Lightweight live signals between people looking at the same shared space: who is here, who is
 * typing, and where a node is while someone drags it. Nothing here is stored.
 *
 * Signals travel over a transport: between tabs of one browser (demo mode) or over the hosted
 * realtime channel (real accounts). The hook does not care which.
 */
const HEARTBEAT_MS = 2000
const PRESENCE_TTL_MS = 5000
const TYPING_TTL_MS = 3000
/** A dragged node that stops reporting (tab closed, connection lost) returns to its saved spot. */
const REMOTE_DRAG_TTL_MS = 1500

export type Signal =
  | { kind: 'here' | 'bye' | 'typing'; spaceId: Id; userId: Id; tab: string }
  | { kind: 'drag'; spaceId: Id; userId: Id; tab: string; momentId: Id; x: number; y: number }
  | { kind: 'drop'; spaceId: Id; userId: Id; tab: string; momentId: Id }

export interface PresenceTransport {
  send: (signal: Signal) => void
  close: () => void
}

export type TransportFactory = (spaceId: Id, onSignal: (signal: Signal) => void) => PresenceTransport

const LOCAL_CHANNEL = 'moment.presence'

/** Signals between tabs of the same browser. */
export const localTransport: TransportFactory = (spaceId, onSignal) => {
  if (typeof BroadcastChannel === 'undefined') return { send: () => undefined, close: () => undefined }
  const channel = new BroadcastChannel(LOCAL_CHANNEL)
  channel.addEventListener('message', (event: MessageEvent<Signal>) => {
    if (event.data?.spaceId === spaceId) onSignal(event.data)
  })
  return { send: (signal) => channel.postMessage(signal), close: () => channel.close() }
}

let transportFactory: TransportFactory = localTransport

/** Called once at start-up when real accounts are in use. */
export function setPresenceTransport(factory: TransportFactory): void {
  transportFactory = factory
}

export interface Presence {
  here: Id[]
  typing: Id[]
  /** Live positions of nodes another person is dragging right now. */
  remote: Record<Id, { x: number; y: number }>
  sendTyping: () => void
  sendDrag: (momentId: Id, x: number, y: number) => void
  sendDrop: (momentId: Id) => void
}

const TAB_ID = Math.random().toString(36).slice(2)

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}

export function usePresence(spaceId: Id, userId: Id): Presence {
  const transportRef = useRef<PresenceTransport | null>(null)
  const [here, setHere] = useState<Id[]>([])
  const [typing, setTyping] = useState<Id[]>([])
  const [remote, setRemote] = useState<Record<Id, { x: number; y: number }>>({})

  useEffect(() => {
    const seenTabs = new Map<string, { userId: Id; at: number }>()
    const typingUsers = new Map<Id, number>()
    const dragTimers = new Map<Id, { timer: number; tab: string }>()

    const refresh = () => {
      const now = Date.now()
      for (const [tab, entry] of seenTabs) if (now - entry.at > PRESENCE_TTL_MS) seenTabs.delete(tab)
      for (const [id, at] of typingUsers) if (now - at > TYPING_TTL_MS) typingUsers.delete(id)
      const nextHere = [...new Set([...seenTabs.values()].map((entry) => entry.userId))].filter((id) => id !== userId).sort()
      const nextTyping = [...typingUsers.keys()].filter((id) => id !== userId).sort()
      // Keep the previous arrays when nothing changed, so the heartbeat does not re-render the page.
      setHere((current) => (sameList(current, nextHere) ? current : nextHere))
      setTyping((current) => (sameList(current, nextTyping) ? current : nextTyping))
    }

    const clearDrag = (momentId: Id) => {
      const entry = dragTimers.get(momentId)
      if (entry) window.clearTimeout(entry.timer)
      dragTimers.delete(momentId)
      setRemote((current) => {
        if (!(momentId in current)) return current
        const rest = { ...current }
        delete rest[momentId]
        return rest
      })
    }

    const onSignal = (signal: Signal) => {
      if (signal.tab === TAB_ID) return
      if (signal.kind === 'bye') {
        seenTabs.delete(signal.tab)
        for (const [momentId, entry] of dragTimers) if (entry.tab === signal.tab) clearDrag(momentId)
      } else {
        seenTabs.set(signal.tab, { userId: signal.userId, at: Date.now() })
      }
      if (signal.kind === 'typing') typingUsers.set(signal.userId, Date.now())
      if (signal.kind === 'drag') {
        setRemote((current) => ({ ...current, [signal.momentId]: { x: signal.x, y: signal.y } }))
        const previous = dragTimers.get(signal.momentId)
        if (previous) window.clearTimeout(previous.timer)
        dragTimers.set(signal.momentId, { tab: signal.tab, timer: window.setTimeout(() => clearDrag(signal.momentId), REMOTE_DRAG_TTL_MS) })
      }
      if (signal.kind === 'drop') clearDrag(signal.momentId)
      refresh()
    }

    const transport = transportFactory(spaceId, onSignal)
    transportRef.current = transport
    const beat = () => {
      transport.send({ kind: 'here', spaceId, userId, tab: TAB_ID })
      refresh()
    }
    beat()
    const timer = window.setInterval(beat, HEARTBEAT_MS)
    return () => {
      window.clearInterval(timer)
      transport.send({ kind: 'bye', spaceId, userId, tab: TAB_ID })
      transport.close()
      transportRef.current = null
      dragTimers.forEach((entry) => window.clearTimeout(entry.timer))
      dragTimers.clear()
    }
  }, [spaceId, userId])

  const send = useCallback((signal: Signal) => transportRef.current?.send(signal), [])
  const sendTyping = useCallback(() => send({ kind: 'typing', spaceId, userId, tab: TAB_ID }), [send, spaceId, userId])
  const sendDrag = useCallback((momentId: Id, x: number, y: number) => send({ kind: 'drag', spaceId, userId, tab: TAB_ID, momentId, x, y }), [send, spaceId, userId])
  const sendDrop = useCallback((momentId: Id) => send({ kind: 'drop', spaceId, userId, tab: TAB_ID, momentId }), [send, spaceId, userId])

  return { here, typing, remote, sendTyping, sendDrag, sendDrop }
}
