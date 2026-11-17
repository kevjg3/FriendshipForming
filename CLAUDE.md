# Moment Constellation (CIS 4120 A5)

Social discovery web app: interest feed + constellation map → connect moments → shared space → chat + plan.

**Read `docs/PLAN.md` first.** It holds the approved stack, Meeting II technical requirements, screen-by-screen spec, prototype/brief reconciliations, and the 11/11 critique revision (which overrides earlier sections).

End-of-course deliverables (individual portfolio case study, 12/7 Google Slides talk, synopsis doc): read `docs/DELIVERABLES.md` before starting any of them. It holds the verbatim course and portfolio requirements, an analysis of 3 reference portfolios, the chosen design direction, and where the process evidence lives (`docs/process/`).

Status: application built on branch `feat/app-core` (see `tasks/todo.md`). It is a real app: with a Supabase project configured (`SETUP.md`) people sign up and everything syncs live; without one it runs the offline demo with sample people (`src/lib/demo.ts`). Database access rules live in `supabase/migrations/` and are tested in `supabase/tests/`. Hello World is at `/hello`, Hello Styles at `/styles`. Design tokens live in `src/index.css` `@theme`; maps sit inside the `.sky` scope (same token names, night values) and cards floating over a map add `.paper`.

Where things are:
- Every data change is an action in `src/lib/actions.ts` (pure reducer). Screens call `act(...)` and read through `src/lib/selectors.ts`.
- Connect/merge rules: `src/lib/rules.ts`. One rule set for drag, tap and list paths.
- All graph screens use `src/canvas/Canvas.tsx` (React Flow) with node types in `src/canvas/nodes.tsx`.
- Run `npm test` (unit) and `npm run test:e2e` (Playwright, laptop + phone) before merging.

Key decisions:
- Laptop AND phone are both first-class: every screen polished at 390×844 and 1440×900 (mobile-first Tailwind; see "Mobile parity" in PLAN).
- React 19 + TS + Vite, Tailwind v4, React Flow, dnd-kit (outside canvas only), Motion, lucide-react, Supabase, Vercel.
- Every drag gesture has a button/keyboard fallback. No AI features; plan suggestions are rule-based.
- No star/sparkle icons on social actions.
- Credit all AI-generated code in AI-ATTRIBUTION.md (course rule).

Deployment (see "Deployment layout" in PLAN):
- `hello` branch is FROZEN (Hello World/Styles at https://friendship-forming.vercel.app, Vercel project `cis-4120-a5`). Never commit app work to it.
- `main` = real app, Vercel project `friendship-forming-app`. Work on feature branches off `main`.
