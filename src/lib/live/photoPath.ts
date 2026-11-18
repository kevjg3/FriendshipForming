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
