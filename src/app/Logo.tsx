interface LogoProps {
  size?: number
}

/* Fixed colours: the mark looks the same on paper and on the sky. */
const SKY = '#1d2348'
const LIGHT = '#ffffff'
const STAR = '#ffd66b'
const PENDING = '#aeb8ff'

/** The Moment mark: three moments joined into a small constellation on a night sky. */
export function Logo({ size = 36 }: LogoProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label="Moment">
      <rect width="64" height="64" rx="16" fill={SKY} />
      <path d="M18 42 30 20l16 18" stroke={LIGHT} strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 42h28" stroke={LIGHT} strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 6" />
      <circle cx="30" cy="20" r="6.5" fill={STAR} />
      <circle cx="18" cy="42" r="5.5" fill={LIGHT} />
      <circle cx="46" cy="38" r="5.5" fill={PENDING} />
    </svg>
  )
}
