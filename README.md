# Moment

Moment helps people meet through the things they already do. It was built for CIS 4120 with young adults in mind, especially people settling into a new city, school, or job. A moment is a photo post with a caption, a place, and interest tags. When two posts share an interest, one can become the starting point for a connection request. Accepting the request opens a private space where people can chat, collect moments, and plan something to do together.

[Open Moment](https://friendship-forming-app.vercel.app)

## Explore and connect

- **Feed** is the starting view. Signup interests help rank posts, and topic filters narrow what appears. **Stream** shows one photo at a time.
- **Map** shows how interests, moments, and people relate. Combine two interests to see posts that match both, or open a post directly from its photo on the map.
- **Shared spaces** keep connected moments, chat, and plans together. Members can add moments to an itinerary, change the order and timing of stops, and propose the plan.

## Design process

Interviews pointed to two gaps. People often found activities they wanted to try but had no one to go with, and reaching out to a stranger felt awkward even when they had something in common. That led to the decision to connect through a pair of posts and give people a way to turn those posts into a plan.

We moved from sketches and mobile wireframes to a clickable prototype, then built the working app. Critique shaped the map’s subtopics, posting flow, and group spaces. Later testing found that Explore asked people to learn too many views at once. We made Feed the entry point, clarified what each view is for, and made the first getting-started instruction visible on phones. The map supports direct manipulation, with button or keyboard paths for its core gestures.

## How it’s built

The frontend uses React, TypeScript, Vite, and Tailwind CSS. React Flow renders the maps, dnd-kit handles itinerary reordering, and Motion animates sheets and connection transitions. Shared rules govern whether two moments can connect, so the map and list paths give the same result.

Supabase provides email authentication, Postgres, photo storage, and live updates. The app saves chat messages through HTTPS and receives updates through Supabase Realtime over WebSockets. On reconnect, it reloads saved data to catch up on missed changes. Database access policies limit private spaces, chat, and plans to their members.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. With no Supabase configuration, the app loads sample data and saves changes in the browser. For real accounts and cross-device collaboration, follow [SETUP.md](SETUP.md).

| Command | What it checks |
| --- | --- |
| `npm run build` | TypeScript and the production build |
| `npm run lint` | Lint rules |
| `npm test` | App logic and database access policies |
| `npm run test:e2e` | Browser flows at phone and laptop sizes |
| `npm run test:e2e -- --config playwright.live.config.ts` | Live transport and recovery with simulated Supabase responses |

For the browser tests, install Chromium with `npx playwright install chromium-headless-shell`.

Sample photos come from [Unsplash](https://unsplash.com). See [AI-ATTRIBUTION.md](AI-ATTRIBUTION.md) for AI use.
