# Personal Games deployment

Production is **https://games-seven-black.vercel.app**: the personal Vercel `games`
project (scope `rudraghavs-projects`, functions in Mumbai `bom1`) running Next and
FastAPI together, with the dedicated personal Supabase project `games-preview`.
`games-rudraghavs-projects.vercel.app` is a protected team alias; share the public
address. Local development uses its own database and never touches either.

## Bay 06 rendering and part fit · 2 January 2027

[Photo study, fit audit and release checks](evidence/bay06-fit/README.md) shipped in `d1ed3d1` on `dpl_6wZ4s41QhARdvA7Fua7fS2C5XYn6`. Verified the public alias in bom1, discovery on desktop and phone, 38 hosted games, JS, CSS and 23 garage files. Private research assets and the local account service remain excluded. No migration. Rollback reference `dpl_43FC5WERaPHT4SgMDTACTAWpXTK4`.

## Bay 06 catalogue · 2 January 2027

[Bay 06 in All, Solo and search](evidence/bay06-catalog/README.md) shipped in `ab67fdd` on `dpl_43FC5WERaPHT4SgMDTACTAWpXTK4`. The home library uses the shared browser game registry. The garage still runs at `/bay06`. Follow the [garage release procedure](#bay-06-release-procedure) and retain the account redirect.

## House party 19

**State: live since 2 January 2027** as `dpl_HNFXqqFS4f3bvoV5LtHuqUZpehNy` at `3dc825a`; see the
[release record](evidence/houseparty19-release-2027-01-02/README.md). One change for players: someone who refreshes the page in
a lounge stays visible. No database update, setting or dependency changes. The steps are those of house party 17,
without step 3.

**Going back:** `vercel rollback dpl_DWHDRCmUrdWDNmTNuQMZcLacsRTw` with the personal login. Nothing in the
database needs repair. Vercel then stops giving new deployments the public address until one is promoted by hand.

## House party 18

**State: live on 2 January 2027, until house party 19 the same day,** as `dpl_DWHDRCmUrdWDNmTNuQMZcLacsRTw` at `1c31160`; see the
[release record](evidence/houseparty18-release-2027-01-02/README.md). One change for players: someone who has just arrived in
a lounge stays visible. No database update, setting or dependency changes. Look, stage, push, deploy once and
verify as in the table below, without step 3.

**Going back:** `vercel rollback dpl_9XYJLK6wjtX43e4JZ71KovnyqsRs` with the personal login. Nothing in the
database needs repair. Vercel then stops giving new deployments the public address until one is promoted by hand.

## House party 17

**State: live from 31 December 2026 to 2 January 2027** as `dpl_9XYJLK6wjtX43e4JZ71KovnyqsRs` at `7ef17e3`; see the
[release record](evidence/houseparty17-release-2026-12-31/README.md). The steps are kept because
the next release follows them. The way back below leads to `ef4b2aa`, from before the database updates. It carries everything on `claude/last-train` since live version `ef4b2aa`: the ten lounges
(three seen from above), photos, friends and invitations, the shared DJ, doors between party spaces, house
tables, Walk your answer, and the new Last Local modes and maps.

| Step | What happens | Check before the next step |
| --- | --- | --- |
| 1. Look | Live deployment, settings and database version are read. Nobody is at a party | Live is still `dpl_DBvc1RpvynRatQwaoGrZsFspHt8D`, database at `b6f841cd209e` |
| 2. Stage | A clean copy of the release commit gets the signed voice files (`scripts/install_party_voice.mjs`: `livekit-client` 2.26.3 from the npm registry). The upload is listed, not sent | The voice files equal the live ones and are in the list. No `.env`, `output` or `.claude` path is |
| 3. Database | Eight updates, `3f7c2b9e60da` to `c3e7a51d9b46`, in one transaction | Version `c3e7a51d9b46`, row security and grants as reviewed. The live site keeps working |
| 4. GitHub | `main` moves forward to the release commit. No history is rewritten | `origin/main` is that commit |
| 5. Deploy | One production deployment of the staged copy | Ready, in `bom1`, serving that commit, settings unchanged |
| 6. Verify | Pages, the HTTP checks, `hosted.spec.ts`, one friend party in a new room, voice files, logs | Everything passes, or go back |

**Voice files are not in Git.** Deploying a plain checkout would remove voice from every party. Always
deploy the staged copy.

**Run the database step while nobody is at a party.** The updates lock `profiles` and then `rooms`; a party
does it the other way round. PostgreSQL would stop one of the two. If it stops the updates, nothing has
changed and they can simply run again.

### Going back

1. Put the previous deployment back: `vercel rollback dpl_DBvc1RpvynRatQwaoGrZsFspHt8D` with the personal login.
   Vercel then stops giving new deployments the public address until one is promoted by hand.
2. Run `scripts/release/undo_house_party.sql` on the Games database. The older code cannot read a room in
   one of the three new spaces, or leave a talking circle made by the new code. The script moves those
   rooms to the Salon and clears where guests stand, which is written again within seconds.
3. Leave the new columns and tables. The older code ignores them, and photos and friendships survive.

Rehearsed on PostgreSQL 17 with parties in all ten spaces: without step 2 the older code failed 15 of 60
reads and 50 of 50 departures; after it, none.

### Switched off until the owner sets them

| Setting | What it turns on | Before turning it on |
| --- | --- | --- |
| `PARTY_CAMERA_ENABLED=true` | Live faces at a private party | Two phones and a laptop, as in [PARTY_VOICE.md](PARTY_VOICE.md#pilot-setup) |
| `PARTY_COOP_ENABLED=true` | Up to four friends in one Last Local run | One run on two networks, as in [TEAM_RUNS.md](TEAM_RUNS.md) |
| `PUSH_PRIVATE_KEY`, `PUSH_CONTACT` | Alerts when a friend invites you | A new key, as in [FRIENDS.md](FRIENDS.md#turning-alerts-on-for-the-site) |

## Release runbook

Rules:

- **Ask the owner before each production release**, every time.
- **One deployment per release.** There is no Git integration; the CLI deploy below
  is the only path. A failed or blocked deployment stays as an audit record; fix
  the cause before the single retry.
- **Few live specs.** Anonymous guest sign-ups are rate-limited, so run only
  `hosted.spec.ts` and the new features' specs against production.
- Release records live in the ignored `.vercel/` folder as `.vercel/<name>-*`,
  owner-only (mode 600). Pick one lowercase `<name>` per release (e.g. `batch4`).

One-time setup, all ignored by Git:

- `.vercel/personal-auth/`: the personal Vercel CLI login (`--global-config`).
- `.env.cloud.local`: the cloud setup file (see [credential handoff](#credential-handoff)).
- `.env.release.local`, mode 600, one line `GAMES_RELEASE_OWNER_EMAIL=<the owner's
  Vercel-verified email>`. The release helper reads it (or the same environment
  variable) and never prints it.
- `pnpm` on `PATH` (the helper's `logs` step calls it; see the README's Node 26 note).

Steps, from the repository root, with `NAME=<name>`:

1. **Verify locally.** With the API on 8217 and the web on 3217:
   `python3 -B scripts/verify.py frontend backend contracts tooling multiplayer migrations`,
   then both browser projects: `pnpm exec playwright test --project=desktop` and
   `pnpm exec playwright test --project=phone`. Record the verify report id.
2. **Commit as the owner identity.** `git log -1 --format=%ae` must be the
   owner's Vercel-verified email; Vercel's production author gate blocks other
   authors (including GitHub noreply addresses). Fast-forward `main`; never rewrite history.
3. **Check the upload boundary.** `grep -xE '\.claude|generated_images|output' .vercelignore`
   must print all three; local worktrees and generated images stay out of the upload.
4. **Restore `next-env.d.ts`.** The dev server rewrites it:
   `git restore apps/web/next-env.d.ts`, then `git status --short` shows no tracked changes.
5. **Before snapshots.**
   `python3 -B scripts/release/release.py runtime --prefix $NAME --phase before` (refuses
   while `next-env.d.ts` differs from HEAD) and
   `backend/.venv/bin/python scripts/release/release.py owner --prefix $NAME --phase before`.
   The owner record includes production's Alembic head.
6. **Production migration first, when there is one** (`cd backend &&
   .venv/bin/python -m alembic heads` is newer than that head):
   `backend/.venv/bin/python scripts/cloud_preview.py migrate --environment production`.
7. **Push.** `git push origin main`.
8. **Deploy once.** `python3 -B scripts/release/release.py start --prefix $NAME` records
   the commit and the start time; it refuses unless HEAD is `origin/main`, tracked
   files match HEAD and the commit's author is the owner. Then:

   ```sh
   SHA=$(cat .vercel/$NAME-application-sha)
   (umask 077; pnpm dlx vercel@65.8.0 deploy --yes --archive=tgz --environment production \
     --scope rudraghavs-projects --global-config .vercel/personal-auth \
     --meta releaseSourceSha=$SHA --meta githubCommitSha=$SHA --meta releaseBranch=main \
     --json > .vercel/$NAME-deploy.log 2> .vercel/$NAME-deploy.err)
   ```
9. **Inspect.** `backend/.venv/bin/python scripts/release/release.py inspect --prefix $NAME`:
   the alias serves a READY production deployment in `bom1` whose two source fields
   equal the release commit.
10. **HTTP checks.** `GAMES_TEST_URL=https://games-seven-black.vercel.app node scripts/check_hosted_http.mjs`.
11. **Live specs.** With the same `GAMES_TEST_URL`:
    `pnpm exec playwright test tests/browser/hosted.spec.ts --project=desktop --output output/playwright/$NAME`,
    then the new features' own specs the same way. Record a transient failure and
    its rerun; do not hide it.
12. **Logs, QA readback, after snapshots.**
    `python3 -B scripts/release/release.py logs --prefix $NAME` (0 errors/warnings, 0 5xx),
    `backend/.venv/bin/python scripts/release/release.py qa --prefix $NAME` (test rooms
    closed, 0 active memberships), then `runtime --phase after` and `owner --phase after`
    (both must match before; `runtime` names any changed file).
13. **Evidence.** Write `docs/evidence/<name>-<date>/README.md` (like
    [batch 3](evidence/batch3-release-2026-11-29/README.md)): commit, migration,
    deployment id, each check's result and the known limits. Add a top entry to
    `progress.txt` that says pushed, deployed and live-verified. Never copy
    `.vercel` records, tokens or private rows into either.

### Release helper

`scripts/release/release.py <step> --prefix NAME` (tests: `scripts/tests/test_release.py`,
in the `tooling` verify group). Errors print a summary only.

| Step | Python | Writes in `.vercel/` |
| --- | --- | --- |
| `start` | `python3` | `NAME-application-sha`, `NAME-release-start` |
| `runtime --phase before\|after` | `python3` | `NAME-runtime-<phase>.json` |
| `owner --phase before\|after` | `backend/.venv/bin/python` | `NAME-owner-<phase>.json` |
| `inspect` | `backend/.venv/bin/python` | `NAME-rollout.json`, `NAME-deployment-current-private.json` |
| `logs` | `python3` | `NAME-log-summary.json` (and `NAME-<kind>-records-private.json` when not empty) |
| `qa` | `backend/.venv/bin/python` | `NAME-qa-readback.json` |

A before snapshot is never overwritten without `--replace`. The runtime fingerprint
covers the tracked and untracked, non-ignored files under `apps/web/`,
`backend/app/`, `packages/ui/` and `packages/api-client/`, plus `backend/main.py`,
`vercel.json` and the root and backend manifests and lockfiles; Markdown, stories,
tests and Alembic revisions are left out.

## Credential handoff

The ignored, owner-readable `.env.cloud.local` names the exact Games project and
its previously inspected Mumbai pooler. Fill only its saved database password
and publishable key. Do not source the file in a shell: the setup reader treats
the password as a literal value, including `#`, `$`, spaces and punctuation.
Never use a service-role/secret key for frontend configuration. Enable anonymous
sign-ins on the dedicated project for immediate guest play.

The available Supabase connector currently cannot access this personal project.
No other organization's project/credential is an acceptable substitute. An
owner-only, separate preview encryption secret is generated once under `.vercel`
and retained across deployments so saved invitations remain decryptable.

## Scoped setup

```sh
backend/.venv/bin/python scripts/cloud_preview.py check
backend/.venv/bin/python scripts/cloud_preview.py migrate --environment production
backend/.venv/bin/python scripts/cloud_preview.py configure --environment production
```

Each operation checks the configured project identity and selected personal
Vercel account/project. Checks verify the publishable key, anonymous sign-in
configuration, asymmetric signing keys and session database connection. Migrate
uses reviewed Alembic history on the session pooler (5432), then checks schema
drift and private-table RLS/grants. Configure uses transaction pooling (6543)
with no prepared statements, TLS and entries scoped to the explicit environment. Secrets
are supplied to the CLI through stdin and never echoed. A mismatched project,
shared environment entry, missing setting or failed check stops the operation.

The local `.env`, local database and local development identity stay separate.
No cloud migration command resets a database. These helpers do not deploy.

## History

Earlier release notes, kept as written.

### Owner-requested production target — 1 November 2026

The owner explicitly requested main and production instead of further previews.
The public production address is **https://games-seven-black.vercel.app**.
`games-rudraghavs-projects.vercel.app` is a protected team deployment alias;
use the public address for friend invitations and Google app branding.
The existing dedicated Games Supabase project retains its current name/data and
stable encryption secret; local development remains a separate local database.
Historical previews are rollback references. This early production deployment
does not certify the open game-rule, full-match/load and AI-reliability gates.

`cloud_preview.py configure --environment production` uses the same scoped
target checks and secret/config boundaries, writes production-only entries and
sets APP_ENV=production with both local-auth flags disabled. It reuses the Games
Gemini settings and makes no billing changes. Shared/branch entries still fail
closed. `migrate --environment production` checks the same dedicated database
through reviewed history, drift and RLS/grants without resetting it.

Release path: verify locally, commit/push exact main to rudraghav/games, then use
the personal Vercel CLI with `--environment production`. No Git integration is
enabled in parallel, avoiding a duplicate deployment. Verify the production
alias, serving source, auth boundary, guest multiplayer and Google PKCE callback.
Vercel's production author gate did not recognize the owner's GitHub noreply
address on the initial commit. Verify the personal Vercel account/email before
creating a release commit; use that verified owner identity. Preserve existing
commits and fast-forward main rather than rewriting history. A blocked deployment
is retained as an audit record; retry only after the author-identity cause is fixed.

The deployment target is the already linked personal Vercel Games project and
the dedicated personal Supabase `games-preview`, whose name predates this
production rollout. The full product acceptance gate in VERIFICATION.md remains
in force; production hosting is early access at the owner's request.

Production deployment `dpl_5JSzmbXp6gU8VL6YUVDCoPXJg7Gp` is Ready in Mumbai,
serving main `ebd6badaa548c6d18b975db20d09f17e1ebdc92f`. Live checks passed for
all fourteen opening-action paths, retries/conflicts/refresh, private Broadcast,
cross-room denial and Google signup retaining the original player and room.
The subsequent URL/documentation/tooling correction does not change deployed
runtime inputs and does not trigger a second application deployment.

### Historical preview deployment and online verification

Run affected verification groups locally, then deploy once through the personal
Vercel CLI configuration and **explicit `--environment preview`** (the CLI can
select production for a project's first deployment). Each service pins its
framework, since Storybook also lives beside Next. The `services` configuration ships the Next frontend
and private FastAPI backend together. Only the frontend has public ingress;
the same-origin proxy authenticates each request and uses the service binding.
Never set the binding's backend URL manually or enable hosted development auth.
Runtime functions use Mumbai (`bom1`), beside the dedicated database. Static
assets remain CDN-served. Tarot uses compact static WebP derivatives while keeping
the original PNG masters; verify both file delivery and actual card rendering.

After Vercel reports Ready, verify the actual preview: anonymous identities in
separate browser contexts, create/join/readiness/start/move, refresh/reconnect,
private hands, chat, results/rematch and catalogue switching. Exercise every
available engine and phone layout before handing over the testing URL. Verify
private Broadcast subscriptions and polling recovery against real Supabase.
Record the exact deployment/source and remaining test limitations in progress.txt.

For protected previews, use the personal CLI's development OIDC token through
`vercel env run` and the explicit `GAMES_TEST_URL`. The browser tests attach it
only to the exact Games origin, never to Supabase or a provider. Hosted tests are
opt-in; regular local browser runs skip them. `GAMES_TEST_AI=1` opts into a real
generation. Reuse identities within the catalogue scenario to respect anonymous
signup limits. Never commit session storage or tokens.

The historical testing URL is https://games-r9le3idrh-rudraghavs-projects.vercel.app.
It retains Vercel Authentication as a rollback reference. Current friend access
uses the public production address above. Application membership/invite checks
remain required independently of Vercel's deployment gate.


### Framework baseline — 17 November 2026

The workspace pins Next and eslint-config-next16.4.5 with React19.3.1. The
production-only dependency audit is part of this release evidence; development
Storybook glob/minimatch findings remain separately documented in
`docs/evidence/current-app-audit-2026-11-17/framework-security.md`. Do not bypass
a build security gate or force incompatible tooling overrides to suppress it.

## Party schema after V27

V27 applied the Games party revision `b6f841cd209e` in production.
[Release record](evidence/lastlocal27-2026-12-28/README.md).
V28 has no migration. The temporary builder, its test and its PostgreSQL
client were removed. Ordinary web builds use Next.js alone again.
Use the normal Alembic procedure for future schema changes.

## Bay 06 release procedure

[First launch on 2 January 2027](evidence/bay06-release/README.md) at `ed9f3cd`, deployment `dpl_2qa2xucj3Qrv1owZzcnus5cYMEQp`.

The home library links to `/games/bay06`, which redirects to `/bay06`. Test All, Solo, both spellings of car customisation and the sign-in return with `tests/browser/bay06.spec.ts`. The web build also builds the workspace garage with Vite. Keep `apps/bay06`, its five model manifests and `prepare-assets.mjs` in the deployment source. The public GLBs and previews are fetched at build time from the revision pinned in that script. Before changing artwork, review the selection and credits, verify the SHA-256 and run the [garage checks](../apps/bay06/README.md). Keep the heavy models and the built studio out of the source upload. Do not include the experimental account server or its database.

Use the existing personal Games staging process including voice. Check the garage source tree against the release commit separately from the web runtime fingerprint. After rollout verify the home link, account gate, studio entry, GLB and preview checksums, credits, and existing Games checks. No database migration or new provider configuration. The prior deployment at launch was `dpl_HNFXqqFS4f3bvoV5LtHuqUZpehNy` (House party 19 at `3dc825a`).
