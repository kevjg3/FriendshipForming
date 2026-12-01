# Moment Constellation — Stack, Hello World/Styles, Tech Requirements, Innovation Plan

Review implementation update (11/17): expanding all interests on deep zoom caused overlaps, so
subtopics now expand only for the selected interest; pan/zoom remains available. The local review
fixes, test coverage and required hosted migration are recorded in [REVIEW_IMPLEMENTATION.md](REVIEW_IMPLEMENTATION.md).

## Context
CIS 4120 A5. Empty repo `/Users/kevinjiang/stuff/CIS4120A5` (Node 22.17, npm 11). Needed now: stack choice, the two required "Hello" technical requirements + project-specific requirements list for mentor Meeting II (11/11–11/15), and a feasible path to an innovative, polished build for the 12/3 TA demo. Builds on earlier plan `here-is-the-md-splendid-nygaard.md`; Hi-fi prototype now known via team's inspection brief (11/8) — see **Hi-fi reconciliation**; brief marks prototype as draft, not pixel contract.

Reconciled decisions:
- **Device: laptop-first responsive web app**, also usable on phone. Primary 1440×900 (constellation canvas + right side panel for moment/plan); collapses to single column + bottom nav at <768px; tested down to 390px.
- **Scenario: Maya ↔ Alex bookstore → coffee** (team docs), not brief's photo walk.
- **Constellation is default view**; Feed is a toggle (both TA-praised ideas visible).
- Realtime demo: two laptop browsers, or laptop + phone.

## Hi-fi reconciliation (from prototype brief)
Adopt from prototype:
- **Two-level map:** Explore shows 5 interest clusters only (Books "18 moments nearby" center; Coffee, Food, Music, Art). Tap cluster → separate **Interest constellation** canvas ("Books · Moments unfolding near you") with moment nodes. Replaces my "moments orbit clusters" single map → fewer nodes per view, readable.
- **Merge copy/actions:** Coffee onto Books → "Books + Coffee · 7 moments", toast "New overlap found", actions **Explore both** + **Separate**. Add tap fallback **Combine interests**.
- **Connection composer** = dedicated screen "Bring two moments together" (Alex's moment + Maya's, "Drag me" hint), not overlay on canvas.
- **Explicit connection state:** `draft → preview → pending → accepted | cancelled`; store source/target moment, shared interests, requester, recipient, status. Survives refresh at every stage.
- **Single-browser fallback:** "Preview acceptance" demo control so story works without 2nd user; second browser shows real realtime.
- **Seed content names:** Alex (Corner Books, Rittenhouse — "A quiet corner in the city"), Maya (afternoon reading), Taylor, Nia; Juniper Coffee; record shop, open studio, patio dinner. Plan "A Bookish Afternoon": Browse the shelves 2:00 PM → Coffee & new reads 3:00 PM; tray shows stop count + duration; Propose → "Proposed to Alex · waiting".
- **Bottom nav (phone):** Explore, Moments, Connections, Profile — each must be real small screen or removed (prototype had placeholders).
Fix prototype weaknesses:
- Drag-to-save failed in prototype → **Save button primary**, drag-to-tray secondary.
- Plan reorder: drag handle **+ Move up/down** buttons.
- Shared-space edges: drag handle-to-handle **+ tap two nodes → Connect**.
- Hand-placed fixed coordinates; drop d3-force.
- Every gesture built **after** its button-driven state change works (brief guidance).

## Implementation brief v2 reconciliation (11/10)
Device confirmed by user: **laptop web app, also opens on mobile** (brief says mobile-first; overridden). Brief's production stack (Next.js, Prisma, Clerk, S3) **not adopted** — Vite + Supabase covers same needs with less setup; record in README decision log.
Adopt:
- **`JourneyContext`** (typed, in `src/app/journey.ts`, React context + mirrored in URL search params): `selectedInterests[]`, `selectedMomentId`, `targetUserId`, `connectionId`, `sharedSpaceId`, `planId`. Single source for cross-screen context.
- **Interest pair integrity:** merged "Books + Coffee" persists across Feed filter, interest canvas, connect "why" copy, shared space, and plan. Never collapses to one interest. Acceptance check + Playwright assertion.
- **Pair-specific plan generation:** seeded `plan_templates` per interest pair + neighborhood (Books+Coffee → Browse the shelves / Coffee & new reads; Music+Food → record shop / patio dinner; Art+Coffee → open studio / pour-over). Plan tray picks template from journey's interests — no generic placeholder.
- **Cluster states** in Hello Styles: idle, selected/expanded, dragging, valid merge target, invalid snap-back, merged (with Separate/Undo).
- **Drag rules:** disable native image drag (`draggable={false}`), consistent drop thresholds in `graph/rules.ts`, drag state separate from persisted data, persist only after valid drop. React Flow handles pointer capture/rAF inside canvas; raw pointer events only if dnd-kit fails outside canvas.
- **Zod** validation on data loaded from Supabase + form inputs (plan stop time/location).
- **Entities** (Supabase tables): `profiles`, `interests`, `moments`, `moment_interests`, `saved_moments`, `connections` (moment↔moment, status draft/pending/accepted/cancelled, shared_interest_ids), `shared_spaces`, `shared_nodes` (x, y), `plans`, `plan_stops` (position, time, location), `plan_templates`.
- **Acceptance criteria** added: every visible CTA causes a meaningful state transition; drags never fail silently; feed and constellation use same moment/connection model; keyboard focus, screen-reader labels, reduced motion, loading/empty/error states.

## Critique revision (11/11) — overrides earlier sections where they conflict
Narrative stays: **discover moment → find shared interests → connect with real people → build shared space → chat + plan together.** User decisions: suggestions **rule-based only** (no AI, no LLM API); groups = **full group graph**.

### R1 Profile `/profile/:userId` (persistent, DB-backed)
- Header: avatar, name, neighborhood, bio, counts (moments · friends · groups). Own profile: Edit + **Post a Moment**.
- Tabs: **Moments** (posted, grid) · **Saved** · **Interests** (interest → subtopic chips, editable on own) · **Friends** (accepted 1:1 connections) · **Groups** (group spaces joined) · **Connections** (pending in/out).
- Other user's profile honors progressive reveal: before connecting, show shared interests + public moments only; friends/groups lists hidden until connected.
- Tables: `profiles`, `profile_interests` (interest or subtopic), `saved_moments`, `friendships` (derived from accepted connections), `group_members`.

### R2 Post a Moment `/post` (modal on desktop, full screen on phone)
- Steps in one form: image (upload or pick from 12 bundled sample photos — demo reliability) → caption → location (neighborhood select + place name) → date (default today) → interests + subtopics (chips, ≥1 required) → preview card → **Publish**.
- Upload: Supabase Storage bucket `moment-images`, client-side resize to ≤1600px WebP before upload, 5 MB cap, Zod-validated form; progress + retry on failure; publish disabled until upload done.
- On publish: insert `moments` + `moment_interests`; optimistic insert into own profile and the matching interest constellation node (pulse animation "Your moment is live"). Realtime → appears on other user's feed (never your own: the feed is other people's posts).
- Delete own moment (confirm) from profile.

### R3 Discovery — Feed + **Stream**
- Explore toggle becomes 3-way: **Constellation | Feed | Stream**.
- **Stream** = reels-style vertical full-height snap scroller (CSS `scroll-snap-type: y mandatory`), only moments from people you're **not connected to**, ordered by shared-interest overlap score. Each slide: big photo, person, place, "You share: Books · Indie bookstores", actions **Connect moment**, Save, **See in graph**. Keyboard ↑/↓, swipe on phone.
- Seed volume raised: **~60 moments from ~18 people** across 5 interests / ~15 subtopics so drag/connect has real choices; every interest canvas shows ≥8 moments.
- Overlap score (`lib/discovery/score.ts`, unit-tested): shared subtopics ×3 + shared interests ×1 + same neighborhood ×1, tie-break recency. Same function powers "You share" copy, Stream order, and plan suggestions.

### R4 Interest graph — hierarchy + groups + scale
- **Taxonomy:** interest → subtopic → preference (e.g., Books → Indie bookstores / Book clubs / Poetry; Coffee → Pour-over / Cafés to work from; Music → Vinyl / Live jazz; Food → Patio dining / Night markets; Art → Open studios / Galleries). Table `interests(id, parent_id, level)`.
- **Graph views** (segmented control on graph screen, all React Flow):
  1. **Interests** — top level clusters; click expands into subtopic satellites (semantic zoom: zoom past threshold auto-reveals subtopics, zoom out collapses).
  2. **Moments** — moments for current interest/subtopic selection (existing S1b), multi-select filter chips.
  3. **People & groups** — people as avatar nodes, groups as hull nodes (rounded blob containing member avatars, label "Fishtown Book Circle · 5"); edges = shared subtopics (thickness = overlap score). Connected components colored subtly + labeled; filter "Only my network / Everyone nearby"; focus mode (click person → 1-hop neighborhood, rest fades).
- **Scale rules:** ≤40 visible nodes per view; beyond that collapse into group/cluster nodes with counts; React Flow `onlyRenderVisibleElements`; minimap on desktop.
- **Multi-connect:** in connect composer, Shift-click / checkbox to select **multiple target moments or people** → one request each, or "Invite as group" → creates group space request. Tap fallback: "Select several".
- **Groups:** `groups`, `group_members(role, status)`; a group = shared space with N members. Group requests need each invitee's accept; space opens when ≥2 accepted (others shown pending). Join an existing public group from People graph ("Ask to join").
- **Group hangouts** = group plan; members RSVP Going/Maybe/Can't per plan; plan header shows RSVP avatars.

### R5 Shared space — relationship, chat, reuse, plan
- Layout desktop: left = shared constellation (members, connected moments, why-edges), center-right = **tabs Chat | Plan**, top = relationship strip ("Maya + Alex · connected Nov 11 · You share Books › Indie bookstores, Coffee › Pour-over").
- **Chat:** `messages(space_id, author_id, body, moment_ref_id?, created_at)`, Supabase Realtime postgres_changes; typing indicator via Presence; **attach a moment** to a message (renders mini card); messages can be dragged/“Add to plan” if they reference a moment. Empty-chat prompts built from shared interests ("Ask Alex about Corner Books").
- **Reuse past moments:** "Relevant moments" rail = both/all members' posted + saved moments ranked by overlap score with the space's shared interests; drag into constellation, chat, or plan tray.
- **Plan suggestions (rule-based):** `plan_templates(interest_ids, subtopic_ids, neighborhood, activities[])` + suggestion engine in `lib/plan/suggest.ts` → top 3 ideas labeled "Because you both like Indie bookstores + Pour-over". Icon = `Lightbulb`/`MapPin`, never sparkles. One click adds as stops; humans edit everything.
- **Time controls:** each stop row shows `[ 2:00 PM ▾ ]` — native `<select>` styled with chevron **immediately right of value** inside same pill, 15-min increments; duration select `[ 1 hr ▾ ]` beside it; date as `[ Sat, Nov 22 ▾ ]`. No separate stepper arrows. Keyboard + screen-reader native.

### R6 Presentation & accessibility
- Type scale up: min text **14px desktop / 16px mobile**; captions no lighter than `#5A5A5A` on `#F8F7F4` (≥ 4.5:1); labels uppercase 13px semibold tracked.
- Typography variation: add **display serif for titles** (Fraunces 600, Google Fonts) + Inter for UI/body; numerals tabular in plan times.
- More intentional color: per-interest accent hues (Books plum `#7A5FA8`, Coffee terracotta `#B5643C`, Food olive `#7C8B3A`, Music teal `#2F7F86`, Art coral `#C9566B`) used for cluster rings, tags, graph components; lavender stays primary action, sage stays accepted. Each accent checked ≥3:1 vs bg for UI, darker variant for text.
- **Icon/language swap:** remove `Sparkles`/star from all connection actions → `Link2`, `Users`, `UserPlus`, `HandHeart`, `MessageCircle`; copy "Connect moment", "Invite to group", "Say hi" — no "magic", "AI", "match".
- Hello Styles page updated to show all of the above.

### Revised Meeting II requirements (replace 3, add 8–10)
> **3. Interest graph at scale (drawing library).** React Flow renders ~60 moments, ~18 people, ~5 groups and a 3-level interest taxonomy across three views (Interests, Moments, People & groups). We need to see semantic zoom expand/collapse subtopics, groups render as labeled hulls containing member avatars, focus mode isolate a person's 1-hop network, and pan/zoom/drag stay smooth (~60 fps) at 1440×900 with no unreadable overlap (≤40 visible nodes per view via collapsing).
>
> **8. Image upload (external storage).** A user selects a photo, it is resized client-side, uploaded to Supabase Storage with a progress indicator, and the published moment appears on their profile, in the feed, and in the matching constellation within 2 seconds on a second device. A failed upload shows Retry and publishes nothing.
>
> **9. Real-time chat (networking).** In a shared space with 2–3 members on different devices, a sent message (including one with an attached moment card) appears on the others within 1 second; typing indicator shows; refresh restores full history in order.
>
> **10. Group connection + hangout.** Maya selects Alex and Taylor and sends "Invite as group"; each accepts on their own session; the group space opens with all members, shared group plan, and per-member RSVP updating live.
>
> Requirement 6 (realtime plan) and 7 (drag-to-plan) unchanged; 4 extended with multi-select connect.

### Timeline impact (scope ↑ — protect core)
- 11/12–11/15: Hello World + Styles (new type/colors/icons), revised req list → Meeting II.
- 11/16–11/20: data model (taxonomy, groups, messages, storage), seed 60 moments; static shell incl. Profile, Post, Stream.
- 11/21–11/25: graph views + connect (1:1 → multi → group); shared space chat + plan + suggestions.
- 11/26–11/30: realtime (plan, chat, presence, new posts), RSVP, upload hardening.
- 12/1–12/3: states, a11y pass, contrast audit, rehearse.
- **Cut order if late:** public "Ask to join" groups → semantic zoom (keep click-expand) → typing indicator → real upload (fall back to sample-photo picker). Never cut: 1:1 connect → shared space → chat → plan.

## Stack
| Layer | Choice | Why |
|---|---|---|
| App | React 19 + TypeScript + Vite | fast setup, typed node/edge models |
| Styling | Tailwind CSS v4 (`@theme` tokens) | tokens = single source for Hello Styles |
| Graph | `@xyflow/react` (React Flow) | pan/zoom (mouse + pinch), custom nodes/edges, `getIntersectingNodes()` for drag-onto-node |
| Layout | hand-placed coordinates in seed data | stable demo; no force layout needed for ~20 nodes |
| Motion | `motion` (framer-motion) | cluster merge, snap, node→card morph via `layoutId` |
| DnD outside canvas | `@dnd-kit/core` + `sortable` | saved tray, plan reorder. Never over canvas (pointer conflicts) |
| Icons | `lucide-react` | outline style matches guide |
| Routing | `react-router` | `/`, `/interest/:slug`, `/moment/:id`, `/connect/:id`, `/space/:id`, `/plan/:id`, `/moments`, `/connections`, `/profile`, `/styles` |
| Backend | Supabase: Postgres + RLS, Auth (2 seeded demo users), Realtime (postgres_changes for plan; Broadcast/Presence for live cursors) | no server code to write |
| Deploy | Vercel from public GitHub repo | course requires public repo |
| Tests | Vitest (graph rules), Playwright (scenario + 2-context realtime) | |

Rejected: React Native/Expo (wrong device; weak graph libs), Next.js (no SSR need).

## Step 1 — Hello World
1. `npm create vite@latest . -- --template react-ts`; `npm i`.
2. `App.tsx` → "Hello world". `git init`, public GitHub repo, push.
3. Import repo in Vercel → deployed URL. Every teammate clones + `npm run dev`; opens deployed URL on laptop and phone.
4. Add `AI-ATTRIBUTION.md` now (course requires crediting AI code + prompts).

## Step 2 — Hello Styles (`/styles` route)
Tokens in `src/styles/index.css` `@theme`: bg `#F8F7F4`, text `#252525`, lavender `#A99BEF` (+ darker lavender-700 for text — base lavender fails AA as text), sage `#A8C9B0` (+ sage-700), muted gray, error red; Inter 400/500/700; radius 16; shadow-sm/md; spacing 4/8/12/16/24/32.
One example of each:
- Type scale: H1 24 bold, H2, body 16, caption, label.
- Color swatches w/ hex + contrast note.
- Icons used in app (Compass, Rss, Link2, CalendarPlus, User, Bookmark, Plus, X, GripVertical, Orbit…).
- Buttons primary/secondary/ghost × default/hover/active/disabled/focus-visible.
- Interest chips, segmented toggle (Constellation | Feed).
- Feed card (avatar, user, location, photo, caption, tags, Connect Moment, constellation icon).
- Nodes: interest cluster (large circle), moment (circular photo), person (avatar + ring), plan (rounded square) — distinct **shape + icon + color**; hover/selected/valid-target/invalid states.
- Edges: suggested (gray dotted), pending (lavender dashed animated), accepted (sage solid), "why" pill ("You both like bookstores").
- Activity card, saved tray, toast success/error, empty state.
- Verified at 1440×900 and 390×844.

## Step 3 — Technical requirements list (bring to Meeting II)
Format: *#. Feature. What we must see.*
1. **Hello world.** React+TS+Vite app showing "Hello world", deployed on Vercel, opens in laptop Chrome and phone Safari.
2. **Hello styles.** `/styles` page renders every token/component above with Tailwind v4 + Inter + lucide.
3. **Constellation rendering (drawing library).** React Flow renders 25 seeded nodes (4 types) + edges at 1440×900; pan, zoom, select, drag node with no visible lag (~60fps in DevTools perf) and no unreadable overlap.
4. **Drag-to-connect / merge (custom input).** Dragging a moment onto a valid node highlights target before release; drop creates correct edge with "why" label; invalid drop shows reason and leaves data unchanged; click fallback (Connect → choose target) and keyboard path produce same result. Dragging Books cluster onto Coffee shows merged overlap; Separate reverses it.
5. **Persistence (database).** Load moments/interests/profiles from Supabase; create connection; refresh → still there; forced failure → optimistic edge rolls back + error toast.
6. **Cross-device realtime (networking).** Same plan open in two sessions (2 laptops or laptop + phone): add/reorder/edit item in A appears in B in <2s; refresh both → identical state.
7. **Drag-to-plan transform.** Node dropped in plan tray becomes editable activity card (time, location); reorder persists after refresh.

## Meeting II deliverable — Technical Requirements (final text, paste-ready)
Decision applied: dropping a moment on a person/moment = **connection request only** (pending until accepted; plans only from accepted shared space). No team preference given → recommended default.

> **Moment Constellation — Technical Requirements (CIS 4120, Meeting II)**
> Target device: laptop browser (Chrome, 1440×900) as primary; same web app must open on a phone browser (iOS Safari, 390×844). Stack: React 19 + TypeScript + Vite, Tailwind CSS v4, React Flow (`@xyflow/react`), dnd-kit, Motion, lucide-react, Supabase (Postgres, Auth, Realtime), deployed on Vercel.
>
> 1. **"Hello world" app.** We will build a one-page React + TypeScript + Vite app that displays "Hello world", deploy it to Vercel, and show the deployed URL loading in Chrome on a laptop and in Safari on a phone. Every team member will also run it locally with `npm run dev`.
>
> 2. **"Hello styles."** Our style guide uses background #F8F7F4, text #252525, lavender #A99BEF (buttons and pending states, with a darker lavender for text that passes contrast), sage #A8C9B0 (accepted connections), and an error red; the Inter typeface at 400, 500 and 700 weights (24px bold headings, 16px body); 16px rounded corners and subtle shadows; and outline icons from lucide-react. We will add a `/styles` page that renders each color as a labeled swatch, each text style, every icon the app uses, buttons in default/hover/pressed/disabled/focus states, interest chips, the Constellation | Feed toggle, one feed card, the four node types (interest, moment, person, plan) in their normal/selected/valid-target/invalid states, the three edge styles (suggested, pending, accepted) with a "why" label, a plan activity card, and success/error toasts. We will show this page at 1440×900 and at 390×844.
>
> 3. **Constellation rendering (drawing library).** Our main view is an interactive map of interests, moments, people and plans. We will show React Flow rendering 25 seeded nodes of all four types, each told apart by shape and icon as well as color, connected by about 35 edges, at 1440×900. We need to see the user pan, zoom (scroll wheel and trackpad pinch), select a node to show its preview, and drag a node, all with no visible lag (about 60 fps in the Chrome performance panel) and with labels that do not overlap enough to be unreadable. We will also show that pan and pinch zoom work on the phone.
>
> 4. **Drag-to-connect and drag-to-merge (custom input).** We will show that we can reliably detect a drag of one node onto another inside the graph. When the user drags their saved moment over another person's moment, the target must highlight before release; dropping must create a pending connection edge labeled with the shared interest (for example, "You both like bookstores"). Dropping on an invalid target (empty space, the same moment, or an existing connection) must show a short reason and leave the data unchanged. Dragging the Books interest cluster onto Coffee must merge them into a combined cluster that shows only moments related to both, and a Separate action must undo the merge; a tap-based "Combine interests" control must produce the same merge. A click-based alternative (Connect, then choose a target) and a keyboard-only path must create the same connection.
>
> 5. **Database persistence (external database).** We will show the app loading seeded moments, interests and profiles from Supabase Postgres, creating a connection, and still showing that connection after a full page refresh. The connection moves through draft, preview, pending, and accepted (or cancelled) states; refreshing at each stage must restore the same state. When we force the save to fail (for example, by going offline), the edge that appeared right away must be removed and an error message shown, so the interface never shows something that was not saved.
>
> 6. **Cross-device real-time collaboration (networking).** Our two demo users, Maya and Alex, coordinate a shared plan. We will open the same plan as Maya on one laptop and as Alex on a second laptop or a phone. Accepting a connection, adding a stop, reordering stops, or editing a time on one device must appear on the other within 2 seconds, measured with timestamps in the console. We will also show each user's presence (who is viewing the shared space). After refreshing both devices, they must show the same final state.
>
> 7. **Drag-to-plan transformation (custom input + animation).** We will show the user dragging a node from the shared constellation into the plan tray, where it turns into an editable activity card with a photo, location and time. The user must be able to reorder cards by dragging and by keyboard, and the new order and edits must still be there after a refresh. The drag inside the graph (React Flow) and the reordering in the tray (dnd-kit) must not interfere with each other.
>
> *Not required:* No AI, Instagram API, or image upload. All content is realistic seeded data stored in Supabase.

Pass checklist for prototypes (internal):
| # | Proof artifact |
|---|---|
| 1 | Vercel URL + phone screenshot |
| 2 | `/styles` screenshots at both viewports |
| 3 | Perf trace screenshot, screen recording of pan/zoom/drag |
| 4 | Vitest on `graph/rules.ts` (valid/invalid/duplicate) + recording |
| 5 | Recording: create → refresh → persists; offline → rollback toast |
| 6 | Two-window recording + console latency log <2s |
| 7 | Recording: drop → card, reorder, refresh |

Bring to meeting: ask mentor to approve list as-is; confirm realtime required (vs refresh fallback); confirm laptop-primary device OK given Figma was phone-sized.

## Screen-by-screen spec
Figma's six phone screens re-laid out for laptop. Desktop: **top bar** (logo, Constellation | Feed toggle, interest filter chips, current-user avatar + demo user switcher) + **canvas/feed (left, flexible)** + **side panel (right, 400px, slides in)**. Phone (<768px): top bar shrinks to toggle + filter scroller; side panel becomes bottom sheet (snap 40%/90%); bottom nav: Explore, Moments (saved library), Connections (requests + shared spaces), Profile (Maya's interests + demo switcher). Desktop shows same 4 as left icon rail. All 4 are real small screens.

### S1 Explore — Constellation (default `/`)
- Layout: 5 interest clusters only (Books center/largest "18 moments nearby", Coffee, Food, Music, Art), thin edges; Nearby + Interests controls; hint "Drag clusters together". `fitView` on load.
- Interactions: hover cluster → enlarge 1.1×; click cluster → S1b; "Combine interests" button (choose 2) = merge fallback.
- **Merge:** drag cluster onto cluster → while overlapping, target ring lavender glow + "Release to see Books + Coffee"; drop → animate both into lavender overlap cluster; toast "New overlap found"; cluster "Books + Coffee · 7 moments" with **Explore both** (→ S1b filtered to both) + **Separate**. Drop on empty → snaps back, no change.

### S1b Interest constellation `/interest/:slug` (or `/interest/books+coffee`)
- Canvas "Books · Moments unfolding near you"; ~10–18 circular photo moment nodes + person/circle nodes (Alex · Books nearby, Taylor · Afternoon moment, Local circle · Sunday at 4); zoom +/- controls; hint "Drag to move, scroll to zoom, tap a moment to reveal its path".
- Click moment → node enlarges, its edges highlight, others dim 30%; preview card in side panel ("Alex's books moment · A small place worth sharing." [Open moment]). Open → S3.
- Back → S1 keeps merge/filter state.
- States: loading (skeleton circles pulsing), empty filter ("No moments for Music nearby yet" + clear filter), error loading ("Couldn't load constellation" + Retry).

### S2 Explore — Feed (toggle)
- Desktop: centered 2-column masonry, max 960px; phone: single column.
- Card: avatar, username, location, photo 4:5, caption, interest tags, **Connect Moment** (lavender primary), bookmark (save), constellation icon.
- Filter chips (For You, Books, Coffee, Food, Music, Art) filter instantly, persist when toggling back to Constellation.
- Constellation icon → switches to S1, centers + pulses that moment, highlights neighbors. Card click → S3 panel. Connect → S4.
- States: skeleton cards, empty filter, saved toast "Saved to your moments · Undo".

### S3 Moment detail (side panel / sheet, URL `/moment/:id`)
- Large photo, creator (first name + shared interests only — progressive reveal; full profile after accepted connection), caption, location, time, tags.
- "Connected to" list: interests + people sharing them (click → focuses node in map).
- Actions: **Connect a Moment** (primary), Save, "Show in constellation".
- Saved Moments tray docked at panel bottom: drag photo into tray to save (tray expands, lavender dashed border on hover-over, check animation on drop). Already saved → "Already in your saved moments".
- Close (✕ / Esc) returns focus to originating node/card.

### S4 Connection composer `/connect/:targetMomentId` ("Bring two moments together")
- Small React Flow canvas: Alex's moment (target) + Maya's chosen moment ("Drag me", dotted hint line); left rail lets Maya swap which saved moment she brings (rail items = nodes inside React Flow, not dnd-kit).
- State machine `draft → preview → pending → accepted | cancelled`, persisted; refresh at any stage restores it.
- Drag Maya's moment toward target: lavender dashed preview line follows; within snap radius → target glows, preview pill "You both like **bookstores**". Release → snap together, confirm card: "Send connection to Alex?" [Send] [Cancel].
- Invalid: drop on empty → returns to rail; on own moment → toast "Pick someone else's moment"; duplicate → "You've already connected these".
- Click fallback: each rail moment has "Connect" button → choose target list. Keyboard: Tab to moment, Enter, arrows to choose target, Enter.
- After send: edge stays dashed lavender, badge "Pending · Alex needs to accept". Save fails → edge removed + toast "Couldn't send. Try again".
- Pending screen: "Waiting for Alex's approval · Shared space unlocks after acceptance" + demo-only **Preview acceptance** (single-browser fallback).
- Alex's side: notification dot on Connections; request card shows both moments + reason; [Accept] [Not now]. Accept → edge animates lavender→sage on both screens (realtime) → toast "Connection accepted" → S5.

### S5 Shared Space `/space/:id` ("Maya + Alex")
- Private canvas: connected moments only (bookstore, reading, coffee) with sage edges; presence avatars top-right ("Alex is here"), live cursor of other user (labeled).
- Add Moment: rail of own saved moments → drag in → same connect rules (instant, no approval needed inside an accepted space).
- Reposition nodes (positions shared live). Draw connection: drag between handles.
- **Make a Plan** → opens plan tray (S6) docked at bottom of canvas (desktop) / sheet (phone).
- Empty (just accepted): two nodes + hint "Add a moment you'd both enjoy".

### S6 Plan (tray within S5, deep link `/plan/:id`)
- "Your plan · A Bookish Afternoon" (editable) + date chip; tray = drop zone under shared nodes; footer "2 stops · ~2 hrs"; status chip Draft → Proposed → Accepted.
- Seeded result: Corner Books → "Browse the shelves" 2:00 PM; Juniper Coffee → "Coffee & new reads" 3:00 PM. Each node also has **Add to plan** button (click fallback).
- Drag node from canvas into tray → node shrinks + morphs into activity card (photo, place name, location, time input, notes). Leaving tray mid-drag → reverts.
- Cards reorder by dnd-kit sortable (grip handle) + Move up/down buttons + keyboard. Remove card (✕ with undo toast).
- Propose → button becomes "Proposed to Alex", banner "Waiting for confirmation".
- "Add Stop" → choose from space's moments. **Propose Plan** → other user sees "Maya proposed a plan" + [Accept] [Suggest change]; accepted → sage banner "Plan set · Sat 2 PM", status updated both sides.
- Validation: Propose disabled until ≥1 stop + date; tooltip explains why.
- All edits live to other user <2s; conflicting reorder = last write wins, both re-render same order.

### S7 Demo utilities
- Demo user switcher in avatar menu (Maya / Alex) — avoids TA typing passwords.
- "Reset demo data" in same menu (confirm dialog) → reruns seed RPC.
- `/styles` reachable from menu (Hello Styles).

### Global states/feedback
- Toasts bottom-center: success (sage), error (red, with Retry), info. Undo for destructive actions.
- Focus rings visible (lavender-700 2px). All icons-only buttons have aria-label. Reduced-motion → crossfades instead of morphs.
- No dead controls: anything not built is removed, not greyed.

## Innovation (no AI — brief explicitly forbids adding it for show)
Priority order; 1–5 are MVP, 6 stretch:
1. **Moment-as-reply** — respond to stranger's moment with your own saved moment, never a DM. Edge carries shared-interest reason. Directly from research ("connecting posts instead of thinking of a message").
2. **Interest overlap lens** — drag Books onto Coffee → clusters merge into lavender intersection showing only moments/people in both. Spatial Venn filter = transparent, inspectable recommendation.
3. **Mutual-consent edges** — pending dashed lavender → accepted sage; shared space unlocks only after accept; progressive reveal (shared interests first, profile later) → safety/no-dating-app-pressure findings.
4. **Live shared constellation** — both users see each other's presence/cursor and node moves live (Broadcast). Strong two-device demo moment.
5. **Drag-to-plan morph** — node animates into itinerary card; Propose → other user accepts.
6. Stretch: **constellation memory** (completed plan becomes star in shared history w/ timeline scrubber); ephemeral moments fade after 24h unless connected.

## Structure
```
src/
  app/            router, AppShell (desktop canvas+panel / mobile nav)
  features/       feed, moment, constellation, connect, space, plan
  components/ui/  Button, Chip, Card, Toast, Tray, SegmentedToggle
  lib/            supabase.ts, graph/{types,layout,rules}.ts
  data/seed.ts    fixtures (used before Supabase, then for seed.sql)
  routes/StylesPage.tsx
  styles/index.css
supabase/migrations/, supabase/seed.sql
```
Schema: see entity list in **Implementation brief v2 reconciliation**; add tables only when an interaction needs them.

## Timeline
- 11/8–11/12: Hello World deployed, Hello Styles, req list → Meeting II.
- 11/13–11/19: static shell w/ fixtures; whole scenario clickable; constellation + connect gesture spike (reqs 3–4).
- 11/20–11/25: Supabase schema/seed/RLS, persistence, realtime plan + presence (reqs 5–7).
- 11/26–12/1: loading/empty/error states, demo-reset button, remove dead controls, polish vs Figma.
- 12/2–12/3: rehearse on demo laptops, TA demo.

## Verification
- Hello World: deployed URL loads on laptop + phone for each teammate.
- Hello Styles: Playwright screenshots of `/styles` at 1440×900 and 390×844 + real phone check.
- Reqs 3–7: Vitest for `graph/rules.ts` (valid/invalid targets, duplicates); Playwright scenario e2e; Playwright two-context test measuring realtime latency <2s; DevTools perf trace for canvas fps.

## Open decisions (team, before branches diverge)
- ~~Moment dropped on person~~ → decided: connection request only.
- Demo users post new moments? Recommend: choose from seeded "saved moments" only.
- Node positions: persist shared-space positions (live collab), keep Explore positions local.
- Record each in README decision log.

## Meeting II doc — concise version (11/11)
**Intended Tech Stack**
- React + TypeScript (Vite) web app — laptop-first, also works in phone browsers
- Tailwind CSS, Inter + Fraunces fonts, lucide-react icons
- React Flow for the constellation/graph; dnd-kit + Framer Motion for drag-and-drop and animations
- Supabase for database, auth, image storage, and realtime
- Deployed on Vercel; tested with Vitest + Playwright
- No AI — plan suggestions are rule-based

**Technical Requirements**
1. **Hello World.** React + TS app showing "Hello world," deployed on Vercel and opened on a laptop and a phone.
2. **Hello Styles.** A `/styles` page with every color, font, icon, button state, card, node, and edge style from our style guide, checked on laptop and phone.
3. **Interactive constellation and graph.** React Flow shows interests, subtopics, people, groups, and moments (~60 moments, ~18 people). Users can tap, drag, zoom, filter, and expand interests into subtopics, and pan/zoom stays smooth without the graph getting cluttered.
4. **Custom drag-and-drop.** Merging interest clusters, dragging moments together to request a connection, and dragging moments into a plan all work with mouse and touch. Valid targets highlight, invalid drops snap back without changing data, and each action has a button fallback.
5. **Database and user-generated moments.** Moments created with a photo, caption, location, and interest tags are saved in Supabase and show up on the profile, feed, and constellation after refresh.
6. **Real-time collaboration and group connections.** Two devices can send and accept connections, including group invites. When one user adds a moment or edits the plan, the other device updates within 2 seconds.
7. **Shared planning and chat.** Connected users can build and edit the same plan (stops, locations, times) and message each other. Messages show up within ~1 second, and plans and chat persist after refresh.

## Build bar — assignment minimums (from "Coding your prototype", 11/11)
These are the grading gates for the 12/3 TA demo; every build decision checks against them.
- **Full narrative, start to finish:** discover moment → shared interests → connect → shared space → chat + plan works end to end with no developer help.
- **Off-path robustness:** TAs explore freely. Every visible control works or is removed; every screen reachable from nav has real content; no dead ends, crashes, or false states. Hard-coded data allowed only if indistinguishable from a real backend → broad seed (~60 moments, ~18 people, groups) covering all paths.
- **Realistic data:** real-looking Philadelphia people, places, captions, photos (fixed Unsplash IDs, no random placeholders).
- **Polish:** meets A4 criteria + looks like a real product (style guide tokens everywhere, consistent states).
- **Responsiveness:** no long waits — optimistic UI, skeletons, <2s realtime, <1s chat.
- **Correct device:** laptop browser primary; phone browser works.
- **Multi-device demo:** bring 2 laptops (or laptop + phone) logged in as Maya / Alex; realtime verified on them before meeting.
- **Accessible:** keyboard, labels, contrast, reduced motion.
- **Defensible:** every design choice traceable to research/critique; keep a decision log in README.
- **Team can debug it:** small files, clear structure, comments on non-obvious logic; every teammate runs it locally.
- **Course paperwork:** AI-ATTRIBUTION.md updated per feature (with prompts); repo **public** by 12/7; record narrated hi-res demo video; Google Slides by 12/6.
- **Commit attribution:** future commits omit co-author trailers; implementation credit lives in AI-ATTRIBUTION.md.

- **Demo logistics:** meeting with mentor + support TA between Mon 11/30 and Thu 12/3 4pm (book early); ≥2 team members present (ideally all). Grading = TAs using the app themselves.
- **3-min briefing:** purpose of the app + how to get started, ready to deliver in ~3 min.
- **Success criteria:** (1) clearly useful + innovative, (2) polished look and feel, (3) works well on realistic inputs.
- **Tools:** team must be able to learn/run the stack in time; app must run on intended devices (laptop + phone browsers).

Pre-demo checklist (run 12/1–12/2): 3-min pitch rehearsed · fresh-browser TA walkthrough without guidance · two-device realtime test · reset-demo works · Lighthouse a11y ≥ 90 · no console errors.

## Mobile parity (11/15) — phone is a first-class target, not a fallback
Overrides "laptop-first / phone also works" wording elsewhere: **both laptop and phone must look polished and correct**; every screen designed and verified at both sizes.
- **Design per screen at 2 breakpoints:** phone 390×844 (also check 360 and 430) and laptop 1440×900; tablet 768 must not break. Build mobile layout first in Tailwind (base classes = phone, `md:`/`lg:` = laptop) so phone never feels like a squeezed desktop.
- **Phone layouts:**
  - Bottom tab bar (Explore, Moments, Connections, Profile) + center **Post** button; respects `env(safe-area-inset-bottom)`; hides on keyboard open.
  - Side panel → **bottom sheet** (drag handle, 40%/90% snap, swipe down to close, Esc/back closes).
  - Feed single column, full-bleed photos; Stream full-screen with swipe up/down.
  - Graph canvas full screen; controls in a floating bottom bar; preview opens as sheet, not panel; pinch-zoom + one-finger pan; ≤20 visible nodes on phone (more collapsing).
  - Shared space: tabs **Graph | Chat | Plan** instead of side-by-side; chat input pinned above keyboard (`dvh` units, `visualViewport`).
  - Connect composer: nodes stacked vertically; drag up to connect.
  - Post a Moment: full-screen steps, native camera/photo picker (`accept="image/*"`).
- **Touch rules:** tap targets ≥44×44px; no hover-only affordances (every hover hint also visible/tappable); long-press 300ms to start drag on canvas so scroll/pan still works; `touch-action` set per surface; disable iOS double-tap zoom on controls; inputs ≥16px to prevent iOS auto-zoom.
- **Viewport correctness:** `100dvh` not `100vh`; `viewport-fit=cover` + safe-area padding (notch/home bar); no horizontal scroll at 360px; images `object-cover` with fixed aspect to avoid layout shift.
- **Performance on phone:** responsive image sizes (`w=` per breakpoint), lazy-load below fold, 60fps pan on a mid-range iPhone/Android.
- **PWA polish (cheap):** web app manifest + icons + theme color so "Add to Home Screen" opens full-screen like an app.
- **Verification per feature:** Playwright screenshots at 390 + 1440 for every route; real-device check on iPhone Safari and Android Chrome before each merge to main; demo includes one phone (e.g., Alex on phone, Maya on laptop).
- Update Meeting II req 1/3/4 wording if asked: "laptop and phone both supported; gestures work with touch."

## Deployment layout (11/15, set up by user)
- Repo `kevjg3/CIS4120A5`.
- **`hello` branch** = frozen Hello World / Hello Styles. Vercel project `cis-4120-a5`, production branch `hello` → **https://friendship-forming.vercel.app** (`/` Hello World, `/styles` Hello Styles). Never commit app work to `hello`.
- **`main` branch** = real application. Vercel project `friendship-forming-app` deploys from `main`.
- App build on `main`: `/` becomes Explore; keep `/styles` as living style guide (optional) — Hello requirement proof lives on `hello` link.
- Preserve existing uncommitted local edits to the project guidance file and `docs/PLAN.md`; never overwrite, merge into them.
- Workflow: feature branches off `main` → PR → `main` (auto-deploys app). Supabase env vars set only on `friendship-forming-app` project.

## Remaining open decision
- Can TAs post a moment from the demo laptop with their own photo? Recommend yes via upload, sample-photo picker as fallback.

## First execution step after approval
Scaffold Vite app, Hello World, git init, Tailwind v4 + tokens, `/styles` page, local verify at both viewports. GitHub repo + Vercel import need user's accounts — user pushes/links or authorizes `gh`/`vercel` CLI.

## Build status (11/16)
Application implemented on branch `feat/app-core`. Checklist of what is done and what is left: `tasks/todo.md`. Design decisions made while building are logged in the README.
Differences from the plan above:
- **Backend (11/17):** real accounts on Supabase (sign-up, profile setup, access rules in the database, live updates, photo storage), plus an offline demo with sample people when no project is configured. See `SETUP.md`. Not yet run against a real Supabase project.
- **Visual system "Evening sky" (11/17):** replaces the Hello Styles palette and fonts. Maps are a dusk sky (`.sky` token scope in `src/index.css`), everything else is paper `#F3F4F8` with ink `#1B1E33`; starlight `#FFC93C` = accepted/shared/Post, periwinkle `#6E79E0` = waiting; Bricolage Grotesque only. `/styles` on `main` shows the new guide; the frozen `hello` deployment keeps the original.
- **Interests are user-made (11/17):** anyone can start an interest while posting (top level, or under an existing one), and it becomes its own cluster for everyone. The five original interests are only starters. The ring shows the interests in use, yours first, with "All interests" to search the rest.
- **Interests view:** interests on a ring rather than Books in the centre; line thickness = shared moments.
- **Moments / People views:** "you" at the centre, distance = how much is shared. Phone shows the nearest 8 moments / 6 people with a "+N more" node.
- **Explore:** interest chips, merged pair, feed filter and stream filter are one selection kept in the URL.
- **Plan:** one plan per space; reordering moves activities between fixed time slots.
- **Cut for now:** drag-to-save tray, leaving a group.
