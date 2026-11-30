# Setting up real accounts (Supabase)

Without these steps the app runs as an offline **demo** with sample people, saved only in that browser.
With them, people sign up with their own email, and everything they share (requests, shared spaces,
chat, plans, photos) is stored on the server and updates live on every device of everyone involved.

Time needed: about 15 minutes.

## 1. Create the project

1. Sign in at https://supabase.com and create a new project (the free plan is enough).
2. Choose a region near Philadelphia (US East) and save the database password somewhere safe.

## 2. Create the tables and access rules

1. In the project, open **SQL Editor → New query**.
2. Paste the whole of `supabase/migrations/20261117000000_moment.sql` and press **Run**.
   This creates the tables, the rules that decide who can see and change what, live updates,
   and the `photos` storage bucket.
3. Then apply `supabase/migrations/20261118000000_review_hardening.sql`. It adds transactional,
   retry-safe saves, server-generated events, read markers, plan history, blocking and reports.
4. Apply the other three the same way, in this order:
   - `supabase/migrations/20261118100000_quiet_conflicts.sql` avoids a conflict message when a saved
     change is already in place.
   - `supabase/migrations/20261119000000_undo_delete.sql` lets people delete moments, their own
     messages and their account, and end connections.
   - `supabase/migrations/20261119100000_list_own_photos.sql` lets people list their own photos, so
     deleting an account can remove them too.

**Existing project:** apply only migrations that have not already run, in timestamp order. Do not
paste the original creation script again. If the initial schema was created through SQL Editor,
reconcile its already-applied version with the remote migration history before using automated
migrations. Check the installed CLI's help and the [migration repair reference](https://supabase.com/docs/reference/cli/supabase-migration-repair).
The current frontend requires all five migrations; coordinate the database update and frontend
release, then reload old app tabs. The hardening migration was applied to the linked
FriendshipForming project after the missing-`reports` startup error; other projects still need it.

The rules are tested: `npm test` runs `supabase/tests/rules.test.ts`, which loads all migrations into a
real Postgres and checks, as different people, that private things stay private.

## 3. Sign-in settings

In **Authentication → Sign In / Providers → Email**:

- Keep **Email** enabled.
- **Confirm email**: on for real use (people click a link before their first sign-in). For quick
  classroom testing you can turn it off so new accounts can sign in immediately.

In **Authentication → URL Configuration**, set **Site URL** to the public app address
`https://friendship-forming-app.vercel.app/`. Under **Redirect URLs**, allow the production root,
`/reset-password`, and the `/connect/**` paths used when confirming an account from a connection
link. Add any other specific entry routes you support. For local development, allow
`http://localhost:5173/**` (and `http://127.0.0.1:5173/**` if you use that host).
Use the actual port printed by Vite. Confirmation redirects include the original query string;
check a complete connection link during rollout. Supabase documents allowed patterns and email
template handling in its [redirect URL guide](https://supabase.com/docs/guides/auth/redirect-urls).

In **Realtime → Settings**, turn **off** "Allow public access", so only members can join a space's live channel.

## 4. Connect the app

From **Project Settings → API Keys** copy the **Project URL** and the **publishable key** (starts with
`sb_publishable_`; an older project shows an "anon public" key instead, which also works).

Never use the **secret** / service-role key in the app.

Locally:

```bash
cp .env.example .env.local
```

Then fill in `.env.local` and restart `npm run dev`.

On Vercel (project `friendship-forming-app`): **Settings → Environment Variables**, add
`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for Production and Preview, then redeploy.

## 5. Check it works

1. Open the app, create an account, set up a profile, post a moment.
2. In a private window (or on a phone), create a second account and post a moment that shares an interest.
3. From the second account, connect your moment to the first account's moment.
4. The first account sees the request appear without reloading. Accept it, then chat and build a plan:
   both screens update within a second or two.
5. Interrupt the network during Send, Publish and Accept. Verify the persistent save notice, retry,
   and server reload, with drafts kept until confirmation. Concurrent plan edits should ask the
   stale editor to reload rather than overwrite a newer revision.
6. Request a password reset, open its email, and set a new password. Also exercise an expired link.
7. Check blocking, reporting, group removal/ownership transfer, unread markers on a second device,
   plan archive/new-plan creation, and calendar export.

For local transport coverage without a real account, run
`npm run test:e2e -- --config playwright.live.config.ts`. These tests intercept Supabase requests
using fake credentials; they complement the Postgres rule tests and do not replace this hosted check.

## Notes

- A new project starts empty: the constellation fills in as people post. The sample people exist only
  in the demo.
- To try the demo even when the project is configured, run `npm run dev` without `.env.local`.
- Discovery starts with the newest 1,000 moments; your own posts and referenced saved/shared moments
  are retained. Each joined space starts with its newest 100 messages and offers **Load older messages**.
- Interests and profile photos are public discovery data. Bios and shared chat remain protected by
  database access rules. The photo bucket is public: anyone with an image URL can open it.
- Discarded/replaced moment uploads and deleted posts attempt safe photo cleanup after checking
  server references and this tab's other drafts. Browser crashes and replaced avatars still need an
  operator cleanup policy; no scheduled cleanup service is configured.
- Reports are stored in `public.reports`, readable by their author through the app and by authorized
  project administrators. Assign a human reviewer in the Supabase dashboard before inviting a public
  audience; there is no moderation dashboard or notification delivery service in this repository.
- Retry receipts contain the exact change payload and are private to their account. Set an operator
  retention policy for `public.mutation_receipts` once the acceptable retry window is defined.
