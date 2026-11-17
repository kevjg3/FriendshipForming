# AI Attribution

Per CIS 4120 policy, AI-generated code in this repository is credited here. The product concept, user research, sketches, style guide and design decisions are the team's; the team reviews and is responsible for all code.

| Date | Tool | Files | What it did |
|---|---|---|---|
| 2026-11-11 | Claude Code (Claude Opus 5.5) | `vite.config.ts`, `index.html`, `vercel.json`, `src/main.tsx`, `src/index.css`, `src/routes/HelloWorld.tsx`, `src/routes/styles/*` | Scaffolded the Vite + React + TypeScript app, set up Tailwind design tokens, and built the Hello World and Hello Styles pages from our style guide. |
| 2026-11-15 to 2026-11-16 | Claude Code (Claude Opus 5.5, Claude Fable 5.2) | `src/app/*`, `src/canvas/*`, `src/components/**`, `src/data/*`, `src/features/**`, `src/lib/**`, `e2e/*`, `playwright.config.ts`, `public/manifest.webmanifest`, `public/favicon.svg`, changes to `src/main.tsx`, `src/index.css`, `index.html`, `vite.config.ts` | Implemented the application from our plan (`docs/PLAN.md`): app shell, Explore (interest, moment and people constellations, feed, stream), connect flow, connections inbox, shared space (canvas, chat, plan), profile, moments library, post flow, local data layer, seed content, and unit and end-to-end tests. |

| 2026-11-17 | Claude Code (Claude Opus 5.5) | `supabase/**`, `src/lib/live/**`, `src/lib/demo.ts`, `src/lib/store.ts`, `src/lib/upload.ts`, `src/features/auth/*`, `src/app/{Gate,boot}.ts(x)`, `src/components/NoMomentsState.tsx`, `SETUP.md`, plus fixes across `src/` | Real accounts and live sync with Supabase (schema, access rules and their tests, sync layer, sign-in and profile setup, photo upload, realtime presence), user-made interests (`src/lib/interests.ts` registry, `InterestPicker`, `InterestBrowser`, growing interest ring), and fixes from an AI code review. |
| 2026-11-17 | Claude Code (Claude Opus 5.5) | `src/index.css`, `index.html`, `public/favicon.svg`, `public/manifest.webmanifest`, `src/app/{AppShell,Logo}.tsx`, `src/canvas/*`, `src/components/ui/{Button,Chip}.tsx`, `src/features/auth/{AuthPage,SkyHero}.tsx`, `src/features/explore/{ExploreHeader,ConstellationView,MomentsCanvas}.tsx`, `src/routes/styles/*`, small class changes across `src/features/**` | Visual polish ("Evening sky"): new tokens with a night scope for maps, single typeface, starlight/periwinkle colour meanings, shorter phone Explore header, sign-in page with a drawn constellation, map label fixes, sentence-case labels, updated style guide page. The team chose the scope and the direction from two mocks. |
| 2026-11-17 | Claude Code (Claude Opus 5.5) | `src/features/space/ConnectedMoment.tsx`, `src/lib/momentCopy.ts`, `src/canvas/{CanvasHint,DockCard}.tsx`, `e2e/clutter.spec.ts`, changes to `src/features/{space,connections,explore}/*`, `src/app/useLiveNotices.ts` | Connection moment after accepting; honest empty-state wording; measured card heights, focus dimming and ring spacing so crowded maps stay readable; overlap and accessibility tests. |

## Prompts used for code

- Connection moment: the team picked "make accepting a connection the signature moment" from a list of suggested iterations ("2 for now")
- Crowded maps and empty states: "theres sometimes (like in the demo page) when theres a ton of stuff clustered it gets hard to see / things get covered up"; "when i add stuff, or sometimes this happens where prev stuff overlaps"
- Visual polish: "/frontend-design" (design skill), then the team chose "Polish whole app", style guide "Free to change", and direction "A: Evening sky" from two rendered mocks
- Hello pages: "create the barebones hello world and hello styles pages that fulfill what the technical requirements from the assignment ask for"
- User-made interests: "the books, coffee, food, music, art shouldnt be the only things we can do (you should be able to create and post your own creative stuff and itll make that space for you - instead of funneling you down) ; it ideally shouldn't just be presets it should allow for all users to post stuff and what ppl see are real user posts live not just presets"
- Real accounts: "note this is the final application we are building for real users/people to actually use for themselves - not just a demo with presets; also chats and states / shared spaces should be able to be viewed by the actual people they are connecting with on their end of the application like a real social app that updates live"
- Application: "understand the plan for building this application and then go about implementing it following the guidelines with the design and interaction being novel and innovative" (the plan it refers to is `docs/PLAN.md`, written with the team from our research, prototype briefs and critique feedback)

## Code and assets from other sources

- Photos are hot-linked from Unsplash by fixed photo id (see `src/data/people.ts`, `src/data/moments.ts`).
- Open-source libraries are listed in `package.json` and the README.
