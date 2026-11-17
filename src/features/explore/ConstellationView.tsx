import { CircleDot, Images, Users } from 'lucide-react'
import { Segmented } from '../../components/ui/Segmented'
import { InterestsCanvas } from './InterestsCanvas'
import { MomentsCanvas } from './MomentsCanvas'
import { PeopleCanvas } from './PeopleCanvas'
import { useExplore, type GraphView } from './useExplore'

const VIEWS = [
  { value: 'interests', label: 'Interests', icon: CircleDot },
  { value: 'moments', label: 'Moments', icon: Images },
  { value: 'people', label: 'People', icon: Users },
] as const

/** The constellation, at three levels: interests, the moments under them, and the people behind those. */
export function ConstellationView() {
  const explore = useExplore()
  return (
    <div className="sky absolute inset-0 overflow-hidden">
      {explore.view === 'interests' && <InterestsCanvas />}
      {explore.view === 'moments' && <MomentsCanvas />}
      {explore.view === 'people' && <PeopleCanvas />}
      <div className="absolute top-3 left-3 z-10">
        <Segmented label="Constellation level" size="sm" value={explore.view} options={VIEWS} onChange={(view: GraphView) => explore.set({ view, focus: null })} />
      </div>
    </div>
  )
}
