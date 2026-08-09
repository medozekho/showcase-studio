# Showcase Studio — Frontend

Real Vite + React project (converted from the single-file HTML prototype).

## Setup

```bash
npm install
cp .env.example .env.local
# fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local
npm run dev
```

## What's real vs. still mock in this version

- `LoginScreen` now calls the real `login` Edge Function via `src/supabaseClient.js`
  (`api.login`). This is the reference pattern — copy this same approach for
  every other button that currently just does `setScreen(...)` with fake data.
- Everything else (Dashboard credits, Plans list, Payment submission, Admin
  actions, Workers) is still wired to local mock state, exactly like the
  original HTML prototype. Follow the MASTER_GUIDE.md Phase 2 steps to
  connect each of them the same way LoginScreen was done.
- `src/supabaseClient.js` already has an `api` object with a wrapper for
  every backend Edge Function (login, createInvite, redeemInvite,
  checkSession, setUserStatus, submitPayment, reviewPayment, upsertPlan) —
  ready to call, just needs the corresponding UI wired to use them.

## Deploy

Push to GitHub, import into Vercel, set the two `VITE_*` env vars in
Vercel's project settings, deploy. See MASTER_GUIDE.md for full steps.
