import { Plus, Search, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Id, InterestRecord } from '../data/types'
import { interestInUse } from '../lib/actions'
import { act, actConfirmed } from '../lib/act'
import { allInterests, getInterest, interestName, interestNameProblem, isBlockedInterest, searchInterests, slugify } from '../lib/interests'
import { styleFor } from '../lib/interestStyle'
import { getProfile } from '../lib/selectors'
import { getDb, getUserId, useDb, useUserId } from '../lib/store'
import { Button, IconButton } from './ui/Button'
import { InterestChip } from './ui/Chip'
import { toast } from './ui/Toast'

interface InterestPickerProps {
  value: readonly string[]
  onChange: (next: string[]) => void
  initialQuery?: string
  /** Interests to show first, such as those already in use. */
  suggested?: readonly string[]
}

function toggleInterest(value: readonly string[], id: string): string[] {
  return value.includes(id) ? value.filter((item) => item !== id) : [...value, id]
}

const INITIAL_COUNT = 10
const REJECTED_MS = 1000

/**
 * Choose what something is about. Search everything people have started, or start a new interest:
 * a new top-level interest becomes its own cluster in the constellation for everyone.
 */
export function InterestPicker({ value, onChange, suggested = [], initialQuery = '' }: InterestPickerProps) {
  const db = useDb()
  const userId = useUserId()
  const picker = useRef<HTMLDivElement>(null)
  // use the latest selection if a deletion finishes after another edit
  const latestValue = useRef(value)
  useEffect(() => { latestValue.current = value }, [value])
  const [query, setQuery] = useState(initialQuery)
  const [showAll, setShowAll] = useState(false)
  // When a name was last rejected (0 when no message is showing), so a second rejection restarts the timer.
  const [rejectedAt, setRejectedAt] = useState(0)
  useEffect(() => {
    if (!rejectedAt) return
    const timer = window.setTimeout(() => setRejectedAt(0), REJECTED_MS)
    return () => window.clearTimeout(timer)
  }, [rejectedAt])
  const chosen = new Set(value)
  const toggle = (id: string) => onChange(toggleInterest(value, id))

  const choices = [...new Set([...suggested, ...allInterests().map((item) => item.id)])]
  const mine = new Map(db.interests.filter((item) => item.createdBy === userId).map((item) => [item.id, item]))
  // keep selected interests and your delete controls within reach when the list is collapsed
  const shown = choices.filter((id, index) => showAll || index < INITIAL_COUNT || chosen.has(id) || mine.has(id))

  const trimmed = query.trim()
  const matches = searchInterests(trimmed)
  const exact = getInterest(slugify(trimmed))
  const problem = trimmed ? interestNameProblem(trimmed) : null
  const blocked = isBlockedInterest(trimmed)
  const create = () => {
    if (blocked) {
      setQuery('')
      setRejectedAt(Date.now())
      return
    }
    if (problem || exact) return
    const id = slugify(trimmed)
    const created = act({ type: 'createInterest', interest: { id, name: trimmed, parentId: null, createdBy: getUserId() || null } })
    if (!created) return
    onChange(toggleInterest(value, id))
    setQuery('')
  }

  const remove = async (item: InterestRecord) => {
    const onProfile = getProfile(getDb(), userId)?.interestIds.includes(item.id)
    // The button is about to disappear. Not the search field: focusing that opens a phone's keyboard.
    picker.current?.focus({ preventScroll: true })
    if (!await actConfirmed({ type: 'deleteInterest', interestId: item.id, userId })) return
    if (latestValue.current.includes(item.id)) onChange(latestValue.current.filter((id) => id !== item.id))
    const undo = () => {
      if (!act({ type: 'createInterest', interest: { ...item, parentId: null } }) || !onProfile) return
      // Added to the profile as it is now, so anything changed since the delete is kept.
      const current = getProfile(getDb(), userId)?.interestIds
      if (current && !current.includes(item.id)) act({ type: 'updateProfile', userId, patch: { interestIds: toggleInterest(current, item.id) } })
    }
    toast.info(`Deleted “${item.name}”`, { label: item.parentId ? 'Restore as standalone' : 'Undo', run: undo })
  }

  /** A chip and, if you created the interest, its delete button or why it has none. */
  const interestRow = (id: Id) => {
    const item = mine.get(id)
    return (
      <li key={id} className="flex max-w-full items-center gap-1">
        {/* The chip never shrinks inside a flex row, so this lets a long name wrap. */}
        <div className="min-w-0 wrap-anywhere *:py-1 *:text-left [&_svg]:shrink-0">
          <InterestChip id={id} selected={chosen.has(id)} onToggle={toggle} />
        </div>
        {item && (interestInUse(db, id, userId)
          ? <span className="shrink-0 pl-2 text-sm text-ink-muted">Yours · in use</span>
          : <IconButton icon={Trash2} label={`Delete interest “${item.name}”`} tone="plain" className="!text-danger" onClick={() => void remove(item)} />)}
      </li>
    )
  }

  return (
    <div ref={picker} tabIndex={-1} role="group" aria-label="Choose interests" className="space-y-3 outline-none">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Chosen interests">
          {value.map((id) => {
            const style = styleFor(id)
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  aria-label={`Remove ${interestName(id)}`}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-semibold ${style.border} ${style.text} ${style.soft}`}
                >
                  {interestName(id)}
                  <X size={14} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="rounded-card border border-line bg-surface p-3">
        <label className="relative block">
          <span className="sr-only">Find or start an interest</span>
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            value={query}
            maxLength={40}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              // A blocked name is refused even if someone already started it.
              if (exact && !blocked) {
                if (!chosen.has(exact.id)) toggle(exact.id)
                setQuery('')
              } else create()
            }}
            placeholder="Find or start an interest: climbing, film photos, chess…"
            className="min-h-11 w-full rounded-xl border border-line bg-canvas py-2 pr-3 pl-10 focus:border-lavender-ink focus:outline-none"
          />
        </label>
        {rejectedAt > 0 && <p role="alert" className="mt-2 text-sm font-medium text-danger">Interest not allowed</p>}

        {trimmed && (
          <div className="mt-3 space-y-3" aria-live="polite">
            {matches.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Matching interests">
                {matches.map((item) => interestRow(item.id))}
              </ul>
            )}
            {!exact && (
              <div className="rounded-xl border-2 border-dashed border-lavender bg-lavender-soft/50 p-3">
                <p className="font-semibold">Start “{trimmed}”</p>
                <p className="text-sm text-ink-muted">Nobody has started this yet. It becomes a space anyone can post in and find.</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button size="sm" icon={Plus} disabled={Boolean(problem)} onClick={create}>
                    Start it
                  </Button>
                </div>
                {problem && <p className="mt-1 text-sm font-medium text-danger">{problem}</p>}
              </div>
            )}
          </div>
        )}
      </div>

      {!trimmed && (
        <div className="space-y-3">
          <ul aria-label="Available interests" className="flex flex-wrap items-center gap-2">
            {shown.map(interestRow)}
          </ul>
          {choices.length > shown.length && (
            <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
              Show all {choices.length} interests
            </Button>
          )}
        </div>
      )}
      <p className="text-sm text-ink-muted">Don’t see yours? Type it above to start it.</p>
    </div>
  )
}
