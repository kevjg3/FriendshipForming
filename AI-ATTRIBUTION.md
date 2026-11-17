# AI Attribution

Moment started with our team: the concept, user research, sketches, lo-fi prototype, style guide and the plan in `docs/PLAN.md`, revised after the 11/11 critique. I used Claude Code (Claude Opus 5.5, with some Claude Fable 5.2) to write most of the application code from that plan. When it suggested options, such as visual directions or next iterations, I picked one, and I tested the app myself and sent problems back to be fixed. I reviewed what it built and I'm responsible for all the code in this repo.

## What AI wrote

Most of the code in `src/`, the database schema and access rules in `supabase/`, the unit and end-to-end tests (`src/**/__tests__`, `supabase/tests`, `e2e/`), and the project config (`vite.config.ts`, `playwright.config.ts`, `vercel.json`, `index.html`, `public/`). That includes the Hello World and Hello Styles pages, the app screens, the live-sync layer and the later visual polish.

## Prompts, in order

**1. Hello World / Hello Styles (11/11).** I needed the Meeting II technical check done before building the real app.
> "Create the barebones hello world and hello styles pages that fulfill what the technical requirements from the assignment ask for."

Used for: setting up the Vite + React project and building both pages from our style guide.

**2. Building the app (11/15–11/16).** Once our plan was settled, I asked for it to be built as written, without falling back on a generic social app.
> "Understand the plan for building this application and then go about implementing it following the guidelines, with the design and interaction being novel and innovative."

Used for: the app shell, the Explore constellations (interests, moments, people), feed and stream, the connect flow, the connections inbox, shared spaces with chat and plans, profile, posting, and the tests.

**3. Real accounts and live sync (11/17).** I decided this had to work for real people, not just as a demo.
> "This is the final application we are building for real users to actually use, not just a demo with presets. Chats and shared spaces should be viewable by the people they're connecting with, on their end, like a real social app that updates live."

Used for: Supabase sign-in, the database and access rules, live updates across devices, and photo upload.

**4. User-made interests (11/17).** Having only five preset interests pushed everyone down the same paths, which went against the point of the app.
> "Books, coffee, food, music and art shouldn't be the only things. You should be able to create and post your own stuff and it'll make that space for you, instead of funneling you down. What people see should be real user posts, live, not presets."

Used for: letting anyone create an interest, the interest picker and browser, and the interest ring that grows as people post.

**5. Visual polish (11/17).** I wanted the whole app to look finished and consistent. I asked for two style directions, compared them as rendered mocks, and chose "Evening sky," a night-sky look for the maps with paper-like cards. I also told it the style guide could change to match.
> "/frontend-design" → "Polish whole app" → style guide "free to change" → "A: Evening sky"

Used for: new colours and type, the map styling, the sign-in page, and the updated Hello Styles page.

**6. Crowded maps (11/17).** While testing, I noticed that dense parts of the maps covered each other up.
> "When there's a ton of stuff clustered it gets hard to see and things get covered up." / "When I add stuff, sometimes previous stuff overlaps."

Used for: spacing and focus fixes so crowded maps stay readable, clearer empty-state wording, and tests that check for overlap.

**7. Connection moment (11/17).** From a list of possible next iterations, I chose to make accepting a connection the app's signature moment.
> "2 for now."

Used for: the short animation shown when two people connect, which leads straight into their first chat.

## Code and assets from other sources

- Photos are hot-linked from Unsplash by fixed photo ID (see `src/data/people.ts` and `src/data/moments.ts`).
- Open-source libraries are listed in `package.json` and the README.
