# Sign-in release — 30 November 2026

Sign in is now its own page, Google's window names the Games site instead of the
Supabase project, a Google account that already has a player is a choice instead of
an error, and people return to the page they started from. The lounge stays open to
the owner alone.

## Release

- Production settings added first, both public and readable:
  `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (the Games Web client) and
  `NEXT_PUBLIC_GOOGLE_ORIGIN=https://games-seven-black.vercel.app`; read back exactly.
- Commit `1c579bdcbcbc1150ff104cd9729b83057dd58899`, pushed; deployment
  `dpl_DBMXxHStF8RnhG5CFcfdrWuzULu9`, READY in bom1, aliased, both source fields match.
- **Fix in the same release.** On that deployment, clicking Google's button in
  Chromium opened nothing: the button asked for Chrome's built-in sign-in dialog
  (FedCM), which never appeared. A probe page served at the production origin showed
  the same button with that option off opens Google's window naming the site.
  Commit `4b9deadaa5cf3021e3a229297d96b505d769b7de` turns it off; deployment
  `dpl_GqDUyHXpCG6Kfm7aoJ9UfFUG1joV`, READY in bom1, aliased, both source fields
  match. The broken button was live from about 04:06 to 04:15 UTC.
- No migration; Alembic head stays `d7a41c9e5b20`.

## Local checks

- `verify.py frontend` passed on both commits (`verify-3183dfae405d464e951429ef33de7547`,
  `verify-11600372799646e4b20b17391c846d09`); `contracts` and `tooling` passed.
  Backend and migrations were not rerun: this release changes no backend file.
- `account-auth.test.tsx` 14 passed; `account.spec.ts` and `home-progress-rewards.spec.ts`
  26 passed on desktop and phone.
- `/sign-in` at 320, 390 and 1440 locally: no sideways scroll, no target under 44px,
  no text under 12px.

## Live checks on production (after the fix)

- From `/games/uno` the header's Sign in links to `/sign-in?next=%2Fgames%2Funo`.
- The page draws Google's button ("Continue with Google", 304 and 458 px wide in a
  44px row at 390 and 1440); no redirect fallback was needed.
- Clicking it opens Google's window: "Sign in to continue to
  games-seven-black.vercel.app", at both widths.
- Opening the page created no guest (`/v1/me` 401); "Keep playing as a guest"
  returned to `/games/uno`.
- `check_hosted_http.mjs` exit 0 (118 × 200, the usual five expected 404/401s).
- `hosted.spec.ts` (desktop) passed first time in 2.4 minutes.
- Runtime and request logs 04:02–04:19 UTC: 0 errors or warnings, 0 5xx.
- QA readback: 1 test room, closed; 0 active memberships.
- Owner account, profile, rooms, memberships and identities unchanged.
- Runtime fingerprint after differs from before in one file, the fix:
  `apps/web/src/lib/google-identity.ts`.

## Known limits

- The owner signed in with Google on production afterwards and reported "It worked".
  Not checked by anyone: linking a guest with saved play, and the "You already have
  a player" dialog (unit-tested, not drawn in a browser).
- A fresh visitor's sign-in page logs one 401 in the browser console: the page asks
  whether a session exists and the answer is no. Nothing is shown to the visitor.
- Local and preview addresses keep the redirect flow (Google refuses those origins).
- Not checked: Firefox, Safari, real phones.
