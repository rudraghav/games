# A house party with four guests

**13 December 2026 · Local preview**

Start in the Moonlit garden as Mira, Ravi, Nila and Dev. Choose how you
want to play.

| | Shared walkthrough | Mac app preview |
| --- | --- | --- |
| Start | Open the generated house-party.html in a current browser | Open party-preview.command in the project folder |
| Guests | Four local controls on the same screen | Four separate development identities on this Mac |
| Tables | A cooperative tile warm-up for each lobby | Normal Games rules, moves and server outcomes |
| Voice | Each guest in voice plays a distinct tune. No microphone | Disabled. The live provider has a separate pilot. |
| Data | Page memory, reset by reloading | Fresh local database, discarded on exit |
| Access | Everyone with the screen can switch players | Localhost only. Keep the links on your own Mac. |

## Play through a party

1. **Meet in the garden.** Walk to the koi pond and feed the fish. Wave.
   Select **Dance** and **Bounce**. In another view, choose **Dance with
   Mira**. Turning on a beat is each listener's choice.
2. **Pull a friend aside.** Choose **Circle**, invite Ravi and accept from
   his view. Send a short note. Switch to Nila and check that she sees no
   conversation. Invite her and check that the earlier note disappears.
3. **Try distance.** In the walkthrough, leave the circle and join Party
   voice in two views. Listen as the characters move apart. Rejoin voice
   inside a circle and repeat. A change of audience disconnects voice.
4. **Split up.** Choose **Tables** and open another game at the second rug.
   Join from a different guest. In the walkthrough the two players can
   uncover one another's tiles. In the app try Four in a Row, ready both
   seats, start and drop the first piece. Return to the party.
5. **Move the party.** Use Mira's party controls. Visit the Persian salon,
   terrace, reef and observatory. Check the previous seats and continue the
   same game. The move resets the floor, voice and conversations.

## Run the Mac app

Keep the executable [party-preview.command](../party-preview.command) in the
checkout alongside the web and backend projects. It uses the local production
build, installed Node dependencies, the project Python environment and
Homebrew PostgreSQL 17. It prints a localhost link for each player after
checking their identities. Open at least two in separate visible windows.
A browser can pause hidden tabs. Keep the terminal open and press Control+C
there to stop all three services and discard the temporary game data.

The launcher copies only runtime build files to a fresh private directory,
uses a random local database role and signing secret, and applies the Games
migrations through `7c93f0b21e46` to the new database. The launcher refuses
hosted Supabase builds. Each seat has a separate loopback port. The local
gateway ignores browser cookies and binds API requests to that seat.
Anyone with access to a seat's local address can use it. This is a local
development tool. Never expose these ports or forward credentials to guests.

To check the installation without starting a listener, run
`./party-preview.command --check`. For real browser automation use
`./party-preview.command --browser-tests` and the printed GAMES_TEST_URL.
That mode provides a single origin for independent browser contexts.
After applying the source patch in a fresh checkout, install the normal
project dependencies and make a local build without hosted settings.
For a smaller one-off build, run
`GAMES_PREVIEW_NO_CACHE=1 NEXT_PUBLIC_DEV_AUTH=true pnpm --filter @games/web exec next build --webpack`.
This removes the persistent Webpack cache from this build only. The normal
Turbopack build remains required for release.

## Reproduce the checks

Run these from the project root. The compiled preview test uses the local
build and connects Next request handlers to FastAPI's TestClient. It keeps
credentials inside the test processes and uses an in-memory SQLite database.

```sh
node docs/evidence/destinations/shared-preview/render.cjs
./party-preview.command --check
python3 -B -m unittest scripts.tests.test_party_preview
node --test scripts/tests/party_preview.test.cjs scripts/tests/test_lounge_budget.mjs
backend/.venv/bin/python -B -m pytest -q -p no:cacheprovider scripts/tests/test_party_preview_stack.py
python3 -B scripts/verify.py backend contracts tooling
python3 -B scripts/verify.py migrations multiplayer frontend
python3 -B scripts/verify.py browser --browser-file tests/browser/party-integration.spec.ts
```

The server journey exercises a locked door, four distinct guests, a fifth
outsider, two occupied tables, proximity and circle membership, a move
through every space, then a completed match and return. SQLite cannot
exercise PostgreSQL's locks, policies and migrations. The media double
checks membership and revocation requests. Only a live provider and
multiple devices can verify actual audio isolation.

The table and three-friend browser tests locate the **Game** dropdown by
its accessible role and name. Both check that it is enabled and that Four
in a Row is selected before opening a side table. The three-friend test
bounds each browser action so that a stalled action still leaves time to
close the guest sessions and identify the failed step.

The Webpack diagnostic checks the lazy chunks, first-load markers and
texture sizes. It refuses to replace the Turbopack baseline. Exit code 2
means route growth still needs the standard build. Before a shared online
preview, reconcile main-branch changes, review the five migrations, pass
the normal build and browser checks, and follow the [voice pilot](PARTY_VOICE.md)
separately. No production rollout is part of this preview.
