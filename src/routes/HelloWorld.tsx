import { Link } from 'react-router'

export default function HelloWorld() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <h1 className="font-display text-5xl text-ink">Hello World!</h1>
      <p className="text-ink-muted">Friendship Forming · CIS 4120 Final Project</p>
      <Link
        to="/styles"
        className="rounded-full bg-lavender px-5 py-2.5 font-semibold text-ink hover:brightness-95"
      >
        View Hello Styles
      </Link>
    </main>
  )
}
