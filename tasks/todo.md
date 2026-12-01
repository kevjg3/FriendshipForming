# Moment: build checklist

Source of truth for scope: `docs/PLAN.md`. Branch: `feat/app-core` (off `main`).

## Done (verified in a browser at 1440×900 and 390×844)

- [x] Data model, interest taxonomy (interest → subtopic → preference), seed: 18 people, 64 moments, 4 groups
- [x] One pure reducer for every change; selectors; connect rules; overlap scoring; rule-based plan ideas
- [x] Local data layer: saved in the browser, shared live between tabs, validated on load, reset control
- [x] App shell: bottom tab bar on phones, side rail on laptops; demo person switcher
- [x] Explore → Constellation → Interests: ring of interests, overlap lines, drag-to-merge, Separate, subtopics and preferences, chips as tap fallback
- [x] Explore → Constellation → Moments: you at the centre, drag your moment onto someone else's, valid/invalid feedback
- [x] Explore → Constellation → People: people, groups, friendships, select several to start a group, ask to join
- [x] Explore → Feed (filters, save, see in graph) and Stream (one moment at a time from new people)
- [x] Moment detail sheet (bottom sheet on phone, side panel on laptop)
- [x] Connect screen: drag, tap, or list; names the shared interest before sending; pending state survives refresh
- [x] Connections inbox: accept / not now, group invites, join requests, shared spaces, sent requests
- [x] Shared space: constellation (arrange, link, add), plan tray (drag a moment in), chat with moment attachments, presence
- [x] Plan: editable stops, time and duration dropdowns, reorder by drag / buttons / keyboard, ideas, propose, RSVP, plan set
- [x] Profile (own and other people's, with progressive reveal), interest editor
- [x] Moments library (posted / saved), Post a moment (upload or sample photo, validation)
- [x] Live notices between tabs (request, accepted, invite, plan proposed, new message)
- [x] Tests: 60 unit tests; 49 end-to-end checks (laptop and phone sizes), including keyboard-only paths and an axe accessibility scan of 15 screens at both sizes

## Real accounts (11/17)

- [x] Database schema, access rules and the accept-request function (`supabase/migrations/`), tested as different people against a real Postgres (`supabase/tests/rules.test.ts`, 14 tests)
- [x] Sync layer: transactional database writes, scoped live reloads, focus/minute recovery refresh, acknowledged saves with retry/server reload and preserved drafts
- [x] Sign in / create account / forgot password; first-run profile (name, photo, neighborhood, interests); account menu with sign out; edit name and photo
- [x] Photo upload to storage; presence, typing and live dragging over a private per-space channel
- [x] "About you" line private until connected (enforced by the database)
- [x] Empty states for a new community with no posts yet
- [x] **User-made interests:** start one while posting (or setting up a profile), at the top level or under another; it becomes its own cluster, filter chip and searchable entry ("All interests") for everyone. Database table + rules tested; e2e test covers starting one and finding it
- [x] Real accounts see only real posts: sample photos and "Demo data" badge appear only in the demo
- [x] Code-review fixes: render loop in Connect, dialog focus jumping, stale drag ghosts, empty cards, plan times past 11 PM, success messages for changes that did not happen, silent plan resets, undo restoring links, back buttons leaving the app, arrow keys in segmented controls

## Not done yet

- [ ] **Create the Supabase project and connect it** (see `SETUP.md`). Needs someone on the team to create the project; then add the two values locally and on Vercel. Nothing in live mode has run against a real Supabase server yet.
- [ ] Test on a real iPhone (Safari) and Android phone (Chrome): only emulated sizes have been checked. Watch the chat keyboard and drag gestures.
- [ ] Deploy check on `friendship-forming-app` after merging to `main`
- [ ] Update the Meeting II requirement text in `docs/PLAN.md` to the approved version
- [ ] Drag a photo into a Saved tray (Save button exists; the drag version was cut)
- [ ] Narrated demo video, slides, repo made public (course deliverables)

## Visual polish: "Evening sky" (11/17)

Direction chosen by the team from two mocks: map screens are a dusk sky, everything else is calm daylight paper. One bold thing (the sky), the rest quiet.

Tokens
- Paper: canvas `#F3F4F8`, surface `#FFFFFF`, ink `#1B1E33`, muted `#565B75`, line `#DCDFE9`
- Sky (all React Flow canvases): `#1D2348`, raised `#2A3166`, line `#5A649F`, text white / `#BFC4E6`; interest colours get lighter "glow" variants there
- Starlight `#FFC93C` replaces sage: accepted connections, shared spaces, the Post button. Periwinkle (old lavender slot) = pending / selection
- Type: Bricolage Grotesque only (narrow width for display), replaces Inter + Fraunces
- Shape: drop the identical soft shadow on every card; borders on paper, lift shadow only for things that float

Checklist
- [x] Tokens, fonts, `.sky` / `.paper` scopes, rename `sage` → `star`, primary button = ink
- [x] Canvas: sky background, edges/labels/hint from tokens (`CanvasHint` replaces 4 copies), attribution restyled
- [x] Explore header: phone 4 rows → 2 (mark + view switch + avatar with Demo tag; chips); neutral chips with coloured icons
- [x] Moments map: line reasons show when either end is selected; "Waiting" tag on the requester's moment; text halo on node labels
- [x] Merged interests: wider starlit overlap with dark text (white on light periwinkle failed contrast)
- [x] Sign-in: laptop split with a drawn constellation on the sky; phone sky band with the pitch on paper
- [x] Sentence-case labels instead of ALL CAPS (9 places + style guide)
- [x] Feed / cards / connections / profile / post / space: restyled through tokens (no layout change needed after review)
- [x] Logo, favicon, manifest + theme colour; `/styles` page shows the new guide (uses the real InterestChip)
- [x] Verify: screenshots at 390×844 and 1440×900; lint clean, 101 unit, 57 e2e incl. axe on 15 screens pass
- [x] Bug (reported): the "nothing here" note on the Moments/People maps covered You. Now a docked card with the map fitted around it; e2e test at both sizes
- [x] Copy: after posting in an interest, maps/feed said "0 moments" and "Be the first to post one". Wording now lives in `src/lib/momentCopy.ts` and counts your own matching moments ("Only yours in Rock climbing so far"); unit + e2e tests
- [x] Crowded maps: new e2e check (`e2e/clutter.spec.ts`) measures what covers what on 8 busy maps at both sizes. Fixed what it found: Moments rings too close on laptop (labels into the next ring); phone interest card covering half the map (cards now report their real height, the map zooms to the chosen interest, the rest dims, card shortened); nodes under the zoom buttons on phones (fit keeps that column clear)
- [x] Connection moment (`src/features/space/ConnectedMoment.tsx`): accepting opens the new space with the waiting line lighting up, the two photos joining as a pair, their note, and "Say hi" (cursor in chat) / "Look around". Plays once (not on refresh), also for the requester via the "accepted" notice; static with reduced motion. e2e + axe test
- [x] Fixed on the way: starlight fills used `text-ink`, which turns white inside the sky (white on yellow); now `text-sky` everywhere. No more chat toast for the note that arrives with a brand-new space
- [ ] Not checked: onboarding page in live mode (needs a fresh real account); real iPhone/Android

## Review improvements implemented locally (11/17)

Details and operational follow-ups: `docs/REVIEW_IMPLEMENTATION.md`.

- [x] Transactional/idempotent saves, paused dependent writes, confirmed form submission, server reload and retry notices
- [x] Server event attribution and plan revision checks; private unread markers, reports, and enforced block rules
- [x] Password recovery completion, expired-link guidance, route-preserving confirmation, profile-setup drafts
- [x] Post/connection drafts, first-post return to the connection, phone header, tablet layout, 16px plan fields
- [x] First-use guidance, accessible tap hints, zoom boundaries and selected-cluster expansion, feed action placement
- [x] Unread badges, per-space history pagination, preservation of referenced/own moments
- [x] Plan cancel/reschedule/archive/history, calendar export, directions, reorder explanation
- [x] Group member removal, leaving and organiser transfer; block/unblock and private report submission
- [x] App error recovery, live reconnect feedback, moment-upload cleanup and accurate image visibility copy
- [x] Apply the hardening migration to the linked hosted database and verify API schema recognition
- [ ] Deploy the matching frontend to the hosted project
- [ ] Verify actual emails, uploads/private realtime, concurrent accounts, and physical iPhone/Android behavior
- [ ] Assign report review and receipt/avatar/orphan-upload retention policies


## Review findings fixes (branch `fix/review-findings`)

Phase 1 — bugs
- [x] B1 Lock proposed plan (no silent revert of proposal + RSVPs)
- [x] B2 Map labels: unclipped at edges, ≥14px on screen
Phase 2 — core flow
- [x] Feed CTA for connected people → "Add to our space"
- [x] Connect: best-fit tag + shared-interest subtitle on my moments
- [x] "Keep exploring" after sending a request
- [x] Dedupe plan ideas against shared moments
- [x] Plan copy + title truncation
- [x] Neutral success toasts (yellow = connection)
Phase 3 — navigation & layout
- [x] Moments nav slot → Chats; Connections keeps requests
- [x] Badge split (requests vs unread)
- [x] Phone space opens Chat when unread
- [x] Compact plan tray when Plan tab open
- [x] Explore chrome on phone: guide auto-dismisses once an interest is picked. Chip-row hiding dropped: the chips are the tap path for combining interests and hold "All interests".
- [x] Map legend
- [x] Faster, skippable "connected" celebration
Phase 4 — a11y
- [x] Distinct names for plan "Add" buttons
- [x] Distinct names for duplicate own-moment nodes

Review: 4 commits on `fix/review-findings`. 138 unit (89% statements) + 129 e2e pass. Two changes went further than planned: shared-moment rows now name whose moment it is (found by the new name-uniqueness test), and the plan tray says when the plan is waiting on answers. One planned item was dropped: hiding the phone chip row (it is the tap path for combining interests). Not done: on the shared-space map, the gold link line can cross a node's place label (seen in the Nia space). It was already there before these changes, and the overlap test does not check lines.

Follow-up (same branch): text inside map nodes and on lines now meets 14px on laptop (new test). On phone, text inside small circles grows only as far as the circle allows ("15 nearby" about 11–12px, "shared"/"+11" about 12.8px). Removed the orphaned /moments page (it redirects to the profile); `linkedWith` moved to selectors.

## Review

- Unit coverage of `src/lib` + `src/data`: 77% of lines. The pure logic (actions, rules, interests, score, selectors, time) is 84–100%; the browser-only modules (presence, photo resizing, React hooks) are exercised by the end-to-end tests instead.
- Real bug found by testing and fixed: nodes that cannot be dragged (other people's moments, people, subtopics) did not receive mouse clicks until a click handler was registered on the canvas.

## New-user flow (branch `feat/journey-guide`)

- [x] Getting-started checklist driven by data (interest → connect → say hi → plan); one line on phone; also in shared spaces
- [x] Connect screen: shared-interest label on phone, dim moments with nothing shared, hint follows selection
- [x] Waiting card points to Connections → Sent
- [x] Small fixes: request card photo overlap, icon-only Browse on phone, plan tray copy, demo "viewing as" bar
- [ ] Not done (deferred by choice): one verb for the connect action everywhere (#2), Feed-first for new users (#6)

Review: unit 146 passed, e2e 157 passed (8 skipped), tsc + lint clean. Walked the full path at 390×844 and checked 1440×900. Note: "Step 1" never shows for the demo person (already connected), only for real new accounts.

## Undo and delete (branch `feat/undo-delete`)

- [x] Delete a moment any time; confirm lists spaces it leaves and requests withdrawn (`delete_moment` server function)
- [x] End a one-to-one connection (`end_connection`), space closes for both, can reconnect
- [x] Delete your own message (new permission rule)
- [x] Undo for Unlink and Remove stop
- [x] Delete account, live only, typed DELETE (`delete_my_account` + photo cleanup)
- [x] Applied migrations `20261119000000_undo_delete.sql` and `20261119100000_list_own_photos.sql` to production
- [x] Live check (2 throwaway accounts): delete account removes the login, data, avatar and moment photos; other users' photos untouched. First run found photos left behind (storage had no list rule); fixed and re-verified

Review: unit + DB rules 154 passed, e2e 167 passed (8 skipped), tsc/lint/build clean. Visual check at 390×844.

## Explore clarity after user testing (branch `feat/explore-clarity`)
- [x] Map as a drill-down: no level tabs on the interest map; `MapBreadcrumb` (back to all interests · interest · Moments|People) once inside
- [x] Pair card also offers "See N people"; interest-map hint names both ways in
- [x] Interests visibly matter: feed line "Your interests first: … · Edit"; "Yours" tag on your clusters
- [x] Per-view caption (Map caption laptop-only, Feed has its own line); chips 10 → 6
- [x] First-visit map tip (`MapCoach`), retired by "Got it" or by combining two interests
- [x] Three-step welcome (`WelcomeSheet`) once per person on Explore, reopen from Profile
- [x] Getting-started guide folds to a pill on Map
- [x] View fades (`AnimatePresence`), app-wide `MotionConfig reducedMotion="user"`, merge glow
- [x] `src/lib/seen.ts` one-time flags (JourneyGuide uses it); e2e `fixtures.ts` marks them seen
- Review: unit 163 pass; e2e full suite green after fixes (new `map-drilldown`, `welcome` specs on laptop + phone); screenshots checked at 390×844 and 1440×900

## Possible connections, unlink and People visibility (branch `feat/map-possible-connections`)
- [x] One list of possible pairs (`mapMatches`) behind badges, dotted lines, outlines and card text
- [x] Moments map: bright dotted lines for up to 6 matches; tapping a post shows all its pairs with reasons
- [x] A linked or pending pair no longer hides a post's other possible pairs
- [x] Line labels avoid photos, captions and each other
- [x] Unlink, with Undo, on the map card and in post details (shared helper with the space graph)
- [x] People map: someone stays under an interest they picked or posted about, before and after connecting (`peopleInto`)
- [x] People map: connections first; honest empty "My network" message; matched people get a dotted line
- [x] Unit, e2e (laptop + phone), mocked live, lint and build; screenshots at 1440×900 and 390×844
- [x] Found while checking: toasts sat under open sheets, so Undo could not be clicked (now added to `<body>`, like sheets)
- [x] Found while checking: the phone card hid the tapped photo (the map now uses the card's measured height)
- [x] Found while checking: a name above a photo was cut off on small laptop maps (already on `main`)
- [x] Code review: no critical or high findings. Fixed: Unlink on the map card lost keyboard focus; matching checked pairs with nothing in common. Left: Undo over an open sheet can be clicked but not reached with Tab
- [ ] After it is live: check Jean shows on Kevin's People map, and unlink + Undo between two real accounts

Changed from the plan: labels that do not fit are left out on gold and pending lines too, not just dotted ones. Sliding a label along a straight line could not fix the reported overlap, so a line may bend gently (up to 64) to make room. The button shows "Unlink" and is read out as "Unlink from {place}".

Review: unit 190 passed, e2e 241 passed (8 skipped), mocked live 17 passed, lint and build clean. Each bug was reproduced by a failing test first. Line thickness is measured on screen, because `vector-effect: non-scaling-stroke` does nothing under React Flow's CSS zoom.

## Dark mode toggle (11/30)

Light stays the default, even on a device set to dark. The choice is saved per browser (`moment.theme`), not per account.

- [x] Dark tokens in `src/index.css`: one light-on-dark block shared by `.sky` and `:root[data-theme='dark']`, plus darker page colors; cards over a map turn dark too
- [x] Laptop: toggle in the side rail under Post. Phone: the same toggle in the account/demo menu (phones have no rail)
- [x] Saved dark mode is applied in `index.html` before the first paint, so a reload doesn't flash white
- [x] Fixed two places that used `ink` to mean "dark": the sheet backdrop (new `--color-scrim` token) and the stream photo placeholder
- [x] Style guide lists each color's dark value
- [x] Tests: `e2e/theme.spec.ts`; the accessibility scan now runs in both themes
- [ ] Check on a real phone
- [x] Fixed in #52. Not caused by dark mode, already on `main` since the comments feature: the compact comment button fails the accessibility scan (`label-content-name-mismatch`, `aria-label="Comments (0)"` in `MomentDiscussion.tsx`) on `/`, `/?mode=stream` and `/?mode=feed&m=alex-corner`

Review: unit 193 passed; e2e 282 passed, 9 skipped, 12 failed. All 12 are the comment button above (3 screens, 2 sizes, 2 themes); it also fails in light mode without the dark mode code. No contrast problems in either theme. Light mode is unchanged: across 228 computed values at the page root, in `.sky` and in `.sky .paper`, the only difference from `main` is the new scrim token. The stream placeholder is now the sky navy.

## Interests that are not allowed (11/30)

- [x] Word bank in `src/data/blockedInterests.ts`: one list blocked anywhere in a name, one blocked only as the whole name ("Murder", but not "Murder mysteries")
- [x] Enter or "Start it" on a blocked name clears it and shows "Interest not allowed" in red for one second (`InterestPicker`, so this covers Post, Profile and account setup)
- [x] Enter cannot choose a blocked interest that already exists
- [x] Tests: blocked names, harmless names and every built-in interest; browser tests at both sizes
- [ ] Team reviews the word list. Hard drugs and Nazi/Hitler are blocked anywhere in a name, so "Cocaine Bear" and "Nazi Germany history" are refused too
- [ ] Known limits: look-alike spellings ("p0rn") get through, the database does not check names, and blocked interests that already exist stay and can still be chosen by tapping them

Review: on the final code, 252 unit and 19 mocked live tests passed; e2e 288 passed, 9 skipped, 12 failed. All 12 are the comment button issue listed under "Dark mode toggle".

## Interests you created (11/30)

- [x] Profile → Interests lists every interest you created, with a trash icon or "In use"
- [x] Post and account setup show the same rows, but only for interests chosen or typed there
- [x] Deleting shows a message with Undo, which creates the interest again under the same parent
- [x] If the server knows of a use this browser can't see, it refuses the delete and the app says so (already handled)
- [x] Tests at both sizes: list, delete, Undo, reload, "In use" changing to a trash icon, and the shorter list on Post
- [x] Deleting from the keyboard keeps your place (focus moves to the picker, not the search field, which would open a phone's keyboard)
- [ ] Known limits: if you delete an interest and then its parent, Undo on the first does nothing until the parent is restored. Keyboard users may not reach Undo before its message closes (true of every Undo message). (Interests picked while a delete was saving could also be lost; fixed in "Delete interests from their own strips".)

Review, with #50 included: 252 unit and 19 mocked live tests passed; e2e 292 passed, 9 skipped, 12 failed. All 12 are the comment button issue listed under "Dark mode toggle".

## Posts you are tagged in (11/30)

- [x] Tagged tab on your own profile, newest first; nobody else sees it, and posts by blocked people are left out
- [x] "Nia tagged you in a moment" notice; View opens the post over the Tagged tab
- [x] "With Maya" line in Stream, as in Feed and the post's details
- [x] Live accounts always load posts you are tagged in, even past the newest 1,000, so none go missing or are announced again
- [x] Tests: selector, two-person browser flow at both sizes, live loading past the newest 1,000
- [ ] Try it with two real accounts on the live site
- [ ] Not included: removing a tag of yourself (needs a database change). Notices only appear while the app is open

Review: on the final code, updated to `main` after #52, 254 unit and 20 mocked live tests passed; e2e 306 passed, 9 skipped (laptop-only tests on the phone run), 0 failed. Not yet tried with two real accounts.

## Separate calendar events (12/1)

- [x] Each stop of a set plan has its own Google Calendar button and event, so breaks stay free (a plan with one stop still says "Add to Google Calendar")
- [x] Long titles wrap inside the calendar buttons and the set plan's stop cards; before, they ran off the screen
- [x] Tests: calendar events, and a plan with three stops and long titles at both sizes
- [ ] Add a plan with several stops to a real Google Calendar

Review: 254 unit and 20 mocked live tests passed; e2e 308 passed, 9 skipped, 0 failed.

## Delete interests from their own strips (12/1)

- [x] The trash icon, or "Yours · in use", is in the strip of each interest you created, on Profile, Post and account setup. The "Interests you created" box is gone
- [x] Your interests always show, even past "Show all" or under an unticked parent. This replaces the shorter list on Post and account setup, so it is longer for someone who has created many
- [x] If only your own profile uses an interest, the trash icon shows right away. One save unticks and deletes it (no migration), so if the server refuses, both stay. Undo restores both and keeps anything ticked since
- [x] Interests picked while a delete is saving are kept
- [x] If the server refuses a delete, the message also covers a profile that changed on another device
- [x] Long names wrap beside the icon or label on phones
- [x] Tests: the delete rule, save order and message; the one save on a real Postgres, allowed and refused; mocked live saves; browser tests at both sizes
- [ ] Try it signed in on the live site, on a real phone and in Safari
- [ ] Known limits: if this browser hasn't loaded something that uses an interest, the trash icon still shows, but the server refuses the delete and the app says why. If you delete an interest and then its parent, Undo on the first does nothing until the parent is restored. Undo does not pick the interest again in an unfinished post or account setup

Review: on the final code, lint and build passed, along with 259 unit and 23 mocked live tests; e2e 314 passed, 9 skipped (laptop-only tests on the phone run), 0 failed. An earlier e2e run had 4 timeouts when the Mac went to sleep partway through; all 4 passed in the full rerun. Not yet tried signed in on the live site.

## Keep your own posts out of your feed (12/1)

- [x] A new post no longer sits at the top of your own feed for its first hour. The feed now only has other people's posts, like Stream
- [x] After you publish, the app still says "Your moment is live" and opens the post on the map. It is also on your profile
- [x] If only you have posted in an interest, its feed says "Only yours so far"
- [x] `docs/PLAN.md` no longer says a new post goes to the top of your own feed
- [x] Test: a new post is missing from its author's feed, and shows in someone else's with its tagged friend, also after a refresh
- [ ] Try it signed in on the live site

Review: lint and the type check passed, along with 259 unit and 23 mocked live tests; e2e 314 passed, 9 skipped, 0 failed. Not yet tried signed in on the live site.

## Final deliverables (after app is done)

Full plan: `docs/DELIVERABLES.md`.

Group (one per team):
- [ ] Google Slides, 3-min talk, built-in fonts only. Submit link by 12/6 11:59pm; present 12/7 1:45pm. Arc: problem → UI walkthrough (hi-res shots/video of key steps) → user reaches goal → strong close (user evidence if any).
- [ ] Synopsis Google Doc, due 12/7: schedule/scope reflection paragraph; user summaries + representations; group sketches labeled by author; lo-fi prototype images/link; every AI prompt + what it was used for. Links: narrated hi-res demo video, slides, GitHub repo (PUBLIC, with AI attribution).

Individual:
- [x] Case study built 11/28 in `~/stuff/moment-case-study` (details in `docs/DELIVERABLES.md`)
- [ ] Case study: Kevin reviews the text, then publish it on Vercel, test the link while signed out, and submit it
- [ ] Portfolio case study (website or PDF) on Gradescope, due 12/7. Editorial story, not a README: project + why → problem → my role → evolution → key decisions → how 11/11 critique changed direction → final app → design/tech collaboration → tradeoffs, learning, next steps. Constellation visual language, but separate from product UI. Contributions only from evidence (commits, docs); placeholders where evidence missing.
- [ ] Team dynamics questionnaire, due 12/7 11:59pm.

Collect while building (cheap now, hard later):
- [ ] Screenshots of each screen at 1440×900 and 390×844 (Playwright can capture these from the e2e flows).
- [ ] Before/after shots of iterations (old lavender look vs Evening sky; pre/post 11/11 critique).
- [ ] Keep AI-ATTRIBUTION.md prompts current: synopsis needs every prompt with its purpose.
- [ ] Gather teammates' sketches, lo-fi prototype, user personas from earlier milestones.
