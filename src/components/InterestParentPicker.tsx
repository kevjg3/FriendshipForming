import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { allRoots, childrenOf, interestName, interestPath } from '../lib/interests'

const row = 'flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm hover:bg-lavender-soft focus-visible:bg-lavender-soft'
const panel = 'max-h-64 min-w-0 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-md'

export function InterestParentPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [branch, setBranch] = useState('')
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const roots = useRef<HTMLDivElement>(null)
  const subtopics = useRef<HTMLDivElement>(null)
  const compact = () => matchMedia('(max-width: 639px), (hover: none)').matches
  const label = value ? interestPath(value) : 'As its own interest'

  useEffect(() => {
    if (!open) return
    roots.current?.querySelector('button')?.focus()
    const outside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  function choose(id: string) {
    onChange(id)
    close()
  }

  function enter(id: string) {
    setBranch(id)
    requestAnimationFrame(() => subtopics.current?.querySelector<HTMLButtonElement>('[data-use-category]')?.focus())
  }

  function back() {
    const previous = branch
    setBranch('')
    requestAnimationFrame(() => roots.current?.querySelector<HTMLButtonElement>(`[data-id="${CSS.escape(previous)}"]`)?.focus())
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const button = event.target as HTMLButtonElement
    const group = button.parentElement
    if (event.key === 'Escape') close()
    else if (event.key === 'ArrowLeft' && group === subtopics.current) back()
    else if (event.key === 'ArrowRight' && button.dataset.id && childrenOf(button.dataset.id).length) enter(button.dataset.id)
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const items = Array.from(group?.querySelectorAll('button') ?? []).filter(item => item.getClientRects().length > 0)
      const step = event.key === 'ArrowDown' ? 1 : -1
      items[(items.indexOf(button) + step + items.length) % items.length]?.focus()
    } else return
    event.preventDefault()
  }

  return (
    <div ref={container} className="relative min-w-0 max-w-full" onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <button ref={trigger} type="button" aria-label={`Where it belongs: ${label}`} aria-expanded={open}
        className="flex min-h-11 max-w-full items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm"
        onClick={() => { setBranch(''); setOpen(!open) }}>
        {label}<ChevronDown size={16} aria-hidden />
      </button>
      {open && <div className="absolute left-0 top-full z-20 mt-1 flex" onKeyDown={navigate}>
        <div ref={roots} className={`${panel} w-48 ${branch ? 'max-sm:hidden [@media(hover:none)]:hidden' : ''}`}>
          <button type="button" className={row} onPointerEnter={() => setBranch('')} onClick={() => choose('')}>As its own interest</button>
          {allRoots().map(root => {
            const hasChildren = childrenOf(root.id).length > 0
            return <button type="button" key={root.id} data-id={root.id}
              className={`${row} ${branch === root.id ? 'bg-lavender-soft' : ''}`}
              onPointerEnter={event => { if (event.pointerType === 'mouse' && !compact()) setBranch(hasChildren ? root.id : '') }}
              onClick={() => hasChildren && compact() ? enter(root.id) : choose(root.id)}>
              {root.name}{hasChildren && <ChevronRight size={16} className="shrink-0" aria-hidden />}
            </button>
          })}
        </div>
        {branch && <div ref={subtopics} className={`${panel} w-48`}>
          <button type="button" className={`${row} sm:[@media(hover:hover)]:hidden`} onClick={back}><ChevronLeft size={16} aria-hidden />Back</button>
          <button type="button" data-use-category className={row} onClick={() => choose(branch)}>Use {interestName(branch)}</button>
          {childrenOf(branch).map(child => <button type="button" key={child.id} className={row} onClick={() => choose(child.id)}>{child.name}</button>)}
        </div>}
      </div>}
    </div>
  )
}
