import { Plus, Search } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useInterestOverview } from './useInterestOverview'
import { buttonClass } from '../../components/ui/Button'
import { Sheet } from '../../components/ui/Sheet'
import { allRoots, childrenOf, interestPath, getInterest, matchesAll, searchInterests, type Interest, INTEREST_NAME_MAX } from '../../lib/interests'
import { styleFor } from '../../lib/interestStyle'
import { overlapCount } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'
import { postInterestHref, useExplore } from './useExplore'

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
  const { hidden } = useInterestOverview(explore.interests)
  const query = params.get('q') ?? ''
  const count = (id: string) => overlapCount(db, me.id, [id])
  const results = query.trim() ? searchInterests(query, 40) : null
  const roots = allRoots()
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

  const row = (interest: Interest, label: string, indent = false) => {
    const style = styleFor(interest.id)
    const Icon = style.icon
    const moments = count(interest.id)
    const own = moments === 0 ? db.moments.find((item) => item.ownerId === me.id && matchesAll(item.interestIds, [interest.id])) : undefined
    const className = `flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-canvas ${indent ? 'pl-10' : ''}`
    const content = (
      <>
        {!indent && (
          <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${style.soft} ${style.text}`}>
            <Icon size={16} aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${indent ? '' : 'font-semibold'}`}>{label}</span>
          {moments === 0 && <span className="block text-sm text-ink-muted">{own ? 'Only yours so far' : 'No moments yet'}</span>}
        </span>
        <span className="shrink-0 text-sm text-ink-muted tabular-nums">
          {moments > 0 ? `${moments} ${moments === 1 ? 'moment' : 'moments'}` : own ? 'View your moment' : 'Post a moment'}
        </span>
      </>
    )
    return (
      <li key={interest.id}>
        {moments > 0 || own ? (
          <button type="button" className={className} onClick={() => close(interest, own?.id)}>{content}</button>
        ) : (
          <Link className={className} to={postInterestHref([interest.id])} aria-label={`Post a moment about ${label}`}>{content}</Link>
        )}
      </li>
    )
  }

  return (
    <Sheet open={open} onClose={() => close()} title={scope === 'more' ? 'More interests with moments' : 'All interests'} desktop="center">
      {open && (scope === 'more' ? (
        hidden.length === 0 ? <p>All active interests fit on the map.</p> : <ul>{hidden.map((id) => {
          const interest = getInterest(id)
          return interest && row(interest, interest.name)
        })}</ul>
      ) : <>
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
              {query.trim().length > INTEREST_NAME_MAX ? (
                <p className="mt-2 text-sm">Use up to {INTEREST_NAME_MAX} characters to start an interest.</p>
              ) : (
                <Link to={`/post?${new URLSearchParams({ topic: query.trim() })}`} className={`${buttonClass({ size: 'sm' })} mt-3`}>
                  <Plus size={16} aria-hidden /> Post a moment
                </Link>
              )}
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
      </>)}
    </Sheet>
  )
}
