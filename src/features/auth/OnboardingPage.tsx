import { Camera, LoaderCircle, LogOut } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { exploreHref } from '../explore/useExplore'
import { z } from 'zod'
import { InterestPicker } from '../../components/InterestPicker'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { toast } from '../../components/ui/Toast'
import { NEIGHBORHOODS } from '../../data/taxonomy'
import { actConfirmed } from '../../lib/act'
import { useSessionDraft } from '../../lib/drafts'
import { signOut } from '../../lib/live/backend'
import { AVATAR_EDGE } from '../../lib/photo'
import { discoverMoments } from '../../lib/selectors'
import { getDb, useUserId } from '../../lib/store'
import { preparePhoto } from '../../lib/upload'

const NAME_LIMIT = 40
const BIO_LIMIT = 160
const INPUT = 'mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none'

const profileForm = z.object({
  name: z.string().trim().min(1, 'Add the name people will see.').max(NAME_LIMIT),
  neighborhood: z.enum(NEIGHBORHOODS, { message: 'Choose your neighborhood.' }),
  bio: z.string().trim().max(BIO_LIMIT),
  interestIds: z.array(z.string()).min(1, 'Pick at least one interest so the map can place you.'),
})
const setupDraft = z.object({ name: z.string(), avatar: z.string(), neighborhood: z.string(), bio: z.string(), interestIds: z.array(z.string()) })

/** First run after signing up: the few things the app needs to place you in the constellation. */
export default function OnboardingPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const userId = useUserId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [draft, setDraft, clearDraft] = useSessionDraft(`moment.profile-draft.${userId}`, setupDraft, { name: '', avatar: '', neighborhood: '', bio: '', interestIds: [] })
  const { name, avatar, neighborhood, bio, interestIds } = draft
  const setName = (name: string) => setDraft((current) => ({ ...current, name }))
  const setAvatar = (avatar: string) => setDraft((current) => ({ ...current, avatar }))
  const setNeighborhood = (neighborhood: string) => setDraft((current) => ({ ...current, neighborhood }))
  const setBio = (bio: string) => setDraft((current) => ({ ...current, bio }))
  const setInterestIds = (interestIds: string[]) => setDraft((current) => ({ ...current, interestIds }))
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      setAvatar(await preparePhoto(file, 'avatars', AVATAR_EDGE))
    } catch (problem: unknown) {
      toast.error(problem instanceof Error ? problem.message : 'That photo could not be used.')
    } finally {
      setUploading(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    const parsed = profileForm.safeParse({ name, neighborhood, bio, interestIds })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check the form.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      const profile = { id: userId, avatar, ...parsed.data }
      if (await actConfirmed({ type: 'createProfile', profile }, "Couldn't save your profile. Please try again.")) {
        clearDraft()
        if (location.pathname === '/' && !location.search) {
          const firstInterest = profile.interestIds.find((id) => discoverMoments(getDb(), profile, [id]).length > 0)
          navigate(exploreHref({ mode: 'feed', interests: firstInterest ? [firstInterest] : [] }), { replace: true })
        }
      }
    } finally { setSaving(false) }
  }

  return (
    <main className="min-h-dvh bg-canvas pt-safe">
      <form onSubmit={(event) => void submit(event)} noValidate className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <div>
          <p className="text-sm font-semibold text-ink-muted">Welcome to Moment</p>
          <h1 className="font-display text-3xl">Tell people a little about you</h1>
          <p className="mt-1 text-ink-muted">Others see your first name, photo, neighborhood and interests. Your “about you” line is shown only to people you connect with.</p>
        </div>

        <div className="flex items-center gap-4">
          <Avatar profile={{ name: name || '?', avatar }} size={72} />
          <Button variant="secondary" icon={uploading ? LoaderCircle : Camera} disabled={uploading} onClick={() => fileInput.current?.click()}>
            {uploading ? 'Uploading…' : avatar ? 'Change photo' : 'Add a photo'}
          </Button>
          <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => void onFile(event.target.files?.[0])} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="font-semibold">First name</span>
            <input value={name} maxLength={NAME_LIMIT} autoComplete="given-name" onChange={(event) => setName(event.target.value)} className={INPUT} />
          </label>
          <label className="block">
            <span className="font-semibold">Neighborhood</span>
            <select value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} className={`${INPUT} min-h-[46px]`}>
              <option value="" disabled>
                Choose…
              </option>
              {NEIGHBORHOODS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="font-semibold">About you (optional)</span>
          <textarea value={bio} maxLength={BIO_LIMIT} rows={2} onChange={(event) => setBio(event.target.value)} placeholder="New to the city, always looking for a good bookshop…" className={INPUT} />
        </label>

        <fieldset>
          <legend className="font-semibold">What are you into?</legend>
          <p className="mb-2 text-sm text-ink-muted">Choose at least one. We’ll use your interests to suggest moments in your Feed. You can change them in Profile.</p>
          <InterestPicker value={interestIds} onChange={setInterestIds} />
        </fieldset>

        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 font-medium text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
          <Button type="submit" disabled={uploading || saving}>
            {saving ? 'Saving profile…' : 'Start exploring'}
          </Button>
          <Button variant="ghost" icon={LogOut} onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </form>
    </main>
  )
}
