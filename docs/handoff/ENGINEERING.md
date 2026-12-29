# How to change Games safely

[Handover](README.md) · [Backend conventions](../BACKEND_STRUCTURE.md) · [Verification workflow](../WORKFLOW_VERIFICATION.md) · [Deployment](../DEPLOYMENT.md)

## Find the owner first

At the V29.1 baseline this is a pnpm monorepo. [Workspace pins](../../pnpm-workspace.yaml) include Next 16.4.5, React 19.3.1, TypeScript 5.9.3, Tailwind 4.3.3 and Three.js 0.187.0. [Root scripts](../../package.json) pin pnpm 11.25.0. FastAPI serves the game and social APIs. PostgreSQL stores durable server state. Supabase supplies hosted database, identity and realtime services. The web and API services run together on the personal Games Vercel project. The shooter is a browser simulation.

| Change | Begin here | Follow through to |
| --- | --- | --- |
| Discover a game | [Home](../../apps/web/src/app/page.tsx), [library](../../apps/web/src/features/lounge/GameLibrary.tsx), [entry pages](../../apps/web/src/features/game-entry) | [Typed catalogue](../../packages/api-client/src/catalog.ts), [game registration](../../backend/app/games/registry.py), search and entry specs |
| Create, invite or reconnect | [Web room guide](../../apps/web/src/features/room/README.md), [session client](../../packages/api-client/src/session-client.ts) | [Router](../../backend/app/rooms/router.py), [service](../../backend/app/rooms/service.py), [repository](../../backend/app/rooms/repository.py), [view](../../backend/app/rooms/views.py) |
| Change a game rule | [Engine contract](../../backend/app/core/contracts.py), [engines](../../backend/app/games) | [Bot policy](../../backend/app/bots/policy.py), [public activity](../../backend/app/rooms/public_actions.py), game UI, rules and tests |
| Change the live map | [Lounge guide](../../apps/web/src/features/lounge/README.md), [world](../../apps/web/src/features/lounge/world) | [Client API](../../packages/api-client/src/lounge-api.ts), [access](../../backend/app/lounge/access.py), [zones](../../backend/app/lounge/zones.py), [service](../../backend/app/lounge/service.py) |
| Change a party | [Party contract](../../packages/api-client/src/house-party.ts), [room workflows](../../backend/app/rooms/README.md) | [Membership service](../../backend/app/rooms/service.py), [circles](../../backend/app/rooms/circles.py), [voice](../../backend/app/rooms/voice.py), [removals](../../backend/app/rooms/removal.py) |
| Change private data or session state | [Models](../../backend/app/models.py), [migrations](../../backend/alembic/versions) | Server projections, generated schemas, per-viewer cache keys, safe reconnect tests |
| Change combat or graphics | [Module](../../apps/web/src/games/last-local/README.md), [player guide](../../apps/web/src/games/last-local/PLAYBOOK.md) | [Simulation and render harnesses](../../scripts/last-local), [browser checks](../../tests/browser/last-local.spec.ts) |
| Change navigation or interaction | [Route helpers](../../apps/web/src/shared/game-paths.ts), [lounge paths](../../apps/web/src/shared/lounge-path.ts), [design guide](DESIGN.md) | Mobile layout, keyboard focus, accessibility, loading, rejection and return paths |

### Why the shooter shares the app

Three.js already supports the lounge. A browser-first shooter can share its deployment, entry routes and input conventions while keeping fixed-step rules in TypeScript. The dedicated route loads the game on demand. The lounge cabinet needs explicit teardown so it can return to an existing visit without keeping an extra animation loop or stealing the next touch. Test repeated enter, exit and reload cycles.

Blender would be an offline asset authoring option. It would still require a model format, textures, scale, collision and runtime loading decisions. A switch to Unreal would be a separate engine and distribution decision for a future native product. Neither is a prerequisite for the current web game. See [the tool trials](REFERENCES.md).

## Follow a move from tap to screen

1. The browser renders the current viewer's legal choices. The typed client sends a command to the API through the [same-origin route](../../apps/web/src/app/api/backend/[...path]/route.ts). Inspect this boundary if local direct API calls work and hosted browser calls do not.
2. The router validates the request. The room service authorises the actor, locks the relevant state and invokes the game engine. Keep game rules independent of the network and database. The service and repository own concurrency, transaction boundaries and repeat-request handling.
3. The accepted move, version, state, receipt, public event and any result commit together. A retried request must not deal twice or charge twice. When testing, send a duplicate with the same identity, then a competing action based on the old state.
4. The server projects a view appropriate to the caller. Verify it separately as acting player, opponent, spectator and shared display. Inspect the response itself. Hiding a field with CSS still exposes it.
5. [Change subscriptions](../../apps/web/src/shared/useRoomChanges.ts) and polling lead to another authorised read. Inspect [query keys](../../apps/web/src/shared/query-keys.ts) when changing accounts or switching tables. Hints are invalidation signals. A lost, duplicate or belated signal must not authorise an action or reveal private state.

For new server games follow [Add a game](../process/add-a-game.md). Regenerate with `pnpm gen:api` when contracts change. Review the generated diff, exercise the game with bots and two independent sessions, then verify unrelated games still launch. Keep Last Local out of the server registry unless the product intentionally changes its persistence model.

## Keep four kinds of state separate

**Room and match.** The room owns seats, invitations and host permissions. An active match owns the rule state. An archived result is a different object. Test inviting before a start, trying to join after a start, reloading mid-turn, finishing and playing again. For games with private prompts or cards, check projected activity after each transition.

**Public visit.** A server access decision precedes a visit. An accepted public ticket belongs to an instance. A link identifies a place. Admission, proximity, blocks, listed games, moderation and their projections must still hold in the accessible list, in person panels and after reconnect. The avatar's displayed pose is never a source of authority.

**Private party.** A private floor belongs to the unlisted parent room. Follow parent membership, the guest’s current table and audience separately. Validate all three when switching context. Watch for stale voice subscriptions, cached cards from another seat, a party member opening a public path without a ticket or a former guest continuing to receive updates. See [tables](../PARTY_TABLES.md), [circles](../PARTY_CIRCLES.md) and [voice](../PARTY_VOICE.md).

The private movement budget depends on the eligible roster including the sender. For movement alone, at most `floor(30 / N)` peers are targeted, bounded by available recipients. This reaches all peers through six people, four peers at seven and one at thirty. Proximity and rotation decide recipients. Ordinary polling still reconciles state. Arrivals and interactions can notify a wider audience. This is a per-sample rule, not a global throughput guarantee. See [the backend notes](../../backend/app/rooms/README.md) and [tests](../../backend/tests/test_party_change_hints.py).

**Local simulation.** A run's positions, hits, item pickups and weapon state belong to the simulation. Both renderers and the HUD read it. A change in display quality, orientation, tab visibility or WebGL availability should not grant ammunition, reset a wave or make a queued shot fire twice. Test the simulation and the presentation separately. A local challenge, a radar broadcast and a cooperative session have different lifecycles.

## Run a reproducible local session

Use the [root setup](../../README.md) for the environment template, database creation, package manager workaround and service commands. Use local credentials and synthetic test users. The dedicated local ports are web 3217, API 8217 and PostgreSQL 55439. Check an existing service belongs to this checkout before using it. An older dev server can make a passing browser test irrelevant.

```sh
# From the intended checkout, after configuring isolated local settings
git status --short --branch
git rev-parse HEAD
pnpm install --frozen-lockfile
(cd backend && uv sync --locked --extra dev --inexact)
python3 -B scripts/verify.py --list
python3 -B scripts/verify.py --plan tooling
```

Once the local database and schema are ready, run the API and web in separate terminals. Keep the root as the web working directory.

```sh
(cd backend && .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8217)
```

```sh
pnpm dev
```

Use [browser setup](../../tests/browser/README.md) and the [test matrix](VERIFICATION.md). Save the source revision, browser and configuration with each result. For a renderer experiment, keep viewport, DPR, seed, simulation time and crowd size identical across revisions.

## Production and schema history

The deployed application uses the personal Games project and [public alias](https://games-seven-black.vercel.app). A Git push and a production deployment are separate operations. The [release runbook](../DEPLOYMENT.md) owns the current procedure. [Release tooling](../../scripts/release/release.py) defines the runtime file set. It excludes Markdown and evidence images under docs. Never upload a development tree containing unrelated local work or private settings.

The [party change hints revision](../../backend/alembic/versions/a92f6d3b7ce1_party_change_hints.py) predates the [social parties revision](../../backend/alembic/versions/b6f841cd209e_social_parties.py). The [V27 receipt](../evidence/lastlocal27-2026-12-28/README.md) records the latter reaching production. Older preview guides that describe it as pending are historical. V28, V29, V29.1 and the 29 December redeployment require no new migration. Check actual head and target environment before any future migration. Do not replay historical migration instructions against production.

For a release, identify the account, target, tested revision and rollback candidate. Check the contract and relevant suites, compare runtime inputs, verify the signed voice bundle and environment settings, then inspect the production alias, public routes, expected denials and error window. A deployment marked ready only proves the build reached the provider. Confirm the user journey separately.
