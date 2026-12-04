import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'star' | 'go' | 'danger' | 'destructive'
type ButtonSize = 'md' | 'sm'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-canvas hover:bg-ink/85 active:bg-ink/75',
  secondary: 'border border-ink/20 bg-surface text-ink hover:bg-canvas active:bg-line',
  ghost: 'text-lavender-ink hover:bg-lavender-soft active:bg-lavender/40',
  star: 'bg-star text-sky hover:brightness-95 active:brightness-90',
  go: 'bg-go text-sky hover:brightness-95 active:brightness-90',
  danger: 'border border-danger/30 bg-surface text-danger hover:bg-danger-soft',
  /** Solid red: for the final, confirming step of something that cannot be undone in one tap, and a chosen "Can't make it". */
  destructive: 'bg-danger text-surface hover:brightness-110 active:brightness-95',
}

const SIZE: Record<ButtonSize, string> = {
  md: 'min-h-11 px-5 text-base',
  sm: 'min-h-9 px-3.5 text-sm',
}

interface StyleOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  full?: boolean
}

/** Shared by <Button> and by links that should look like buttons. */
export function buttonClass({ variant = 'primary', size = 'md', full = false }: StyleOptions = {}): string {
  return [
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition select-none motion-safe:active:scale-[0.97] disabled:active:scale-100',
    'disabled:cursor-not-allowed disabled:opacity-45',
    VARIANT[variant],
    SIZE[size],
    full ? 'w-full' : '',
  ].join(' ')
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, StyleOptions {
  icon?: LucideIcon
}

export function Button({ variant, size, full, icon: Icon, className = '', children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={`${buttonClass({ variant, size, full })} ${className}`} {...rest}>
      {Icon && <Icon size={size === 'sm' ? 16 : 18} strokeWidth={2} aria-hidden />}
      {children}
    </button>
  )
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon
  /** Read by screen readers and shown as a tooltip: icon-only buttons always need one. */
  label: string
  active?: boolean
  tone?: 'surface' | 'plain'
}

export function IconButton({ icon: Icon, label, active = false, tone = 'surface', className = '', type = 'button', ...rest }: IconButtonProps) {
  const toneClass = tone === 'surface' ? 'border border-line bg-surface hover:bg-canvas' : 'hover:bg-ink/5'
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition motion-safe:active:scale-[0.94] disabled:opacity-45 disabled:active:scale-100 ${toneClass} ${active ? 'text-lavender-ink' : 'text-ink'} ${className}`}
      {...rest}
    >
      <Icon size={20} strokeWidth={1.9} fill={active ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}
