import { Bookmark, Camera, CircleHelp, Images, LoaderCircle, Lock, MapPin, MessageCircle, Pencil, Plus, Settings2, Shapes, SquareUserRound, UserMinus, UserRound, Users, UsersRound } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { demoMenu } from '../../app/ui'
import { InterestPicker } from '../../components/InterestPicker'
import { momentCta } from '../../components/momentCta'
import { MomentGrid } from '../../components/MomentGrid'
import { PageHeader } from '../../components/PageHeader'
import { SharedLine } from '../../components/SharedLine'
import { WelcomeSheet } from '../../components/WelcomeSheet'
import { Avatar, AvatarStack } from '../../components/ui/Avatar'
import { Button, buttonClass } from '../../components/ui/Button'
import { InterestTag } from '../../components/ui/Chip'
import { EmptyState } from '../../components/ui/EmptyState'
import { Segmented } from '../../components/ui/Segmented'
import { Sheet } from '../../components/ui/Sheet'
import { toast } from '../../components/ui/Toast'
import { NEIGHBORHOODS } from '../../data/taxonomy'
import type { Moment, Profile, Space } from '../../data/types'
import { act, actConfirmed } from '../../lib/act'
import { expand, formatInterests, interestName, rootOf, rootsOf, sharedInterests } from '../../lib/interests'
import { connectVerdict } from '../../lib/rules'
import { friendIds, getProfile, groupsFor, linkedWith, momentsBy, pairSpace, relationship, savedMoments, taggedMoments } from '../../lib/selectors'
import { getMode, useDb, useMe } from '../../lib/store'
import { AVATAR_EDGE } from '../../lib/photo'
import { preparePhoto } from '../../lib/upload'
import { ConnectionSheet } from '../space/ConnectionSheet'
import { PeopleControls } from './PeopleControls'

type Tab = 'moments' | 'tagged' | 'saved' | 'interests' | 'friends' | 'groups'
const BIO_LIMIT = 160
const NAME_LIMIT = 40

function EditProfileSheet({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: Profile }) {
  const [name, setName] = useState(profile.name)
  const [avatar, setAvatar] = useState(profile.avatar)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [bio, setBio] = useState(profile.bio)
  const [neighborhood, setNeighborhood] = useState(profile.neighborhood)
  const fileInput = useRef<HTMLInputElement>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      setAvatar(await preparePhoto(file, 'avatars', AVATAR_EDGE))
    } catch (problem: unknown) {
      toast.error(problem instanceof Error ? problem.message : 'That photo could not be used.')
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const save = async () => {
    if (saving) return
    const trimmed = name.trim()
    if (!trimmed) {
      toast.error('Your name cannot be empty.')
      return
    }
    setSaving(true)
    try {
      if (!await actConfirmed({ type: 'updateProfile', userId: profile.id, patch: { name: trimmed, avatar, bio: bio.trim(), neighborhood } })) return
      toast.success('Profile updated')
      onClose()
    } finally { setSaving(false) }
  }
  return (
    <Sheet open={open} onClose={() => { if (!saving) onClose() }} title="Edit profile" desktop="center" footer={<Button full disabled={uploading || saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save'}</Button>}>
      <fieldset disabled={saving} className="space-y-4">
        <div className="flex items-center gap-4">
          <Avatar profile={{ name: name || profile.name, avatar }} size={64} />
          <Button variant="secondary" size="sm" icon={uploading ? LoaderCircle : Camera} disabled={uploading} onClick={() => fileInput.current?.click()}>
            {uploading ? 'Uploading…' : 'Change photo'}
          </Button>
          <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => void onFile(event.target.files?.[0])} />
        </div>
        <label className="block">
          <span className="font-semibold">First name</span>
          <input
            value={name}
            maxLength={NAME_LIMIT}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="font-semibold">About you</span>
          <textarea
            value={bio}
            maxLength={BIO_LIMIT}
            rows={3}
            onChange={(event) => setBio(event.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none"
          />
          <span className="text-sm text-ink-muted">
            {bio.length}/{BIO_LIMIT} · only people you are connected with see this
          </span>
        </label>
        <label className="block">
          <span className="font-semibold">Neighborhood</span>
          <select value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface px-3 focus:border-lavender-ink focus:outline-none">
            {NEIGHBORHOODS.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
      </fieldset>
    </Sheet>
  )
}

/** Interests grouped under their top-level interest, most specific shown. */
function InterestSummary({ ids }: { ids: readonly string[] }) {
  const all = [...expand(ids)]
  return (
    <div className="space-y-3">
      {rootsOf(all).map((root) => {
        const under = all.filter((id) => id !== root && rootOf(id) === root)
        return (
          <div key={root} className="rounded-card border border-line bg-surface p-3">
            <p className="font-display text-lg">{interestName(root)}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{under.length > 0 ? under.map((id) => <InterestTag key={id} id={id} />) : <InterestTag id={root} />}</div>
          </div>
        )
      })}
    </div>
  )
}

/** Mounted only while you are connected, so a save that fails and rolls back cannot reopen the confirmation. */
function ConnectedActions({ space }: { space: Space }) {
  const [ending, setEnding] = useState(false)
  return (
    // Stacked on tablets, where side by side would squeeze the name and bio.
    <div className="flex flex-wrap gap-2 sm:max-lg:flex-col">
      <Link to={`/space/${space.id}`} className={buttonClass({ variant: 'star' })}>
        <MessageCircle size={18} aria-hidden /> Open shared space
      </Link>
      <Button variant="danger" icon={UserMinus} onClick={() => setEnding(true)}>
        End connection
      </Button>
      <ConnectionSheet space={space} open={ending} onClose={() => setEnding(false)} endOnly />
    </div>
  )
}

/**
 * A person's page. Your own shows everything and lets you edit it. Someone you have not connected
 * with shows only their moments and what you share: the rest opens up once you are connected.
 */
export default function ProfilePage() {
  const { userId } = useParams()
  const [params, setParams] = useSearchParams()
  const db = useDb()
  const me = useMe()
  const [editing, setEditing] = useState(false)
  const [showIntro, setShowIntro] = useState(false)
  const profile = userId ? getProfile(db, userId) : me

  if (!profile) {
    return (
      <div className="flex h-full flex-col">
        <PageHeader title="Person not found" backTo="/" />
        <div className="flex flex-1 items-center p-4">
          <EmptyState icon={UserRound} title="Nobody here" body="This account may have been deleted, or the link may be wrong." action={<Link to="/" className={buttonClass({ variant: 'secondary' })}>Back to Explore</Link>} />
        </div>
      </div>
    )
  }

  const own = profile.id === me.id
  const relation = relationship(db, me.id, profile.id)
  const connected = own || relation.kind === 'friends'
  const posted = momentsBy(db, profile.id)
  const tagged = own ? taggedMoments(db, me.id) : []
  const saved = own ? savedMoments(db, me.id) : []
  const friends = friendIds(db, profile.id).map((id) => getProfile(db, id)).filter((person): person is Profile => Boolean(person))
  const groups = groupsFor(db, profile.id)
  const requested = params.get('tab') as Tab | null
  const tabs: Array<{ value: Tab; label: string; icon: typeof Images; badge?: number }> = [
    { value: 'moments', label: 'Moments', icon: Images, badge: posted.length },
    ...(own ? [
      { value: 'tagged' as const, label: 'Tagged', icon: SquareUserRound, badge: tagged.length },
      { value: 'saved' as const, label: 'Saved', icon: Bookmark, badge: saved.length },
    ] : []),
    { value: 'interests', label: 'Interests', icon: Shapes },
    { value: 'friends', label: own ? 'Friends' : 'Connections', icon: Users, badge: connected ? friends.length : undefined },
    { value: 'groups', label: 'Groups', icon: UsersRound, badge: connected ? groups.length : undefined },
  ]
  const tab: Tab = requested && tabs.some((item) => item.value === requested) ? requested : 'moments'
  const mine = momentsBy(db, me.id)
  const connectable = posted.find((moment) => mine.some((item) => connectVerdict(db, me.id, item.id, moment.id).ok)) ?? posted[0]
  const cta = !own && connectable ? momentCta(db, me.id, connectable) : null
  const shared = sharedInterests(me.interestIds, profile.interestIds)

  const momentNote = (moment: Moment) => {
    if (!own) return null
    const linked = linkedWith(db, moment.id, me.id)
    return linked ? <span className="font-medium text-star-ink">{linked}</span> : null
  }

  const fromOwner = (moment: Moment) => <span className="text-ink-muted">From {getProfile(db, moment.ownerId)?.name ?? 'someone'}</span>

  const locked = (what: string) => (
    <EmptyState icon={Lock} title={`${profile.name}'s ${what} are private`} body={`You will see them once you and ${profile.name} are connected. Until then you see their moments and what you share.`} />
  )

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title={own ? 'Your profile' : profile.name}
        backTo={own ? undefined : '/'}
        action={
          own && (
            <Button variant="secondary" size="sm" icon={Settings2} onClick={demoMenu.open}>
              {getMode() === 'live' ? 'Account' : 'Demo controls'}
            </Button>
          )
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-4 py-6 md:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar profile={profile} size={96} decorative={false} />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-3xl">{profile.name}</h2>
              <p className="flex items-center gap-1 text-ink-muted">
                <MapPin size={16} aria-hidden /> {profile.neighborhood}, Philadelphia
              </p>
              {connected ? (
                profile.bio ? <p className="mt-1 max-w-prose">{profile.bio}</p>
                  // An empty bio on your own profile is a prompt, not a bio: muted, italic, and it opens Edit.
                  : own && (
                    <button type="button" onClick={() => setEditing(true)} className="mt-1 flex items-center gap-1.5 text-ink-muted italic underline decoration-dotted underline-offset-4 hover:text-ink">
                      <Pencil size={14} aria-hidden /> Add a line about yourself
                    </button>
                  )
              ) : (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
                  <Lock size={14} aria-hidden /> More about {profile.name} opens up once you connect.
                </p>
              )}
              {!own && <SharedLine mine={me.interestIds} theirs={profile.interestIds} className="mt-2" />}
            </div>
            <div className="flex flex-wrap gap-2">
              {own ? (
                <>
                  <Link to="/post" className={buttonClass()}>
                    <Plus size={18} aria-hidden /> Post a moment
                  </Link>
                  <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                  <Button variant="ghost" icon={CircleHelp} onClick={() => setShowIntro(true)}>
                    How Moment works
                  </Button>
                  <WelcomeSheet open={showIntro} onClose={() => setShowIntro(false)} />
                </>
              ) : relation.kind === 'friends' ? (
                <ConnectedActions key={relation.space.id} space={relation.space} />
              ) : (
                cta?.to && (
                  <Link to={cta.to} className={buttonClass({ variant: cta.variant })}>
                    <cta.icon size={18} aria-hidden /> {cta.label}
                  </Link>
                )
              )}
            </div>
          </div>

          <dl className="mt-5 flex gap-6 text-sm">
            {[
              ['Moments', posted.length],
              [own ? 'Friends' : 'Visible connections', connected ? friends.length : null],
              [own ? 'Groups' : 'Visible groups', connected ? groups.length : null],
              // Counts hidden until you connect are left out; the line under the name already says why.
            ].filter(([, value]) => value !== null).map(([label, value]) => (
              <div key={label}>
                <dd className="font-display text-2xl">{value}</dd>
                <dt className="text-ink-muted">{label}</dt>
              </div>
            ))}
          </dl>
          {!own && <PeopleControls person={profile} />}

          <div className="no-scrollbar -mx-4 mt-5 overflow-x-auto px-4">
            <Segmented label="Profile sections" value={tab} options={tabs} onChange={(next: Tab) => setParams(next === 'moments' ? {} : { tab: next }, { replace: true })} size="sm" />
          </div>

          <div className="mt-5 pb-8">
            {!own && connected && (tab === 'friends' || tab === 'groups') && <p className="mb-4 text-sm text-ink-muted">These are public or shared spaces you can access. Private connections and groups outside your network are not included.</p>}
            {tab === 'moments' &&
              (posted.length > 0 ? (
                <MomentGrid moments={posted} note={momentNote} />
              ) : (
                <EmptyState
                  icon={Images}
                  title={own ? 'No moments yet' : `${profile.name} has not posted yet`}
                  body={own ? 'Post a small moment from your day. It is what you connect with.' : 'Check back later.'}
                  action={own ? <Link to="/post" className={buttonClass()}>Post a moment</Link> : undefined}
                />
              ))}

            {tab === 'tagged' &&
              (tagged.length > 0 ? (
                <MomentGrid moments={tagged} note={fromOwner} />
              ) : (
                <EmptyState icon={SquareUserRound} title="No tagged moments yet" body="When a friend tags you in a moment, it shows up here." />
              ))}

            {tab === 'saved' &&
              (saved.length > 0 ? (
                <MomentGrid moments={saved} note={fromOwner} />
              ) : (
                <EmptyState icon={Bookmark} title="Nothing saved yet" body="Save moments you would like to try, then bring them into a shared space." />
              ))}

            {tab === 'interests' &&
              (own ? (
                <div className="max-w-2xl">
                  <p className="mb-3 text-ink-muted">Pick what you are into, then get specific. The more specific, the better the constellation can place people and moments near you.</p>
                  <InterestPicker listCreated value={profile.interestIds} onChange={(interestIds) => act({ type: 'updateProfile', userId: me.id, patch: { interestIds } })} />
                </div>
              ) : connected ? (
                <div className="max-w-2xl">
                  <InterestSummary ids={profile.interestIds} />
                </div>
              ) : shared.length > 0 ? (
                <div className="max-w-2xl">
                  <p className="mb-3 text-ink-muted">What you and {profile.name} have in common: {formatInterests(shared, 4)}.</p>
                  <InterestSummary ids={shared} />
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-muted">
                    Interests are public. These are the ones you share; their about-you line stays private until you connect.
                  </p>
                </div>
              ) : (
                locked('other interests')
              ))}

            {tab === 'friends' &&
              (!connected ? (
                locked('friends')
              ) : friends.length > 0 ? (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {friends.map((friend) => {
                    const space = pairSpace(db, profile.id, friend.id)
                    return (
                      <li key={friend.id} className="flex items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-soft">
                        <Link to={`/profile/${friend.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-full">
                          <Avatar profile={friend} size={48} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{friend.id === me.id ? 'You' : friend.name}</span>
                            <span className="block truncate text-sm text-lavender-ink">{space ? formatInterests(space.interestIds, 2) : friend.neighborhood}</span>
                          </span>
                        </Link>
                        {own && space && (
                          <Link to={`/space/${space.id}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                            <MessageCircle size={16} aria-hidden /> Space
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyState
                  icon={Users}
                  title={own ? 'No friends here yet' : 'No connections yet'}
                  body={own ? 'Connect one of your moments to someone else’s. When they accept, they show up here.' : `${profile.name} has not connected with anyone yet.`}
                  action={own ? <Link to="/" className={buttonClass()}>Explore moments</Link> : undefined}
                />
              ))}

            {tab === 'groups' &&
              (!connected ? (
                locked('groups')
              ) : groups.length > 0 ? (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {groups.map((group) => {
                    const members = group.memberIds.map((id) => getProfile(db, id)).filter((person): person is Profile => Boolean(person))
                    return (
                      <li key={group.id}>
                        <Link to={`/space/${group.id}`} className="flex items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-soft hover:border-ink/25">
                          <AvatarStack profiles={members} size={36} max={3} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{group.name}</span>
                            <span className="block truncate text-sm text-lavender-ink">{formatInterests(group.interestIds, 2)}</span>
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyState
                  icon={UsersRound}
                  title="No groups yet"
                  body={own ? 'Find a group on the People map, or pick a few people there to start one.' : `${profile.name} is not in a group yet.`}
                  action={own ? <Link to="/?view=people" className={buttonClass()}>Open the People map</Link> : undefined}
                />
              ))}
          </div>
        </div>
      </div>
      {own && <EditProfileSheet key={`${profile.id}-${editing}`} open={editing} onClose={() => setEditing(false)} profile={profile} />}
    </div>
  )
}
