import { Moon, Sun } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { toggleTheme, useIsDark } from './theme'

/** Named for what a press does, so the label and icon change with the theme. */
const useSwitch = () => (useIsDark() ? { icon: Sun, label: 'Light mode' } : { icon: Moon, label: 'Dark mode' })

/** On laptops: in the side rail, under Post. */
export function RailThemeToggle() {
  const { icon: Icon, label } = useSwitch()
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex w-20 flex-col items-center gap-1 rounded-2xl py-2.5 text-xs font-semibold text-ink-muted transition hover:bg-canvas hover:text-ink"
    >
      <Icon size={22} strokeWidth={1.9} aria-hidden />
      {label}
    </button>
  )
}

/** On phones, which have no side rail: in the menu behind your photo. */
export function MenuThemeToggle() {
  const { icon, label } = useSwitch()
  return (
    <Button variant="secondary" size="sm" icon={icon} onClick={toggleTheme} className="md:hidden">
      {label}
    </Button>
  )
}
