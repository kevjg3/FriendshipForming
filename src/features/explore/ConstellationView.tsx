import { AnimatePresence, motion } from 'motion/react'
import { InterestsCanvas } from './InterestsCanvas'
import { MapBreadcrumb } from './MapBreadcrumb'
import { MomentsCanvas } from './MomentsCanvas'
import { PeopleCanvas } from './PeopleCanvas'
import { useExplore, type GraphView } from './useExplore'
import { FADE } from '../../lib/motion'

/* The level comes in as a prop, so a level fading out keeps showing itself rather than the next one. */
function Level({ view }: { view: GraphView }) {
  return (
    <>
      {view === 'interests' && <InterestsCanvas />}
      {view === 'moments' && <MomentsCanvas />}
      {view === 'people' && <PeopleCanvas />}
    </>
  )
}

/**
 * The constellation as a drill-down: it opens on the interests, and from an interest's card you
 * go in to its moments or its people. A bar at the top says where you are and leads back out.
 */
export function ConstellationView() {
  const explore = useExplore()
  return (
    <div className="sky absolute inset-0 overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={explore.view} className="absolute inset-0" {...FADE}>
          <Level view={explore.view} />
        </motion.div>
      </AnimatePresence>
      {/* Outside the fade, so switching between moments and people leaves the bar still. */}
      {explore.view !== 'interests' && <MapBreadcrumb view={explore.view} />}
    </div>
  )
}
