import type { ReactNode } from 'react'
import type { Moment } from '../data/types'
import { useMomentSheet } from '../features/explore/useExplore'
import { Photo } from './ui/Photo'

interface MomentGridProps {
  moments: Moment[]
  /** Optional line under each tile, e.g. who it is connected with. */
  note?: (moment: Moment) => ReactNode
}

/** Grid of moment tiles; each opens the moment's detail sheet. */
export function MomentGrid({ moments, note }: MomentGridProps) {
  const sheet = useMomentSheet()
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {moments.map((moment) => (
        <li key={moment.id}>
          <button type="button" onClick={() => sheet.open(moment.id)} className="block w-full overflow-hidden rounded-card border border-line bg-surface text-left shadow-soft hover:border-ink/25">
            <Photo photo={moment.photo} alt={moment.caption} width={280} ratio={1} />
            <span className="block px-3 pt-2 font-semibold">
              <span className="block truncate">{moment.place}</span>
            </span>
            <span className="block truncate px-3 text-sm text-ink-muted">{moment.neighborhood}</span>
            <span className="block min-h-6 px-3 pb-2.5 text-sm">{note?.(moment)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
