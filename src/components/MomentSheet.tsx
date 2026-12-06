import { MomentDiscussion } from './MomentDiscussion'
import { TaggedFriends } from './TaggedFriends'
import { ConnectionTip } from './ConnectionTip'
import { DeleteMoment } from './DeleteMoment'
import { MomentConnections } from './MomentConnections'
import { Bookmark, CalendarDays, Link2, MapPin, Network } from 'lucide-react'
import { Link, useMatch } from 'react-router'
import { neighborhoodDistance } from '../features/explore/discoveryLocation'
import { momentGraphHref, useExplore, useMomentSheet } from '../features/explore/useExplore'
import { matchHref, matchMoment } from '../features/explore/useMapMatches'
import { formatInterests } from '../lib/interests'
import { discoverMoments, getMoment, getProfile, isSaved } from '../lib/selectors'
import { overlapScore } from '../lib/score'
import { useDb, useMe } from '../lib/store'
import { formatDate } from '../lib/time'
import { toggleSave } from './MomentCard'
import { momentCta } from './momentCta'
import { SharedLine } from './SharedLine'
import { Avatar } from './ui/Avatar'
import { Button, buttonClass } from './ui/Button'
import { InterestTag } from './ui/Chip'
import { Photo } from './ui/Photo'
import { Sheet } from './ui/Sheet'

const RELATED_COUNT = 3

/** Moment detail. Opens over any screen from `?m=<id>`: a bottom sheet on phones, a side panel on laptops. */
export function MomentSheet() {
  const db = useDb()
  const me = useMe()
  const sheet = useMomentSheet()
  const onExplore = useMatch('/')
  const { mode, view } = useExplore()
  const moment = sheet.openId ? getMoment(db, sheet.openId) : undefined
  const owner = moment ? getProfile(db, moment.ownerId) : undefined

  if (!moment || !owner) {
    return (
      <Sheet open={Boolean(sheet.openId)} onClose={sheet.close} title="Moment not found">
        <p className="text-ink-muted">This moment may have been removed.</p>
      </Sheet>
    )
  }

  const mine = owner.id === me.id
  const saved = isSaved(db, me.id, moment.id)
  const cta = momentCta(db, me.id, moment)
  const onMomentsMap = Boolean(onExplore && mode === 'constellation' && view === 'moments')
  const match = onMomentsMap && !mine ? matchMoment(db, me.id, moment) : undefined
  const distance = onMomentsMap && !mine ? neighborhoodDistance(me.neighborhood, moment.neighborhood) : undefined
  const action = match ? { to: matchHref(match), label: 'Connect moments', icon: Link2, variant: 'primary' as const } : cta
  const related = discoverMoments(db, me, [])
    .filter((other) => other.id !== moment.id && overlapScore(other.interestIds, moment.interestIds) > 0)
    .sort((a, b) => overlapScore(b.interestIds, moment.interestIds) - overlapScore(a.interestIds, moment.interestIds))
    .slice(0, RELATED_COUNT)


  return (
    <Sheet
      open
      onClose={sheet.close}
      title={mine ? 'Your moment' : `${owner.name}'s moment`}
      footer={
        <div className="flex items-center gap-2">
          {action?.to ? (
            <Link replace to={action.to} className={`${buttonClass({ variant: action.variant })} flex-1`}>
              <action.icon size={18} aria-hidden /> {action.label}
            </Link>
          ) : (
            <Link replace to="/profile" className={`${buttonClass({ variant: 'secondary' })} flex-1`}>
              Your moments
            </Link>
          )}
          {!mine && (
            <Button variant="secondary" icon={Bookmark} aria-pressed={saved} onClick={() => toggleSave(me.id, moment, saved)}>
              {saved ? 'Saved' : 'Save'}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <Photo photo={moment.photo} alt={`${moment.place}: ${moment.caption}`} width={420} ratio={1} className="rounded-card" eager />
        <Link replace to={`/profile/${owner.id}`} className="flex items-center gap-3 rounded-full">
          <Avatar profile={owner} size={44} />
          <span>
            <span className="block font-semibold">{mine ? 'You' : owner.name}</span>
            <span className="text-sm text-ink-muted">{owner.neighborhood}</span>
          </span>
        </Link>
        <p className="text-lg">{moment.caption}</p>
        <TaggedFriends moment={moment} />
        <MomentDiscussion key={moment.id + me.id} moment={moment} />
        <MomentConnections momentId={moment.id} replaceOnNavigate />
        <dl className="space-y-1.5 text-ink-muted">
          <div className="flex items-center gap-2">
            <MapPin size={16} aria-hidden />
            <dt className="sr-only">Place</dt>
            <dd>
              {moment.place} · {moment.neighborhood}
              {distance !== undefined && <span className="block text-sm">
                {distance === 0 ? 'Same listed neighborhood'
                  : distance < 1 ? 'Neighborhood centers are less than 1 mi apart' : `About ${Math.round(distance)} mi between neighborhood centers`}
              </span>}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays size={16} aria-hidden />
            <dt className="sr-only">Date</dt>
            <dd>{formatDate(moment.date)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap gap-1.5">
          {moment.interestIds.map((id) => (
            <InterestTag key={id} id={id} />
          ))}
        </div>
        {onMomentsMap && moment.activity && <p className="text-sm text-ink-muted">{moment.activity}</p>}
        {match ? <ConnectionTip hint={`You and ${owner.name} both posted about ${formatInterests(match.shared, 3)}.`} />
          : cta?.hint && <ConnectionTip hint={cta.hint} action={cta.hintAction} />}
        {!mine && <SharedLine mine={me.interestIds} theirs={moment.interestIds} />}
        <Link replace to={momentGraphHref(moment)} className={buttonClass({ variant: 'ghost', size: 'sm' })}>
          <Network size={16} aria-hidden /> See where this sits on the map
        </Link>

        {related.length > 0 && (
          <section aria-labelledby="related-heading" className="border-t border-line pt-4">
            <h3 id="related-heading" className="text-sm font-semibold text-ink-muted">
              Nearby in the constellation
            </h3>
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {related.map((other) => (
                <li key={other.id}>
                  <button type="button" className="block w-full text-left" onClick={() => sheet.open(other.id)}>
                    <Photo photo={other.photo} alt="" width={140} ratio={1} className="rounded-xl" />
                    <span className="mt-1 block truncate text-sm font-medium">{getProfile(db, other.ownerId)?.name}</span>
                    <span className="block truncate text-sm text-ink-muted">{other.place}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine && (
          <div className="border-t border-line pt-4">
            <DeleteMoment moment={moment} onDeleted={sheet.close} />
          </div>
        )}
      </div>
    </Sheet>
  )
}
