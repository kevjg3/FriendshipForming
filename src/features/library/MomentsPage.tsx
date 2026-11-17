import { Bookmark, Compass, Images, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { MomentGrid } from '../../components/MomentGrid'
import { PageHeader } from '../../components/PageHeader'
import { buttonClass } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Segmented } from '../../components/ui/Segmented'
import type { Db, Id, Moment } from '../../data/types'
import { getMoment, getProfile, momentsBy, savedMoments } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

type Tab = 'posted' | 'saved'

/** Who one of your moments has been linked with, across your shared spaces. */
export function linkedWith(db: Db, momentId: Id, meId: Id): string | null {
  const names = new Set<string>()
  for (const item of db.spaceLinks) {
    if (item.a !== momentId && item.b !== momentId) continue
    const other = getMoment(db, item.a === momentId ? item.b : item.a)
    if (other && other.ownerId !== meId) names.add(getProfile(db, other.ownerId)?.name ?? 'someone')
  }
  return names.size > 0 ? `Linked with ${[...names].join(', ')}` : null
}

/** Your library: the moments you posted (what you connect with) and the ones you saved from others. */
export default function MomentsPage() {
  const db = useDb()
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'saved' ? 'saved' : 'posted'
  const posted = momentsBy(db, me.id)
  const saved = savedMoments(db, me.id)
  const shown = tab === 'posted' ? posted : saved

  const note = (moment: Moment) => {
    if (tab === 'saved') return <span className="text-ink-muted">From {getProfile(db, moment.ownerId)?.name ?? 'someone'}</span>
    const linked = linkedWith(db, moment.id, me.id)
    return linked ? <span className="font-medium text-star-ink">{linked}</span> : <span className="text-ink-muted">Not linked yet</span>
  }

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Your moments"
        subtitle="What you post is what you connect with"
        action={
          <Link to="/post" className={buttonClass({ size: 'sm' })}>
            <Plus size={16} aria-hidden /> Post
          </Link>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-5 md:px-6">
          <Segmented
            label="Which moments"
            value={tab}
            onChange={(next: Tab) => setParams(next === 'posted' ? {} : { tab: next }, { replace: true })}
            options={[
              { value: 'posted', label: 'Posted', icon: Images, badge: posted.length },
              { value: 'saved', label: 'Saved', icon: Bookmark, badge: saved.length },
            ]}
          />
          <div className="mt-5">
            {shown.length > 0 ? (
              <MomentGrid moments={shown} note={note} />
            ) : tab === 'posted' ? (
              <EmptyState
                icon={Images}
                title="No moments yet"
                body="Post a small moment from your day. It is what you will connect to other people's moments with."
                action={
                  <Link to="/post" className={buttonClass()}>
                    <Plus size={18} aria-hidden /> Post a moment
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={Bookmark}
                title="Nothing saved yet"
                body="Save moments you would like to try. You can bring them into a shared space later."
                action={
                  <Link to="/?mode=feed" className={buttonClass()}>
                    <Compass size={18} aria-hidden /> Browse the feed
                  </Link>
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
