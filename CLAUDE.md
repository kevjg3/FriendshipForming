# Moment Constellation (CIS 4120 A5)

Social discovery web app: interest feed + constellation map → connect moments → shared space → chat + plan.

**Read `docs/PLAN.md` first.** It holds the approved stack, Meeting II technical requirements, screen-by-screen spec, prototype/brief reconciliations, and the 11/11 critique revision (which overrides earlier sections).

Status: Hello World (`/`) and Hello Styles (`/styles`) built. Design tokens live in `src/index.css` `@theme`.

Key decisions:
- Laptop AND phone are both first-class: every screen polished at 390×844 and 1440×900 (mobile-first Tailwind; see "Mobile parity" in PLAN).
- React 19 + TS + Vite, Tailwind v4, React Flow, dnd-kit (outside canvas only), Motion, lucide-react, Supabase, Vercel.
- Every drag gesture has a button/keyboard fallback. No AI features; plan suggestions are rule-based.
- No star/sparkle icons on social actions.
- Credit all AI-generated code in AI-ATTRIBUTION.md (course rule).

Deployment (see "Deployment layout" in PLAN):
- `hello` branch is FROZEN (Hello World/Styles at https://friendship-forming.vercel.app, Vercel project `cis-4120-a5`). Never commit app work to it.
- `main` = real app, Vercel project `friendship-forming-app`. Work on feature branches off `main`.
