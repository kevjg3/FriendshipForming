import { resizeImage, resizeImageBlob } from './photo'
import { getMode } from './store'

/**
 * Prepare a photo someone picked and return what to store as the photo: an uploaded file's address
 * with real accounts, or the resized image itself in the demo.
 */
export async function preparePhoto(file: File, kind: 'moments' | 'avatars', maxEdge: number): Promise<string> {
  if (getMode() === 'demo') return resizeImage(file, maxEdge)
  const [{ uploadPhoto }, blob] = await Promise.all([import('./live/photos'), resizeImageBlob(file, maxEdge)])
  return uploadPhoto(blob, kind)
}
