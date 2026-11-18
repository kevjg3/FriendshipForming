import { MomentConnections } from './MomentConnections'
import { Bookmark, CalendarDays, MapPin, Network } from 'lucide-react'
import { Link } from 'react-router'
import { momentGraphHref, useMomentSheet } from '../features/explore/useExplore'
import { actConfirmed } from '../lib/act'
import { cleanupMomentPhoto } from '../lib/upload'
import { canDeleteMoment, discoverMoments, getMoment, getProfile, isSaved } from '../lib/selectors'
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
import { toast } from './ui/Toast'

const RELATED_COUNT = 3

/** Moment detail. Opens over any screen from `?m=<id>`: a bottom sheet on phones, a side panel on laptops. */
export function MomentSheet() {
  const db = useDb()
  const me = useMe()
  const sheet = useMomentSheet()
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
  const related = discoverMoments(db, me, [])
    .filter((other) => other.id !== moment.id && overlapScore(other.interestIds, moment.interestIds) > 0)
    .sort((a, b) => overlapScore(b.interestIds, moment.interestIds) - overlapScore(a.interestIds, moment.interestIds))
    .slice(0, RELATED_COUNT)

  // The reducer refuses to delete a moment that a connection or shared space depends on; the button says so up front.
  const inUse = !canDeleteMoment(db, moment.id)
  const remove = async () => {
    if (inUse || !await actConfirmed({ type: 'deleteMoment', momentId: moment.id })) return
    sheet.close()
    toast.info('Moment deleted')
    void cleanupMomentPhoto(moment.photo)
  }

  return (
    <Sheet
      open
      onClose={sheet.close}
      title={mine ? 'Your moment' : `${owner.name}'s moment`}
      footer={
        <div className="flex items-center gap-2">
          {cta?.to ? (
            <Link to={cta.to} className={`${buttonClass({ variant: cta.variant })} flex-1`}>
              <cta.icon size={18} aria-hidden /> {cta.label}
            </Link>
          ) : (
            <Link to="/profile" className={`${buttonClass({ variant: 'secondary' })} flex-1`}>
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
        <Link to={`/profile/${owner.id}`} className="flex items-center gap-3 rounded-full" onClick={sheet.close}>
          <Avatar profile={owner} size={44} />
          <span>
            <span className="block font-semibold">{mine ? 'You' : owner.name}</span>
            <span className="text-sm text-ink-muted">{owner.neighborhood}</span>
          </span>
        </Link>
        <p className="text-lg">{moment.caption}</p>
        <MomentConnections momentId={moment.id} />
        <dl className="space-y-1.5 text-ink-muted">
          <div className="flex items-center gap-2">
            <MapPin size={16} aria-hidden />
            <dt className="sr-only">Place</dt>
            <dd>
              {moment.place} · {moment.neighborhood}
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
        {cta?.hint && <p className="text-sm text-ink-muted">{cta.hint}</p>}
        {!mine && <SharedLine mine={me.interestIds} theirs={moment.interestIds} />}
        <Link to={momentGraphHref(moment)} className={buttonClass({ variant: 'ghost', size: 'sm' })}>
          <Network size={16} aria-hidden /> See where this sits in the constellation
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
                    <span className="block truncate text-[13px] text-ink-muted">{other.place}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine && (
          <div className="border-t border-line pt-4">
            <Button variant="danger" size="sm" disabled={inUse} onClick={() => void remove()}>
              Delete this moment
            </Button>
            {inUse && <p className="mt-2 text-sm text-ink-muted">This moment is part of a connection or shared space, so it stays.</p>}
          </div>
        )}
      </div>
    </Sheet>
  )
}
