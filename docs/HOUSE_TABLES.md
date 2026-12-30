# Playing friends at the house tables

Private parties · Local implementation · 29 December 2026

Friends at a private party can play each other at beer pong, flip cup, pool and darts. Others watch
and queue. A game can be played where its table stands:

| Room | Tables |
| --- | --- |
| Frat House | Beer pong, flip cup, pool, darts |
| Beach house | Pool, beer pong |
| Night fair | Darts, beer pong, flip cup |
| Snow lodge | Pool, darts |

`HOUSES` in `backend/app/rooms/party_types.py` holds that list, and `stops` in
`model/venues.ts` places the tables. People in different rooms never share a match.

- Open a table and choose **Play a friend**. Everyone in the house hears "Mira wants a game of flip
  cup" with a **Play** button. Until someone sits down you play the house, as before.
- When both seats are taken, others watch every throw. **Play the winner** joins the line, up to six.
  Someone in line can close the table, walk around and chat, and is told when they are up.
- The winner stays on when someone is waiting. Otherwise the same two play again and the loser starts.
- One person, one table. Closing a table in the middle of a game asks first. Walking through a door
  to another room gives up the seat.
- If a player goes quiet for 45 seconds, the other may skip that turn. A skipped dart is a thrown dart.
- **2 players** on one device and playing the house work without a party, as before.

The house stays the opponent for one person. Its choices come from the visible table only.

## The server decides

A throw is an aim and a release between 0 and 1. The browser shows it at once and sends it. The
server plays the same throw with `backend/app/rooms/house_rules.py` and its answer replaces the
screen. A throw it refuses is taken back, with a line that says so. Nothing in these games is hidden,
so everyone at the table gets the whole match.

The release comes from the player's own meter, so a changed browser could always claim a perfect
one. That is acceptable for a party game with no prizes, ranks or rewards. Do not attach any.

Both sides must agree on where eight colliding balls stop. The pool table therefore only adds,
subtracts, multiplies, divides and takes square roots, which give the same bits in Python and every
browser. `sin`, `cos` and `hypot` do not, so keep them out of `strike`. `backend/tests/house_shots.json`
holds 95 throws and their results. The server's test and `house-shots.test.tsx` both play them.
After a rule change, change both files and write the sheet again:

```bash
cd backend/tests && PYTHONPATH=..:. ../.venv/bin/python test_house_tables.py
```

## How it works

`games.rooms.house_tables` holds the busy tables as one small record (migration `2f9a6c3e81b4`). It is
empty when nobody plays, and cleared when the party leaves the house.

- `POST /v1/rooms/{id}/party/house` takes `{table, action}`: `sit`, `leave`, `shoot`, `pass` or
  `again`. `round` and `turns` name the throw being answered, so a repeated request counts once and
  a late one gets a 409.
- The pulse takes `table`, the one this guest has open, and returns `house` (who is at each table) and
  `house_table` (that one in full). Both are empty outside the house.
- Reading never writes. A player who drops off the network keeps the seat until the party stops
  seeing them; then the line moves up. The browser claims a seat that reached it this way, which
  starts the 45-second clock.
- Blocks apply. Two people with a block between them cannot share a table, and a table with someone
  you cannot see is not shown to you.

`model/house-tables.ts` holds one guest's view and `commons-games/PartyGame.tsx` draws it with the same
`Turn` as a solo game. A screen follows the server one throw at a time, so a watcher sees each throw
land before the score changes.

## Before rollout

Apply `2f9a6c3e81b4` before the new server starts. It adds one column with a default. A server without
it sends no `house`, and pressing **Play a friend** then says it did not work.
