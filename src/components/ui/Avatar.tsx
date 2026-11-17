import type { Profile } from '../../data/types'
import { avatarUrl } from '../../lib/photo'

interface AvatarProps {
  profile: Pick<Profile, 'name' | 'avatar'>
  size?: number
  /** Decorative avatars sit next to the person's name, so they are hidden from screen readers. */
  decorative?: boolean
  className?: string
}

/** First letter of the name, for people who have not added a photo. */
export function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

export function Avatar({ profile, size = 40, decorative = true, className = '' }: AvatarProps) {
  if (!profile.avatar) {
    return (
      <span
        role={decorative ? undefined : 'img'}
        aria-hidden={decorative || undefined}
        aria-label={decorative ? undefined : profile.name}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-lavender-soft font-display text-lavender-ink ${className}`}
      >
        {initialOf(profile.name)}
      </span>
    )
  }
  return (
    <img
      src={avatarUrl(profile.avatar, size * 2)}
      alt={decorative ? '' : profile.name}
      width={size}
      height={size}
      draggable={false}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-full bg-line object-cover ${className}`}
    />
  )
}

interface AvatarStackProps {
  profiles: ReadonlyArray<Pick<Profile, 'id' | 'name' | 'avatar'>>
  size?: number
  max?: number
}

export function AvatarStack({ profiles, size = 28, max = 4 }: AvatarStackProps) {
  const shown = profiles.slice(0, max)
  const extra = profiles.length - shown.length
  return (
    <span className="flex items-center" role="img" aria-label={profiles.map((profile) => profile.name).join(', ')}>
      {shown.map((profile, index) => (
        <Avatar key={profile.id} profile={profile} size={size} className={`border-2 border-surface ${index > 0 ? '-ml-2' : ''}`} />
      ))}
      {extra > 0 && <span className="ml-1 text-sm font-semibold text-ink-muted">+{extra}</span>}
    </span>
  )
}
