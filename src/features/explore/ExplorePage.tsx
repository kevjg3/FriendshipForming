import { ConstellationView } from './ConstellationView'
import { ExploreHeader } from './ExploreHeader'
import { InterestBrowser } from './InterestBrowser'
import { FeedView } from './FeedView'
import { StreamView } from './StreamView'
import { useExplore } from './useExplore'

/** Explore: three ways into the same moments. Constellation is the default. */
export default function ExplorePage() {
  const { mode } = useExplore()
  return (
    <div className="flex h-full flex-col">
      <ExploreHeader />
      <div className="relative min-h-0 flex-1">
        {mode === 'feed' && <FeedView />}
        {mode === 'stream' && <StreamView />}
        {mode === 'constellation' && <ConstellationView />}
      </div>
      <InterestBrowser />
    </div>
  )
}
