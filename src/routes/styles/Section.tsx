import type { ReactNode } from 'react'

interface SectionProps {
  id: string
  title: string
  note?: string
  children: ReactNode
}

export function Section({ id, title, note, children }: SectionProps) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-line py-10">
      <p className="text-[13px] font-semibold uppercase tracking-wider text-ink-muted">{id}</p>
      <h2 className="mt-1 font-display text-2xl text-ink">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-sm text-ink-muted">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}

interface LabelProps {
  children: ReactNode
}

export function Label({ children }: LabelProps) {
  return <p className="mt-2 text-sm text-ink-muted">{children}</p>
}
