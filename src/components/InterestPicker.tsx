import { InterestParentPicker } from './InterestParentPicker'
import { Plus, Search, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Id, InterestRecord } from '../data/types'
import { interestInUse } from '../lib/actions'
import { act, actConfirmed } from '../lib/act'
import { allRoots, ancestorsOf, childrenOf, getInterest, interestNameProblem, interestPath, isBlockedInterest, searchInterests, slugify } from '../lib/interests'
import { styleFor } from '../lib/interestStyle'
import { getUserId, useDb } from '../lib/store'
import { Button, IconButton } from './ui/Button'
import { InterestChip } from './ui/Chip'
import { toast } from './ui/Toast'

interface InterestPickerProps {
  value: readonly string[]
  onChange: (next: string[]) => void
  /** Top-level interests to list first (for example the ones in use most); the rest follow. */
  initialQuery?: string
  suggested?: readonly string[]
  /** List every interest you created (your profile), not only the ones chosen or typed here. */
  listCreated?: boolean
}

/** Every id beneath this one. */
function descendantsOf(id: string): string[] {
  return childrenOf(id).flatMap((child) => [child.id, ...descendantsOf(child.id)])
}

/** Toggle an interest: turning one on also turns on what it belongs to; turning one off clears what is under it. */
function toggleInterest(value: readonly string[], id: string): string[] {
  if (value.includes(id)) {
    const removed = new Set([id, ...descendantsOf(id)])
    return value.filter((item) => !removed.has(item))
  }
  return [...new Set([...value, ...ancestorsOf(id)])]
}

/** The deepest choices only: "Used & rare finds" already implies Indie bookstores and Books. */
export function mostSpecific(value: readonly string[]): string[] {
  const implied = new Set(value.flatMap((id) => ancestorsOf(id).slice(1)))
  return value.filter((id) => !implied.has(id))
}

const INITIAL_ROOTS = 10
const PARENT_NONE = ''
const REJECTED_MS = 1000

/**
 * Choose what something is about. Search everything people have started, or start a new interest:
 * a new top-level interest becomes its own cluster in the constellation for everyone.
 */
export function InterestPicker({ value, onChange, suggested = [], initialQuery = '', listCreated = false }: InterestPickerProps) {
  const db = useDb()
  const picker = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState(initialQuery)
  const [parentId, setParentId] = useState<Id>(PARENT_NONE)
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

  const roots = useMemo(() => {
    const ordered = [...new Set([...suggested, ...value.filter((id) => getInterest(id)?.level === 0), ...allRoots().map((root) => root.id)])]
    return ordered.filter((id) => getInterest(id))
  }, [suggested, value, db.interests])
  const shownRoots = showAll ? roots : roots.slice(0, Math.max(INITIAL_ROOTS, roots.filter((id) => chosen.has(id)).length))

  const trimmed = query.trim()
  const matches = searchInterests(trimmed)
  const exact = getInterest(slugify(trimmed))
  const problem = trimmed ? interestNameProblem(trimmed) : null
  const blocked = isBlockedInterest(trimmed)
  const create = () => {
    if (blocked) {
      setQuery('')
      setParentId(PARENT_NONE)
      setRejectedAt(Date.now())
      return
    }
    if (problem || exact) return
    const id = slugify(trimmed)
    const parent = parentId || null
    const created = act({ type: 'createInterest', interest: { id, name: trimmed, parentId: parent, createdBy: getUserId() || null } })
    if (!created) return
    onChange(toggleInterest(value, id))
    setQuery('')
    setParentId(PARENT_NONE)
  }

  const selectedLeaves = mostSpecific(value)

  const owned = db.interests.filter(item => item.createdBy && item.createdBy === getUserId()
    && (listCreated || selectedLeaves.includes(item.id) || exact?.id === item.id))
  const remove = async (item: InterestRecord) => {
    // The button is about to disappear. Not the search field: focusing that opens a phone's keyboard.
    picker.current?.focus({ preventScroll: true })
    if (!await actConfirmed({ type: 'deleteInterest', interestId: item.id, userId: getUserId() })) return
    if (value.includes(item.id)) onChange(value.filter(id => id !== item.id))
    if (parentId === item.id) setParentId(PARENT_NONE)
    toast.info(`Deleted “${item.name}”`, { label: 'Undo', run: () => act({ type: 'createInterest', interest: item }) })
  }

  return (
    <div ref={picker} tabIndex={-1} role="group" aria-label="Choose interests" className="space-y-3 outline-none">
      {selectedLeaves.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Chosen interests">
          {selectedLeaves.map((id) => {
            const style = styleFor(id)
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  aria-label={`Remove ${interestPath(id)}`}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-semibold ${style.border} ${style.text} ${style.soft}`}
                >
                  {interestPath(id)}
                  <X size={14} aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {owned.length > 0 && (
        <div className="rounded-card border border-line bg-surface p-3">
          <p className="font-semibold">Interests you created</p>
          <p className="text-sm text-ink-muted">You can delete one when nothing uses it.</p>
          <ul className="mt-1 divide-y divide-line" aria-label="Interests you created">
            {owned.map((item) => (
              <li key={item.id} className="flex min-h-12 items-center justify-between gap-3">
                <span className="min-w-0 truncate">{item.name}</span>
                {interestInUse(db, item.id)
                  ? <span className="shrink-0 text-sm text-ink-muted">In use</span>
                  : <IconButton icon={Trash2} label={`Delete interest “${item.name}”`} tone="plain" className="-mr-2 !text-danger" onClick={() => void remove(item)} />}
              </li>
            ))}
          </ul>
        </div>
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
                {matches.map((interest) => (
                  <li key={interest.id}>
                    <InterestChip id={interest.id} label={interestPath(interest.id)} selected={chosen.has(interest.id)} onToggle={toggle} size="sm" />
                  </li>
                ))}
              </ul>
            )}
            {!exact && (
              <div className="rounded-xl border-2 border-dashed border-lavender bg-lavender-soft/50 p-3">
                <p className="font-semibold">Start “{trimmed}”</p>
                <p className="text-sm text-ink-muted">Nobody has started this yet. It becomes a space anyone can post in and find.</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <InterestParentPicker value={parentId} onChange={setParentId} />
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

      <div className="space-y-3">
        {shownRoots.map((root) => (
          <div key={root} className="rounded-card border border-line bg-surface p-3">
            <InterestChip id={root} selected={chosen.has(root)} onToggle={toggle} />
            {chosen.has(root) && childrenOf(root).length > 0 && (
              <div className="mt-3 space-y-2 border-l-2 border-line pl-3">
                {childrenOf(root).map((subtopic) => (
                  <div key={subtopic.id}>
                    <InterestChip id={subtopic.id} selected={chosen.has(subtopic.id)} onToggle={toggle} size="sm" showIcon={false} />
                    {chosen.has(subtopic.id) && childrenOf(subtopic.id).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 pl-4">
                        {childrenOf(subtopic.id).map((preference) => (
                          <InterestChip key={preference.id} id={preference.id} selected={chosen.has(preference.id)} onToggle={toggle} size="sm" showIcon={false} />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        {roots.length > shownRoots.length && (
          <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
            Show all {roots.length} interests
          </Button>
        )}
      </div>
      <p className="text-sm text-ink-muted">Don’t see yours? Type it above to start it.</p>
    </div>
  )
}
