# Playing Last Local with friends at a party

Private parties · Local implementation · 29 December 2026

Two to four friends at one party can share an Open Field run, each on their own screen. It is off
until `PARTY_COOP_ENABLED=true` and the voice relay is configured ([PARTY_VOICE.md](PARTY_VOICE.md)).

- **Arcade → Start a team.** The party hears "Mira wants a team for Last Local." with a **Join**
  button. The cabinet lists every team, so late friends can join there.
- The waiting room shows who is in, the gun each person brings and the places still open. The first
  player picks the horde size and starts. Two players are enough.
- Everyone has their own gun and ammo. Enemies, drops and kills are shared. Stay beside a downed
  friend for 1.5 seconds to revive them. The run ends when everyone is down, and the team returns to
  the waiting room for another.
- Pausing, or leaving the tab, pauses the game for everybody. After a minute the others go on without
  that player.
- If a guest leaves, the rest play on. If the first player leaves, the run closes for everyone,
  because their browser runs the game.
- Team kills never change solo records. There are no prizes or ranks, so do not attach any: a changed
  browser on the first player's side could claim anything.
- Enemies have 1.6 times the health for three players and 2.6 times for four (`teamToughness`).

Public lounges do not offer this. Practice with a bot and the two-player Wi-Fi server are unchanged.

## Who does what

**The first player's browser** runs the only real game at 60 steps a second. It takes everyone's
controls and sends back what happened 20 times a second.

**The other browsers** send controls, show the last two updates smoothly, and move their own player at
once so that a press never waits for the reply. The first player's answer always wins.

**The voice relay** carries the messages. Each run has a channel of its own, apart from voice. A pass
to it carries data only, never sound or pictures.

**The Games server** keeps who is in each run and hands out those passes. It never sees the game.

## Rules the server keeps

`games.rooms.arcade_runs` holds the teams as one small record (migration `7b3e9d15c0a4`).
`POST /v1/rooms/{id}/party/run` takes `open`, `join`, `leave`, `play` or `rest`.

- One person is in one run. A party holds up to six teams of four.
- A person who goes unseen for 90 seconds loses the place. Moving or ending the party closes every
  run, and leaving the party gives up the place.
- Every pass that ends is also withdrawn at the relay.
- Two people with a block between them cannot share a team, and a team with someone you blocked is not
  shown. The refusal is the ordinary "team is full" message, so it does not reveal the block.
- Only people inside a run see its relay addresses. Leaving needs the current pass, so an old tab
  cannot remove a newer one.

## Files

| Part | Where |
| --- | --- |
| Rules for up to four players | `duo-sim.ts`, `difficulty.ts` in `apps/web/src/games/last-local` |
| Messages | `duo-bytes.ts`. Fixed small binary layouts, refused when malformed |
| Host and guest | `duo-crew.ts`, `duo-seat.ts`, `duo-foresight.ts` |
| Waiting room | `duo-room.ts` |
| Party side | `model/team-run.ts` and `model/run-link.ts` in the lounge world, given to the floor by `PrivateParty.tsx` |
| Server | `backend/app/rooms/party_runs.py`, `voice.py` |

The game never touches the network. The party hands it a `RunLink`, so tests can replace it. Raise
`BUILD` in `duo-crew.ts` when the rules or messages change: two different builds then ask people to
reload instead of drifting apart.

## Checks

```bash
node_modules/.bin/vitest run last-local-crew party-team-run last-local-duo
python3 -B scripts/verify.py multiplayer
node_modules/.bin/playwright test last-local-crew --project=desktop --project=phone
```

The unit tests play whole runs over a pretend link with delay, lost messages and people leaving. The
browser test puts the real waiting room and game in two tabs with no server or relay.

Measured on this Mac with three separate Chrome windows, the real Games server and a stand-in relay
(40 ms delay, 2% loss): the team sent about 80 messages and 56 KB a second, and the largest message was
2.9 KB. The relay delivers each update to every other player, so allow roughly 400 MB an hour for three
players. A guest who closed the page was gone from the others' screens in about two seconds.

**Not checked yet:** the real relay, a physical phone, Safari, Firefox, or players on different
networks. The first player's phone also runs the game for the others, so prefer a laptop there until a
phone has been measured.

## Before rollout

1. Apply `7b3e9d15c0a4` before the new server starts. It adds one column with a default.
2. Confirm the relay settings, its data allowance and connection minutes. Each player counts as one
   more connection while in a run.
3. Set `PARTY_COOP_ENABLED=true` in a test environment and play one run on two networks. Turn it off to
   hide the feature again. Runs in progress then finish, and no new ones start.
