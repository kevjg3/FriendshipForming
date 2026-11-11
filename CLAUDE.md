# Moment Constellation (CIS 4120 A5)

Social discovery web app: interest feed + constellation map → connect moments → shared space → chat + plan.

**Read `docs/PLAN.md` first.** It holds the approved stack, Meeting II technical requirements, screen-by-screen spec, prototype/brief reconciliations, and the 11/11 critique revision (which overrides earlier sections).

Status: Hello World (`/`) and Hello Styles (`/styles`) built. Design tokens live in `src/index.css` `@theme`.

Key decisions:
- Laptop-first responsive web app (1440×900 primary, works at 390px on phone).
- React 19 + TS + Vite, Tailwind v4, React Flow, dnd-kit (outside canvas only), Motion, lucide-react, Supabase, Vercel.
- Every drag gesture has a button/keyboard fallback. No AI features; plan suggestions are rule-based.
- No star/sparkle icons on social actions.
- Credit all AI-generated code in AI-ATTRIBUTION.md (course rule).
