import { ChevronRight, Plus, Search } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useInterestOverview } from './useInterestOverview'
import { buttonClass } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { allRoots, ancestorsOf, childrenOf, expand, interestPath, getInterest, searchInterests, type Interest, INTEREST_NAME_MAX } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { useDb, useMe } from '../../lib/store'
import { postInterestHref, useExplore } from './useExplore'

interface InterestRowsProps {
  roots: Interest[]
  query: string
  counts: ReadonlyMap<string, number>
  own: ReadonlyMap<string, string>
  onSelect: (interest: Interest, ownMoment?: string) => void
  accordion: boolean
}

function InterestRows({ roots, query, counts, own, onSelect, accordion }: InterestRowsProps) {
  const branchId = useId()
  const [expanded, setExpanded] = useState<Map<string, boolean>>(() => new Map())
  const matching = new Set(query ? searchInterests(query, Infinity).map(({ id }) => id) : [])
  const paths = new Set([...matching].flatMap(ancestorsOf))
  const shown = query ? roots.filter(({ id }) => paths.has(id)) : roots

  const row = (interest: Interest, depth = 0) => {
    const { id, name } = interest
    const style = styleFor(id)
    const Icon = style.icon
    const count = counts.get(id) ?? 0
    const ownMoment = count === 0 ? own.get(id) : undefined
    const children = accordion ? childrenOf(id) : []
    const visibleChildren = query && paths.has(id) && !matching.has(id) ? children.filter((child) => paths.has(child.id)) : children
    const open = expanded.get(id) ?? paths.has(id)
    const label = query ? interestPath(id) : name
    const countLabel = `${count} ${count === 1 ? 'moment' : 'moments'}`
    const childId = `${branchId}-${id}`
    return (
      <li key={id} className={depth === 0 ? 'border-b border-line/70 last:border-b-0' : undefined}>
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={() => onSelect(interest, ownMoment)}
            title={ownMoment ? `View your moment about ${label}` : `Explore ${label}`}
            aria-label={query ? `${label}, ${ownMoment ? 'view your moment' : countLabel}` : undefined}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-lavender-soft/60">
            <span className={`grid shrink-0 place-items-center rounded-full ${depth ? 'size-6' : 'size-8'} ${style.soft} ${style.text}`}>
              <Icon size={depth ? 13 : 16} aria-hidden />
            </span>
            <span className={`min-w-0 flex-1 text-sm wrap-anywhere ${depth === 0 ? 'font-semibold' : ''}`}>{name}</span>
            <span className="shrink-0 text-right text-xs text-ink-muted tabular-nums">{ownMoment ? 'Only yours so far' : countLabel}</span>
          </button>
          {count === 0 && !ownMoment && (
            <Link to={postInterestHref([id])} aria-label={`Post a moment about ${label}`} title={`Post a moment about ${label}`}
              className="grid size-9 shrink-0 place-items-center rounded-lg text-lavender-ink hover:bg-lavender-soft">
              <Plus size={16} aria-hidden />
            </Link>
          )}
          {visibleChildren.length > 0 && (
            <button type="button" aria-expanded={open} aria-controls={childId} aria-label={`${open ? 'Collapse' : 'Expand'} ${name}`}
              onClick={() => setExpanded((current) => new Map(current).set(id, !open))}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-lavender-soft hover:text-lavender-ink">
              <ChevronRight size={17} aria-hidden className={open ? 'rotate-90' : ''} />
            </button>
          )}
        </div>
        {visibleChildren.length > 0 && (
          <ul id={childId} hidden={!open} className="mb-1 ml-4 border-l border-line/80 pl-2">
            {open && visibleChildren.map((child) => row(child, depth + 1))}
          </ul>
        )}
      </li>
    )
  }

  if (query && shown.length === 0) {
    return (
      <div className="px-2 py-6 text-sm text-ink-muted">
        <p>No interests match “{query}”.</p>
        {query.length > INTEREST_NAME_MAX ? <p className="mt-2">Use up to {INTEREST_NAME_MAX} characters to start an interest.</p> : (
          <Link to={`/post?${new URLSearchParams({ topic: query })}`} className={`${buttonClass({ size: 'sm', variant: 'secondary' })} mt-3`}>
            <Plus size={16} aria-hidden /> Post a moment
          </Link>
        )}
      </div>
    )
  }
  return <ul>{shown.map((interest) => row(interest))}</ul>
}

/**
 * Every interest people here have started, searchable. Picking one shows it in Explore; if what you
 * want does not exist yet, posting a moment about it starts it.
 */
export function InterestBrowser() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const scope = params.get('browse')
  const open = scope === 'all' || scope === 'more'
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const { hidden, moments } = useInterestOverview(explore.interests)
  const query = params.get('q') ?? ''
  const { counts, own } = useMemo(() => {
    const counts = new Map<string, number>()
    const own = new Map<string, string>()
    if (open) {
      for (const moment of moments) {
        for (const id of expand(moment.interestIds)) counts.set(id, (counts.get(id) ?? 0) + 1)
      }
      for (const moment of db.moments) {
        if (moment.ownerId !== me.id) continue
        for (const id of expand(moment.interestIds)) if (!own.has(id)) own.set(id, moment.id)
      }
    }
    return { counts, own }
  }, [open, moments, db.moments, me.id])
  const close = (interest?: Interest, ownMoment?: string) => {
    if (!interest && location.state?.openedInterestBrowser) {
      navigate(-1)
      return
    }
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('browse')
      next.delete('q')
      if (interest) {
        next.set('mode', explore.mode)
        next.set('i', interest.id)
        next.delete('focus')
        if (ownMoment) next.set('m', ownMoment)
        else if (next.get('view') === 'people' || next.get('mode') === 'stream') {
          // The directory's count includes all discoverable moments, including those from friends.
          next.set('mode', 'feed')
        }
      }
      return next
    }, { replace: true })
  }
  const setQuery = (value: string) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set('q', value)
      else next.delete('q')
      return next
    }, { replace: true, state: location.state })
  }

  return (
    <Sheet open={open} onClose={() => close()} title={scope === 'more' ? 'More interests with moments' : 'All interests'} desktop="center"
      toolbar={scope === 'all' ? (
        <label className="relative block">
          <span className="sr-only">Search interests</span>
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            type="search" value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search interests"
            className="min-h-11 w-full rounded-xl border border-line bg-surface py-2 pr-3 pl-10 focus:border-lavender-ink focus:outline-none"
          />
        </label>
      ) : undefined}>
      {open && (scope === 'more' ? hidden.length === 0 ? <p>All active interests fit on the map.</p> : (
        <InterestRows key="overflow" roots={hidden.flatMap((id) => getInterest(id) ?? [])} query="" accordion={false} counts={counts} own={own} onSelect={close} />
      ) : (
        <InterestRows key={`all:${query.trim().toLowerCase()}`} roots={allRoots()} query={query.trim()} accordion counts={counts} own={own} onSelect={close} />
      ))}
    </Sheet>
  )
}
