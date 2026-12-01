import { Check, ExternalLink, LogOut, Palette, RotateCcw, Trash2, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../components/ui/Avatar'
import { Button, buttonClass } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { toast } from '../components/ui/Toast'
import { FEATURED_IDS } from '../data/people'
import { getMode, useDb, useMe } from '../lib/store'
import { DeleteAccount } from './DeleteAccount'
import { MenuThemeToggle } from './ThemeToggle'
import { demoMenu, useDemoMenuOpen } from './ui'

/** Signed in with a real account: who you are, and signing out. */
function AccountPanel({ close }: { close: () => void }) {
  const me = useMe()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    // The live module is loaded only when real accounts are in use.
    void import('../lib/live/backend').then((live) => setEmail(live.accountEmail()))
  }, [])

  const signOut = async () => {
    setBusy(true)
    const live = await import('../lib/live/backend')
    await live.signOut()
    close()
  }

  if (deleting) return <DeleteAccount onCancel={() => setDeleting(false)} />

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar profile={me} size={52} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{me.name}</p>
          <p className="truncate text-sm text-ink-muted">{email}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/profile" onClick={close} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
          <UserRound size={16} aria-hidden /> Your profile
        </Link>
        <Button variant="secondary" size="sm" icon={LogOut} disabled={busy} onClick={() => void signOut()}>
          {busy ? 'Signing out…' : 'Sign out'}
        </Button>
        <MenuThemeToggle />
        <Link to="/styles" onClick={close} className={buttonClass({ variant: 'ghost', size: 'sm' })}>
          <Palette size={16} aria-hidden /> Style guide
        </Link>
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setDeleting(true)} className="text-danger">
          Delete account…
        </Button>
      </div>
    </>
  )
}

/**
 * Demo mode (no server configured): anyone can step into any sample person, or open a second
 * person in another tab to watch requests, chat and plans update live. There are no passwords.
 */
function DemoPanel({ close }: { close: () => void }) {
  const db = useDb()
  const me = useMe()
  const [showAll, setShowAll] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const featured = db.profiles.filter((profile) => (FEATURED_IDS as readonly string[]).includes(profile.id) || profile.id === me.id)
  const people = showAll ? db.profiles : featured

  const become = async (userId: string, name: string) => {
    const { switchUser } = await import('../lib/demo')
    switchUser(userId)
    toast.info(`Now viewing as ${name}`)
    close()
  }

  const reset = async () => {
    const { resetDemo } = await import('../lib/demo')
    if (resetDemo()) toast.success('Demo data reset to the starting point')
    else toast.error("Couldn't reset. Clear this site's storage in the browser and reload.")
    close()
  }

  return (
    <>
      <p className="text-ink-muted">
        This is the demo, with sample people. Step into anyone below. To see both sides at once, open a second person in a new tab: requests, chat and plans update live.
      </p>
      <ul className="mt-4 space-y-2">
        {people.map((profile) => {
          const current = profile.id === me.id
          return (
            <li key={profile.id} className={`flex items-center gap-2 rounded-2xl border p-2 ${current ? 'border-lavender bg-lavender-soft' : 'border-line bg-surface'}`}>
              <button type="button" className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl text-left" aria-pressed={current} onClick={() => become(profile.id, profile.name)}>
                <Avatar profile={profile} size={40} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{profile.name}</span>
                  <span className="block truncate text-sm text-ink-muted">{profile.neighborhood}</span>
                </span>
                {current && <Check size={18} className="ml-auto shrink-0 text-lavender-ink" aria-label="Current" />}
              </button>
              <a
                href={`/?as=${profile.id}`}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open as ${profile.name} in a new tab`}
                title={`Open as ${profile.name} in a new tab`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink/5"
              >
                <ExternalLink size={18} aria-hidden />
              </a>
            </li>
          )
        })}
      </ul>
      {!showAll && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll(true)}>
          Show all {db.profiles.length} people
        </Button>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {confirmReset ? (
          <>
            <p className="w-full text-sm text-ink-muted">This clears every connection, message, plan and post made in this browser.</p>
            <Button variant="danger" size="sm" icon={RotateCcw} onClick={reset}>
              Yes, reset everything
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
              Keep my changes
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" size="sm" icon={RotateCcw} onClick={() => setConfirmReset(true)}>
              Reset demo data
            </Button>
            <MenuThemeToggle />
            <Link to="/styles" onClick={close} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-lavender-ink hover:bg-lavender-soft">
              <Palette size={16} aria-hidden /> Style guide
            </Link>
          </>
        )}
      </div>
    </>
  )
}

/** The menu behind your avatar: your account, or (in the demo) whose eyes you are seeing through. */
export function DemoMenu() {
  const open = useDemoMenuOpen()
  const live = getMode() === 'live'
  return (
    <Sheet open={open} onClose={demoMenu.close} title={live ? 'Your account' : 'Demo controls'} desktop="center">
      {live ? <AccountPanel close={demoMenu.close} /> : <DemoPanel close={demoMenu.close} />}
    </Sheet>
  )
}
