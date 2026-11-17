# AI Attribution

Per CIS 4120 policy, AI-generated code in this repository is credited here. The product concept, user research, sketches, style guide and design decisions are the team's; the team reviews and is responsible for all code.

| Date | Tool | Files | What it did |
|---|---|---|---|
| 2026-11-11 | Claude Code (Claude Opus 5.5) | `vite.config.ts`, `index.html`, `vercel.json`, `src/main.tsx`, `src/index.css`, `src/routes/HelloWorld.tsx`, `src/routes/styles/*` | Scaffolded the Vite + React + TypeScript app, set up Tailwind design tokens, and built the Hello World and Hello Styles pages from our style guide. |
| 2026-11-15 to 2026-11-16 | Claude Code (Claude Opus 5.5, Claude Fable 5.2) | `src/app/*`, `src/canvas/*`, `src/components/**`, `src/data/*`, `src/features/**`, `src/lib/**`, `e2e/*`, `playwright.config.ts`, `public/manifest.webmanifest`, `public/favicon.svg`, changes to `src/main.tsx`, `src/index.css`, `index.html`, `vite.config.ts` | Implemented the application from our plan (`docs/PLAN.md`): app shell, Explore (interest, moment and people constellations, feed, stream), connect flow, connections inbox, shared space (canvas, chat, plan), profile, moments library, post flow, local data layer, seed content, and unit and end-to-end tests. |

| 2026-11-17 | Claude Code (Claude Opus 5.5) | `supabase/**`, `src/lib/live/**`, `src/lib/demo.ts`, `src/lib/store.ts`, `src/lib/upload.ts`, `src/features/auth/*`, `src/app/{Gate,boot}.ts(x)`, `src/components/NoMomentsState.tsx`, `SETUP.md`, plus fixes across `src/` | Real accounts and live sync with Supabase (schema, access rules and their tests, sync layer, sign-in and profile setup, photo upload, realtime presence), user-made interests (`src/lib/interests.ts` registry, `InterestPicker`, `InterestBrowser`, growing interest ring), and fixes from an AI code review. |

## Prompts used for code

- Hello pages: "create the barebones hello world and hello styles pages that fulfill what the technical requirements from the assignment ask for"
- User-made interests: "the books, coffee, food, music, art shouldnt be the only things we can do (you should be able to create and post your own creative stuff and itll make that space for you - instead of funneling you down) ; it ideally shouldn't just be presets it should allow for all users to post stuff and what ppl see are real user posts live not just presets"
- Real accounts: "note this is the final application we are building for real users/people to actually use for themselves - not just a demo with presets; also chats and states / shared spaces should be able to be viewed by the actual people they are connecting with on their end of the application like a real social app that updates live"
- Application: "understand the plan for building this application and then go about implementing it following the guidelines with the design and interaction being novel and innovative" (the plan it refers to is `docs/PLAN.md`, written with the team from our research, prototype briefs and critique feedback)

## Code and assets from other sources

- Photos are hot-linked from Unsplash by fixed photo id (see `src/data/people.ts`, `src/data/moments.ts`).
- Open-source libraries are listed in `package.json` and the README.
