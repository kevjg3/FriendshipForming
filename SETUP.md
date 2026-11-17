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

The rules are tested: `npm test` runs `supabase/tests/rules.test.ts`, which loads this same file into a
real Postgres and checks, as different people, that private things stay private.

## 3. Sign-in settings

In **Authentication → Sign In / Providers → Email**:

- Keep **Email** enabled.
- **Confirm email**: on for real use (people click a link before their first sign-in). For quick
  classroom testing you can turn it off so new accounts can sign in immediately.

In **Authentication → URL Configuration**, set **Site URL** to the app's address (for example
`https://friendship-forming-app.vercel.app`) and add `http://localhost:5173` under **Redirect URLs**.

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

## Notes

- A new project starts empty: the constellation fills in as people post. The sample people exist only
  in the demo.
- To try the demo even when the project is configured, run `npm run dev` without `.env.local`.
- Data limits per person on screen: the newest 1,000 moments and 2,000 messages are loaded.
