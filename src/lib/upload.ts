import { resizeImage, resizeImageBlob } from './photo'
import { getMode, getUserId } from './store'
import { toast } from '../components/ui/Toast'

/**
 * Prepare a photo someone picked and return what to store as the photo: an uploaded file's address
 * with real accounts, or the resized image itself in the demo.
 */
export async function preparePhoto(file: File, kind: 'moments' | 'avatars', maxEdge: number): Promise<string> {
  if (getMode() === 'demo') return resizeImage(file, maxEdge)
  const account = getUserId()
  const [{ uploadPhoto }, blob] = await Promise.all([import('./live/photos'), resizeImageBlob(file, maxEdge)])
  if (account !== getUserId()) throw new Error('Your account changed. Choose the photo again.')
  return uploadPhoto(blob, kind)
}

export async function cleanupMomentPhoto(photo: string): Promise<void> {
  if (getMode() !== 'live' || !photo) return
  try {
    const { removeUnusedMomentPhoto } = await import('./live/photos')
    await removeUnusedMomentPhoto(photo)
  } catch {
    toast.info('The photo could not be cleaned up yet.', { label: 'Retry cleanup', run: () => { void cleanupMomentPhoto(photo) } })
  }
}
