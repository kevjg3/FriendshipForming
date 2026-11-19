import { MotionConfig } from 'motion/react'
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import AppShell from './app/AppShell'
import { boot } from './app/boot'
import { Gate } from './app/Gate'
import { ErrorBoundary } from './app/ErrorBoundary'
import { setStatus } from './lib/store'
import ExplorePage from './features/explore/ExplorePage'
import './index.css'

/* Explore loads up front; every other screen is fetched the first time it is opened. */
const ConnectPage = lazy(() => import('./features/connect/ConnectPage'))
const ConnectionsPage = lazy(() => import('./features/connections/ConnectionsPage'))
const ChatsPage = lazy(() => import('./features/chats/ChatsPage'))
const SpacePage = lazy(() => import('./features/space/SpacePage'))
const PostPage = lazy(() => import('./features/post/PostPage'))
const ProfilePage = lazy(() => import('./features/profile/ProfilePage'))
const HelloWorld = lazy(() => import('./routes/HelloWorld'))
const StylesPage = lazy(() => import('./routes/styles/StylesPage'))

function Loading() {
  return (
    <div className="flex h-full min-h-40 items-center justify-center" role="status" aria-label="Loading">
      <span className="size-8 animate-pulse rounded-full bg-star" />
    </div>
  )
}

function NotFound() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-display text-3xl">Nothing at this address</h1>
      <Link to="/" className="rounded-full bg-ink px-5 py-2.5 font-semibold text-canvas">
        Back to Explore
      </Link>
    </div>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

void boot().catch(() => setStatus('error', 'The app could not start. Check your connection and try again.'))

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
    {/* Every Motion animation follows the system's reduce-motion setting: movement off, fades kept. */}
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route
            element={
              <Gate>
                <AppShell />
              </Gate>
            }
          >
            <Route index element={<ExplorePage />} />
            <Route path="connect/:momentId" element={<ConnectPage />} />
            <Route path="connections" element={<ConnectionsPage />} />
            <Route path="chats" element={<ChatsPage />} />
            <Route path="space/:spaceId" element={<SpacePage />} />
            {/* The old library page: its tabs now live on your profile. */}
            <Route path="moments" element={<Navigate to="/profile" replace />} />
            <Route path="post" element={<PostPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="profile/:userId" element={<ProfilePage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/hello" element={<HelloWorld />} />
          <Route path="/styles" element={<StylesPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
    </MotionConfig>
    </ErrorBoundary>
  </StrictMode>,
)
