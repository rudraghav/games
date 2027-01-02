# Lounge and catalogue

The home page loads `RoomDialog` only after someone selects Join or Create
room. Browsing the catalogue and returning to an existing game skip the
setup form and its bot and quiz controls.

## Seven destinations

For a local graphics check run `node scripts/last-local/lounge-check.mjs OUT.html`
from the workspace root. Serve the generated file locally with the public
`/lounge` assets. Try `?zone=frat&view=dj&zoom=64&guests=24`,
`?zone=dunes&view=palace&zoom=48` or `?zone=garden&view=fit`.
The harness uses local simulated occupants and the real renderer. Compare
a moving stage with `&reduced`. No party account or networking is involved.

**People are round pictures.** The owner asked for real pictures and live camera video, never
cartoon figures (29 December 2026). `SalonScene.drawPeople` draws one disc per person from the
avatar atlas, on a small brass stand, or resting on the seat (`discPlacement` in
`world/model/sitting.ts`). `paintCircle` draws the person's photo when `shared/person-photos.ts` has
it, else their colour and initials. That store never touches the network itself: `Providers` gives
it a reader, so the party floor and its offline rehearsals stay offline. The shared DJ is the same:
`model/party-music.ts` keeps time, `party-speaker.ts` makes the sound and only `PrivateParty` loads
it ([PARTY_MUSIC.md](../../../../../docs/PARTY_MUSIC.md)). `model/hearing.ts` decides who can hear whom,
walls included, and `model/party-spaces.ts` holds the doors between a party's rooms
([PARTY_ROOMS.md](../../../../../docs/PARTY_ROOMS.md)). `model/house-tables.ts` holds the games between
friends at the house tables ([HOUSE_TABLES.md](../../../../../docs/HOUSE_TABLES.md)). `model/team-run.ts` and
`model/run-link.ts` hold the Last Local team this guest is in and its data channel
([TEAM_RUNS.md](../../../../../docs/TEAM_RUNS.md)). `live-faces.ts` draws a live
camera in place of the photo, each on its own small canvas at 15 frames a second. Keep presence, name, blocking and seating
decisions in the existing models. Check the seat surface in `world/model/sitting.ts` against the
room mesh when changing furniture, and keep the walking anchor separate from the seated offset.
A visible group count takes priority over picking the floor.
For repeatable checks use `?zone=frat&view=dj&zoom=84&pose=sway&cast&guests=5`,
`?zone=salon&pose=seat&held=chai&zoom=108` or `?zone=garden&pose=wave`.
For foreground frame intervals append `&timed`. The test clock discards the
first 20 frames and the synthetic presence never reaches the network.

**Each room has a plan.** `world/model/floor-plan.ts` is the shared shape: tables, benches, solid
objects, trails and the spots people arrive at. The garden's plan is `model/garden.ts`, the terrace,
reef and observatory plans are in `model/room-plans.ts`, and Frat House and Dune Palace keep
`model/venues.ts`. The salon still uses `model/layout.ts`. Ask `floorHeight` in `model/house.ts` how high
the floor is, never the space's id. One plan feeds the furniture, the
collisions, the painted floor (`room-ground.ts`, `room-floors.ts`, `moonlit-garden.ts`, `palace.ts`)
and the small map, so change the plan and everything follows. Keep all six table ids and their seat
counts. `model/room-plans.test.tsx`, `model/garden.test.tsx` and `model/destinations.test.tsx` walk
to every seat, bench, door, cabinet and landmark side. The garden's moonlight is one small picture
baked in Blender: [how to bake it again](../../../../../docs/evidence/lounge-spaces-2026-12-29/bake/README.md).

**Names on the map.** `model/place-names.ts` lists what is named in each room and where a tap on
the name takes you. `place-signs.ts` draws any set of names as pills of a constant size on screen;
`room-names.ts` joins the two for `SalonScene`. A tap right on a name means that place, even with
someone standing behind it, and table labels move out of a name's way. To name something new, add
it to `extra`. The test walks to every name from the door.

**The overview fits the screen.** `farFloor` in `model/camera.ts` finds the zoom at which the whole
room and its back wall fit. `farEdge(floor)` is where the overview begins, so pass it wherever a
zoom level is worked out.

**Rooms seen from above.** Beach house, Night fair and Snow lodge are flat data. `model/<room>.ts`
holds what the game needs: floor, solid things, seats, moving floors and up to a dozen named places
(`spots`). `top-down/scenes/<room>.ts` holds what you see, a `TopDownPlan` (`model/top-down.ts`):
areas of ground, painted objects, pools, walls, finds and, at night, lamps and strings of lights.
`top-down/room.ts` draws any plan and `isTopDown` points the camera down. `model/surfaces.ts` has the
floors that change how you move: ice, bumper cars, carousel, teacups.

- A spot with an `action` gets one button where you stand. A spot without one is a place you step into.
- The ball, puck, snowball, animals and finds are on each viewer's own screen (`model/top-down-play.ts`).
- To add a room: the two files above; its id in `topDownRooms`, `shared/lounge-path.ts`, the API enum,
  `backend/app/lounge/zones.py` and `WIDE` in `backend/app/rooms/party_types.py`; its words in
  `model/destinations.ts`; its game tables in `HOUSES` in the same file; its record in
  `destination-audio.ts`. Then run `node scripts/draw_lounge_maps.mjs <room>` for the small map.
- After you move something, run that script again. The map is a picture of the room itself.
- `model/top-down-rooms.test.tsx` walks to every place, seat and find of every room, and fails if two
  places share a button. The art and its origin are in
  [LEDGER.md](../../../public/lounge-top-down/LEDGER.md). One room may load at most 900 KB of it.

**Guide and maps.** `placeAt` in `model/venues.ts` names where someone stands. `VenueGuide.tsx` and
`VenuePlan.tsx` only look; walking and starting are separate, named actions.
`tests/browser/destinations.spec.ts` checks that looking moves nobody and starts nothing.

V26 builds the first five rooms with `world/destination-furniture.ts`. Match the seat anchor, table height and sightline to the card overlay in both camera angles. The Frat House loft uses a single walkable height for each x,z in `world/model/house.ts`. Both staircases interpolate that height. Camera, name tags, furniture, ray picking and party guests must all agree. Keep the four table matches first in the station array because they own independent animated meshes. The additional fixtures share a mesh and retain station-specific triangle ranges.

`HouseActivities` loads on demand. Serve the existing drink or sweet token to presence. Recipes, toast timing and both turntables stay local. Dance steps use the existing party session when available. A public visitor sees a local animation. Dune Palace shares the fire activity and keeps its stage mix.

**Dune Palace** and **Frat House** have their own footprints, seating, waypoints and meshes. `world/model/venues.ts` keeps models, paths, list actions and minimap markers aligned. The six table identifiers remain stable for private parties. A public visit lists no duplicate catalogue rooms. On WebGL loss the visitor can continue via the list. `world/commons-games` keeps the four local matches unranked, with a house opponent or two people taking turns. The game bundle loads when a visitor plays.

The galleries and processional textiles in Dune Palace and the trophy gable, windows and record wall in Frat House are batched in `world/venue-architecture.ts`. Keep sightlines to the same stations as the floor plan. Both scenes cap their drawing buffers on resize at 2.4 million pixels and 4096 pixels per edge, independent of the adaptive frame governor.

V24 keeps the painted palette local to Lounge materials. Use `paintedColour` for authored hex colours without changing Three.js colour management for the arcade. The list view performs no WebGL allocation. A map opens WebGL 2 on its own canvas, retries without multisampling where necessary and releases the context after removing its loss listener. The arcade canvas has an independent lifecycle.

V23 animates indexed spans of each station at a maximum of 30 updates a second. Keep moving parts together at the end of their batch. Motion changes the real tap surface. Smoke, decks, felt, cups and pennants are scenery and never create guest records or game events. Reduced motion holds each pose and still responds to the beacon or cheer. The floor plan uses the same stop and seat positions and follows the system motion setting.

Dune Palace takes inspiration from the distinct stage environments in [Ocupus’s festival work](https://ocupus.in/work/magnetic-fields-festival-2024). It is a fictional courtyard with original geometry and two original instrumental loops in `public/venue-audio`. Only an audible visit requests the loops. Distance to each stage controls gain, the camera controls pan, and the listener can switch sounds off. No artist likenesses, festival recordings or external asset requests are needed.

`shared/lounge-path.ts` owns public URL parsing. The flag and the directory
response control access. The space ID keys `LoungeApp` and the live dock.
Only a committed visit changes the active session. Room and watch routes keep
the current dock. Leaving the lounge for a new destination releases its pass.
The directory shares a public URL without a ticket or room credential.

`world/model/destinations.ts` reuses the six table IDs, adds a solid central
landmark and keeps entrances, chairs and paths walkable. `scenery.ts` paints
the new floors, rugs and skylines at load. `landmarks.ts` builds the objects
and their reduced-motion poses. Both list and map send the same zone-specific
action through moderated chat. Receivers check the sender's visible position,
distance and mute/block state. This is a social effect with no game authority.
The server chooses the games for a table, its room and every match result.

With game sounds enabled, `destination-audio.ts` plays a synthesized room loop
and one-shot replies. `model/destination-audio.ts` calculates distance gain
and pan relative to camera yaw. Nearby toys and clinks use the guest as their
source. The landmark is quiet at 18 units, the guest cues stop at earshot,
and a hidden tab silences the loop. The salon keeps its hearth and cat.
No microphone or streaming provider is required.

See `tests/browser/destinations.spec.ts` for the full list transition and map
control checks. Geometry, action visibility, URL and sound checks live in
`world/model/destinations.test.tsx` and `world/model/destination-audio.test.tsx`.

## Catalogue

The home page opens on the games: one heading, one search box, one row of
occasions and one grid in which every game appears once, with Pop Tarot
featured at its head. Joining with a code is a header button; Create room and
the rest are in the header's More menu. The structure and how it got here are
under "Home page" below.

`Lounge.tsx` composes the header actions, the tabs and the shared room dialog. `GameLibrary.tsx` owns the search box, the occasion row and the
grid. `occasions.ts` decides which games an occasion shows; `catalogue-search.ts`
holds the search itself (exact name and alias matches first, then a bounded typo
fallback), the kinds of game as search vocabulary, and the For teams allowlist.
Aliases include poker, draughts, Codenames, Splendor, Kalah and Palace while
preserving the actual edition names. Join accepts codes and full invite links.

Browsing never creates a guest identity: nothing on the home page asks the
server for anything until a player this browser already knows returns. Existing
room membership, invitations and progress are read with the passive client.
Inactive tab panels stay mounted, so the search text and the chosen occasion
survive a visit to Your games.

GameTile and ChoiceGroup are shared UI primitives. GameArt composes the same
card and board vocabulary as the tables. For this grid only, `home-games.ts`
combines the generated backend catalogue with Last Local. Its tile opens
`/games/last-local` directly from All or Solo. It stays out of room setup,
table matchmaking and session history. Controls keep 44px targets,
visible focus, selected states, an announced count and a recovery action for
zero results.

The 3D Lounge and private party floor also offer Last Local through a cabinet.
The cabinet opens via the mesh, Quick join or list, or the party Arcade button.
Keep the original visit mounted while the lazy game is open. The other floor
controls become inert and the scene suspends its render loop. Party voice
retains its existing consent, audience and hold-to-talk rules. An accepted
nearby message or circle note supplies a common seed for independent runs.
Only a public Lounge can relay an opt-in tactical view. That unranked view
uses its existing zone topic, has no player names and sends at most three
regular frames a second with an interested viewer. The UI filters invitations
and stops viewing for blocked, muted or distant players. Zone broadcasts are
visible to the zone and do not provide authenticated gameplay or scores.

Game entry lives in `features/game-entry`; `shared/game-paths` owns canonical
game, session and archive links. More > Create room keeps the full setup
dialog with the game picker, while a game page's Play with friends fixes the
chosen game.

## Invitations

`Invitations.tsx` shows `me.invitations` above the headline, one slim ticket each: "<name> invited you to
<room>", the game and "N of M players", with "Join <room>" and "Decline
invitation to <room>". Join calls `api.acceptInvitation`, stores the returned
room, refreshes the player and opens `roomPath(room)`. Decline stores the
returned player. A refusal (room full or closed) is shown in place and the
player is re-read. The lounge's player query refetches on window focus and every
20 seconds while the tab is visible, only for someone who has played, so an
invitation appears without a reload and browsing still never creates a guest.

The join entry takes a six-digit code (grouped as typed, numeric keyboard), a
pasted `/r/…` or `/join/…` link, an older 8-character code or an invite token;
parsing lives in `shared/room-invite.ts`.

Secret Santa (family `organiser`) is found under All and For teams and by
search. One organiser runs it for a whole group, so its tile reads "Any group"
through GameTile's `groupLabel` instead of a seat count.

## Home page

The page opens on the games. A player's first decision is which game; how to
play it (with bots, with friends, joining with a code) follows from that and is
offered on each game's own page.

How it got here: the first version (23 November 2026) had five rails, a
featured banner and thirty large tiles, 5,876px tall on a desktop and about
7,300px on a phone. The minimal revision cut it to a headline with three
actions (Play solo, Create room, Join a room) above one library. The owner
then asked why those actions came before the games at all, so the action block
was removed and its jobs moved into the header and the occasion chips. The page
is now about 1,770px and 3,150px tall, and the first screen is almost entirely
games.

Top to bottom:

1. **Header**, one row at every width down to 320px: the wordmark, then
   - the **progress chip** for a player with a finished game
     (`shared/ProgressChip.tsx`): the level ring, "Level 3" and a flame with the
     day count while a streak exists, one link to `/rewards` named "Level 3,
     4-day streak. Open your progress and rewards". Below 430px it is the ring
     alone, and below 360px it is hidden (Progress and rewards is in More). A
     visitor who has never played sees no chip;
   - **`Join a room`**, a quiet secondary button that opens the join dialog.
     Someone arriving with a code is one tap away from the field. On a phone
     its visible text is "Join"; its name is always "Join a room";
   - **`More`**, a menu button (the shared `Menu`) holding `Create room` (the
     full setup dialog with the game picker), `Your games` (switches to that
     tab) and `Progress and rewards` (a link to `/rewards`);
   - the **account** link ("Sign in", or the profile), which is its icon alone
     on a phone.
2. **An invitation**, only when there is one: a single slim `Ticket` line above
   the heading, because it is time-sensitive. Region `Invitations`, buttons
   `Join <room>` and `Decline invitation to <room>`. The answers sit beside the
   words from 360px; below that they go under them.
3. **The heading row**: the page's one h1, "Choose a game", with two quiet text
   tabs at the end of the row, `Games` and `Your games` (same roles, names and
   keyboard behaviour as before; the h1 reads "Your games" while that tab is
   open). At 320px the tabs wrap under the heading.
4. **Continue**, only while the player has a game in progress right now: one
   slim line under the heading row, "Continue Friday table · Uno" (region
   `Continue`, one link). With several, it is the first the server lists and
   "and 2 more" opens Your games. Waiting and finished rooms are not on the
   home view at all.
5. **The library**:
   - a search field (`Search games`);
   - one row of six occasions (group `Occasion`): `All`, `Quick with bots`,
     `With friends`, `Two players`, `Solo`, `For teams`. On a phone the row
     scrolls inside itself. `Solo` and `Quick with bots` do what the old Play
     solo button did;
   - the grid, in which each game appears exactly once. In the default view
     the featured game leads it (see "The featured game" below).

Nothing else is on the page: no headline-with-actions block, no rails, no See
all, no Players dropdown, no promotional or explanatory copy. Nothing in the
page body is a filled primary button; the only filled control is the featured
card's plum Start reading. The footer is unchanged.

### After choosing a game

Each server game's page (`features/game-entry`) asks how to play under the title.
All 34 multiplayer games offer friends and bot play. Friends comes first by
default. The Quick with bots filter opens the page with `?mode=bots` and puts
bot play first. `Play with bots` opens a count picker for a variable-size game.
For a two-player game, `Play with 1 bot` starts the match. A quieter
`Join a room` sits below the play choices. The four solo
entries show their single start: `Play solo` (Roulette, Slots), `Start reading`
(Pop Tarot), `Organise a draw` (Secret Santa).

### Occasions (`occasions.ts`)

| Occasion | Games | Order |
| --- | --- | --- |
| All | the whole catalogue | discovery order |
| Quick with bots | bots supported, longest listed length 20 minutes or less | discovery order |
| With friends | the party shelf's games that seat four or more | discovery order |
| Two players | playable by exactly two | games made for two first |
| Solo | minimum one player, not the organiser's tool | discovery order |
| For teams | the `teamGames` allowlist | the allowlist's order |

In Quick with bots a tile reads "You + bots" and opens the game with
`?mode=bots`, so its page leads with Play with bots. Search works inside the chosen occasion. The kinds of game that
used to be chips (Modern favourites, Cards, Casino, Board games, Party, Co-op,
Solo + bots) are now search words: typing "cards", "board games", "casino",
"party" or "cooperative" finds that shelf, beside names and aliases such as
"poker". The empty state has one button, `Show all games`, which clears the
search and returns to All.

### Tiles

A tile is the shared `GameTile`: the cover, the name and one quiet line, "2–10
players · 10–20 min" (or "Solo", "Any group", "You + bots"). There is no blurb,
arrow, badge or card around it. Each is one link named `Open <game>`. The grid
is two columns on a phone, three from 620px, four from 960px and five from
1200px. The cover art is drawn for a taller poster and is scaled whole into
this one (`zoom`), so nothing in it is cut off. The house-deck note for the
Games-owned decks is on the game's own page.

### The featured game

Pop Tarot is the product's featured game (`FEATURED_GAME` in
`GameLibrary.tsx`). The first minimal revision made it an ordinary tile in slot
12; the owner asked for it back as the one highlight, without the repetition.

- **Where**: only in the default view, which is the `All` occasion with an
  empty search box. It is the first item of the grid and spans its full width.
  The other 38 games follow in discovery order, starting with The Gang,
  Shithead, Sea Salt & Paper, boop. and Last Local. The default home view
  shows each of the 41 games exactly once.
- **What**: the shared `GameTile` with `variant="featured"`: Tarot's cover on
  one side; a small "Featured" label (sentence case, no tracking), the name, one line ("Choose three cards
  for a personal reading"), the same quiet meta line as every tile ("Solo ·
  5–10 min") and one `Start reading` call to action in Tarot's plum. About
  190px tall on a wide screen; stacked and about 257px on a phone.
- **One link**: the whole card is one link to `/games/tarot`, named `Open Pop
  Tarot` like the tile, and counts as that game's `.game-tile`. `Start reading`
  is part of that link, not a second control; the game page's own Start reading
  begins the reading.
- **The only filled control**: nothing else in the page body is filled. The
  action is small (44px) and plum, Tarot's own tone. While an invitation is
  waiting above the heading, its Join is the one filled button and this action
  is drawn as a plum outline (`.lounge-dashboard:has(.invitations)` in
  `home.css`).
- **Everywhere else it is an ordinary tile**: with any other occasion chosen
  or any text in the search box there is no featured card. Pop Tarot appears
  as a plain tile wherever it matches (the Solo chip, a search for "tarot").

## For teams

For teams is an occasion backed by a hand-picked allowlist (`teamGames` in
`catalogue-search.ts`), not by game families:

Most Likely, Hot Seat, Word Agents, Uno, Flip 7, 6 nimmt!, Trio, Skyjo, Secret
Santa, Sea Salt & Paper, Azul, Gem Market, Housie, Quiz night, Would you rather,
Two truths and a lie.

While it is chosen, and only then, the library shows one line, "Picked for colleagues: no betting games, and
drink prompts stay off unless you turn them on.", and what is behind it is this
rule: a game is listed only if what it shows by default is fine at work. The line
says "stay off" and not "no drinking games" because Most Likely and Hot Seat keep
their optional sip-prompt room rule, which is off by default.

- **Out: every casino table** (Texas Hold’em, Teen Patti, Blackjack, Roulette,
  Slots) and **The Gang**, which is cooperative but looks and reads like a
  poker table.
- **Out: Spill or Chill.** Its 48 prompts were read and are harmless, but the
  game is people answering personal questions aloud, so what comes up is not
  something the deck controls.
- **In: Most Likely and Hot Seat.** Both decks were read in
  `backend/app/games/party/prompts.py` (48 prompts each). Most Likely is
  friendly votes ("win an argument using a spreadsheet"); Hot Seat is A/B
  preferences ("A neighbourhood bakery" or "A strangely specific podcast").
  Nothing mentions alcohol, romance or anyone's shortcomings, and everything on
  screen comes from those decks. Their one room rule, "Optional sip prompts ·
  any drink", is off by default and adds a single optional line when a host
  turns it on. That rule still exists and is named in both rule sheets, so if
  the label must hold with no caveat at all, remove these two from `teamGames`.
- **Out: Shithead** (the name) and the **No Mercy** decks (elimination leaves
  colleagues watching).
- **In: Secret Santa**, the organiser's tool for a team gift exchange.
- **In: Would you rather and Two truths and a lie** (29 November 2026), the two
  classic office icebreakers. Would you rather's 60 prompts were written
  office-safe (`party/WOULD_YOU_RATHER.md`: no money, religion, politics, looks or
  romance); Two truths and a lie shows what people type about themselves, with
  links and hidden characters refused on the server. Neither is in Quick with
  bots (10–25 minutes). Aliases: "icebreaker", "WYR", "this or that",
  "2 truths 1 lie", "team building". Their covers are two signposts and three
  statement cards with one crossed out, in `ParlourArtwork`.

For teams adds one line under the occasions saying how the games were picked,
and nothing to choose: the occasions are the page's only row of filters. The
Group size and Time chips were removed on 25 November 2026 (a second set of
filters; see `docs/UI_CRAFT.md`). Search still narrows the team picks.

Unit coverage: `apps/web/src/tests/home-progress-rewards.test.tsx` (each
occasion's games, the allowlist and what is kept out of it, no second row of filters,
search by kind of game, the compact tile, the Continue line, the header chip,
and that the default library lists every game once) and
`dashboard-discovery.test.tsx`. Browser coverage:
`tests/browser/home-progress-rewards.spec.ts`, with `dashboard-refinement`,
`dashboard-live`, `library` and `library-browsing`.

## Parlour games

Quiz night (family `quiz`) is on the party shelf too. Its 10–20 minutes put it
in Quick with bots by the ordinary rule, and For teams adds it after Housie: a
reviewed trivia pack with no personal questions, for up to 20. Aliases:
"trivia", "pub quiz", "general knowledge". Its cover is the quiz card in
`ParlourArtwork`.

Housie, Liar's Dice, Bluff and Truth or Dare sit on the party shelf, so With
friends shows all four (each seats four or more); Bluff is also on the cards
shelf. Their listed lengths run past 20 minutes, so Quick with bots adds Liar's
Dice and Bluff by name (`quickBotPicks` in `occasions.ts`): their turns are
quick and they play well against bots. Two players includes all four. For
teams adds Housie at the end of its allowlist; Truth or Dare stays out of it on
purpose, because its prompts are personal and it has an 18+ edition. Aliases:
"tambola", "bingo", "perudo", "cheat", "I doubt it", "spin the bottle".

29 (family `trick`) sits on the cards shelf and the party shelf, so With friends
shows it (exactly four seats). At 30–60 minutes it is not in Quick with bots, and with
four seats it is not in Two players. Aliases: "29", "twenty nine", "trick",
"trick taking", "Indian card games", "partnership", "bidding", "trump". Its cover is
`shared/TwentyNineArtwork.tsx`: a fanned J, 9 and A of spades on a carpet corner.

## The live lounge (`world/`)

The home page above is the "lounge and catalogue". The live lounge, a shared 3D room
people walk around in, lives in `world/` and is served at `/lounge` (docs/LOUNGE.md). It
loads lazily and client-only from `LoungeEntry`, so none of it is in the home page's
bundle; the home page and the room only carry an entry link from `shared/lounge-access.ts`
(shown while `GET /v1/lounge/zones` admits the player). Quick join reuses `GameLibrary`.

- `model/`: pure, unit-tested parts with no rendering inside (`lounge-model.test.tsx`):
  the salon and its snap anchors (`layout`), A* and sliding collision (`navigation`), the
  scene descriptor (`scene-spec`), the seat magnet (`magnet`), walking feel, repulsion, the
  joystick and look-ahead (`motion`), haptic triggers (`haptics`), zoom levels and framing
  (`camera`), presence throttling, interpolation and admission (`presence`), staying in a
  zone (`session-rules`), the frame governor and the moderation dialogs' mapping, the
  emote tray's fixed emotes, quick lines and hop, and the toast's clink (whom you can clink
  with, and who clinked your toast) (`emotes`), the start-a-game picker's
  fitting games, kinds, seat range and "Surprise us" (`game-picker`), Quick seat's choice
  of table (`quick-seat`), which tables call for players (`table-look`) and who just
  arrived (`arrivals`, read from two people-list readings), and the "Who's here" sheet's
  grouping (your table, within earshot, the rest) and where to stand beside someone
  (`whos-here`); and the
  dev-only demo crowd (`walkers`, `random`).
- `lounge-world.ts`: what the lounge knows (you, the people the server confirmed, bubbles,
  mute and block, listed rooms), ticked by the frame loop. Where people stand and the live list
  of who is connected arrive separately and in any order. Only someone that list has had leaves by
  being missing from it; a voice it never confirms is let go after six seconds of silence. Someone
  the list drops and has again within six seconds (a page refresh) is put back where they last said.
- `transport.ts`: `PresenceChannel` on Supabase Realtime (hosted) or BroadcastChannel
  (local, tests). `lounge-session.ts`: enter, renew, refresh, reconnect and leave.
- `SalonScene.tsx`: the three.js renderer, reading only the scene descriptor.
- `LoungeApp.tsx`, `panels.tsx`, `Minimap.tsx`, `overlay.tsx`: the interface. The smile
  button beside Send opens the reactions tray: six emotes (sent through `say` as `/wave`
  and so on; others see "waves" in a green italic bubble and the person hops twice, still
  with reduced motion), three toys (**Roll a die**, **Flip a coin**, **Draw a card**; the
  server draws the result, and the bubble reads "rolls a die: 4", "flips a coin: heads" or
  "draws a card: Q♥" for 10 seconds, with a hop) and four quick lines (plain chat in one
  tap). When someone within earshot draws a card, **Draw against <name>** leads the chips
  while their card is up (a toast's Clink still comes first), and both people then read
  one line at the top: "Your Q♣ beats Ben’s 6♣", "Ben’s K♠ beats your 7♥" or "A tie: …"
  (`model/toys.ts`: `toyOf`, `duelWith`, `duelResult`, `duelLine`).
- A table that just finished (`ListedRoom.result`) says who won until the next round:
  its label reads "Uno · Hana won" (`tableLabel`, `resultLine`: "Ada and Ben won",
  "Just finished" with no winner), its panel opens with a results card (a trophy,
  "Hana won", "Just finished. The next round starts when the table is ready."), and
  the list view says the same.
- **The feel pass (3 December 2026;** why and sources in `docs/LOUNGE_EXPERIENCE_REVIEW.md`**):**
  - The camera stops at the walls (`keepInRoom` in `SalonScene.follow`), then keeps your
    circle in the safe area; beyond the walls is a warm backdrop, not black.
  - Bubbles (`model/bubbles.ts`): held on screen (`holdInside`), a tail that points at the
    speaker (`tailOffset`, the `--tail` variable), and spots tried in order so a bubble
    covers nobody else's circle (`bubbleSpots`: over, slid, a row up, under the speaker,
    two rows up). An action over someone else leads with their name (`bubbleWords`).
  - Emotes show on the tap (`world.said` before the request); a toy shows "rolls a die…"
    at once (`world.pending`) and its result after `TOY_REVEAL_MS` with one pop;
    `world.unsay` takes either back if the send fails.
  - Chips near a person are Say hi, Wave to <name> and Options; mute, block and report are
    in the person's panel. With a Clink or Draw-against chip there are at most two chips.
    Alone with nothing else offered: **Take a table** (walks to the nearest free table).
  - The tray closes on Escape or a tap elsewhere and hides the chips while open.
  - Panels: a side panel from 900 px (the dock is centred by margins, never a transform, or
    `position: fixed` would hang off it); below that a sheet with a grab handle that drags
    closed (`model/sheet-drag.ts`: a flick over 0.4 px/ms or a quarter of its height).
  - The welcome card arrives with a two-word name (`model/fun-names.ts`) and "Another".
  - Tables are read every 4 s instead of 15 while one is about to change
    (`tablesChangingSoon`); Who's here says what people are doing (`placeLine`).
- **Codex's wave A art (9 December 2026;** files in `apps/web/public/lounge/`, copied unchanged
  from `design/lounge-assets/wave-a/`, hashes as in their sidecars**):**
  - Walls (`salon-walls.ts`, laid out by `model/walls.ts`): teak boxes with painted inner faces,
    as tall as the north wall's art at its own shape painted twice across (4.39 units). The north
    wall has the five dusk windows (the top of a wide screen); the east wall has the carved
    doorway at the end of the runner (3 units wide, rising above the wall like a portal) with a
    woven hanging either side (the top of a turned phone); the west and south walls have woven
    hangings. The wall nearest the camera is still a low rim. The light behind the doorway is
    tucked right behind its opening, so from the side it shows only through it. The curtains
    cross-fade to their second pose for about two seconds when someone arrives (and once as you
    come in); still under reduced motion. The camera may now look past the top wall far enough
    to show it whole (`backWallMargin`, `keepInRoom`'s per-end margins); the side walls keep
    the old 1.2-unit stop.
  - Light (`lightmap.webp`): one plane over the floor multiplies Codex's painted light into the
    floor, runner, rugs and shadows (warm pools at tables and lamps, darker corners), drawn
    before the tables' own light pools. The mood follows the viewer's local hour
    (`model/room-life.ts` `moodAt`): as painted in the afternoon, amber in the evening, deeper at
    night with brighter lamps and a stronger shade. `?hour=21` fixes the hour for checks.
  - Sitting (`model/sitting.ts` `seatPose`): on a cushion the circle has no stand, sinks below the
    cushion's top and leans a little toward the table, and Codex's painted cushion front
    (`cushion-lips.webp`, the cushion's own colour) stands just in front of it, facing the camera.
    Your own seat ring glows as you settle, then goes. A diwan's edge drops the stand; a
    standing spot keeps it. `__lounge.cushionFronts` counts the fronts drawn, for checks.
  - Steam (`steam.webp`) rises from each tea tray's pot (`steamSpot`), stepping through its
    four poses; it steps aside with the tray while cards are out and holds its first pose under
    reduced motion. The lamps flicker gently on their own rhythms (steady under reduced motion).
  - Not fitted: `table-rim-front.webp`, painted to tuck far-side sitters behind the table. With
    this camera (55° down) a far cushion is a full unit beyond the table's edge, so the table
    never overlaps a sitter and the rim has nothing to cover.
- **Game sounds:** the lounge's settings switch is now **Game sounds**, the site-wide choice in
  `shared/sound.ts` (see the room README). Here they mark sitting down, each arrival card, a
  clink and each toy result near you, as the result pops in. With sounds on, the fire crackles
  (house-party B5, Codex's `fire-crackle.mp3`): full on the hearth cushions, fading with the
  square of the distance and silent 10 units away (`model/fireside.ts`: `crackleLevel`,
  `crackleAt`), checked four times a second, silent in a hidden tab, and stopped on leaving the
  salon or turning sounds off. `fire-sound.ts` does this for the lounge and for a party.
- **Codex's wave B art (9 December 2026,** files in `apps/web/public/lounge/` copied unchanged
  after checking Codex's hashes; placements from its JSON sidecars):
  - Emote badges, toy props and drinks are cut from their sheets in CSS (`.lounge-sprite`, one
    rule driven by `--atlas`, `--col` and `--row`): the tray's buttons, and each reaction or toy
    bubble's picture (`data-emote`, `data-toy`; the coin's `data-toy-face` shows heads or tails
    once revealed, the card its back, then its face). The open tray sits above the map's labels.
  - The fireplace nook (`salon-nook.ts`, B5) stands at the north wall between the diwans, where
    the north lamp was: the wide screen's far wall, as the doorway is the turned phone's. Its
    painted firebox is empty and the fire burns in it (`fire.webp`, four poses at 125 ms; the
    first, held, under reduced motion), with a glow flat on the painting and a warm pool on the
    floor that waver like the lamps. Its two cushions are `hearth:0` and `hearth:1` (anchor kind
    `hearth`: low and soft like a diwan; "By the fire" in Who's here). The hearth and the
    jukebox are obstacles; only diwans get teak boxes.
  - The house cat (`model/cat.ts`, drawn in `SalonScene`): each 80-second cycle a walk and a nap,
    the nap spot from the cycle's number (north and south of the runner by turns, its bed on the
    hearth every third north nap), the path from `findPath`. It comes from the clock alone, so
    every browser shows it in the same place with no messages; a cushion someone sits on sends
    it to its bed; under reduced motion it only sleeps, in its bed. `__lounge.cat` and
    `__lounge.catAt(time)` are for checks.
  - The jukebox (B6) stands against the east wall by the door, unlit until there is music.
  - Drinks (`model/drinks.ts`, B7): the tray's "Something to hold" row (chai, coffee, a soda, a
    sweet; tap the one you hold to put it down). What you hold travels in your presence
    (`held`, checked against the four on arrival, one send when it changes), is drawn at your
    circle's right (`__lounge.drinksHeld`) and reads "Holding a chai" in Who's here.
- **The guestbook (house-party B8, 10 December 2026).** Tap the floor inside the east door:
  the Doorway panel holds the guestbook (`GuestbookSection` in `panels.tsx`, read fresh by
  `GuestbookHere` each time it opens). It says how many people came on each of the last seven
  days ("14 people came Friday"; a quiet day says nothing), your line for today with
  **Change your line** and **Remove your line**, or a field to sign (80 characters), then the
  newest lines with names and "Today", "Yesterday" or the weekday (your own line for today is
  shown once, above). **Remove** shows on your own lines, and on every line for a moderator.
  The list view has the same guestbook as its last section. Leaving by **Back to games**
  offers "Sign the guestbook before you go?" (**Sign and leave**, **Just leave**) once a day,
  never when you signed today; closing it stays in the salon (`deviceStorage`,
  `offeredToday`, `markOffered`; without storage it never asks). Days are the device's own
  (`model/guestbook.ts`: `localDay`, `dayName`, `visitLine`), sent on entering
  (`enterZone(zone, day)`) and with each read and signature. Tests: `model/guestbook.test.tsx`
  and the guestbook test in `tests/browser/lounge.spec.ts`. Codex's stand (`guestbook-stand.webp`,
  two 256 px cells) stands against the east wall just south of the door (`zone.guestbook`, with
  an obstacle); a tap there opens a **Guestbook** panel with the same guestbook. Its page shows a
  warm glint (the second cell, `SalonNook.lightGuestbook`) once someone you can see signed today
  (`SceneSpec.guestbookLit`; `__lounge.guestbookLit` for checks).
- **The photo booth (house-party B9, 11 December 2026).** The tray's **Group photo** (Codex's painted camera, the
  last cell of `emote-badges.webp`, `[data-badge='photo']`, which also leads the call's bubble) calls a photo: "is
  taking a group photo" over you, and a countdown card at the top, "Photo in 12 ·
  just you", with **Cancel**. Everyone within earshot who heard it gets **Get in <name>’s photo** as the first chip
  (in the list view, a line at the top) until 0.8 seconds before the shutter; once in, the card counts them and
  offers **Step out**. Twelve seconds after the call comes a flash (none under reduced motion), then each person in
  it gets a **Group photo** dialog with the picture, **Save picture** (a JPEG) and **Share** where the device can
  share files. The call, each join and each step-out are chat messages through `say` (`/photo`, `/join-photo
  <call id>`, `/leave-photo <call id>`; the call id is the call's message id). `model/photo.ts` decides who is in
  each picture from what this device heard (`PhotoBook`, `photoPeople`, `yourPhoto`, `photoOffer`): the caller, then
  everyone who got in by the server's clock, at most eight, and never anyone the device's owner blocked, was
  blocked by or muted (`world.inPictures`). So a third person may get two people who blocked each other in their
  picture, as the salon shows them both. An answer counts even from someone who arrived a moment ago and is not on
  the people list yet; it is checked when the picture is drawn. `photo-picture.ts` draws it on a canvas, on the
  device, never uploaded: Codex's frame (`public/photo-booth/frame.webp`, fetched only then, so it is not one of the
  room's textures), the circles round the frame's ring (`ringSpots`, painted by `avatar-atlas`'s `paintCircle`, as
  in the room), the names (shrunk, then "and 3 more": `fitNames`) and the date. `PhotoBooth.tsx` holds the hook
  (`usePhotoBooth`: its own clock ticks only while a photo is near), the countdown card, the list line and the
  dialog. Tests: `model/photo.test.tsx` and the photo booth test in `tests/browser/lounge.spec.ts`.
- `media-transport.ts`: the voice and video seam for the LiveKit phase (a stub).

Browser checks: `tests/browser/lounge.spec.ts` (two or more people, the local transport
bridged between browser contexts) and `tests/browser/lounge-performance.spec.ts`
(`GAMES_LOUNGE_PERF=1`). Both need a build made with `NEXT_PUBLIC_LOUNGE_DEMO=1` for the tests that
use the measuring crowd; `docs/evidence/lounge-motion/check_motion.py --run` makes one. Budgets: `node scripts/check_lounge_budget.mjs` after `pnpm build`.

## Live motion and sound

The renderer owns local motion. `map-input.ts` moves the stick directly, handles
cancellation, pinch and blur, and keeps the parent out of touch updates.
`overlay-content.ts` batches label measurements. `world.onSpatialChange`
refreshes gain and camera-relative pan at most every 32 ms while walking
and immediately on a turn, jump or accepted landmark cue. The public panel
checks for changes every 60 ms, skipping idle work for up to 480 ms.

`model/broadcast-motion.ts` uses connection counts to pace hosted public
position updates. A visible avatar can coast on a validated hint for up to
1.5 seconds. The last accepted position determines earshot and collision,
and private rooms never use public prediction. See the
[local comparison](../../../../../docs/evidence/lounge-motion/README.md).

## Private parties

`PartySetup.tsx` lets signed-in hosts start a gathering in any of the seven
spaces. Opening a game can wait until people arrive. The people limit
includes the host and spectators. Entry can use a link, named invitations or
host approval. Switching back to link entry issues a new code and link.
The host can review requests, manage guests and move the party between
available spaces. The public Explore links always lead to the public lounge.

`PrivateParty.tsx` confirms a fresh room membership, owns the invitation and
door controls and refreshes the authorized room snapshot after a revision
change. `PartyFloor.tsx` gets the local profile, title and table link. The
`Visit` in `model/party-visit.ts` projects only current guests into a separate
world. It deduplicates cue IDs and forgets departed peers. The server checks
membership on every pulse. The client has one update in flight at a time and
backs off on failure. `model/party-pacing.ts` coalesces changes to the newest
pose. `party-updates.ts` listens for recipient-only refresh requests. They
carry no state or permissions. Polling continues if Realtime is unavailable.
Hidden tabs abort requests, clear guests and stop polling.
`PartyStage.tsx` lazy-loads the same renderer and seven places with a private
overlay. List mode works without WebGL. Public tickets are never used here.

The host can call guests over. Guests choose whether to move. A new
gathering shows four empty tables with the first reserved for the host.
Players can opt into **Play inside the party** to keep their avatar parked
and their existing voice session active while at a table. Returning does
not require another invitation. The game continues while a player visits. See `docs/PRIVATE_PARTIES.md`.

## Private voice

The door is present only with a configured browser integrity hash and a
positive server eligibility check. `PartyVoice.tsx` owns consent and the
hold control. `model/party-mic.ts` handles permission, local metering and
capture. `model/party-voice.ts` binds the session lifetime to a single floor
visit and removes stale grants. `model/party-voice-transport.ts` loads the
provider on demand, manages exact publisher grants and plays permitted
remote mics through audio elements by default. A per-join headphone choice
enables smoothed stereo on supported browsers. Circle audio stays centered.
The scene receives speaking IDs only.
See `docs/PARTY_VOICE.md` for opt-in setup, rehearsal and limits.

## Game tables in a private party

The four fixed rug locations and list directory share pulse summaries.
`world/PartyFloor.tsx` uses the joined table for **Go to game**. Walking
does not join. `world/PartyTables.tsx` handles seat warnings, accessible
selection, game setup and explicit leave and close choices. Changes to the
selected game or room ID invalidate the previous selection. Only
`world/PrivateParty.tsx` performs requests and routes to the returned room.
See [Party tables](../../../../../docs/PARTY_TABLES.md) for the walkthrough.

## Private party dancing

[Dance together](../../../../../docs/PARTY_DANCE.md) works in the 3D and
list views. `model/party-dance.ts` maps the server phase to a local beat
and owns the current step, expiry and listening lifetime. `PartyDance.tsx`
loads on demand. Its portraits and the batched 3D renderer share
`model/dance-pose.ts`. Reduced motion keeps both still. `dance-audio.ts`
synthesizes short local drum, rim and shaker hits, with one directional mix
across the audible group. It starts only after a tap. Leaving stops it.

## Conversation circles

The private map and list share the lazy `PartyCircles` dialog. The floor's
`CircleSession` accepts only fresh pulses from this visit and discards late
responses across mutations. A new group resets the composer and disconnects
voice. Text works without a microphone or voice SDK. Keep note bodies out
of persistent caches and error reporting. See [the walkthrough and rollout
checks](../../../../../docs/PARTY_CIRCLES.md).

Each party session (circles, voice, dance, music, questions, house tables and
teams) extends `Store` in `model/store.ts`, and React reads it with `useStore`.

`model/party-groups.ts` turns the server's groups and people's places into rings,
the places round a new circle and goodbyes. `party-lights.ts` draws them, and the
two halves of the floor, under everyone's feet. `ringMates` in `model/party-stage.ts`
gives `PartyStage` your own ring, so the camera takes in everyone you talk with.

## Walking a party

- `model/party-question.ts` holds Walk your answer on the device: the server's round and
  clock, your side, where to stand and where the words lie. `PartyQuestion.tsx` is the card.
  `questionFrame` in `model/party-stage.ts` frames both answers and you.
- `model/party-offers.ts` watches for two people side by side, a crowded circle, new
  arrivals and idle guests. Each speaks once and nothing it knows leaves the device.
- `model/party-keepsake.ts` decides who and what is on the card, `keepsake-picture.ts`
  paints it on a canvas and `PartyKeepsake.tsx` offers it. It is never uploaded.
- `PrivateParty.tsx` does all the asking and sending. `PartyFloor` and the scene take props.

## Integrated preview

[Play the four-guest preview](../../../../../docs/PARTY_INTEGRATION.md).
PartyEntry keeps the private controls lazy. PrivateParty checks the room
and profile before requesting the floor. The standalone shared walkthrough
embeds separate PartyFloor instances with their own dialogs and audio.
Only its in-memory host coordinates those views. The app sends commands
to Games and never imports demonstration data.
