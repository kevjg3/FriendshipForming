import { AnimatePresence, motion } from 'motion/react'
import { WelcomeSheet } from '../../components/WelcomeSheet'
import { useSeen } from '../../lib/seen'
import { useMe } from '../../lib/store'
import { ConstellationView } from './ConstellationView'
import { ExploreHeader } from './ExploreHeader'
import { InterestBrowser } from './InterestBrowser'
import { FeedView } from './FeedView'
import { StreamView } from './StreamView'
import { useExplore } from './useExplore'
import { FADE } from '../../lib/motion'

/** Explore: three ways into the same moments. Feed is the starting view. */
export default function ExplorePage() {
  const { mode } = useExplore()
  const me = useMe()
  const [welcomed, markWelcomed] = useSeen('welcome', me.id)
  return (
    <div className="flex h-full flex-col">
      <ExploreHeader />
      <div className="relative min-h-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={mode} className="absolute inset-0" {...FADE}>
            {mode === 'feed' && <FeedView />}
            {mode === 'stream' && <StreamView />}
            {mode === 'constellation' && <ConstellationView />}
          </motion.div>
        </AnimatePresence>
      </div>
      <InterestBrowser />
      <WelcomeSheet open={!welcomed} onClose={markWelcomed} />
    </div>
  )
}
