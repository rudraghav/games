# Games

[Start the Games handover](docs/handoff/README.md) for product journeys, the complete catalogue, Last Local, lounges, UI, engineering, references and open verification work.

The Games library has **42 entries**. Four run wholly in the browser: the shooters [Last Local](docs/LAST_LOCAL.md), [Cinder Cross and Tanker Yard](docs/FIRST_PERSON_GAMES.md), and the car garage [Bay 06](apps/bay06/README.md). For multiplayer games, sign in as a guest or with Google and share a private room code. All 34 multiplayer games support rule-based bots. The
catalogue covers card games (Uno, Rummy, Teen Patti, 29, Monopoly Deal, Shithead),
casino tables, board games (Four in a Row, Reversi, Azul, Gem Market), party and
icebreaker games, Quiz night and Housie for up to 20 seats with a big-screen host
view, a Secret Santa draw, and solo Pop Tarot with Gemini readings. The server owns
every official outcome and never shows a client another player's cards. Built with Next.js,
TypeScript, Tailwind, FastAPI, Postgres (Supabase) and Vercel; production is early
access at <https://games-seven-black.vercel.app>.

## Repository map

| Path | What lives there |
| --- | --- |
| `apps/web` | The Next.js app: routes in `src/app`, screens in `src/features`, game tables in `src/games` ([README](apps/web/src/games/README.md)), shared parts in `src/shared`, unit tests in `src/tests`, Storybook in `src/stories`. |
| `packages/ui` | `@games/ui`: components, variants, tokens and table styles ([README](packages/ui/README.md)). |
| `packages/api-client` | Generated OpenAPI wire types and catalogue, plus the zod parsers for each game's details. Never hand-write wire types. |
| `backend` | FastAPI. `app/games` holds one pure engine per game, each with its rules README; `app/bots` the bot policies; `app/rooms` rooms, history and the big screen; `app/lounge` the live lounge's zones, tickets, chat and moderation ([README](backend/app/lounge/README.md)); `alembic` the migrations; `tests` the pytest suites. |
| `tests/browser` | Playwright specs for desktop and phone ([README](tests/browser/README.md)). |
| `scripts` | `verify.py` (checks), `task.py` (task ownership), the contract and fixture exporters, `release/` (release checks), `cloud_preview.py` (cloud setup and migrations). |
| `docs` | Product, flow, architecture, UI and rules docs; `process/` for how to work; `evidence/` for verified results. |

## Run locally

Ports: web **3217**, API **8217**, Postgres **55439**. Ports **8473**, **8000** and
**3000** belong to other projects on this machine; leave them and their services alone.

1. **Environment files** (all ignored by Git), from `.env.example`: copy its first
   block to `.env` (the API's settings, including `DATABASE_URL`), its commented
   `apps/web/.env.local` block to `apps/web/.env.local`, and put the server-side
   Gemini key (`GEMINI_API_KEY`) in `.env.ai.local`. Development identity is
   local-only and rejected in hosted environments. The cloud setup file
   `.env.cloud.local` is never loaded into local play.
2. **Database.** Start Docker, then the dedicated container:

   ```sh
   docker start games-postgres
   ```

   The first time, create it with the user, database and password in your
   `DATABASE_URL`:
   `docker run -d --name games-postgres -p 127.0.0.1:55439:5432 -e POSTGRES_USER=games -e POSTGRES_DB=games -e POSTGRES_PASSWORD=<local password> postgres:17-alpine`.
3. **API** (create `backend/.venv` once with `uv sync --locked --extra dev --inexact`
   in `backend/`):

   ```sh
   cd backend
   .venv/bin/python -m alembic upgrade head
   .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8217
   ```
4. **Web**, in another terminal at the repository root:

   ```sh
   pnpm install --frozen-lockfile
   pnpm dev
   ```

**pnpm on Node 26.** `package.json` pins `pnpm@11.25.0` (`packageManager`).
Corepack's pnpm launcher fails on Node 26 with `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING`,
so run the pinned copy corepack cached, directly or through a shim on `PATH`:

```sh
node ~/.cache/node/corepack/v1/pnpm/11.25.0/bin/pnpm.cjs --version
mkdir -p ~/.local/bin
printf '#!/bin/sh\nexec node "$HOME/.cache/node/corepack/v1/pnpm/11.25.0/bin/pnpm.cjs" "$@"\n' > ~/.local/bin/pnpm
chmod +x ~/.local/bin/pnpm
```

## Verify

```sh
python3 -B scripts/verify.py --list
python3 -B scripts/verify.py frontend backend contracts tooling multiplayer migrations
python3 -B scripts/verify.py browser --browser-file tests/browser/<name>.spec.ts
pnpm exec playwright test --project=desktop   # the whole suite; then --project=phone
python3 -B scripts/verify.py load
pnpm storybook
```

With no group, `verify.py` runs `tooling`. Browser specs need the API and web
running; opt-in suites (`GAMES_SOLO_BOTS=1`, `GAMES_FULL_MATCHES=1`, live runs with
`GAMES_TEST_URL`) are described in [the browser README](tests/browser/README.md).
Release gates are in [verification](docs/VERIFICATION.md); task ownership and
the runner in [workflow verification](docs/WORKFLOW_VERIFICATION.md).

## How to add a game

Follow [the add-a-game checklist](docs/process/add-a-game.md), after the
[feature kickoff](docs/process/feature-kickoff.md). Game modules extend registries
rather than shared rule switches; regenerate contracts with `pnpm gen:api` and the
exporters it lists.

## Release

Follow [the release runbook](docs/DEPLOYMENT.md#release-runbook). Ask the owner
before each production release; one deployment per release.

## Where the truth lives

- `progress.txt`: the journal, newest entry first. Each entry says whether work is
  local, pushed, deployed or live-verified, and what is still open.
- `docs/evidence/<topic>-<date>/`: the recorded results of each release and audit.
- Product and design: [PRD](docs/PRD.md), [application flow](docs/APP_FLOW.md),
  [game library](docs/GAME_LIBRARY.md), [backend architecture](docs/BACKEND_STRUCTURE.md),
  [design system](docs/UI_UX_SYSTEM.md), [UI craft](docs/UI_CRAFT.md),
  [design research](docs/DESIGN_REFERENCES.md), [rules audit](docs/RULE_AUDIT.md),
  the live lounge ([design](docs/LOUNGE_ARCHITECTURE.md), [MVP and measurements](docs/LOUNGE.md)).
- Each engine's rules README in `backend/app/games/<game>/`; each table's README in
  `apps/web/src/games/<game>/`.

## History

Earlier README text, including the November release notes and their counts, is
kept as written in [docs/HISTORY.md](docs/HISTORY.md).
