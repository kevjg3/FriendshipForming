# Moment

Moment helps people meet through the things they already do. It was built for CIS 4120 with young adults in mind, especially people settling into a new city, school, or job. A moment is a photo post with a caption, a place, and interest tags. When two posts share an interest, one can become the starting point for a connection request. Accepting the request opens a private space where people can chat, collect moments, and plan something to do together.

**[Open Moment](https://friendship-forming-app.vercel.app)** · **[Read the case study](https://moment-case-study-site.vercel.app)**

Moment was a team project by Kevin Jiang, Jonathan Cheng and Luke Mei, Fall 2026. Kevin designed and built the app, using AI coding tools to write much of the code.

## What you can do

- **Explore:** **Feed** is the starting view and uses your interests to help rank posts. **Map** shows how interests, posts, and people relate, and counts the posts that match one of yours. The map also draws possible connections between posts, and you can unlink two posts there. You can also combine two interests to see posts that match both. **Stream** shows one photo at a time. Your own posts stay out of your feed.
- **Post:** Share a photo with a caption, place, date, and interests. If an interest isn’t there yet, you can create it. Inappropriate interest names are blocked, and you can delete an interest you created unless a post uses it.
- **React and tag:** React to posts, comment, and delete your own comments. Tag friends in a post; they get a notice and find it in their **Tagged** tab.
- **Connect:** Answer someone’s post with one of yours that shares an interest. They have to accept before your shared space opens. You can also invite people to a group, and end a connection from the person’s profile.
- **Make a plan:** Shared spaces keep posts, chat, and plans together. Posts in a space that share an interest are linked automatically. Add stops from posts or suggested ideas, set the times, and propose the plan. Everyone can respond or suggest a change. Once it’s confirmed, you can add each stop to Google Calendar as its own event, so the gaps between stops stay free, or download one file for Apple Calendar and Outlook. Suggestions follow set rules, including for interests people create, and don’t use AI.
- **Dark mode:** A toggle switches the app between light and dark.

## Design process

1. **Research:** We interviewed six people. Several found it awkward to message a stranger, even when they had something in common. One saved lots of posts about places but rarely went to any of them. This led to the idea of connecting through a pair of posts, then making a plan.
2. **Sketches and prototypes:** We explored three directions and chose the constellation, a map of shared interests. It went from sketches to wireframes to a clickable prototype.
3. **Critique:** Feedback on November 11 led to fuller profiles, posting, Stream, subtopics, group spaces, and chat. Link and people icons replaced the star, which reminded someone of AI.
4. **Building and iteration:** The map changed from having Books in the middle to a ring of interests. Moment also got a new look, with dark maps and light pages. As the maps filled up, keeping them readable became the priority.
5. **User testing:** On November 18, Explore was the page that confused people most. Feed became the first view, the map was split into simpler steps, and new users got a short welcome.
6. **Final changes:** Later updates added match counts to the map, clearer connection tips, a single card for proposed and confirmed plans, and plan ideas for interests people create. In the last week, reactions, comments, and tagging made posts more social; people can now delete interests they made and end connections; and your own posts left your feed so it shows only other people’s.

The [case study](https://moment-case-study-site.vercel.app) has the sketches, screenshots, and reasons behind these changes.

## How it’s built

The frontend uses React, TypeScript, Vite, and Tailwind CSS. React Flow renders the maps, dnd-kit handles itinerary reordering, and Motion animates sheets and connection transitions. Dragging, tapping, and choosing from a list all use the same rules to decide whether two posts can connect, so the main feature doesn’t depend on dragging.

Supabase provides email authentication, Postgres, photo storage, and live updates. The app saves chat messages through HTTPS and receives updates through Supabase Realtime over WebSockets. If a save fails because you’re offline, the app tries again when you reconnect. It also reloads saved data to catch up on missed changes. Database access policies limit private spaces, chat, and plans to their members. A word list blocks inappropriate interest names.

| Folder | What’s inside |
| --- | --- |
| `src/features/` | The app’s main screens |
| `src/canvas/` | Shared pieces for the maps |
| `src/lib/` | App logic, connection rules, plan ideas, and live sync |
| `supabase/` | Database setup, access rules, and their tests |
| `e2e/`, `e2e-live/` | Browser tests |

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Without Supabase set up, the app uses sample data and saves changes in the browser. To use the sample data even when Supabase is set up, run `npm run demo`. The live site (link above) already has real accounts.

| Command | What it checks |
| --- | --- |
| `npm run build` | TypeScript and the production build |
| `npm run lint` | Lint rules |
| `npm test` | App logic and database access policies |
| `npm run test:e2e` | Browser flows at phone and laptop sizes |
| `npm run test:e2e -- --config playwright.live.config.ts` | Live transport and recovery with simulated Supabase responses |

For the browser tests, install Chromium with `npx playwright install chromium-headless-shell`.

Sample photos come from [Unsplash](https://unsplash.com). See [AI-ATTRIBUTION.md](AI-ATTRIBUTION.md) for AI use.
