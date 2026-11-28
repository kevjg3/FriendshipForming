# AI Attribution

My team and I came up with Moment, interviewed users, and made the sketches, wireframes, and initial style guide. When I built the app, I used our project plan and the feedback from critique to decide what to change and what to keep. I gave Claude Code and Codex implementation requests, tried the results in the app, and asked for revisions when something felt off.

I sometimes asked AI for options or a second look. I chose which ideas to use and gave the go-ahead for the design changes. Claude Code (mostly Claude Opus 5.5, with some Claude Fable 5.2) wrote most of the code. Codex implemented later changes and fixes. I reviewed the work and take responsibility for what we shipped.

## What AI wrote

Most of the code in `src/`, the database schema and access rules in `supabase/`, the unit and end-to-end tests (`src/**/__tests__`, `supabase/tests`, `e2e/`), and the project config (`vite.config.ts`, `playwright.config.ts`, `vercel.json`, `index.html`, `public/`). That includes the Hello World and Hello Styles pages, the app screens, the live-sync layer and the later visual polish.

Codex implemented the interest map, directory and posting-flow revisions, request links, and their regression tests on the interest discovery branch.

## Requests and how I used the results

I’ve summarized my requests below.

**1. Hello World / Hello Styles (11/11).** I asked Claude to set up the React project and build the two pages required for the Meeting II technical check, using our style guide. I used the generated setup and pages as the starting point for the app.

**2. Building the app (11/15–11/16).** I asked Claude to implement the screens and interactions in our plan, with the constellation as the main discovery experience. I used the generated code for Explore, Feed and Stream, the connection flow, the connections inbox, shared spaces, chat, plans, profiles and posting, along with tests. I reviewed the implementation against the plan and asked for changes as I tested it.

**3. Real accounts and live sync (11/17).** I decided the app needed to support real users, with shared chats and spaces that update for everyone involved. I asked Claude to implement sign-in, data storage and live updates across devices. I used the resulting Supabase integration, database access rules and photo upload code.

**4. User-made interests (11/17).** I wanted people to create interests through their own posts instead of choosing from only five preset categories. I asked Claude to make new interests appear in discovery and to show real user posts. I used the generated changes to the interest picker, browser and constellation layout.

**5. Visual polish (11/17).** I asked for a pass across the app to make the screens feel consistent. To choose the direction, I requested two rendered options and selected Evening sky: dark constellation maps with paper-like cards. I approved updating the style guide to match. Claude implemented the colours, typography, map styling, sign-in page and Hello Styles updates for that direction.

**6. Crowded maps (11/17).** During testing, I found that nodes and labels overlapped when I added more content. I asked Claude to fix the spacing and keep crowded maps readable. I used the layout and focus fixes, revised empty-state text and overlap tests.

**7. Connection moment (11/17).** After reviewing suggested next steps, I chose to give accepting a connection a stronger visual payoff. I asked Claude to implement that option and used the animation that brings the two moments together before opening their shared space and first chat.

**8. Google Calendar (11/17).** The "Add to calendar" button downloaded a file, so I asked Claude whether it could add plans to Google Calendar directly. I chose the option that opens Google Calendar with the event filled in, which needs no Google sign-in, over the full Google Calendar API, which needs a Google review. I decided all plan times are Eastern time. I used the generated link builder and Eastern time conversion in `src/lib/calendar.ts`, the updated plan card buttons (with a `.ics` download kept for other calendar apps) and the tests.

**9. Conflict messages (11/17).** I noticed a "someone changed this" message appearing at the wrong times and asked Claude to check it. After reviewing its findings, I chose to keep the server's check for out-of-date saves but stop interrupting people with it. Claude made saves that are already true succeed (`supabase/migrations/20261118100000_quiet_conflicts.sql`), made an out-of-date save refresh the screen instead of blocking later saves (`src/lib/live/conflicts.ts`, `writeQueue.ts`, `backend.ts`), kept a short notice only for lost plan edits, removed the "no longer applies" message, and added tests.

**10. App review (11/17).** I asked Claude to walk through the app and flag confusing interactions. I decided to keep yellow for accepted connections, replace the Moments tab with Chats, and give people an explicit way to suggest edits to a proposed plan. I asked Claude to make those changes in phases and to fix cramped map labels and unclear button names along the way.

**11. Getting started (11/18).** I had trouble telling what a new user should do first, so I asked Claude to walk through the app and suggest improvements. I chose a guide that gives people one next action at a time. I also asked for clearer feedback about what two posts share before sending a connection request.

**12. Undo and delete (11/18).** I decided which actions needed Undo and which needed a confirmation. Removing a stop or unlinking a moment gets Undo. Deleting a moment, ending a connection, and deleting an account need a confirmation that explains the consequences. I asked Claude to implement those flows, let people delete their own messages, and cover the changes with tests.

**13. Explore after user testing.** Testers were unsure what the three Explore views were for and whether the interests they picked at signup did anything. I chose to start people in Feed, call the constellation tab Map, explain what signup interests affect, and make the first guide instruction visible on phones. I asked Codex to implement those changes and test them on phone and laptop layouts.

**14. Realtime and navigation fixes.** After the TA flagged reconnects as something to check before the demo, I asked Codex to review chat recovery. Codex implemented subscription recovery and stopped stale typing or drag signals from replaying. I also asked it to make Back return to the previous screen after I’d closed a card and fix the Connected badge that sent me to someone else’s shared space from my own post.

**15. Clearer Explore and Map (11/18).** User testing showed that Explore, especially Map, needed clearer explanations. Testers asked whether signup interests affected the Feed, requested a short introduction, and wanted smoother transitions. I chose a drill-down map with Interests first, a back bar, and a Moments/People switch. I also chose a three-step welcome flow. The app now includes a one-time map tip, a "Yours" tag for personal interests, a feed summary that names ranked interests, a compact getting-started pill on Map, and view fades that follow the reduced-motion setting. Tests cover these changes.

**16. Clearer "end connection" control (11/19).** The control for ending a one-to-one connection was an unlabeled icon in the space header. I asked Claude for design options and chose a visible "Details" button. It opens a sheet with the person's profile and, below a divider, Block and End connection in red. Each of those opens its own confirmation, and only the final confirm button is solid red. Claude implemented the sheet and a solid `destructive` button style, then added tests that check the two-step flow and the way back.

**17. Empty-bio prompt (11/19).** "Add a line about yourself." looked like a real bio. I asked Claude to make it clearly a placeholder. It is now muted italic text with a pencil icon that opens Edit profile. An empty bio on someone else's profile no longer shows anything.

**18. Reconnects and transitions before the demo (11/24).** Before presenting, I checked the feedback to make the realtime connection robust to reconnects, and asked Claude whether the app already handled that. It found that rejoining and catching up were in place but that a message sent while offline waited for a manual "Retry saving" tap. I asked for a plan that fixed the gaps and added smooth transitions without overdoing it, then approved it. Claude made saves that failed offline retry by themselves once the connection returns (`src/lib/live/backend.ts`), and added tests for the reconnect backoff and the offline retry. For motion, it added a fade between screens, a sliding tab marker, chat messages that rise in as they arrive, plan stops that glide when reordered, and a slight button press, all following the reduced-motion setting. It also found and fixed a bug where a dragged plan stop stayed in place, and wrote a demo-day checklist in `docs/DELIVERABLES.md`.

**19. Visual polish and readable text (11/28).** I ran the "unslop" design-review skill through Claude on the whole app in polish mode, and Claude found only a few issues. It capped text weight at semibold and stopped the welcome pager dots from animating their width. I then asked that all text be visible and never covered by circles or boxes. Claude wrote a script that checks every screen at phone and laptop sizes for clipped or covered text, and fixed what it found:
- the moment count inside interest circles was cut off ("5 moments" instead of "15 moments")
- map lines ran through moment labels
- the "Yours" tag was hidden under topic pills
- the "Connections" sidebar label overflowed its tile
- long plan stop names were cut off mid-word
- profile tabs wrapped onto two lines

The existing test that requires map text to be at least 14px on a laptop caught one of Claude's fixes going below that size, and Claude reworked the fix until every test passed.

**20. Second polish pass (11/28).** I ran the unslop and frontend-design skills through Claude again. Claude audited the app, judged it already designed, and listed nine small leftovers. I approved fixing all nine and chose to keep Block and Report visible on profiles but in a quieter color. Claude made these changes:
- one-off 11 to 13px text sizes now use the app's type scale
- form fields are 48px tall to match the spacing grid
- Block and Report no longer use the accent color
- hidden profile counts are left out instead of showing a dash
- the "Yours" map tag is muted text instead of a white pill
- the extra arrow after "Open plan" is gone
- the "Demo data" marker is plain text
- loading dots fade in once instead of pulsing in a loop

## Code and assets from other sources

- Photos are hot-linked from Unsplash by fixed photo ID (see `src/data/people.ts` and `src/data/moments.ts`).
- Open-source libraries are listed in `package.json` and the README.
