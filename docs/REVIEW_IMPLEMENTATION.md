# Review implementation

The review's main correctness and usability fixes are implemented locally. The evening-sky visual
identity and core discover → connect → chat → plan journey are preserved.

**User-visible changes**

- A short, dismissible introduction explains the discovery journey. Interest hints mention tap and
  drag and explain line counts. Only the chosen interest expands into subtopics; graph content is
  clipped to the area clear of controls and docked cards during zoom/pan.
- Phone connection headers show one list control and a readable title. Connection cards report
  their actual height. Tablet spaces use full-width Moments/Chat/Plan tabs until a split layout fits.
  Feed photos use 4:3 proportions, and editable Place fields remain at least 16px.
- A required first post retains its connection target and shared interests; successful publication
  returns to the connection preview. Post, connection and profile-setup drafts survive refresh and
  stay separated by account/task. Post drafts have an explicit discard action.
- Privacy copy describes interests/profile/posts as discovery data and distinguishes protected bios
  and chat. Other profiles label the network visible to the current viewer rather than implying a
  complete private friend/group list. Declining a request is labeled **Decline**.
- Password recovery has matching-password validation, expired-link guidance and a completion screen.
  Confirmation links retain the original route. Authentication network errors release busy states.
- Chat and Connections show unread state, with private read markers that never move backwards.
  Chat loads history independently per space and can load older messages. Saved/shared/attached
  moments and the viewer's own posts survive the global discovery window.
- Plans explain reorder semantics, provide directions and calendar export, and support cancellation,
  rescheduling and archive/history so a space can have another active plan. Calendar events use the
  device-local times shown in the editor and preserve next-day end times.
- Group Members controls support removal, leaving, and accepted-member ownership transfer. An
  organiser must hand over to another accepted member before leaving. Profiles support block,
  unblock and reporting. Blocking prevents new connections/direct messages; existing group chats
  and historical direct messages remain readable.
- Explicit moment-photo discard/replacement and post deletion attempt cleanup only for owned
  moment uploads with no server or draft references. Public image-link visibility is explained.
- An app error boundary offers recovery. A persistent save/reconnection notice makes failures
  visible across routes; pending writes trigger a browser leave-page warning.

**Persistence and security**

- `apply_changes` executes a compound diff in a single database transaction under existing grants
  and RLS. A receipt binds the exact request payload to its account and makes retry after an uncertain
  response idempotent. Expected changed fields are compared exactly, including arrays; zero-row
  updates/deletes are reported as conflicts. Plan revisions serialize edits across members.
- Failed writes pause dependent writes. Retry reuses request IDs; reloading server state drops the
  pending queue and preserves form drafts. Critical form navigation/draft clearing and success
  notices wait for acknowledgement.
- Client system messages are rejected. Database triggers generate group, plan and RSVP events from
  authoritative rows and actors. Acceptance derives its opening message on the server and is
  idempotent; organiser transfer/leave is transactional and retry-safe. Proposals require an actual
  stop and the authenticated proposer.
- Read markers, reports and blocks have explicit policies. Blocks are readable only by the people
  involved, reports only by their author through the client. New requests, private messages and
  group joining/inviting enforce block rules on the server.
- Reads are cached per table and refreshed for affected tables/spaces after realtime events.
  Queries page in batches instead of silently hitting a server row cap. A visible-page one-minute
  full refresh remains as a recovery mechanism. Session-generation guards reject stale account data.
- Demo/seed loading is split away from the main boot path. The main build chunk fell from roughly
  804 kB to 716 kB minified; Vite still reports a large-chunk warning. No latency benchmark or external
  analytics/telemetry service was added.

**Validation**

Final local results: **126 unit/database tests**, **99 production-build end-to-end checks** and
**5 mocked live-transport checks** passed. Type checking, production build, lint and
`git diff --check` passed. The production build retains Vite's existing large-chunk warning.

Run the following from the repository root:

```sh
npm test
npm run lint
npm run test:e2e
npm run test:e2e -- --config playwright.live.config.ts
```

The normal browser suite builds/type-checks production code and covers desktop and phone paths,
keyboard alternatives and axe scans. The new regression scenarios include drafts, first-post return,
tablet layout, header visibility, zoom boundaries, unread markers, calendar/archive, reporting,
blocking, member removal and organiser transfer. Screenshot artifacts are written under
`test-results/review-*/` for visual inspection.

The separate live transport suite uses fake credentials and intercepted HTTP responses. It checks
failed-save retry/discard without lost chat drafts, recovery submission, independent history loading
and referenced old moments. Its artifacts live in `test-results-live/`. Actual access rules and
transaction rollback/idempotency are checked separately by applying all migrations in PGlite/Postgres.

**Rollout and remaining work**

1. Apply only the new `20261118000000_review_hardening.sql` migration to an existing project whose
   original migration is already applied. Reconcile migration history if SQL Editor was used before
   automatic deployment. Follow [SETUP.md](../SETUP.md); do not rerun the original table-creation file.
2. Configure the recovery and confirmation redirect allowlist, then release the matching frontend
   and reload older tabs. The hardening migration is now applied to the linked FriendshipForming
   database. Migration history and API schema-cache recognition of `reports`, `blocks`, and
   `space_reads` were verified. Frontend deployment remains a separate step.
3. Verify two real accounts, actual confirmation/reset emails, uploads, private realtime channels,
   offline/reconnect behavior and concurrent edits on the hosted project. Mock transport tests do
   not prove provider configuration. Test Safari/iPhone and Android keyboard/drag behavior physically.
4. Assign a human report reviewer and define retention for retry receipts. Reports are stored for
   administrator review; there is no moderation dashboard or notification worker.
5. Browser-crash orphan uploads and replaced avatars still need a scheduled retention/cleanup policy.
   Photos remain in a public bucket, and deleting an object cannot retract copies already downloaded.
6. Validate first-use and feed changes with unfamiliar users. Server-side geographic discovery,
   push/email notifications, a post-meeting follow-up and further bundle optimization remain future
   product work; they were not added as unmeasured assumptions.
