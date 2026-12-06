import { Camera, ImageUp, LoaderCircle, MapPin, Send, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { InterestPicker, mostSpecific } from '../../components/InterestPicker'
import { PageHeader } from '../../components/PageHeader'
import { Avatar } from '../../components/ui/Avatar'
import { Button, buttonClass } from '../../components/ui/Button'
import { InterestTag } from '../../components/ui/Chip'
import { Photo } from '../../components/ui/Photo'
import { toast } from '../../components/ui/Toast'
import { NEIGHBORHOODS } from '../../data/taxonomy'
import type { Moment } from '../../data/types'
import { actConfirmed } from '../../lib/act'
import { useSessionDraft } from '../../lib/drafts'
import { ancestorsOf, getInterest, INTEREST_NAME_MAX } from '../../lib/interests'
import { MOMENT_EDGE } from '../../lib/photo'
import { friendIds, getMoment, getProfile, isBlocked, rankedRoots } from '../../lib/selectors'
import { getMode, newId, useDb, useMe } from '../../lib/store'
import { toIsoDate } from '../../lib/time'
import { cleanupMomentPhoto, preparePhoto } from '../../lib/upload'
import { MAX_MAP_INTERESTS, momentGraphHref } from '../explore/useExplore'

const CAPTION_LIMIT = 140
const PLACE_LIMIT = 40
const STOP_PLACE_LIMIT = 80
const ACTIVITY_LIMIT = 80
const draftSchema = z.object({ taggedFriendIds: z.array(z.string()).default([]), activity: z.string().max(ACTIVITY_LIMIT).default(''), photo: z.string(), caption: z.string().max(CAPTION_LIMIT), place: z.string().max(STOP_PLACE_LIMIT), neighborhood: z.string(), date: z.string(), interests: z.array(z.string()) })

type Field = 'photo' | 'caption' | 'place' | 'neighborhood' | 'date' | 'interests'

const INPUT = 'mt-1 w-full rounded-xl border bg-surface px-3 py-2.5 focus:border-lavender-ink focus:outline-none'

function buildSchema(today: string, placeLimit: number) {
  return z.object({
    photo: z.string().min(1, 'Add a photo.'),
    caption: z.string().trim().min(3, 'Say a few words about the moment.').max(CAPTION_LIMIT, `Keep it under ${CAPTION_LIMIT} characters.`),
    place: z.string().trim().min(2, 'Where was this?').max(placeLimit, `Keep the place under ${placeLimit} characters.`),
    neighborhood: z.enum(NEIGHBORHOODS, { message: 'Choose a neighborhood.' }),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date.').refine((value) => value <= today, 'The date cannot be in the future.'),
    interests: z.array(z.string()).min(1, 'Tag at least one interest so the right people find it.'),
  })
}

/**
 * Post a moment: a photo, a few words, where and when, and what it is about. Once published it
 * appears on your profile, in other people's feeds, and in the constellation. Tagging it with an
 * interest nobody has used yet starts that interest for everyone.
 */
export default function PostPage() {
  const me = useMe()
  const db = useDb()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const target = getMoment(db, params.get('connect') ?? '')
  const recipient = target && target.ownerId !== me.id ? getProfile(db, target.ownerId) : undefined
  const demo = getMode() === 'demo'
  const today = toIsoDate(new Date())
  const fileInput = useRef<HTMLInputElement>(null)
  const photoButton = useRef<HTMLButtonElement>(null)
  const fileDragDepth = useRef(0)
  const sourceIds = [...new Set((params.get('i') ?? '').split(',').filter((id) => getInterest(id)))].slice(0, MAX_MAP_INTERESTS)
  const topic = params.get('topic')?.trim().slice(0, INTEREST_NAME_MAX) ?? ''
  const stopId = params.get('stop')
  const pastStop = stopId && !recipient ? db.planStops.find(stop => stop.id === stopId) : undefined
  const pastPlan = pastStop && db.plans.find(plan => plan.id === pastStop.planId && plan.status === 'archived')
  const pastSpace = pastPlan && db.spaces.find(space => space.id === pastPlan.spaceId && space.memberIds.includes(me.id))
  const sharedStop = pastSpace ? pastStop : undefined
  const placeLimit = sharedStop ? STOP_PLACE_LIMIT : PLACE_LIMIT
  const draftContext = sharedStop ? `stop:${sharedStop.id}` : recipient ? target!.id : sourceIds.length ? `interest:${sourceIds.join(',')}` : topic ? `topic:${topic}` : 'new'
  const [draft, setDraft, clearDraft] = useSessionDraft(`moment.post-draft.${me.id}.${draftContext}`, draftSchema, {
    taggedFriendIds: [], photo: '', caption: '', activity: sharedStop?.title ?? '', place: sharedStop?.place ?? '',
    neighborhood: me.neighborhood, date: sharedStop && pastPlan && pastPlan.date < today ? pastPlan.date : today,
    interests: recipient ? target!.interestIds : [...new Set((pastSpace?.interestIds ?? sourceIds).flatMap(ancestorsOf))],
  })
  const { photo, caption, place, neighborhood, date, interests } = draft
  const setPhoto = (photo: string) => setDraft((current) => ({ ...current, photo }))
  const setCaption = (caption: string) => setDraft((current) => ({ ...current, caption }))
  const setPlace = (place: string) => setDraft((current) => ({ ...current, place }))
  const setNeighborhood = (neighborhood: string) => setDraft((current) => ({ ...current, neighborhood }))
  const setDate = (date: string) => setDraft((current) => ({ ...current, date }))
  const setInterests = (interests: string[]) => setDraft((current) => ({ ...current, interests }))
  const [preparing, setPreparing] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [draggingPhoto, setDraggingPhoto] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const photoBusy = preparing || publishing
  // Interests already in use here come first in the picker.
  const suggested = useMemo(() => rankedRoots(db, me), [db, me])

  const clear = (field: Field) => setErrors((current) => ({ ...current, [field]: undefined }))

  const onFile = async (file: File | undefined) => {
    if (!file || photoBusy) return
    setPreparing(true)
    try {
      const nextPhoto = await preparePhoto(file, 'moments', MOMENT_EDGE)
      setPhoto(nextPhoto)
      if (photo !== nextPhoto) void cleanupMomentPhoto(photo)
      clear('photo')
    } catch (error: unknown) {
      setErrors((current) => ({ ...current, photo: error instanceof Error ? error.message : 'That photo could not be used.' }))
    } finally {
      setPreparing(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const removePhoto = () => {
    setPhoto('')
    clear('photo')
    photoButton.current?.focus({ preventScroll: true })
    void cleanupMomentPhoto(photo)
  }

  const connected = new Set(friendIds(db, me.id))
  const friends = db.profiles.filter(person => connected.has(person.id) && !isBlocked(db, me.id, person.id))
  const tagged = friends.filter(person => draft.taggedFriendIds.includes(person.id))

  const tags = mostSpecific(interests)

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (publishing || preparing) return
    const parsed = buildSchema(today, placeLimit).safeParse({ photo, caption, place, neighborhood, date, interests: tags })
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field
        next[field] ??= issue.message
      }
      setErrors(next)
      const first = (['photo', 'caption', 'place', 'neighborhood', 'date', 'interests'] as Field[]).find((field) => next[field])
      document.getElementById(`post-${first}`)?.focus()
      toast.error('A few things need fixing before you can post.')
      return
    }
    const moment: Moment = {
      taggedFriendIds: tagged.map(person => person.id),
      id: newId('m'), ownerId: me.id, photo: parsed.data.photo, caption: parsed.data.caption, place: parsed.data.place,
      neighborhood: parsed.data.neighborhood, date: parsed.data.date, interestIds: parsed.data.interests, activity: draft.activity.trim(), createdAt: Date.now(),
    }
    const failure = demo
      ? "Couldn't post: this browser's storage is full. Try a smaller photo or reset the demo data."
      : "Couldn't post. Check your connection and try again."
    setPublishing(true)
    try {
      if (!await actConfirmed({ type: 'postMoment', moment }, failure)) return
      clearDraft()
      toast.success('Your moment is live')
      navigate(recipient ? `/connect/${encodeURIComponent(target!.id)}?with=${encodeURIComponent(moment.id)}` : momentGraphHref(moment, { open: true }), { replace: Boolean(recipient) })
    } finally { setPublishing(false) }
  }

  const errorText = (field: Field) =>
    errors[field] && (
      <p id={`post-${field}-error`} role="alert" className="mt-1 text-sm font-medium text-danger">
        {errors[field]}
      </p>
    )
  const border = (field: Field) => (errors[field] ? 'border-danger' : 'border-line')

  return (
    <div className="flex h-full flex-col">
      <PageHeader title="Post a moment" subtitle={recipient ? `Next: connect with ${recipient.name}` : 'A small glimpse of your day · draft kept in this tab'} backTo={recipient ? `/connect/${encodeURIComponent(target!.id)}` : '/'} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <form onSubmit={(event) => void onSubmit(event)} noValidate className="mx-auto grid max-w-5xl gap-8 px-4 py-6 md:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <fieldset disabled={publishing} className="contents">
          <div className="space-y-6">
            <fieldset>
              <legend className="font-semibold">Photo</legend>
              <div
                className={`mt-2 rounded-2xl border transition-colors ${photo ? 'flex items-center gap-3 p-3' : 'border-dashed'} ${draggingPhoto ? 'border-lavender-ink bg-lavender-soft' : `${border('photo')} bg-surface`}`}
                onDragEnter={(event) => {
                  if (!event.dataTransfer.types.includes('Files')) return
                  event.preventDefault()
                  fileDragDepth.current += 1
                  if (!photoBusy) setDraggingPhoto(true)
                }}
                onDragOver={(event) => {
                  if (!event.dataTransfer.types.includes('Files')) return
                  event.preventDefault()
                  event.dataTransfer.dropEffect = photoBusy ? 'none' : 'copy'
                }}
                onDragLeave={() => {
                  fileDragDepth.current = Math.max(0, fileDragDepth.current - 1)
                  if (fileDragDepth.current === 0) setDraggingPhoto(false)
                }}
                onDrop={(event) => {
                  if (!event.dataTransfer.types.includes('Files')) return
                  event.preventDefault()
                  fileDragDepth.current = 0
                  setDraggingPhoto(false)
                  void onFile(event.dataTransfer.files[0])
                }}
              >
                {photo && (
                  <div className="w-20 shrink-0 sm:w-24"><Photo photo={photo} alt="Selected photo" width={96} ratio={1} className="rounded-xl" eager /></div>
                )}
                <div className={photo ? 'flex flex-wrap items-center gap-1' : undefined}>
                  <button
                    ref={photoButton}
                    id="post-photo"
                    type="button"
                    disabled={photoBusy}
                    onClick={() => fileInput.current?.click()}
                    aria-invalid={Boolean(errors.photo)}
                    aria-describedby={errors.photo ? 'post-photo-error' : undefined}
                    className={photo ? buttonClass({ size: 'sm', variant: 'secondary' }) : 'flex min-h-36 w-full flex-col items-center justify-center gap-1 rounded-2xl px-4 py-5 hover:bg-lavender-soft/40 focus-visible:outline-2 focus-visible:outline-lavender disabled:cursor-wait'}
                  >
                    {preparing ? <LoaderCircle size={photo ? 16 : 24} className="motion-safe:animate-spin" aria-hidden /> : <ImageUp size={photo ? 16 : 24} className="text-lavender-ink" aria-hidden />}
                    <span className="font-semibold">{preparing ? 'Preparing photo…' : photo ? 'Replace photo' : 'Upload a photo'}</span>
                    {!photo && !preparing && <span className="text-sm text-ink-muted" aria-hidden>or drag it here</span>}
                  </button>
                  {photo && <Button size="sm" variant="ghost" icon={X} disabled={photoBusy} onClick={removePhoto}>Remove photo</Button>}
                </div>
                <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden disabled={photoBusy}
                  onChange={(event) => void onFile(event.target.files?.[0])} />
              </div>
              {errorText('photo')}
              {!demo && <p className="mt-2 text-sm text-ink-muted">Your moment is discoverable by signed-in people. Anyone with its image link can also open the photo.</p>}
            </fieldset>

            <label className="block">
              <span className="font-semibold">What's the moment?</span>
              <textarea
                id="post-caption"
                value={caption}
                rows={3}
                maxLength={CAPTION_LIMIT}
                onChange={(event) => {
                  setCaption(event.target.value)
                  clear('caption')
                }}
                placeholder="Found the quietest table in the city…"
                aria-invalid={Boolean(errors.caption)}
                aria-describedby={errors.caption ? 'post-caption-error' : undefined}
                className={`${INPUT} ${border('caption')}`}
              />
              <span className="text-sm text-ink-muted tabular-nums">
                {caption.length}/{CAPTION_LIMIT}
              </span>
              {errorText('caption')}
            </label>

            <fieldset>
              <legend className="font-semibold">Tag friends (optional)</legend>
              {friends.length ? <div className="mt-2 flex flex-wrap gap-2">
                {friends.map(friend => {
                  const selected = draft.taggedFriendIds.includes(friend.id)
                  return <Button key={friend.id} size="sm" variant={selected ? 'primary' : 'secondary'} aria-pressed={selected}
                    onClick={() => setDraft(current => ({ ...current, taggedFriendIds: selected
                      ? current.taggedFriendIds.filter(id => id !== friend.id)
                      : [...current.taggedFriendIds, friend.id] }))}>
                    <Avatar profile={friend} size={24} />{friend.name}
                  </Button>
                })}
              </div> : <p className="mt-1 text-sm text-ink-muted">Once you connect with someone, you can tag them here.</p>}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="font-semibold">Place</span>
                <input
                  id="post-place"
                  value={place}
                  maxLength={placeLimit}
                  onChange={(event) => {
                    setPlace(event.target.value)
                    clear('place')
                  }}
                  placeholder="Corner Books"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.place)}
                  aria-describedby={errors.place ? 'post-place-error' : undefined}
                  className={`${INPUT} ${border('place')}`}
                />
                {errorText('place')}
              </label>
              <label className="block">
                <span className="font-semibold">Neighborhood</span>
                <select id="post-neighborhood" value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} className={`${INPUT} min-h-12 ${border('neighborhood')}`}>
                  {NEIGHBORHOODS.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                {errorText('neighborhood')}
              </label>
            </div>

            <label className="block max-w-xs">
              <span className="font-semibold">When</span>
              <input
                id="post-date"
                type="date"
                value={date}
                max={today}
                onChange={(event) => {
                  setDate(event.target.value)
                  clear('date')
                }}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? 'post-date-error' : undefined}
                className={`${INPUT} min-h-12 ${border('date')}`}
              />
              {errorText('date')}
            </label>

            <fieldset>
              <legend className="font-semibold">Interests</legend>
              <div id="post-interests" tabIndex={-1} className="mt-2 rounded-card outline-none">
                <InterestPicker
                  key={draftContext}
                  initialQuery={interests.length ? '' : topic}
                  value={interests}
                  suggested={suggested}
                  onChange={(next) => {
                    setInterests(next)
                    clear('interests')
                  }}
                />
              </div>
              {errorText('interests')}
            </fieldset>

            <label className="block">
              <span className="font-semibold">Activity to recommend (optional)</span>
              <input
                className={`${INPUT} border-line`}
                value={draft.activity}
                maxLength={ACTIVITY_LIMIT}
                onChange={event => setDraft({ ...draft, activity: event.target.value })}
                placeholder="Try a beginner climbing session"
              />
            </label>
          </div>

          <aside className="lg:sticky lg:top-4 lg:self-start">
            <p className="mb-2 text-sm font-semibold text-ink-muted">Preview</p>
            <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
              <div className="flex items-center gap-3 p-3">
                <Avatar profile={me} size={36} />
                <span className="min-w-0">
                  <span className="block font-semibold">{me.name}</span>
                  <span className="flex items-center gap-1 truncate text-sm text-ink-muted">
                    <MapPin size={14} aria-hidden /> {place.trim() || 'Place'} · {neighborhood}
                  </span>
                </span>
              </div>
              {photo ? (
                <Photo photo={photo} alt="Your photo" width={320} eager />
              ) : (
                <div className="flex aspect-[4/5] flex-col items-center justify-center gap-2 bg-canvas text-ink-muted">
                  <Camera size={28} aria-hidden />
                  <span className="text-sm">Your photo goes here</span>
                </div>
              )}
              <div className="space-y-2 p-3">
                <p className={caption.trim() ? '' : 'text-ink-muted'}>{caption.trim() || 'Your caption'}</p>
                {tagged.length > 0 && <p className="text-sm">With {tagged.map(person => person.name).join(', ')}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((id) => (
                    <InterestTag key={id} id={id} />
                  ))}
                </div>
              </div>
            </div>
            <Button type="submit" full icon={Send} className="mt-4" disabled={preparing || publishing}>
              {publishing ? 'Publishing…' : 'Publish moment'}
            </Button>
            <Button variant="ghost" full className="mt-2" disabled={publishing || preparing} onClick={() => { clearDraft(); void cleanupMomentPhoto(photo) }}>Discard draft</Button>
          </aside>
          </fieldset>
        </form>
      </div>
    </div>
  )
}
