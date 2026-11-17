const UNSPLASH = 'https://images.unsplash.com/photo-'
const QUALITY = 72

/**
 * Photos are stored either as a fixed Unsplash photo id (seed content) or as a full/data URL
 * (uploads). Unsplash ids are requested at the size the layout needs.
 */
export function photoUrl(photo: string, width: number, height?: number): string {
  if (photo.startsWith('data:') || photo.startsWith('http') || photo.startsWith('blob:')) return photo
  const crop = height ? `&h=${height}&fit=crop&crop=entropy` : ''
  return `${UNSPLASH}${photo}?w=${width}${crop}&auto=format&q=${QUALITY}`
}

export function avatarUrl(photo: string, size: number): string {
  if (photo.startsWith('data:') || photo.startsWith('http')) return photo
  return `${UNSPLASH}${photo}?w=${size}&h=${size}&fit=crop&crop=faces&auto=format&q=${QUALITY}`
}

/* Sized for a phone screen: sharp enough to read as a photo, small enough to store and sync quickly. */
/* Sized for a phone screen: sharp enough to read as a photo, small enough to store and sync quickly. */
export const MOMENT_EDGE = 900
export const AVATAR_EDGE = 360
const UPLOAD_QUALITY = 0.72
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024

async function drawResized(file: File, maxEdge: number): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (JPG, PNG or HEIC).')
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('That photo is over 15 MB. Try a smaller one.')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That photo could not be read. Try a JPG or PNG.')
  })
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser could not prepare the photo.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

/** Shrink a chosen photo in the browser, as a file ready to upload. */
export async function resizeImageBlob(file: File, maxEdge = MOMENT_EDGE): Promise<Blob> {
  const canvas = await drawResized(file, maxEdge)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('This browser could not prepare the photo.'))), 'image/jpeg', UPLOAD_QUALITY),
  )
}

/** Shrink a chosen photo in the browser, as text that can be kept with the demo data. */
export async function resizeImage(file: File, maxEdge = MOMENT_EDGE): Promise<string> {
  return (await drawResized(file, maxEdge)).toDataURL('image/jpeg', UPLOAD_QUALITY)
}
