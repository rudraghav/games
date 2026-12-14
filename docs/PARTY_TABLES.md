# Four tables in one private party

Local implementation · 12 December 2026

A group can split into separate games and meet back on the same floor. One
invitation covers the party. A guest can walk up to any rug without giving up
their seat. The server keeps each game's state and viewer permissions separate.

## Try the walkthrough

Open [party-tables.html](evidence/destinations/tables-preview/party-tables.html)
locally or rebuild it with `node docs/evidence/destinations/tables-preview/render.cjs`.
Pick **Tables**, visit Housie at Table 2, watch the other game advance, then
select **Go to party**. Open Table 4, play the picture matching warm-up and
return to the floor. The guide lets you change spaces. The people, exhibition
boards and warm-up are simulations. The preview has no sign-in or microphone.

## Play with friends

1. Open an unlisted multiplayer room as a private party. Invite people from
   **Party controls**. This room remains Table 1 and owns the party membership.
2. Pick one of the other three rugs on the map or use **Tables** in either
   view. **Walk over** moves your avatar without entering the room. Empty
   spots let a guest choose an eligible game and seat count.
3. **Open table** makes that guest the table host. Existing game rules, bots,
   readiness checks and private hands apply. **Visit table** lets a guest
   spectate a full table or a game in progress. **Go to party** returns to
   the floor. It keeps the current seat and the game clock running.
4. Switching tables releases a waiting seat. An active player must finish the
   round or leave via the game's leave flow. Walking, opening the directory and
   returning to the same game never switch seats. A spectator can move freely.
5. A party host or the extra table's host can close it after play. Ending the
   party waits for active side games, retires the extra tables and preserves
   the unlisted main room. Changing destinations keeps all four locations.

The map shows floor visitors. Seat counts include seated bots and players
away from the map. Party voice, when enabled, ends on leaving the floor.
There is no separate game voice channel. Tarot and solo games stay private.

## Authority and lifecycle

The parent owns admission, invitations, the destination, locks, host calls
and party moderation. A child room has a parent and a numbered slot from
1 through 3. It cannot be listed, host another party or issue an invitation.
An ordinary room has neither field. The server checks parent access before
serving a child. Revoking party membership also removes side membership.
A guest who loses access to a table can still leave without seeing its state.

All paths below are relative to `/v1/rooms/{parent_id}/party`. Send the current
zone on each request. The URL identifies a room, never a credential.

| POST path | Result |
| --- | --- |
| `pulse` | Up to four summaries with room ID, slot, game, capacity, seated count, status and the viewer's joined, seated and close flags. No player list, private hand, invitation or match state per table. |
| `tables` | Select a free slot, game ID and capacity. Return the new private RoomView with HTTP 201. |
| `tables/{table_id}/join` | Switch to an existing child or the parent. Return the viewer's RoomView. |
| `tables/{table_id}/close` | Retire a waiting or finished extra room. Return HTTP 204. |

Seat changes lock the parent first and the affected children in stable order.
A partial unique index protects each open location. A failed switch rolls
back the seat change. A reused slot gets a new room ID. The directory checks
for replacement or a different game while the user is making a choice.
The main room keeps the guest as an unseated party member while they are at
a child. Its ready and start paths exclude guests playing elsewhere.

## Release checks

- Review and exercise the migration chain through `d4bc157f409e` in a
  disposable PostgreSQL database. Race two opens for one rug, a switch
  against starting a game, removal against a turn, and party closure
  against a join. Check rollback and grants. Retire active tables before
  any downgrade.
- Run the normal frontend, backend, contracts, migrations, multiplayer,
  tooling and budget checks. The API tests in `backend/tests/test_party_tables.py`
  cover isolation, switching, authority and bot play. The standalone preview
  test in `tests/browser/party-tables.spec.ts` exercises the directory only.
- In a protected preview play two matches with different accounts. Check
  removal, reconnect, an old link after slot reuse, and a late arrival
  through a locked door. Check 3D and list controls, long game names, focus,
  audio teardown and return on desktop Chrome and physical phones.
