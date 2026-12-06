import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClass } from '../../components/ui/Button'
import { Photo } from '../../components/ui/Photo'
import { Sheet } from '../../components/ui/Sheet'
import type { Moment } from '../../data/types'
import { getProfile } from '../../lib/selectors'
import { useDb, useMe } from '../../lib/store'

interface AddMomentSheetProps {
  open: boolean
  onClose: () => void
  title: string
  hint: string
  moments: Moment[]
  onPick: (moment: Moment) => void
  circular?: boolean
}

/** Pick one of your posted or saved moments, most relevant to this space first. */
export function AddMomentSheet({ open, onClose, title, hint, moments, onPick, circular }: AddMomentSheetProps) {
  const db = useDb()
  const me = useMe()
  return (
    <Sheet open={open} onClose={onClose} title={title} desktop="center">
      <p className="text-ink-muted">{hint}</p>
      {moments.length === 0 ? (
        <div className="mt-4 rounded-card border-2 border-dashed border-line p-6 text-center">
          <p className="font-semibold">Nothing left to add</p>
          <p className="mt-1 text-sm text-ink-muted">Everything you have posted or saved is already here. Post or save a new moment first.</p>
          <Link to="/post" className={`${buttonClass({ variant: 'secondary', size: 'sm' })} mt-3`} onClick={onClose}>
            <Plus size={16} aria-hidden /> Post a moment
          </Link>
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {moments.map((moment) => {
            const owner = getProfile(db, moment.ownerId)
            return (
              <li key={moment.id}>
                <button
                  type="button"
                  className="block w-full rounded-2xl border border-line bg-surface p-2 text-left hover:border-lavender"
                  onClick={() => {
                    onPick(moment)
                    onClose()
                  }}
                >
                  <Photo photo={moment.photo} alt="" width={180} ratio={1} className={circular ? 'rounded-full' : 'rounded-xl'} />
                  <span className="mt-1.5 block truncate text-sm font-semibold">{moment.place}</span>
                  <span className="block truncate text-sm text-ink-muted">{moment.ownerId === me.id ? 'Your moment' : `Saved from ${owner?.name ?? 'someone'}`}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
