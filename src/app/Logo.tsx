interface LogoProps {
  size?: number
}

/** The Moment mark: three moments joined into a small constellation. */
export function Logo({ size = 36 }: LogoProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label="Moment">
      <rect width="64" height="64" rx="16" fill="var(--color-ink)" />
      <path d="M18 42 30 20l16 18" stroke="var(--color-canvas)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 42h28" stroke="var(--color-canvas)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 6" />
      <circle cx="30" cy="20" r="6.5" fill="var(--color-lavender)" />
      <circle cx="18" cy="42" r="5.5" fill="var(--color-canvas)" />
      <circle cx="46" cy="38" r="5.5" fill="var(--color-sage)" />
    </svg>
  )
}
