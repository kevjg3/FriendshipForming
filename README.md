# Moment

CIS 4120 final project. Moment helps people who are new somewhere meet others through small shared experiences instead of profiles and cold messages:

**discover a moment → see what you share → connect it to one of your own → open a shared space → chat and make a plan.**

The distinctive part is the **constellation**: interests, moments and people are laid out as a map you manipulate directly. Drag two interests together to see where they overlap; drag one of your moments onto someone else's to connect; drag a moment into the plan tray to make it a stop.

- App (branch `main`): Vercel project `friendship-forming-app`
- Hello World / Hello Styles (frozen branch `hello`): https://friendship-forming.vercel.app and `/styles`

## Run it

```bash
npm install
npm run dev
```

Open the address it prints. It works at laptop width and at phone width (try the browser's device toolbar, or open it on a phone on the same network with `npm run dev -- --host`).

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type-check and build for production |
| `npm test` | Unit tests for the app logic, and the database access rules checked against a real Postgres (Vitest) |
| `npm run test:e2e` | End-to-end tests in a real browser at laptop and phone sizes (Playwright). First time: `npx playwright install chromium-headless-shell` |
| `npm run test:e2e -- --config playwright.live.config.ts` | Live transport/recovery tests with intercepted requests and fake credentials |
| `npm run lint` | Lint |

## Real accounts or demo

- **Real accounts** (for actual use): people sign up with email, and everything they share is stored on
  the server and updates live for everyone involved, on any device. Needs a Supabase project: see
  [SETUP.md](SETUP.md).
- **Demo** (when no project is configured): sample people saved in this browser, for development, tests
  and offline demos.

The default browser suite builds in demo mode, even if `.env.local` configures Supabase. It starts its own preview server so an existing real-account build cannot silently replace the test app.

The separate live-test config starts an isolated server with fake Supabase settings. The latest
review improvements and their rollout requirements are in [docs/REVIEW_IMPLEMENTATION.md](docs/REVIEW_IMPLEMENTATION.md).

## Trying the demo as two people

There are no passwords in the demo. You start as **Maya**. To see both sides of a connection:

1. Open the menu **Viewing as …** (side rail on a laptop, your avatar on a phone).
2. Click the arrow next to **Alex** to open Alex in a second tab.
3. Put the tabs side by side. Requests, acceptances, chat messages, plan edits and moments being dragged update in the other tab straight away.

**Reset demo data** in the same menu returns everything to the starting point.

Chat keeps unfinished messages in this tab's session storage, separately for each person and shared space. Switching to Plan or refreshing keeps the draft; sending clears it. Incoming messages offer a **New messages** button when you are reading older history.

Post, profile-setup and connection drafts are also kept per person and task in this tab. When posting
is required to connect, publishing returns to that connection with the new moment selected. Live
forms wait for server confirmation before clearing their drafts; a failed or unconfirmed save pauses
dependent changes and offers **Retry saving** or **Reload server state**.

Connections and space tabs show unread messages backed by private per-user read markers. Plans can
be cancelled, rescheduled or archived to keep an itinerary while starting another; confirmed plans
export to a calendar file. Group organisers can remove members and transfer ownership before
leaving. Profiles provide block/unblock and private reporting controls.

Plans show each stop's end time, the full itinerary's time range (including breaks), and a warning if stops overlap. Late-night finishes are marked **next day**.

## How it is built

React 19, TypeScript, Vite, Tailwind CSS v4. React Flow (`@xyflow/react`) draws every constellation; dnd-kit reorders plan stops; Motion animates sheets and toasts; Zod validates stored data and forms; lucide-react provides icons.

```
src/
  app/          shell (phone tab bar, laptop rail), demo menu, live notices
  canvas/       the shared constellation canvas: node types, edges, layout maths, drag helpers
  components/   moment card, moment sheet, interest picker, UI kit (button, chip, sheet, toast…)
  data/         types (Zod schemas), starter interests, demo people, moments and plan ideas
  features/     explore (interests / moments / people / feed / stream), connect, connections,
                space (canvas, chat, plan), profile, library, post
  lib/          actions (the reducer), selectors, rules, scoring, suggestions, time, store
    demo.ts     demo backend (this browser)
    live/       real accounts: Supabase client, sync, realtime, sign-in, photo upload
  features/auth sign in, create account, first-run profile
supabase/       database schema and access rules (migrations/), and tests of those rules (tests/)
e2e/            Playwright tests
```

**Data.** Every change is an action handled by one pure reducer (`src/lib/actions.ts`); screens only use `dispatch` and the selector functions. `src/lib/store.ts` hands each change to a backend:

- **Live** (`src/lib/live/`): the change shows at once and is saved in the background. `rows.ts` turns it into database operations committed in one transaction; retries use the same request ID. Acceptance and organiser transfer use dedicated functions. Realtime refreshes affected tables/spaces under the access rules. An unconfirmed save pauses dependent writes and offers retry or server reload; critical forms retain drafts until acknowledgement.
- **Demo** (`src/lib/demo.ts`): saved in this browser before it is shown, and shared between its tabs.

**Privacy.** Enforced by the database, not just the screens (`supabase/migrations/`): requests are visible only to the two people in them; a shared space and its chat, moments and plan only to its members; the "about you" line only to people you are connected with; saves only to you. Signed-out visitors can read nothing.

**Rules live in one place.** `src/lib/rules.ts` decides whether two moments can be connected and why not. The drag gesture, the tap path and the list all call it, so they always agree.

## Design decisions

| Decision | Why |
|---|---|
| Laptop and phone are both first-class | The app will be opened on both; each screen has a layout for each size. |
| Interests sit on a ring, with line thickness showing how many moments two interests share | The map itself shows where interests overlap. With one interest in the middle, lines ran behind it. |
| The interest chips and the merged pair are the same selection, kept in the URL | Choosing two chips is the tap alternative to dragging; the pair survives switching between Constellation, Feed and Stream, and a refresh. |
| You sit at the centre of the Moments and People maps; closer means more in common | Position has a meaning people can check, instead of a hidden ranking. |
| A connection is a request that names the shared interest; nothing else about you is shown until it is accepted | From our interviews: people want something specific to start from, and control over what strangers see. |
| Every drag has a button and keyboard path | Accessibility, and so the demo never depends on a gesture. |
| Plan ideas are rule-based (shared interests + neighbourhood). No AI | Reliable, explainable, and the critique asked that AI stay secondary to people. |
| Reordering plan stops moves the activities; the time slots stay in order | A plan can never end up out of chronological order. |
| No star or sparkle icons on social actions | They read as "AI". People icons and plain words instead. |
| Layouts are computed (rings, fans), not physics-based | Stable and predictable for a demo; nodes do not drift. |
| Interests are made by people, not a fixed list | Critique: the five categories funnelled everyone into the same boxes. Posting about something new starts it as its own cluster that anyone can find and post in; the original five are only starters. |
| Maps are a dusk sky; everything else is calm paper ("Evening sky") | The constellation is the product, so it gets the one bold surface: photos and interest colours glow on it. Feed, chat and plans stay quiet so content leads. Chosen by the team from two rendered mocks; replaces the cream + lavender + sage look, which read as a generic template. |
| Starlight yellow means "connected" everywhere; periwinkle means "waiting" | One meaning per colour on both the map and paper: accepted lines, shared spaces, Accept and the Post button are starlight; pending lines and requests are periwinkle. Primary buttons are ink. |
| One typeface, Bricolage Grotesque | Its narrow heavy cut gives headings character; its regular width stays readable at 13–16px. Replaces Inter + Fraunces. |
| Reasons on map lines appear when you select either end | Always-on labels collided with node labels on the Moments map. A "Waiting" tag on the node keeps requests visible. |
| Choosing an interest dims the others (as on the Moments and People maps) | Keeps a crowded map readable; the overlap counts move into the card's "Combine with" list. Dimming switches off while dragging, so drag-to-combine still works. |
| Cards docked on a map report their height, and the map keeps exactly that much clear | A fixed guess left the phone card covering half the map. A browser test now fails if anything on the busiest maps covers anything else. |
| Accepting a connection opens the space with a short "connection moment" that waits for you | It is the payoff of the whole app, so it gets the one orchestrated animation (the waiting line lights up, the two moments join). It waits for "Say hi" or "Look around" instead of vanishing, so nobody misses it, and plays once. |
| Vite + Supabase; not Next.js/Prisma/Clerk | No server rendering is needed, and one service covers database, login, photo storage and live updates, with access rules in the database itself. |

## Credits

- Photos: [Unsplash](https://unsplash.com) (fixed photo ids, hot-linked).
- Libraries: React, React Router, React Flow, dnd-kit, Motion, Zod, lucide-react, Tailwind CSS.
- AI use is credited in [AI-ATTRIBUTION.md](AI-ATTRIBUTION.md).
