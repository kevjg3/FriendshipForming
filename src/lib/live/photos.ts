import { getUserId, newId } from '../store'
import { supabase } from './client'

const BUCKET = 'photos'
const ONE_YEAR_SECONDS = '31536000'

/** Upload a prepared photo into the person's own folder and return its public address. */
export async function uploadPhoto(blob: Blob, kind: 'moments' | 'avatars'): Promise<string> {
  const path = `${getUserId()}/${kind}/${newId('img')}.jpg`
  const { error } = await supabase().storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: ONE_YEAR_SECONDS, upsert: false })
  if (error) throw new Error("Couldn't upload the photo. Check your connection and try again.")
  return supabase().storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
