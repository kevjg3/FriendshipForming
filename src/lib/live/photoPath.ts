/** Only the current account's uploaded moment files can be cleaned up by the post flow. */
export function ownedMomentPhotoPath(photo: string, projectUrl: string, userId: string): string | null {
  try {
    const url = new URL(photo), project = new URL(projectUrl)
    const prefix = `/storage/v1/object/public/photos/${userId}/moments/`
    if (!userId || url.origin !== project.origin || !url.pathname.startsWith(prefix) || url.search || url.hash) return null
    const filename = url.pathname.slice(prefix.length)
    if (!/^img-[a-z0-9-]+\.jpg$/.test(filename)) return null
    return `${userId}/moments/${filename}`
  } catch { return null }
}

/** A moment or avatar file in the current account's own folder (for removing them with the account). */
export function ownedPhotoPath(photo: string, projectUrl: string, userId: string): string | null {
  try {
    const url = new URL(photo), project = new URL(projectUrl)
    const match = /^\/storage\/v1\/object\/public\/photos\/([^/]+)\/(moments|avatars)\/(img-[a-z0-9-]+\.jpg)$/.exec(url.pathname)
    if (!userId || url.origin !== project.origin || url.search || url.hash || !match || match[1] !== userId) return null
    return `${userId}/${match[2]}/${match[3]}`
  } catch { return null }
}
