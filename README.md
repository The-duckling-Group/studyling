# Study app

A flashcard study app in the spirit of Quizlet: a library of decks, three study
modes (flashcards, multiple-choice learn and a timed match game), per-card
mastery with a light spaced-repetition schedule, streaks, and a progress page
with an activity heatmap and accuracy history. Cards can carry an image, a
marketplace shares sets with other learners (the curated curriculum sets live
under "Von Studyling"), and a Pomodoro page keeps study rounds honest. It runs
on Freebuff Sites with D1 for data and R2 for images; login is Clerk OAuth with
ducklingAccount, and everything is scoped to the signed-in user.

The product name is `BRAND` in `src/shared/types.ts`; change it once.

## Run it

```sh
bun install
bun run dev        # http://localhost:5173 with local D1 and R2 (Miniflare)
bun run build      # dist/client (assets) + dist/study/index.js (Worker)
```

With `DEV_LOGIN=1` in a local `.dev.vars`, the sign-in page also offers a demo
access (one shared `dev-user`, so no real account data is touched). A new
account starts with an empty library; the curated sets live in the marketplace
under "Von Studyling". Libraries that older versions filled with sample decks
are cleaned up on the next visit.

## Connect the ducklingAccount login

The login is a standard OAuth 2.0 authorization-code flow with PKCE against the
Clerk instance `https://clerk.ducklingos.me`. It is a public client, so no
client secret is involved: the client ID and issuer are published defaults in
`src/worker/auth.ts` and can be overridden with `CLERK_CLIENT_ID` and
`CLERK_ISSUER`.

1. In Clerk, register the callback URL `<your origin>/auth/clerk/callback`,
   enable "Public" and (recommended) "Require PKCE".
2. Set `APP_ORIGIN` only if the public origin differs from the request host.
3. `bun run build`, then `sites_deploy` with `deploy.json`.

Sessions are rows in `auth_sessions`; the cookie carries a random token, the
database only its SHA-256 hash. Signing out deletes the local session.

## Where things are

- `src/worker/` is the Hono API. `db.ts` owns the schema (created on first
  request) and the streak maths, `seed.ts` the cleanup of old sample decks,
  `auth.ts` the ducklingAccount session helpers, `routes/auth.ts` the OAuth flow
  and sign-out,
  `routes/decks.ts` decks, cards, images and session recording (where mastery
  and due dates are updated), `routes/account.ts` the profile and stats,
  `routes/catalog.ts` the curriculum sets and `routes/marketplace.ts` sharing.
- `src/app/` is the React app. `pages/Flashcards.tsx`, `Learn.tsx` and
  `Match.tsx` are the study modes; each ends in `components/Summary.tsx`,
  which records the session once. `pages/Focus.tsx` is the Pomodoro timer and
  `pages/Marketplace.tsx` holds "Von der Community" and "Von Studyling".
  `pages/DeckEditor.tsx` edits all cards of a set in one list and saves them in
  one request; the library can import a set JSON, and a set page exports one.
  `components/ui.tsx` holds the primitives.
- `src/styles.css` holds the design tokens. Everything rounded is a squircle
  via `corner-shape`; true circles use the `round` class.

## Security notes

Every `/api/*` route requires a signed-in user and scopes queries by
`owner_sub`. Mutations must be same-origin. Images are addressed by card row,
never by R2 key. Personalised responses are `Cache-Control: private, no-store`.
