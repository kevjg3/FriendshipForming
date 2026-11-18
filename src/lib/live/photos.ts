import { getUserId, newId } from '../store'
import { supabase } from './client'
import { SUPABASE_URL } from './config'
import { ownedMomentPhotoPath, ownedPhotoPath } from './photoPath'

const BUCKET = 'photos'
const ONE_YEAR_SECONDS = '31536000'

/** Upload a prepared photo into the person's own folder and return its public address. */
export async function uploadPhoto(blob: Blob, kind: 'moments' | 'avatars'): Promise<string> {
  const path = `${getUserId()}/${kind}/${newId('img')}.jpg`
  const { error } = await supabase().storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: ONE_YEAR_SECONDS, upsert: false })
  if (error) throw new Error("Couldn't upload the photo. Check your connection and try again.")
  return supabase().storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/** Check both server references and this tab's other drafts before removing an abandoned upload. */
export async function removeUnusedMomentPhoto(photo: string): Promise<void> {
  const path = ownedMomentPhotoPath(photo, SUPABASE_URL ?? '', getUserId())
  if (!path) return
  try {
    for (let index = 0; index < sessionStorage.length; index++) {
      const key = sessionStorage.key(index)
      if (key?.startsWith(`moment.post-draft.${getUserId()}.`) && JSON.parse(sessionStorage.getItem(key) ?? '{}').photo === photo) return
    }
  } catch { return } // If drafts cannot be inspected, retain the file.
  const [moments, profiles] = await Promise.all([
    supabase().from('moments').select('id').eq('photo', photo).limit(1),
    supabase().from('profiles').select('id').eq('avatar', photo).limit(1),
  ])
  if (moments.error || profiles.error) throw new Error('Photo references could not be checked.')
  if (moments.data.length || profiles.data.length) return
  const { error } = await supabase().storage.from(BUCKET).remove([path])
  if (error) throw error
}

/**
 * Remove every photo in the signed-in person's folder (used when deleting the account): whatever the
 * folder lists, plus the photos their moments and avatar point at, in case listing misses any.
 * Returns how many could not be removed.
 */
export async function removeAllMyPhotos(known: readonly string[]): Promise<number> {
  const storage = supabase().storage.from(BUCKET)
  const userId = getUserId()
  const paths = new Set(known.map((photo) => ownedPhotoPath(photo, SUPABASE_URL ?? '', userId)).filter((path): path is string => Boolean(path)))
  for (const kind of ['moments', 'avatars'] as const) {
    const folder = `${userId}/${kind}`
    const { data } = await storage.list(folder, { limit: 1000 })
    for (const file of data ?? []) paths.add(`${folder}/${file.name}`)
  }
  if (paths.size === 0) return 0
  const { data, error } = await storage.remove([...paths])
  if (error) return paths.size
  return Math.max(0, paths.size - (data?.length ?? 0))
}
