# AI Attribution

Our team developed Moment's concept, conducted the user research, and created the sketches, lo-fi prototype and initial style guide. I used our plan in `docs/PLAN.md`, including the changes after the 11/11 critique, to direct the implementation. I set the requirements, chose which design changes to pursue, tested the app and requested revisions. Claude Code (Claude Opus 5.5, with some Claude Fable 5.2) wrote most of the application code. It also helped me compare visual options and possible next steps; I selected what to use. I reviewed the results and take responsibility for the code in this repo.

## What AI wrote

Most of the code in `src/`, the database schema and access rules in `supabase/`, the unit and end-to-end tests (`src/**/__tests__`, `supabase/tests`, `e2e/`), and the project config (`vite.config.ts`, `playwright.config.ts`, `vercel.json`, `index.html`, `public/`). That includes the Hello World and Hello Styles pages, the app screens, the live-sync layer and the later visual polish.

## Requests and how I used the results

These are summaries of my requests, rather than verbatim prompts.

**1. Hello World / Hello Styles (11/11).** I asked Claude to set up the React project and build the two pages required for the Meeting II technical check, using our style guide. I used the generated setup and pages as the starting point for the app.

**2. Building the app (11/15–11/16).** I asked Claude to implement the screens and interactions in our plan, with the constellation as the main discovery experience. I used the generated code for Explore, Feed and Stream, the connection flow, the connections inbox, shared spaces, chat, plans, profiles and posting, along with tests. I reviewed the implementation against the plan and asked for changes as I tested it.

**3. Real accounts and live sync (11/17).** I decided the app needed to support real users, with shared chats and spaces that update for everyone involved. I asked Claude to implement sign-in, data storage and live updates across devices. I used the resulting Supabase integration, database access rules and photo upload code.

**4. User-made interests (11/17).** I wanted people to create interests through their own posts instead of choosing from only five preset categories. I asked Claude to make new interests appear in discovery and to show real user posts. I used the generated changes to the interest picker, browser and constellation layout.

**5. Visual polish (11/17).** I asked for a pass across the app to make the screens feel consistent. To choose the direction, I requested two rendered options and selected Evening sky: dark constellation maps with paper-like cards. I approved updating the style guide to match. Claude implemented the colours, typography, map styling, sign-in page and Hello Styles updates for that direction.

**6. Crowded maps (11/17).** During testing, I found that nodes and labels overlapped when I added more content. I asked Claude to fix the spacing and keep crowded maps readable. I used the layout and focus fixes, revised empty-state text and overlap tests.

**7. Connection moment (11/17).** After reviewing suggested next steps, I chose to give accepting a connection a stronger visual payoff. I asked Claude to implement that option and used the animation that brings the two moments together before opening their shared space and first chat.

**Codex review implementation (11/17).** The user asked Codex to “check the application flow end to
end as well as the design and suggest ways to improve any aspect of it,” then asked it to “work on
them” and “continue.” Codex produced `docs/APP_REVIEW.md` and implemented the follow-up changes in
`src/`, `supabase/migrations/20261118000000_review_hardening.sql`, `supabase/tests/`, `e2e/review.spec.ts`,
`e2e-live/`, and `playwright.live.config.ts`. This includes save acknowledgement/retry handling,
transactional database writes and event attribution, recovery, drafts, connection continuity,
responsive/map fixes, unread state, plan history/calendar export, member/block/report controls,
photo cleanup, and regression tests. It updated the setup and implementation notes. These changes
were validated locally. Codex subsequently applied the pending hardening migration to the linked
hosted database, verified its migration history and API schema recognition, and added a regression
test and clearer startup message for missing database tables. Frontend deployment and real-device
checks remain team tasks.

**8. Google Calendar (11/17).** The "Add to calendar" button downloaded a file, so I asked Claude whether it could add plans to Google Calendar directly. I chose the option that opens Google Calendar with the event filled in, which needs no Google sign-in, over the full Google Calendar API, which needs a Google review. I decided all plan times are Eastern time. I used the generated link builder and Eastern time conversion in `src/lib/calendar.ts`, the updated plan card buttons (with a `.ics` download kept for other calendar apps) and the tests.

**9. Conflict messages (11/17).** I noticed a "someone changed this" message appearing at the wrong times and asked Claude to check it. After reviewing its findings, I chose to keep the server's check for out-of-date saves but stop interrupting people with it. Claude made saves that are already true succeed (`supabase/migrations/20261118100000_quiet_conflicts.sql`), made an out-of-date save refresh the screen instead of blocking later saves (`src/lib/live/conflicts.ts`, `writeQueue.ts`, `backend.ts`), kept a short notice only for lost plan edits, removed the "no longer applies" message, and added tests.

**10. End-to-end review fixes (11/17).** I asked Claude to "test the application end to end flows as well as the design choices of certain things and give some suggestions for improvements," then to "have a plan to fix the bugs as well as the design problems ordered by impact." I chose the direction for the open design questions (yellow stays the colour of connection, the Moments tab becomes Chats, fix everything in phases). Phase 1: a proposed plan is now read-only until someone picks "Suggest a change" or "Edit the plan" (`PlanPanel.tsx`, `planActions.ts`, `planIsLocked` in `selectors.ts`), and map labels keep a readable 14px size and are no longer cut off at the map's edges (`Canvas.tsx`, `nodes.tsx`, `index.css`, `PeopleCanvas.tsx`), with new unit and browser tests. Phase 2: connected people's moments offer "Add to our space" instead of "Connect moment" (`momentCta.ts`); on the connect screen each of my moments shows what it shares with theirs, and after sending a request there is a "Keep exploring" link (`ConnectPage.tsx`); plan ideas skip places already offered as shared moments (`suggest.ts`); plan help text only shows when it applies; success messages no longer use yellow, which now means connection (`Toast.tsx`). Phase 3: the Moments tab became Chats (`ChatsPage.tsx`, shared `SpaceRow.tsx`), and Connections now holds only requests, each with its own badge (`AppShell.tsx`); on a phone a space with unread messages opens on the chat; the plan tray stays simple while the plan is open; the getting-started tip goes away once an interest is picked; maps have a "Map key" explaining the lines (`CanvasLegend.tsx`); and the connection animation is shorter and can be skipped with a tap (`ConnectedMoment.tsx`). Phase 4: plan "Add" buttons and my own moments on the map have distinct names for screen readers, shared moments in the plan say whose they are, and the plan tray says when a plan is waiting on answers. Follow-up: text inside map circles and on lines stays readable when zoomed out, without spilling out of its circle (`nodes.tsx`, `edges.tsx`, `index.css`), and the unused Moments page was removed (`/moments` now opens the profile).

## Code and assets from other sources

- Photos are hot-linked from Unsplash by fixed photo ID (see `src/data/people.ts` and `src/data/moments.ts`).
- Open-source libraries are listed in `package.json` and the README.
