import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { interestBrowser, useInterestBrowserOpen } from '../../app/ui'
import { buttonClass } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { allRoots, childrenOf, interestPath, searchInterests, type Interest } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { overlapCount } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { useExplore } from './useExplore'

/**
 * Every interest people here have started, searchable. Picking one shows it in Explore; if what you
 * want does not exist yet, posting a moment about it starts it.
 */
export function InterestBrowser() {
  const open = useInterestBrowserOpen()
  const db = useDb()
  const me = useMe()
  const explore = useExplore()
  const [query, setQuery] = useState('')

  const count = (id: string) => overlapCount(db, me.id, [id])
  const results = useMemo(() => (query.trim() ? searchInterests(query, 40) : null), [query])
  const roots = allRoots()

  const pick = (interest: Interest) => {
    explore.set({ interests: [interest.id], focus: null })
    interestBrowser.close()
    setQuery('')
  }

  const row = (interest: Interest, label: string, indent = false) => {
    const style = styleFor(interest.id)
    const Icon = style.icon
    const moments = count(interest.id)
    return (
      <li key={interest.id}>
        <button
          type="button"
          onClick={() => pick(interest)}
          className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-canvas ${indent ? 'pl-10' : ''}`}
        >
          {!indent && (
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${style.soft} ${style.text}`}>
              <Icon size={16} aria-hidden />
            </span>
          )}
          <span className={`min-w-0 flex-1 truncate ${indent ? '' : 'font-semibold'}`}>{label}</span>
          <span className="shrink-0 text-sm text-ink-muted tabular-nums">
            {moments} {moments === 1 ? 'moment' : 'moments'}
          </span>
        </button>
      </li>
    )
  }

  return (
    <Sheet open={open} onClose={interestBrowser.close} title="All interests" desktop="center">
      <label className="relative block">
        <span className="sr-only">Search interests</span>
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search everything people have started"
          className="min-h-11 w-full rounded-xl border border-line bg-surface py-2 pr-3 pl-10 focus:border-lavender-ink focus:outline-none"
        />
      </label>

      {results ? (
        results.length > 0 ? (
          <ul className="mt-3 space-y-1">{results.map((interest) => row(interest, interestPath(interest.id)))}</ul>
        ) : (
          <div className="mt-4 rounded-card border-2 border-dashed border-line p-5 text-center">
            <p className="font-semibold">Nobody has started “{query.trim()}” yet</p>
            <p className="mt-1 text-sm text-ink-muted">Post a moment about it and it becomes a space everyone can find.</p>
            <Link to="/post" onClick={interestBrowser.close} className={`${buttonClass({ size: 'sm' })} mt-3`}>
              <Plus size={16} aria-hidden /> Post a moment
            </Link>
          </div>
        )
      ) : (
        <ul className="mt-3 space-y-1">
          {roots.map((root) => (
            <li key={root.id}>
              <ul>
                {row(root, root.name)}
                {childrenOf(root.id).map((child) => row(child, child.name, true))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}
