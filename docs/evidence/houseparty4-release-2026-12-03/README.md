# House party release 4 — 3 December 2026

The owner said "Ship them". This release carries six changes built since release 3:

- B1 **Who's here** (`952ae1d`): the title's "N here" opens everyone in the salon by
  closeness, with Wave or Go to.
- B3 **the toast** (`02a1ac4`): Raise a glass, a one-tap "Clink with <name>", and "<name>
  clinked your glass".
- C10 **cheers from the rail** (`3af5d43`): people watching a lounge table send one of six
  reactions; the players see it rise, with no name.
- B4 **drop-in toys** (`00b0ef5`): roll a die, flip a coin, draw a card, all drawn by the
  server; "Draw against <name>" for a high-card duel.
- C7's last piece, **the table's results card** (`52d02b9`): a table that just finished says
  who won until the next round.
- C9 **late arrivals** (`87649ae`): someone who joins mid-match can save the next seat and
  watch the public table; they sit down when the round ends. **This one applies to every
  room**, not only the lounge.

The lounge's access setting in production is unchanged (open to the owner only).

## Release

- Application commit `87649ae9d63f9943eda74d0e0caf9901d9134832`, pushed to `main`
  (`b10f482..87649ae`), author rudraghav.
- No migration; production Alembic head stays `c3f1a9d2e4b6`. The API gains one endpoint
  (`POST /v1/lounge/zones/{zone}/tables/{table}/cheers`) and optional fields
  (`RoomView.cheers`, `ScreenView.cheers`, `TableView.result`); rooms' `ready` now accepts a
  member without a seat mid-match.
- One production deployment, `dpl_6sSsTicjvcvFZzNdv7fheDDQAFWf`, READY in bom1, aliased
  to https://games-seven-black.vercel.app; `release.py inspect`: all checks true.

## Local checks before release

- Per change, verify frontend and backend (and contracts where the API changed) PASSED:
  `verify-424406f6e8284d14bf29a0524897f71a`, `verify-cdb974e553bc43bdbbfc36bd9d26422a`,
  `verify-b575e6f7a436449fbe45a61d07ba732d`, `verify-3f22f4605ef44b4a91fc290699957e1c`,
  `verify-d030e3260ebd4d128475a2ccbae195be`, and for the release tree
  `verify-d4ab9ba9f4fb405892614af04248f7c6` (frontend, backend, contracts, multiplayer).
- Browser on the release tree, desktop and phone: `lounge.spec.ts` 26 passed, 2 skipped;
  `room-setup-invites.spec.ts` passed; `late-arrival.spec.ts` passed.
- **Found after the deploy**: the tooling group showed the new
  `backend/tests/test_late_arrivals_rooms.py` was in no verify group, so the multiplayer
  runs above did not include it (it had passed when run directly). It is now in the
  multiplayer group (`scripts/verify.py`, committed with this record); tooling and
  multiplayer PASSED with it (`verify-5b64522b0ea942b6a617b7d573a69273`,
  `verify-a1e3ce4ab7354cbd9d9f84402992ea58`, 533 tests). The application code did not change.

## Live checks

- `check_hosted_http.mjs`: exit 0 (118 × 200, the expected 401 for `/me` and four 404s for
  `/design*` and `/api/dev-session`). `hosted.spec.ts` (desktop): passed in 2.5 minutes.
- Logs from the deploy start to 12:47:11 UTC: 0 runtime errors, 0 5xx. QA readback: the
  test room closed, 0 active memberships.
- Runtime fingerprint after equals before (6,569 files); owner records equal before.

## Known limits

- Five changes are inside the lounge, which production opens only to the owner, so the
  anonymous test guests cannot reach them there; they were checked locally only.
- Late arrivals (every room) were checked locally (backend and browser); the hosted test
  does not join a room mid-match.
- The room page's first-load size is 550.3 KB against a 548.4 KB baseline (2.0 KB
  allowed): 0.1 KB of headroom left.
