import { AlertCircle, Check, Info, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { waitForSaves } from '../../lib/store'

type ToastKind = 'success' | 'error' | 'info'

interface ToastAction {
  label: string
  run: () => void
}

interface ToastItem {
  id: number
  kind: ToastKind
  text: string
  action?: ToastAction
}

const SHORT_MS = 3800
const LONG_MS = 6500
const MAX_VISIBLE = 3

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()

function publish(next: ToastItem[]): void {
  items = next
  listeners.forEach((listener) => listener())
}

function dismiss(id: number): void {
  publish(items.filter((item) => item.id !== id))
}

function show(kind: ToastKind, text: string, action?: ToastAction): void {
  const id = nextId++
  publish([...items, { id, kind, text, action }].slice(-MAX_VISIBLE))
  window.setTimeout(() => dismiss(id), kind === 'error' || action ? LONG_MS : SHORT_MS)
}

/** Short confirmation and error messages, callable from anywhere. */
export const toast = {
  success: (text: string, action?: ToastAction) => { void waitForSaves().then((saved) => { if (saved) show('success', text, action) }) },
  error: (text: string, action?: ToastAction) => show('error', text, action),
  info: (text: string, action?: ToastAction) => show('info', text, action),
}

/*
 * Success is quiet (the check carries the meaning): yellow is kept for connection itself, the gold
 * line, "Connected" and "I'm in", so it keeps meaning something.
 */
const STYLE: Record<ToastKind, { className: string; iconClassName: string; icon: typeof Check }> = {
  success: { className: 'bg-surface text-ink border-line', iconClassName: 'text-lavender-ink', icon: Check },
  error: { className: 'bg-danger-soft text-danger border-danger/30', iconClassName: '', icon: AlertCircle },
  info: { className: 'bg-surface text-ink border-line', iconClassName: 'text-ink-muted', icon: Info },
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function Toaster() {
  const current = useSyncExternalStore(subscribe, () => items)
  // Beside the sheets in <body>: inside the app's own layer, an open sheet would cover it and block Undo.
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] md:pt-4" aria-live="polite">
      <AnimatePresence>
        {current.map((item) => {
          const { className, iconClassName, icon: Icon } = STYLE[item.kind]
          return (
            <motion.div
              key={item.id}
              role={item.kind === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border px-4 py-2.5 shadow-lift ${className}`}
            >
              <Icon size={18} strokeWidth={2.5} className={`shrink-0 ${iconClassName}`} aria-hidden />
              <span className="font-medium">{item.text}</span>
              {item.action && (
                <button
                  type="button"
                  className="min-h-9 shrink-0 rounded-full px-2 font-semibold underline underline-offset-2"
                  onClick={() => {
                    item.action?.run()
                    dismiss(item.id)
                  }}
                >
                  {item.action.label}
                </button>
              )}
              <button type="button" aria-label="Dismiss" className="-mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-ink/10" onClick={() => dismiss(item.id)}>
                <X size={16} aria-hidden />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
