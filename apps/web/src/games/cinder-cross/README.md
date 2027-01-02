# Cinder Cross

A first-person defence of a burning market town. [Rules and controls](../../../../../docs/FIRST_PERSON_GAMES.md#cinder-cross).
Built by Codex as a mode of Last Local and moved here as its own game on 2 January 2027.

Run from the repository root:

```sh
node scripts/cinder-cross/build.mjs Cinder-Cross.html
node scripts/cinder-cross/server.mjs
```

The HTML file plays offline, alone or with the bot. The server builds in memory and uses loopback port 3316. For friends, start [Host Cinder Cross.command](<../../../../../scripts/cinder-cross/Host Cinder Cross.command>) on a Mac using Wi-Fi on en0, or set HOST to the Mac's private IPv4 address before the server command. Each person opens the printed address and chooses **Join LAN**. The first chooses **Start run** after 2-4 people join. Anyone who can reach that address can join before the start, so use a trusted network only. Stop with Control-C. The server has one match in memory, no database, sign-in or public relay. A departing player ends the session for everyone.

The local and LAN simulations share [engine.ts](engine.ts), [map.ts](map.ts) and [geometry.ts](geometry.ts). Only the public World crosses the socket or goes to the 10 Hz bot as a detached copy. Navigation caches, the random seed and future spawns stay in the engine. The server reads bounded input at 60 Hz, publishes at 30 Hz and clears stale controls after 300 ms. The client owns camera input, rendering and sound. The pause screen stops local play. On a LAN the match continues and 20 seconds without input ends the run.

```sh
pnpm exec vitest run --maxWorkers=1 apps/web/src/games/cinder-cross
node scripts/cinder-cross/coop-test.mjs
pnpm exec playwright test tests/browser/first-person-games.spec.ts --workers=1
```

The last command needs the Games web server. Check a real mouse chord, moving and shooting on touch, a lost WebGL context and a live two-window LAN run separately.
