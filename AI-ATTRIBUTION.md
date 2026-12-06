# AI Attribution

My team and I developed the idea for Moment, interviewed users, and created the sketches, wireframes, and initial style guide. I made the product and visual decisions described below, drawing on our project plan, critique, and user testing. I used AI coding tools to build out those decisions, review implementation details, and make revisions as I tested the app. The tools helped with implementation; the choices about what Moment should do and how it should look were mine (and, for the initial concept and research, my team's).

AI tools generated much of the application code, database setup, tests, and project configuration. I reviewed the results in the app, chose what to keep, and requested changes when the implementation did not match the direction I had chosen. I take responsibility for the version we shipped.

## What AI helped build

AI tools wrote or substantially assisted with code in `src/`, the database schema and access rules in `supabase/`, unit and end-to-end tests (`src/**/__tests__`, `supabase/tests`, `e2e/`), and project files such as `vite.config.ts`, `playwright.config.ts`, `vercel.json`, `index.html`, and `public/`. This includes the Hello World and Hello Styles pages, the app screens, the live-sync layer, and later visual refinements.

Codex also implemented the interest map, directory and posting-flow revisions, request links, and related regression tests on the interest discovery branch, following the direction I selected.

Codex implemented custom-interest plan ideas, including editable starters, suggestions from tagged moments and space history, and sharing a past stop as a moment.

## Requests and decisions

The notes below describe the direction I chose and the implementation work I used AI tools to help build.

**1. Hello World / Hello Styles (11/11).** I asked for the React project and the two pages required for the Meeting II technical check, using our style guide. I used those pages as the starting point for the app.

**2. Building the app (11/15–11/16).** I chose to make the constellation the main discovery experience and outlined the screens and interactions in our plan. I used AI-generated implementation for Explore, Feed and Stream, the connection flow, connections inbox, shared spaces, chat, plans, profiles, and posting, then reviewed it against the plan and requested adjustments as I tested it.

**3. Real accounts and live sync (11/17).** I decided Moment should support real users, with shared chats and spaces that update for everyone involved. AI helped implement sign-in, data storage, live updates across devices, Supabase access rules, and photo uploads.

**4. User-made interests (11/17).** I chose to let people create interests through their own posts instead of limiting them to five preset categories. AI helped update the interest picker, browser, and constellation so new interests and user posts could appear in discovery.

**5. Visual polish (11/17).** I chose a consistent visual direction for the app. After comparing two rendered options, I selected Evening sky: dark constellation maps with paper-like cards, and approved updating the style guide to match. AI helped implement the colors, typography, map styling, sign-in page, and Hello Styles updates.

**6. Crowded maps (11/17).** While testing, I found that nodes and labels overlapped as content grew. I chose readability as the priority for crowded maps. AI helped adjust spacing and focus behavior, revise empty-state text, and add overlap tests.

**7. Connection moment (11/17).** I chose to make accepting a connection feel more rewarding. AI helped implement the animation that brings the two moments together before opening their shared space and first chat.

**8. Google Calendar (11/17).** Since the "Add to calendar" button only downloaded a file, I considered ways to make plans easier to add. I chose a link that opens Google Calendar with the event filled in, rather than a full Calendar API integration that would require a Google review. I also decided that plan times use Eastern time. AI helped build the link and time conversion in `src/lib/calendar.ts`, update the plan card buttons, retain an `.ics` download for other calendar apps, and add tests.

**9. Conflict messages (11/17).** I noticed that a "someone changed this" message appeared at the wrong times. After reviewing the behavior, I chose to keep the server's check for out-of-date saves while avoiding unnecessary interruptions. AI helped make already-satisfied saves succeed (`supabase/migrations/20261118100000_quiet_conflicts.sql`), refresh the screen after an out-of-date save, keep a short notice for lost plan edits, remove the "no longer applies" message, and add tests.

**10. App review (11/17).** I reviewed the app's interactions and chose to keep yellow for accepted connections, replace the Moments tab with Chats, and let people suggest edits to a proposed plan. AI helped implement those decisions in phases and address cramped map labels and unclear button names.

**11. Getting started (11/18).** I wanted new users to know what to do first, so I chose a guide that gives them one next action at a time. I also chose to explain what two posts have in common before someone sends a connection request. AI helped implement these onboarding changes.

**12. Undo and delete (11/18).** I decided which actions should offer Undo and which should require confirmation. Removing a stop or unlinking a moment offers Undo. Deleting a moment, ending a connection, or deleting an account requires a confirmation that explains the consequences. AI helped implement these flows, message deletion, and their tests.

**13. Explore after user testing.** Testers were unsure what the three Explore views were for and whether signup interests affected the app. Based on that feedback, I chose to start people in Feed, call the constellation tab Map, explain the role of signup interests, and show the first guide instruction on phones. Codex implemented the changes and checked phone and laptop layouts.

**14. Realtime and navigation fixes.** Before the demo, I chose to check chat recovery after the TA flagged reconnects. Codex implemented subscription recovery and prevented stale typing or drag signals from replaying. I also asked for Back to return to the previous screen after a card was closed, and for the Connected badge to open the correct shared space from my own post.

**15. Clearer Explore and Map (11/18).** User testing showed that Explore, especially Map, needed clearer explanations. Testers asked whether signup interests affected Feed, requested an introduction, and wanted smoother transitions. I chose a drill-down map with Interests first, a back bar, and a Moments/People switch, along with a three-step welcome flow. I also chose a one-time map tip, a "Yours" tag for personal interests, a feed summary naming ranked interests, a compact getting-started pill on Map, and view fades that respect reduced-motion settings. AI helped implement the changes and tests.

**16. Clearer "end connection" control (11/19).** I decided that ending a one-to-one connection should be easier to find than an unlabeled icon in the space header. I chose a visible Details button that opens a sheet with the person's profile and, below a divider, Block and End connection in red. Each action has its own confirmation, with solid red reserved for the final confirmation button. AI helped implement the sheet, button style, and tests for the two-step flow and return path.

**17. Empty-bio prompt (11/19).** I chose to make "Add a line about yourself" read clearly as a placeholder. It now appears as muted italic text with a pencil icon that opens Edit profile, and an empty bio on another person's profile is left blank. AI helped implement the change.

**18. Reconnects and transitions before the demo (11/24).** Before presenting, I chose to make reconnect behavior more robust and add restrained motion. After reviewing the implementation plan, I approved automatic retries for saves that fail offline, with reconnect backoff and retry tests. I also chose a screen fade, a sliding tab marker, chat messages that rise in, plan stops that glide when reordered, and a slight button press, all respecting reduced-motion settings. AI helped implement these details, fix a dragged plan stop that stayed in place, and write the demo-day checklist in `docs/DELIVERABLES.md`.

**19. Visual polish and readable text (11/28).** I reviewed the app's visual consistency and readability, then chose to keep text weights at semibold or lighter and make the welcome pager dots stop changing width. I also set the requirement that text stay visible and not be covered by circles or boxes. AI helped check screens at phone and laptop sizes and fix the issues I chose to address:

- The moment count inside interest circles was cut off (showing "5 moments" instead of "15 moments").
- Map lines crossed moment labels.
- The "Yours" tag was hidden under topic pills.
- The "Connections" sidebar label overflowed its tile.
- Long plan stop names were cut off mid-word.
- Profile tabs wrapped onto two lines.

An existing test required map text to remain at least 14px on a laptop. When one implementation fell below that size, I kept that readability requirement and used a revised fix. The resulting changes passed the existing tests.

**20. Second polish pass (11/28).** I reviewed the remaining visual details and chose which refinements to make. I approved the listed small fixes and decided to keep Block and Report available on profiles while giving them a quieter color. AI helped implement the choices:

- One-off 11px and 13px text sizes now use the app's type scale.
- Form fields are 48px tall to match the spacing grid.
- Block and Report use a quieter color.
- Hidden profile counts are omitted instead of shown as a dash.
- The "Yours" map tag is muted text instead of a white pill.
- The extra arrow after "Open plan" is removed.
- The "Demo data" marker is plain text.
- Loading dots fade in once instead of pulsing in a loop.

**21. Sign-in headline (11/29).** On shorter laptop screens, the interest circles on the sign-in page overlapped the headline. A user test found this while checking the live app, and I had to fix it before the demo. I chose to give the circles their own space between the logo and the headline, sized them to fit, and added tests at ten screen sizes.

**22. Account deletion and missing pages (11/30).** While checking account deletion, I found that Supabase could reject the sign-out request after the account had already been deleted. I chose to clear the deleted login from this browser and its open tabs, and to make missing profiles and closed spaces explain what may have happened without referring to demo data. AI helped implement that behavior and add regression tests.

**23. Dark mode (11/30).** I asked for a dark mode toggle under the Post button in the left sidebar, as a visual preference, with light staying the default. I approved a plan that reuses the maps' night colors for the rest of the app, keeps the maps as they are, and puts the same toggle in the account menu on phones, which have no sidebar. AI implemented it and added browser tests, including accessibility scans in both themes.

**24. Interests that are not allowed (11/30).** I asked for a word bank of inappropriate interests. If someone presses Enter on one, the app shows "Interest not allowed" in red for a second and clears what they typed. AI wrote the word bank and the check, and added tests that harmless names like "Cocktails" and "Murder mysteries" still work.

**25. Finding and deleting your interests (11/30).** I wanted people to have a clear way to manage interests they had created. I decided to list those interests on their profile, show a delete icon for interests they could remove, and label the others “in use.” I also chose to provide Undo after deletion. AI helped implement my decisions and add tests.

**26. Posts you are tagged in (11/30).** I wanted people to know when a friend tagged them and to find those posts easily. I decided to add a Tagged tab visible only on your own profile, a notice when someone tags you, and the tag line in Stream. AI helped implement these decisions and add tests. While reviewing the feature, I found that live accounts loaded only the newest 1,000 posts. I decided to load older tagged posts too, so they would not be missed or announced again.

**27. Separate calendar events (12/1).** During user testing I found that a plan used to be added to Google Calendar as one long block event, including any breaks. Now each stop has its own button and event, so breaks stay free on your GCal. This change had been left out of the earlier pull requests. I found it while checking recent merges, and I asked for it to be tested and merged. AI added a test with several stops, which showed that long titles ran off the screen, and fixed that on the new buttons and the existing stop cards.

**28. Deleting interests from their own strips (12/1).** I wanted the delete icon on each interest's strip, where people already look for that interest, instead of in a separate list. I chose to keep my interests visible in the strips, label ones that cannot be deleted “Yours · in use,” and show the delete icon immediately for an interest I had just started. Tapping it removes both my tick and the interest; Undo restores both. AI coded these changes and added tests. The tests also caught an older bug that could lose interests selected during a deletion, which AI fixed.

**29. Your own posts in your feed (12/1).** I noticed my own posts appearing in Feed and decided they should be left out, including right after I publish one. AI removed the code that kept a new post at the top of its author’s Feed for an hour and updated the test.

**30. Lines to every moment that can connect (12/2).** On the Connect screen, only one of my moments had a dotted "Drag me up" line, even when others shared an interest too. I asked whether every moment that can connect should get a line. I suggested a dotted line from each one, but the label on only one, so the labels don't pile up on a phone. AI made the change and added a test.

**31. Plan ideas for new interests (12/2).** I was looking at the plan suggestions and seeing that they come from a preset list and wondered what happens for interests people create. Previously it was that a new interest with no posts only got "Swap favorite finds in …". I thought clearer wording would be better: "Meet up for Pickleball", and for an interest started under a built-in one, using its parent's wording, like "Share a bite: Sushi". AI made the change and added tests. It left places from other spaces' plans out of the suggestions, since those plans are private.

**32. A comment button that does not look like a reaction (12/2).** I noticed that the comment button on feed cards looked like a 4th reaction, users needed a way to tell them apart. I suggested the button says "Comment" or "3 comments", no outline, and sit at the end of the row. AI made the change, updated the tests, and fixed the spacing so it fits beside the reactions on a phone.

**33. New people first in the feed (12/3).** I was checking how the feed is ordered and whether posts from people I haven't connected with should come first. It was previously ordered only by shared interests. I decided that new people who share an interest should go first, then people I am already in touch with, then posts that share nothing with me. AI made the change for Feed and Stream and added tests. The tests showed that the same order on the map pushed posts linked with friends off it, so AI kept the map's order as it was.

**34. Colors for plan answers (12/3).** I wanted the answer buttons on a plan to show what someone picked at a glance, so I decided a chosen "I'm in" should be green, "Maybe" yellow, and "Can't make it" red. AI made the change, added a green color for light and dark mode, and added a test that checks each color. It also colored the answers shown next to each person's name to match.

**35. Checking the map redesign (12/6).** After a teammate's map redesign was merged (PR #68), I asked AI to make sure it did not break the app and that the tests still passed. Build, lint and unit tests passed, but 12 browser tests failed. Most assumed the old maps that fit every photo on screen, while the new moments and people maps open zoomed in around you and pan to the rest. I chose to keep the new design and update those tests. AI also fixed two real problems the tests found: on a shared space map, the label under the bottom photo was hidden by the plan bar, and on a phone the people map's tip covered photos.

## Code and assets from other sources

- Photos are hot-linked from Unsplash by fixed photo ID (see `src/data/people.ts` and `src/data/moments.ts`).
- Open-source libraries are listed in `package.json` and the README.
