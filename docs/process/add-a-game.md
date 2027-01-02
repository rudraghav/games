# Add a game

The ordered list of everything a new game touches. It is derived from what the
last batches changed: Quiz night (`ae69f6e` server, `3e5019c` web, `282f820` big
screen), 29 (`e5d580a`), Would you rather and Two truths and a lie (`70f566b`),
their fixes (`6482c20`), the batch 3 web tree (`d60ba3e`) and the catalogue-sized
home checks (`a307200`). Run `git show --stat <sha>` on any of them for a worked
example.

Start with [feature kickoff](feature-kickoff.md): record the outcome, rules,
visibility and observable acceptance first. **M** marks a mechanical step (follow
the neighbours); **J** marks a step that needs judgement (rules, privacy, layout
or wording). Paths below use `<id>` for the game id (`twenty-nine`) and
`<module>` for its Python package (`twenty_nine`).

## 1. Server

1. **J** Engine: `backend/app/games/<module>/` with `__init__.py`, `engine.py` and a
   `README.md` that is the web contract: phases, actions, the exact `detail` keys
   each viewer receives and what stays hidden. Engines are pure: no I/O, no import
   from another game module. Content packs get their own file and note
   (`quiz_night/questions.py` + `PACK.md`).
2. **M** Register the engine in `backend/app/games/registry.py` (`ALL_ENGINES`).
3. **J** Bots, when the game is multiplayer:
   - **M** add the id to the policy table at the end of the matching module in
     `backend/app/bots/` (`BotPolicy(_my_game)`), with `own_level=True` when the
     policy applies easy/medium itself and `observe=` when it must remember other
     players' moves;
   - **J** write the policy in the matching module (`cards.py`, `tricks.py`,
     `parlour.py`, `modern.py`, …) from the bot's own projection and durable
     observations only, never private engine state; document it in
     `backend/app/bots/README.md`;
   - **J** pacing in `backend/app/rooms/bots.py` (`BOT_REVIEW_DELAY_SECONDS`, the
     trick multiples, or a game-specific delay like `_quiz_delay`).
4. **J** Public move history: labels for every action in `LABELS` in
   `backend/app/rooms/public_history.py`. Copy only what every seat can see.
5. **J** An adult (18+) edition registers its gate and text-stripping in
   `backend/app/rooms/adult_content.py`. Skip otherwise.
6. **J** Room-wide changes (seat caps, settings schema) live in
   `backend/app/rooms/` and its README; only when the game needs them.
7. Tests:
   - **J** engine rules `backend/tests/test_<module>.py`;
   - **J** a room-level test with real sessions and secrecy checks (a new
     `test_<id>_rooms.py` or the family's file, e.g. `test_parlour_rooms.py`,
     `test_icebreaker_rooms.py`);
   - **M** a full bot match in `backend/tests/test_playthroughs.py`;
   - **M** the registry-wide tests pick the game up by themselves; run and fix
     what they find: `test_engines.py`, `test_public_history.py`, `test_screen.py`,
     `test_screen_rooms.py`, `test_bot_policies.py`, `test_bot_levels.py`,
     `test_bot_pacing.py`, `test_large_rooms.py`.
8. **M** Add each new test file to `scripts/verify.py`: pure tests to the
   `backend` list, room tests (run through `isolated_backend.py`) to `multiplayer`.
   A file in neither list never runs.

## 2. Contracts

Run from the repository root, in this order (**M** unless noted):

1. `pnpm gen:api` (OpenAPI, `catalog.json`, `schema.d.ts`).
2. `backend/.venv/bin/python scripts/export_fixtures.py --game <id>` (Storybook
   and `/design` opening rooms in `apps/web/src/stories/generated/rooms.ts`).
3. `backend/.venv/bin/python scripts/export_midgame_scenarios.py` (writes
   `apps/web/src/stories/generated/midgame-scenarios.ts` and
   `docs/evidence/crowded-actions-2026-11-02/midgame-coverage.json`). **J** Its
   leak checker fails when a rule legitimately shows a card; add that rule there,
   narrowly, as `6482c20` did for 29's revealed trump. Never loosen it in general.
4. `backend/.venv/bin/python scripts/export_screen_fixtures.py` (big-screen
   fixtures in `apps/web/src/stories/generated/screens.ts`).
5. `backend/.venv/bin/python scripts/check_contracts.py` must pass.

Then restart the API on 8217 so it serves the new engine. Until step 1 of the web
section lands, the web app throws `No table renderer is registered for <family>`
at load: `apps/web/src/games/registry.ts` maps every catalogue game.

## 3. Web

1. **M** `apps/web/src/games/registry.ts`: map the family in `familyTables`, or
   the game id in `gameTables` when it shares a family but not a table
   (`two-truths`, `roulette`, `slots`).
2. **J** A strict zod parser for the README's `detail` keys in
   `packages/api-client/src/<id>-details.ts`; **M** export it from
   `packages/api-client/src/index.ts`.
3. **J** The table folder `apps/web/src/games/<id>/` with its `README.md`, plus a
   line in `apps/web/src/games/README.md`. Tables render server choices; they
   never compute legal moves, winners or hidden state. Styles go in
   `packages/ui/src/styles/<id>.css`, imported from `theme.css`. Reuse `@games/ui`
   primitives first.
4. **J** Teaching: `tutorialLessons` in `apps/web/src/shared/tutorial/lessons.ts`,
   pictures via `lesson-pictures.ts` (and `RulesIllustrations.tsx` for a new
   piece kind), and `rulebookTopics` in `rulebook-topics.ts`.
5. **J** Discovery in `apps/web/src/features/lounge/catalogue-search.ts`: the
   family's shelves in `families`, search `aliases`, `discoveryOrder`, and
   `teamGames` for team play; check the home occasions in `occasions.ts`.
6. **J** Move lines in `apps/web/src/features/room/move-description.ts`.
7. **J** Cover art: a component in `apps/web/src/shared/` routed in `GameArt.tsx`;
   raster art goes through `apps/web/public/game-art/` (`PROMPTS.json`, README)
   and `scripts/prepare_game_art.mjs`.
8. **M** A story in `apps/web/src/stories/` and unit tests in `apps/web/src/tests/`.
9. **J** Big screen: `byGame`/`byFamily` and `readOnlyTables` in
   `apps/web/src/features/room/screen/screen-layout.ts`, and a screen component
   routed in `BigScreen.tsx` when the generic one does not fit. The screen shows
   only what every seat can see.
10. **M** A salon table: add the id to `salonTableGames` in
    `apps/web/src/games/table-themes.ts`.
11. **J** Settings fields or lobby changes (`apps/web/src/shared/`,
    `features/room/Lobby.tsx`) only when the game has room settings.

## 4. Browser tests

1. **J** The game's own `tests/browser/<id>.spec.ts` (one person against bots to
   the end; friends' secrecy per seat) and `tests/browser/<id>-tutorial-player.ts`.
2. **M/J** The catalogue-wide specs and helpers iterate every game; add the game
   where they branch by id and update counts:
   - `tutorial-depth.spec.ts` (wire the tutorial player);
   - `fullmatch-player.ts` (a terminating policy) and `fullmatches.spec.ts`;
   - `solo-bots.spec.ts` (the multiplayer count, 34 today);
   - `hosted.spec.ts` (start, action and the secrecy checks);
   - `guided-play.spec.ts`, `midgame-workspaces.spec.ts`, `table-density.spec.ts`,
     `game-entry.spec.ts`, `dashboard-live.spec.ts`, `big-screen.spec.ts`;
   - `home-progress-rewards.spec.ts` (`TEAM_PICKS` and the rows derived from the
     catalogue);
   - `helpers.ts` when a shared step changes.

## 5. Docs and counts

Update in the same change (**M** for counts, **J** for wording): root `README.md`
(the product paragraph's game count), `docs/PRD.md`, `docs/APP_FLOW.md`,
`docs/GAME_LIBRARY.md`, `docs/UI_UX_SYSTEM.md`, `docs/BACKEND_STRUCTURE.md`,
`docs/RULE_AUDIT.md` (rule choices), `tests/browser/README.md`, the lounge, room
and `@games/ui` READMEs you touched, and a top entry in `progress.txt`. Counts come
from `packages/api-client/src/generated/catalog.json`.

## 6. Checks

1. `python3 -B scripts/verify.py frontend backend contracts tooling multiplayer migrations`.
2. The game's specs on both projects:
   `python3 -B scripts/verify.py browser --browser-file tests/browser/<id>.spec.ts`.
3. The whole browser suite, once per project, against the local web on 3217:
   `pnpm exec playwright test --project=desktop` and `--project=phone`.
4. The craft check in `docs/UI_CRAFT.md` at 320, 390 and 1440.
5. Release through [the runbook](../DEPLOYMENT.md#release-runbook), with the
   owner's approval.
