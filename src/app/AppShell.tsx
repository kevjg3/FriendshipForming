import { Compass, MessageCircle, Plus, Users, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { MomentSheet } from '../components/MomentSheet'
import { Avatar } from '../components/ui/Avatar'
import { Toaster } from '../components/ui/Toast'
import { EASE, FADE } from '../lib/motion'
import { inboxCount, unreadTotal } from '../lib/selectors'
import { getMode, useDb, useMe } from '../lib/store'
import { DemoMenu } from './DemoMenu'
import { Logo } from './Logo'
import { RailThemeToggle } from './ThemeToggle'
import { demoMenu } from './ui'
import { useLiveNotices } from './useLiveNotices'
import { DemoIdentityBar } from './DemoIdentityBar'
import { SyncNotice } from './SyncNotice'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const LEFT: NavItem[] = [
  { to: '/', label: 'Explore', icon: Compass, end: true },
  { to: '/connections', label: 'Connections', icon: Users },
]
const RIGHT: NavItem[] = [{ to: '/chats', label: 'Chats', icon: MessageCircle }]

/** Focused flows hide the phone tab bar so the task (and the keyboard) gets the whole screen. */
const FOCUSED_ROUTE = /^\/(space|connect|post)(\/|$)/

/* The current tab is marked by a bar along its top edge as well as by colour. The bar slides between tabs. */
const ACTIVE_TAB = 'text-ink'

function ActiveBar() {
  return <motion.span layoutId="tab-active-bar" aria-hidden className="absolute top-0 h-[3px] w-8 rounded-b-full bg-ink" transition={{ duration: 0.22, ease: EASE }} />
}

interface BadgeInfo {
  count: number
  /** Read by screen readers after the count, e.g. "2 requests". */
  noun: [singular: string, plural: string]
}

function Badge({ count, noun }: BadgeInfo) {
  if (count === 0) return null
  return (
    <span className="absolute -top-1 -right-2 flex min-w-5 items-center justify-center rounded-full bg-lavender-ink px-1 text-xs font-semibold text-surface">
      <span aria-hidden>{count}</span>
      <span className="sr-only">{count} {count === 1 ? noun[0] : noun[1]}</span>
    </span>
  )
}

/**
 * The frame around every screen: a bottom tab bar on phones, a side rail on laptops. The moment
 * sheet, the demo menu and toasts live here so any screen can use them.
 */
export default function AppShell() {
  const db = useDb()
  const me = useMe()
  const { pathname } = useLocation()
  // Requests and invitations wait on Connections; unread messages on Chats.
  const badges: Record<string, BadgeInfo> = {
    '/connections': { count: inboxCount(db, me.id), noun: ['request', 'requests'] },
    '/chats': { count: unreadTotal(db, me.id), noun: ['unread message', 'unread messages'] },
  }
  const focused = FOCUSED_ROUTE.test(pathname)
  useLiveNotices()

  const railItem = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `flex w-20 flex-col items-center gap-1 rounded-2xl py-2.5 text-xs font-semibold transition ${isActive ? 'bg-canvas text-ink' : 'text-ink-muted hover:bg-canvas hover:text-ink'}`
      }
    >
      <span className="relative">
        <item.icon size={22} strokeWidth={1.9} aria-hidden />
        {badges[item.to] && <Badge {...badges[item.to]} />}
      </span>
      {item.label}
    </NavLink>
  )

  const tabItem = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? ACTIVE_TAB : 'text-ink-muted'}`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <ActiveBar />}
          <span className="relative">
            <item.icon size={22} strokeWidth={1.9} aria-hidden />
            {badges[item.to] && <Badge {...badges[item.to]} />}
          </span>
          {item.label}
        </>
      )}
    </NavLink>
  )

  return (
    <div className="fixed inset-0 flex flex-col bg-canvas text-ink">
      <SyncNotice />
      <DemoIdentityBar />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <a href="#main" className="sr-only z-[70] rounded-full bg-ink px-4 py-2 text-canvas focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to content
      </a>

      <nav aria-label="Main" className="hidden w-[96px] shrink-0 flex-col items-center gap-1.5 border-r border-line bg-surface py-4 md:flex">
        <Link to="/" aria-label="Moment home" className="mb-3 rounded-2xl">
          <Logo size={40} />
        </Link>
        {LEFT.map(railItem)}
        {RIGHT.map(railItem)}
        <Link
          to="/post"
          className="mt-2 flex w-20 flex-col items-center gap-1 rounded-2xl py-2 text-xs font-semibold text-ink hover:bg-canvas"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-star text-sky">
            <Plus size={22} strokeWidth={2.2} aria-hidden />
          </span>
          Post
        </Link>
        <RailThemeToggle />
        <span className="flex-1" />
        <NavLink
          to="/profile"
          className={({ isActive }) =>
            `flex w-20 flex-col items-center gap-1 rounded-2xl py-2 text-xs font-semibold ${isActive ? 'bg-canvas text-ink' : 'text-ink-muted hover:bg-canvas hover:text-ink'}`
          }
        >
          <Avatar profile={me} size={32} />
          Profile
        </NavLink>
        <button
          type="button"
          onClick={demoMenu.open}
          className="mt-1 w-20 rounded-2xl py-2 text-xs leading-tight font-semibold text-ink-muted hover:bg-canvas hover:text-ink"
        >
          {getMode() === 'live' ? 'Account' : 'Viewing as'}
          <span className="block truncate text-xs text-ink">{me.name}</span>
        </button>
      </nav>

      <main id="main" tabIndex={-1} className="relative min-h-0 min-w-0 flex-1 outline-none">
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center" role="status" aria-label="Loading">
              <span className="fallback-in size-8 rounded-full bg-star" />
            </div>
          }
        >
          {/* Each screen fades in with a small rise. No exit, so moving on never waits for the old screen. */}
          <motion.div key={pathname} className="h-full" initial={FADE.initial} animate={FADE.animate}>
            <Outlet />
          </motion.div>
        </Suspense>
      </main>

      {!focused && (
        <nav aria-label="Main" className="shrink-0 border-t border-line bg-surface pb-safe md:hidden">
          <div className="grid grid-cols-5 items-end">
            {LEFT.map(tabItem)}
            <Link to="/post" aria-label="Post a moment" className="flex min-h-14 items-center justify-center">
              <span className="flex size-12 -translate-y-1 items-center justify-center rounded-full bg-star text-sky shadow-lift">
                <Plus size={24} strokeWidth={2.2} aria-hidden />
              </span>
            </Link>
            {RIGHT.map(tabItem)}
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${isActive ? ACTIVE_TAB : 'text-ink-muted'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <ActiveBar />}
                  <Avatar profile={me} size={24} />
                  Profile
                </>
              )}
            </NavLink>
          </div>
        </nav>
      )}

      <MomentSheet />
      <DemoMenu />
      <Toaster />
      </div>
    </div>
  )
}
