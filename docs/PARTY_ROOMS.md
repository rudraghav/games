# Rooms at a party

Private parties · Local implementation · 29 December 2026

One party can fill up to three spaces. Friends walk between them, and talk stays where it happens.

- In **Party controls**, the host opens doors from the party's main space to one or two others. Hosts
  need lounge access to a space to open it, as with **Bring the group to**. A guest account can close
  a door but not open one.
- Everyone hears about a new door once, with a **Go in** button. A sign hangs on the doorway in the
  east wall. **Next door** beside the guest count opens the rooms: who is in each, and a way in. On a
  phone the two counts share one button, which opens the list.
- You come out just inside the doorway, and a line says where you are and who is there. A reload
  keeps you in that room: the address has `?room=`.
- **Gather everyone** reaches every room. When the host closes a door, people inside come back to the
  main space and are told why.
- The [record](PARTY_MUSIC.md), the game tables, the guest list and the 30-person limit belong to the
  whole party. Circles, dancing, waves and voice belong to one room.

## Walls keep talk in

You hear people within seven units with no wall between you. That now applies to voice, live cameras
and chat bubbles. Only the Frat House has walls that stop sound. The low walls of the rooms seen from
above do not. Openings let sound through, so two people on
either side of a doorway can talk. A circle still ignores distance inside its own room.

The server decides who may hear a voice, from `backend/app/rooms/party_walls.py`. The browser uses
`houseWalls` in `model/house.ts` through `model/hearing.ts`. `party-spaces.test.tsx` fails if the two
lists differ. If you move a wall, change both.

## How it works

`games.rooms.party_doors` lists the extra spaces. `games.party_presence.annex` says which one a guest
is in, and is empty for the main space (migration `8c42a7f1d06e`).

- `PUT /v1/rooms/{id}/party` takes `doors`. Leaving it out keeps the doors as they are.
- `POST /v1/rooms/{id}/party/enter` takes `{zone, x, z}` and moves you. It ends your voice and leaves
  your circle in the room you left. The browser calls it once per visit when the party has doors, so
  the newest tab wins. An older tab gets a 409 that says so.
- The pulse returns `spaces`, main space first, and `elsewhere`: who is in the other rooms, without
  positions.
- Change hints keep using the main space's topic, so the database policy is unchanged.

## Before rollout

Apply `8c42a7f1d06e` before the new server starts. It adds two columns. A server without it sends no
`spaces`, and the browser then shows no doors. An older browser ignores the new fields.
