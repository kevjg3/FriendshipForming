import { Link } from 'react-router'
import { EdgeSection, FeedCardSection, NodeSection, PlanCardSection } from './ComponentSections'
import { ButtonSection, ChipToggleSection, TimeControlSection, ToastSection } from './ControlSections'
import { ColorSection, IconSection, TypographySection } from './FoundationSections'

export default function StylesPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <Link to="/hello" className="text-sm font-medium text-lavender-ink hover:underline">
        ← Hello world
      </Link>
      <h1 className="mt-4 font-display text-4xl">Hello Styles</h1>
      <p className="mt-2 max-w-2xl text-ink-muted">
        One example of every color, font, icon and component in the Moment style guide, built with Tailwind CSS
        and lucide-react.
      </p>

      <ColorSection />
      <TypographySection />
      <IconSection />
      <ButtonSection />
      <ChipToggleSection />
      <TimeControlSection />
      <FeedCardSection />
      <NodeSection />
      <EdgeSection />
      <PlanCardSection />
      <ToastSection />
    </main>
  )
}
