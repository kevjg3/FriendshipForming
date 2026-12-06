import { InterestParentPicker } from './InterestParentPicker'
import { ChevronDown, Plus, Search, Trash2, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Id, InterestRecord } from '../data/types'
import { interestInUse } from '../lib/actions'
import { act, actConfirmed } from '../lib/act'
import { allRoots, ancestorsOf, childrenOf, getInterest, interestName, interestNameProblem, interestPath, isBlockedInterest, searchInterests, slugify } from '../lib/interests'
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
  /** Top-level interests to list first. */
  suggested?: readonly string[]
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
const REJECTED_MS = 1000

function existingInterest(name: string) {
  const exact = name.trim().toLowerCase()
  return getInterest(slugify(name)) ?? searchInterests(name).find((interest) => interest.name.trim().toLowerCase() === exact)
}

function similarInterests(name: string) {
  const terms = name.trim().split(/\s+/).filter((word) => word.length >= 3)
  const matches = [...searchInterests(name, 4), ...terms.flatMap((word) => searchInterests(word, 2))]
  return [...new Map(matches.map((interest) => [interest.id, interest])).values()].slice(0, 4)
}

/**
 * Choose what something is about. Search everything people have started, or start a new interest:
 * a new top-level interest becomes its own cluster in the constellation for everyone.
 */
export function InterestPicker({ value, onChange, suggested = [], initialQuery = '' }: InterestPickerProps) {
  const db = useDb()
  const userId = useUserId()
  const picker = useRef<HTMLDivElement>(null)
  const latestValue = useRef(value)
  const nameInput = useRef<HTMLInputElement>(null)
  const refineId = useId()
  const createId = useId()
  const [query, setQuery] = useState(initialQuery)
  const [draftName, setDraftName] = useState<string | null>(null)
  const [parentId, setParentId] = useState<Id>('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [refining, setRefining] = useState(false)
  const [refineParent, setRefineParent] = useState<Id>('')
  // When a name was last rejected (0 when no message is showing), so a second rejection restarts the timer.
  const [rejectedAt, setRejectedAt] = useState(0)
  useEffect(() => { latestValue.current = value }, [value])
  useEffect(() => {
    if (!rejectedAt) return
    const timer = window.setTimeout(() => setRejectedAt(0), REJECTED_MS)
    return () => window.clearTimeout(timer)
  }, [rejectedAt])
  const chosen = new Set(value)
  const roots = useMemo(() => {
    const ordered = [...new Set([...suggested, ...value.filter((id) => getInterest(id)?.level === 0), ...allRoots().map((root) => root.id)])]
    return ordered.filter((id) => getInterest(id))
  }, [suggested, value, db.interests])
  const mine = db.interests.filter((item) => item.createdBy && item.createdBy === userId)
  const createdRoots = new Set(mine.filter(({ parentId }) => !parentId).map(({ id }) => id))
  const shownRoots = roots.filter((id, index) => showAll || index < INITIAL_ROOTS || chosen.has(id) || createdRoots.has(id))
  const selectedLeaves = mostSpecific(value)
  const refinementParents = [...new Set(selectedLeaves.flatMap((id) => ancestorsOf(id)))].filter((id) => childrenOf(id).length > 0)
  const activeParent = refinementParents.includes(refineParent) ? refineParent : refinementParents[0]
  const trimmed = query.trim()
  const matches = searchInterests(trimmed)
  const exact = existingInterest(trimmed)
  // the new interest appears in local searches before its save finishes
  const editingName = draftName !== null && !creating
  const duplicate = editingName ? existingInterest(draftName) : undefined
  const problem = editingName ? interestNameProblem(draftName) : null
  const similar = editingName ? similarInterests(draftName) : []
  const canShowAll = !trimmed && shownRoots.length < roots.length
  const canOfferCreation = !trimmed || (trimmed.length >= 3 && !exact && !interestNameProblem(trimmed))

  const change = (next: string[]) => {
    latestValue.current = next
    onChange(next)
  }

  const toggle = (id: Id) => {
    const adding = !latestValue.current.includes(id)
    change(toggleInterest(latestValue.current, id))
    if (adding && childrenOf(id).length > 0) {
      setRefineParent(id)
      setRefining(true)
    }
  }

  const closeCreation = () => {
    setDraftName(null)
    setParentId('')
    setCreateError('')
  }

  const selectExisting = (id: Id) => {
    if (!latestValue.current.includes(id)) toggle(id)
    if (draftName !== null) picker.current?.focus({ preventScroll: true })
    closeCreation()
    setQuery('')
  }

  const reject = () => {
    closeCreation()
    setQuery('')
    setRejectedAt(Date.now())
    picker.current?.focus({ preventScroll: true })
  }

  const openCreation = () => {
    if (isBlockedInterest(trimmed)) return reject()
    setDraftName(trimmed)
    requestAnimationFrame(() => nameInput.current?.focus())
  }

  const create = async () => {
    const name = draftName?.trim() ?? ''
    if (creating || interestNameProblem(name) || existingInterest(name)) return
    if (isBlockedInterest(name)) return reject()
    if (parentId && !getInterest(parentId)) {
      setCreateError('That parent interest is unavailable. Choose a parent again.')
      return
    }
    setCreating(true)
    try {
      const id = slugify(name)
      if (!await actConfirmed({ type: 'createInterest', interest: { id, name, parentId: parentId || null, createdBy: getUserId() || null } })) return
      selectExisting(id)
    } finally {
      setCreating(false)
    }
  }

  const remove = async (item: InterestRecord) => {
    const onProfile = getProfile(getDb(), userId)?.interestIds.includes(item.id)
    // The button is about to disappear. Not the search field: focusing that opens a phone's keyboard.
    picker.current?.focus({ preventScroll: true })
    if (!await actConfirmed({ type: 'deleteInterest', interestId: item.id, userId })) return
    if (latestValue.current.includes(item.id)) change(latestValue.current.filter((id) => id !== item.id))
    if (parentId === item.id) setParentId('')
    const undo = () => {
      if (!act({ type: 'createInterest', interest: item }) || !onProfile) return
      // Added to the profile as it is now, so anything changed since the delete is kept.
      const current = getProfile(getDb(), userId)?.interestIds
      if (current && !current.includes(item.id)) act({ type: 'updateProfile', userId, patch: { interestIds: toggleInterest(current, item.id) } })
    }
    toast.info(`Deleted “${item.name}”`, { label: 'Undo', run: undo })
  }

  return (
    <div ref={picker} tabIndex={-1} role="group" aria-label="Choose interests" className="space-y-3 outline-none">
      <label className="relative block">
        <span className="sr-only">Search interests</span>
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input type="search" value={query} maxLength={40} readOnly={creating} enterKeyHint="search"
          onChange={(event) => { setQuery(event.target.value); closeCreation() }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            if (creating) return
            if (isBlockedInterest(trimmed)) reject()
            else if (exact) selectExisting(exact.id)
            else if (matches.length === 0 && !interestNameProblem(trimmed)) openCreation()
          }}
          placeholder="Search interests"
          className="min-h-12 w-full rounded-xl border border-line bg-surface py-2 pr-3 pl-10 focus:border-lavender-ink focus:outline-none" />
      </label>
      {rejectedAt > 0 && <p role="alert" className="text-sm font-medium text-danger">Interest not allowed</p>}
      <div className="sr-only" aria-live="polite">
        {trimmed && draftName === null && (matches.length ? `Showing ${matches.length} ${matches.length === 1 ? 'matching interest' : 'matching interests'}` : 'No matching interests')}
      </div>

      {selectedLeaves.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Chosen interests">
          {selectedLeaves.map((id) => {
            const style = styleFor(id)
            const Icon = style.icon
            return (
              <li key={id} className="max-w-full">
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  aria-label={`Remove ${interestPath(id)}`}
                  title={interestPath(id)}
                  className={`inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border-2 px-3 text-left text-sm font-semibold ${style.border} ${style.text} ${style.soft}`}
                >
                  <Icon size={14} className="shrink-0" aria-hidden />
                  <span className="min-w-0 py-1 wrap-anywhere">{interestName(id)}</span>
                  <X size={14} className="shrink-0" aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {draftName !== null ? (
        <section aria-labelledby={createId} className="space-y-3 rounded-xl border border-line bg-surface p-3">
          <h3 id={createId} className="text-sm font-semibold">New interest</h3>
          <label className="block text-sm font-medium">
            Interest name
            <input ref={nameInput} value={draftName} readOnly={creating} maxLength={40}
              onChange={(event) => { setDraftName(event.target.value); setCreateError('') }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                event.preventDefault()
                void create()
              }}
              className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-canvas px-3 focus:border-lavender-ink focus:outline-none" />
          </label>
          {similar.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-sm text-ink-muted">Similar interests</p>
              <ul className="flex flex-wrap gap-1.5" aria-label="Similar interests">
                {similar.map(({ id }) => (
                  <li key={id} className="max-w-full"><InterestChip id={id} label={interestPath(id)} selected={chosen.has(id)} onToggle={selectExisting} size="sm" wrap disabled={creating} /></li>
                ))}
              </ul>
            </div>
          )}
          <InterestParentPicker value={parentId} onChange={(id) => { setParentId(id); setCreateError('') }} disabled={creating} />
          {(duplicate || (draftName.trim() && problem) || createError) && (
            <p role="alert" className="text-sm text-danger">{duplicate ? `“${duplicate.name}” already exists.` : problem || createError}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={creating || Boolean(duplicate || problem)} onClick={() => void create()}>{creating ? 'Creating…' : 'Create'}</Button>
            <Button size="sm" variant="ghost" disabled={creating} onClick={() => {
              picker.current?.focus({ preventScroll: true })
              closeCreation()
            }}>Cancel</Button>
          </div>
        </section>
      ) : (
        <>
          {trimmed ? matches.length ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Matching interests">
              {matches.map(({ id }) => (
                <li key={id} className="max-w-full">
                  <InterestChip id={id} label={interestPath(id)} selected={chosen.has(id)} size="sm" wrap onToggle={() => {
                    toggle(id)
                    setQuery('')
                    picker.current?.focus({ preventScroll: true })
                  }} />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">No matching interests</p> : (
            <ul className="flex flex-wrap gap-1.5" aria-label="Interest categories">
              {shownRoots.map((id) => (
                <li key={id} className="max-w-full"><InterestChip id={id} selected={chosen.has(id)} onToggle={toggle} size="sm" wrap /></li>
              ))}
            </ul>
          )}
          {(canShowAll || canOfferCreation) && (
            <div className="flex flex-wrap items-center gap-x-2">
              {canShowAll && <Button size="sm" variant="ghost" onClick={() => setShowAll(true)}>Show all {roots.length} interests</Button>}
              {canOfferCreation && <Button size="sm" variant="ghost" icon={Plus} onClick={openCreation}>Create interest</Button>}
            </div>
          )}
          {!trimmed && activeParent && (
            <div className="border-t border-line pt-2">
              <button type="button" className="flex min-h-9 items-center gap-1.5 text-sm font-semibold text-lavender-ink"
                aria-expanded={refining} aria-controls={refineId} onClick={() => setRefining(!refining)}>
                Make it more specific <ChevronDown size={15} aria-hidden className={refining ? 'rotate-180' : ''} />
              </button>
              <div id={refineId} hidden={!refining} className="space-y-2 pt-1">
                {refinementParents.length > 1 ? (
                  <select aria-label="Interest to refine" value={activeParent} onChange={(event) => setRefineParent(event.target.value)}
                    className="min-h-9 max-w-full rounded-lg border border-line bg-surface px-2 text-sm">
                    {refinementParents.map((id) => <option key={id} value={id}>{interestPath(id)}</option>)}
                  </select>
                ) : <p className="text-sm text-ink-muted">{interestPath(activeParent)}</p>}
                <ul className="flex flex-wrap gap-1.5" aria-label="More specific interests">
                  {childrenOf(activeParent).map(({ id }) => (
                    <li key={id} className="max-w-full"><InterestChip id={id} selected={chosen.has(id)} onToggle={toggle} size="sm" wrap /></li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}

      {mine.length > 0 && draftName === null && !trimmed && (
        <details className="group border-t border-line pt-2">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-ink-muted [&::-webkit-details-marker]:hidden">
            Interests you created <ChevronDown size={15} aria-hidden className="group-open:rotate-180" />
          </summary>
          <ul className="divide-y divide-line/70">
            {mine.map((item) => (
              <li key={item.id} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                <span className="min-w-0 wrap-anywhere">{interestPath(item.id)}</span>
                {interestInUse(db, item.id, userId) ? <span className="shrink-0 text-ink-muted">Yours · in use</span>
                  : <IconButton icon={Trash2} label={`Delete interest “${item.name}”`} tone="plain" className="!text-danger" onClick={() => void remove(item)} />}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
