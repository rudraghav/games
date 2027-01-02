# Room shell

In-party play uses the same authorized room query and actions. The party
route provides optional navigation callbacks. A confirmed parent or matching
main table keeps the party URL, and the return controls restore the floor.
Opening a normal room URL keeps the existing full-page experience.

The room, big screen and private floor share revision handling in
`shared/useRoomChanges.ts`. Only a matching room ID and a newer integer
revision can request an update. Current membership and the authorized
projection come from the corresponding API read. Screen and member cache
keys stay separate. On a switch between floor and main game, the previous
subscription must finish leaving before the SDK reuses that topic.

`Room.tsx` frames every game table: header, connection state, turn banner,
results, rematch lobby and the table itself. Game tables render inside it and
never duplicate these pieces. A host opening configuration loads the setup
dialog on demand. Spectators use the dedicated watch client for the public
screen and cheers. A refused request immediately hides the last screen.

Short links keep the opening status visible during the passive membership
check and while the join form loads. Existing members skip the form. The
direct invitation route still opens the same prefilled form immediately.

Named multiplayer `/games/[gameId]/rooms/[id]` and solo
`/games/[gameId]/play/[id]` routes share this renderer for Tarot, Roulette and Slots. The old `/rooms/[id]`
route remains compatible. RoomScreen replaces legacy or stale game paths only
after successful authorized room and player reads; a slug grants no access.

Tarot presents Pop Tarot and Reading options, with Saved readings and Back to
Tarot. Multiplayer invite, host and chat controls are omitted. Going back
does not abandon the spread; home's Your games can resume it. A legacy solo
lobby still offers Start reading for recovery, without a multiplayer setup form.

## Private house parties

A linked host can choose **Host a house party** in an unlisted multiplayer
lobby or in **Room options**. The existing room link and code admit friends
to this game. The party uses those same memberships. Its own route carries
only the room ID. Public listing stays hidden until the host ends the party.
The lounge directory controls which of the seven spaces a player may enter.
The room's normal adult confirmation still comes first.

**Go to party** appears above the seats in the lobby and between rounds. In
a running game the same link takes the lounge slot in the room toolbar. A
host uses **Party settings** to move the group, lock the door, or end the
party. Locking hides the invitation actions and keeps new guests out of
both the game and the party. Members can return. Replacing the link and
code in **Room options** retires the previous ones. Ending the party keeps
the game and reopens the current invitation. A guest who inherits hosting
can manage the door and end the party but must sign in to change spaces.

`RoomParty.tsx` loads only for eligible rooms. The regular room mutation
handles setup, reusing revision checks and the authorized room snapshot.
`room-party.test.tsx` checks host and guest controls, unavailable spaces,
locked invites and the toolbar on both layouts.

### Games at separate tables

The first table uses the party room. Additional tables have an authorized
`parentPartyId` and a `partySlot` from 1 through 3, shown as Table 2, 3 or 4.
Their own hosts still have the game settings, bot and people controls. Guests
join those tables from the private party. They cannot admit friends by code,
QR, username or a public lounge listing. Late arrivals can still watch the
member-only screen while waiting. A blank screen code produces no share link.

The lobby and results show **Go to party**. During play that shortcut is in
the room tools. The header and **See party tables** in options point to the
same parent. Those links preserve the seat. **Leave this table** releases it
and returns to the party. Leaving a live seat requires a second press that
explains the possible bot takeover or end of the round. A refusal after a
table switch, closure or removal hides the old game. Ordinary connectivity
failures keep the offline view. See `room-party.test.tsx`.

## Room tools and the pinned dock

`RoomTools.tsx` groups Rules & tutorial (Game rules with people), Chat (unread
count), Activity, Invite (only while playing; the lobby shows `InvitePanel`
itself), **Open big screen** (multiplayer link) and Options (`Room options`,
`Table options`, `Reading options` or `Event options`; panel title "Your room" in
multiplayer rooms) as one `role="toolbar"` named Room tools.

- At 1100px and wider (`useMediaQuery`, the old desktop breakpoint) it is a 56px
  rail on the right edge; a tool opens one docked panel (a non-modal dialog named by
  its title) with Maximise/Restore and Minimise. The page pads its right side by
  `--room-side`, so the table reflows and nothing is under the panel.
- Narrower, the header keeps Back, the title and one **Room tools** button; it opens
  the toolbar as a bottom sheet (`data-sheet` `tools`), a tool fills it (`full`) and
  Minimise folds it to a peek bar (`peek`, with Expand and Close room tools).
- `room-tools-state.ts` holds `{ panel, minimised, maximised }`, saved per room in
  `sessionStorage` (inside `try/catch`). Pressing the open tool folds it. Escape folds
  the panel and returns focus to its toolbar button (the peek bar on phones). Arrow
  keys, Home and End move between tools. Chat unread counts others' messages newer
  than the last one seen while the chat showed.
- `pinned-dock.ts` keeps the viewer's area on screen while a match is playing:
  `[data-viewer-pin]` marks (`actions` on every `DecisionDock`, `hand`, `group`) and
  `.private-hand` inside `.room-table-frame` become `position: sticky` at the bottom
  (`data-room-pin`, `--pin-bottom`), stacked per column above the sheet. Moves always
  stay; hands join while the stack fits 55% of the screen. It sets `--room-pin-height`
  (the sheet's full height leaves room for it) and `--room-sheet-space` (bottom
  padding). Which games pin what is listed in `docs/UI_UX_SYSTEM.md`.
- A sticky part cannot rise above its parent's top, so on a short screen a parent that
  starts low holds the stack below its slot. When the pinned set changes (first pin,
  turn start, a hand joining or leaving) or the sheet resizes, the room scrolls once by
  the held amount; after that, scrolling is the player's. Inside a pin, a content-sized
  (`fit`) dock's commit bar is not sticky, so it never covers the dock's own choices.
- Pin rules for tables: a `hand` mark wraps the hand's heading with its cards (Bluff's
  `.bluff-hand-area`), so a pinned hand never sits over its own heading. A phone dock
  holds no blank rows (Rummy's is content-sized with Clear selection on the
  instruction's row; Deal drops its empty title row) and the table keeps its key cards
  above it (Rummy's three piles share one row up to 420px).

## Order on screen

- Playing: banner, then the table.
- Finished (every game except Tarot, whose reading is the result): banner,
  `RoomResults`, the rematch `Lobby`, a "Final table" heading, then the table.

## Turn banner

`turnState` (`games/shared/turn-state.ts`) writes the label from the viewer's
seat. The engine message is shown only to a seat that can act; waiting seats see
who they are waiting for. The "Last move" line is built by `move-description.ts`
from the latest public `room.activity` entry, attributed to its player
("Dev played: Red 7 → you"). Labels that describe the whole table
("Everyone’s numbers were revealed") read as their own sentence, without an
actor. Labels come from `backend/app/rooms/public_history.py`.

## Connection

`useRoom` reports `connection`: `offline` (the browser has no network),
`reconnecting` (room reads keep failing), `live` (realtime) or
`connected` (polling). At 1100px and wider the state sits at the foot of the room
toolbar (Live, Online, Retrying, Offline, with the full sentence as its title);
narrower, a header chip appears only for `offline` and `reconnecting`. While offline the table stays
readable but is dimmed and `inert`, so it neither looks nor acts live, a sticky
banner explains it, and the banner's message says moves pause. A move started just
before the network dropped stays queued (TanStack pauses it) and is sent once on
reconnect; the banner says so instead of an endless "Saving…". Bots are not
driven while offline. The table also receives a local pause while offline, so
move panels portalled outside the inert frame disable their commit controls.
`useRoom.move` independently rejects new offline submissions. Draft choices stay
in place and become usable again on reconnect; the cached server room is unchanged.

## Room refreshes

The visible member's first read and each 15-second reconciliation use the
heartbeat response. In polling mode the 2-second lobby and 4-second play reads
share that schedule. Private channel hints are scoped to the same room and
revision. A burst during an active read needs another read only if a newer
revision remains outstanding. A tab with a save underway gives the matching
response up to 75 ms to arrive. Tab focus, reconnect and subscription still
refresh the authorized view. The big screen uses its own projection and cache.

Public lounge spectators have no access to a room's private channel. They
check the public screen once per second during active play and every 2.5
seconds while paused or between games. A refusal hides the screen immediately
and stops polling. Leaving the view releases its cached projection.

## Failed moves

A failed move shows a dismissible note pinned to the top of the viewport, never
over the decision dock. A stale move first refreshes the table; the note belongs
to the version shown after that refresh and clears once the table moves on again,
but stays at least six seconds so it can be read while bots keep playing. Starting
another move or dismissing it clears it at once.

## Leaving a room

Only a successful Leave removes that room from the cached membership list before
returning to the lounge. Any older player read is cancelled so it cannot restore
the departed shortcut; profile, history and other memberships stay intact while
the player query refreshes. Failed leaves keep the room open and show the normal
mutation error. The dashboard browser test checks the return without a reload.

## The 18+ edition (Truth or Dare)

While the server sends `room.adultConfirmationRequired` (a room with Truth or
Dare's "Naughty edition (18+)" this member has not confirmed), the room shows
`AdultsOnlyGate` before anything else: no lobby, table, chat or prompt renders
until the viewer answers "This room uses the 18+ edition. Continue?". The flag
is the only source of truth; there is no browser cache. Continue calls
`api.confirmAdult(id)` through the room mutation, and the full room it returns
replaces the redacted one, so a reload, a new tab or another device does not
ask again. A failed confirmation shows its message on the gate. Leave the room
is an ordinary Leave. The host who ticked "Everyone in this room is 18 or older"
in Create room (or Room settings) is confirmed by the server and goes straight
in. Until a member confirms, the server's projection carries no prompt text,
candidates, fates or action labels (`detail.fates` is null), so nothing adult
reaches the browser even if the gate were skipped. The lobby and the table both
carry an "18+" badge while the setting is on.

## Bots

A connected human's page drives the one due bot move at `room.botDueAt`. The
server sets that time: 0.8s for ordinary moves, a longer pause before a bot
closes a review or reveal, and a fair window before a bot may catch an
unannounced UNO (see `backend/app/bots/README.md`). The page never decides
pacing itself.

## Small shared pieces

- `SwitchButton`: an on/off setting in the tools panel; it says On or Off itself.
- `connectionWords` (`RoomTools.tsx`): the words for each connection state.
- `card-family.ts`: the card face a game's public moves use, or null for a game
  without cards. Activity and the action toasts both read it.
- `storeRoom` (`room-snapshot.ts`): keep the room a write returned, unless a newer
  revision is already cached. Use it instead of `setQueryData` inside this feature.

## Verification

`apps/web/src/tests/room-tools.test.tsx` covers the tools state, pin choice and
toolbar markup; `apps/web/src/tests/table-shell.test.tsx` covers seat labels, the player strip
and the move line helpers; `room-presentation.test.tsx` covers banner and
results wording. Browser coverage: `tests/browser/room-toolbar.spec.ts` (toolbar, panel, sheet, persistence
and the pinned dock at 320/390/768/1280), `tests/browser/room-layout.spec.ts`,
`hand-navigation.spec.ts`, `table-density.spec.ts`, `stable-game-tables.spec.ts`.

## Guided play

The opt-in TurnCoach uses the authorized table and committed public activity.
Direct teaching buttons submit the exact projected move via the table's normal
save. Decisions involving cards, targets, bets, optional effects or hidden
information use the game controls where appropriate. The main teaching card and
compact, dismissible scroll tip describe the move and applied rule. The rules
panel (a room tool) shares its formatted rules, diagrams and examples with the public entry.
Ordinary play opens with the tutorial off. The toolbar's Rules & tutorial button
(`#room-rulebook-button`) opens the book with a Step-by-step tutorial switch for the host of a solo or
bot-only match. The switch applies immediately, stays in the book, and preserves
the current match and turn. Its choice survives reload. Rooms shared with other humans offer the same illustrated book.

## Large rooms

Rooms seat up to 20. `RoomDialog` offers each game's own seat range and up to 19
bot rows (`MAX_BOTS`, default names `Bot Ada` … `Bot Suki`). A lobby with more
than ten seats renders its Ready / Start controls before the seat list and marks
`.lobby-seats[data-crowded]` for tighter seats. A Quiz night lobby shows
`quizSummary` instead of one chip per setting.

On a phone (600px and narrower) a crowded lobby is dense (`data-dense`): `Seat`
and `BotSeat` render `compact`, each row is 44px with the whole name, and for the
host `BotSeat dense` shows the level as a badge with one **Change <name>**
button that opens the level select, Rename and Remove plus **Done changing
<name>** (focus returns to Change). Every seat is still one element in
`.lobby-seats`.

## Big screen (`screen/`)

`/games/[gameId]/rooms/[id]/screen` renders `screen/BigScreen`. The room toolbar
offers **Open big screen** (a new-tab link, multiplayer rooms only) for every
member. The page is its own full-viewport shell, not `RoomScreen`.

- `useRoomScreen` reads `api.screen(id)` (`GET /v1/rooms/{id}/screen`, cached
  under `keys.screen`), subscribes to the room's realtime channel and polls every
  3s without it (15s with it). It sends no heartbeat and drives no bots.
- `mapScreen` (api-client) maps the `ScreenView` to the `Room` shape with empty
  chat, no invite token and no bot schedule, so table components can draw it.
- `LateArrival` (house-party C9): a member without a seat while a match runs sees "You’re
  next in." with **Save me the next seat** (ready without a seat; "Don’t save my seat"
  takes it back) and **Watch now**, which opens `screen/WatchInline` below the card: the
  big screen's public table, loaded on demand, refreshed when the room's revision moves
  and every 4 seconds, with no second realtime channel. The line says whether a free seat
  is theirs in join order ("Your seat is saved. You’ll sit down when this round ends.") or
  every seat is taken or saved.
- `RailCheers` (room, big screen and the lounge watch page): cheers from people
  watching from the lounge rise once in a corner (bottom-left; under the header,
  left, on phones, where the bottom edge belongs to the action dock) with a
  "From the rail" label, and fade; reduced motion fades them in place. The first
  view counts as seen, so a reload never replays a cheer. A hidden status line
  says "Cheer from the rail: 🎉". The watch page adds **Cheer them on**: six
  48px buttons (44px on phones) and "The players see your cheer, not your name."
- `screen-layout.ts` chooses `lobby`, `quiz`, `housie`, `party`,
  `truth-or-dare` or `generic` by family and never throws; an unknown game is
  generic. `showsReadOnlyTable` lists the families whose table can draw a
  watcher (not Tarot, Secret Santa, Shithead or the dedicated layouts).
- `GenericScreen` draws the turn (`turnState` with no seat), the seats, the last
  move (`latestMove`) and the table inside an `inert` section and an error
  boundary, with `selfId=""` and no action handler.
- Header: room and game names, Live/Updating, **Full screen** (only where the
  Fullscreen API exists) and **Exit big screen**. The join line is in the lobby
  body, then small in the bottom corner.
- The lobby also draws the short link (`joinLine(...).url`, `<origin>/r/<code>`,
  never the secret `/join/` link) as a QR code (house-party C11): `qrcode.react`,
  level M, the standard four-module margin, ink on the ivory surface, 176–360px
  wide, left of the link from 721px and under the code on a phone. Only
  `BigScreen` passes `qr`; the watch pages (`WatchTable`, `WatchInline`) reuse
  `ScreenBody` on the viewer's own device and draw none.
- An 18+ room the member has not confirmed shows a line to confirm in the room.

Unit coverage: `tests/big-screen.test.tsx` (routing, proxy allowlist, layout
choice, unknown games, every game's real watcher projection from
`stories/generated/screens.ts`, quiz/housie/lobby content, and the QR code being
the library's drawing of exactly the short link). Browser:
`tests/browser/big-screen.spec.ts` (the lobby's QR code at 390–1920px). Regenerate the screen fixtures with
`scripts/export_screen_fixtures.py`; `check_contracts.py` checks them.

## Lobby: bots, invite panel and short links

`Lobby.tsx` composes `BotSeat`, `InvitePanel` and `InviteByUsername`.

- `BotSeat`: for the host, a level select ("<name> difficulty"), "Rename <name>"
  (inline edit; Enter saves, Escape cancels, a name already at the table is
  refused in place) and "Remove <name> bot". Changes go through `api.updateBot`
  and the room's shared mutation, so a refusal shows in the room's error note.
  Other players see the level as the seat badge. "Add bot" still seats a Hard bot.
- `InvitePanel` (group "Invite friends"): `.room-code` holds the grouped code,
  `.invite-link` the short link, then Share (only when `navigator.share` exists),
  "Copy link" and "Copy code" with a status line. All three are secondary
  buttons: the lobby's one filled button is "I’m ready" until you are ready,
  then "Start game" for the host once it can start (a disabled Start is never
  filled). The panel shows the short link `<origin>/r/<code>` for reading and
  typing. The host's Share and "Copy link" send the secret link
  `<origin>/join/<token>` instead (house-party C11, the owner's choice of 9
  December): it can't be guessed, so its preview shows a card; everyone else
  shares the short link, which previews only the site.
- `InviteByUsername`: searchbox "Find a friend by username" (2+ characters,
  250ms debounce, `api.searchPlayers`), results with "Invite <name> (@username)",
  and the "Invited" list from `room.pendingInvites` with "Cancel invitation to
  <name>". Invite and cancel update the room cache from the returned room and
  report inline. `pending_invites` does not say who sent an invitation, so the
  Cancel button shows for the host and for invitations sent from this browser
  tab (kept in `sessionStorage`); the server remains the authority.
- A member without a username sees "Let friends find you: choose a username",
  which opens the shared `UsernameField`.
- `ShortRoomLink` serves `/r/[code]`. `findOwnRoom` reads the player passively
  (no guest is created); a visitor with no session or in no room is not looked
  up at all. Otherwise it calls `passiveApi.lookup` once per page open (a ref
  guards React's development remount; there is no retry or refetch), then
  `router.replace(roomPath(...))` for a member or `Join` with the code filled
  in. Solo tables have no invite panel, so nothing here assumes their code is
  six digits.
- `/join/[token]` sets its link preview from `invite-card.tsx` (server only):
  `generateMetadata` asks the backend's card (`GET /v1/invites/{token}/card`
  through `fetchInviteCard` in `@games/api-client/invite-card`, which refuses
  anything but a secret token) and, when there is one, gives Open Graph and
  Twitter tags whose picture is `/join/<token>/card` on the host the chat app
  asked for. That route draws the 1200 × 630 card with `ImageResponse` on
  Codex's frame (`apps/web/assets/invite-card-frame.png`, reduced to 128
  colours so the card stays about 280 KB): the game's name and players in the
  turquoise inset over a glow in its catalogue colour, then "Join Mira for Uno"
  (two lines at most; a host name over 16 characters is shortened first) and
  the seats left, in Codex's measured cream (17:1) and warm cream (13:1). It
  answers 404 for a link with no card and is cached for five minutes. The game
  and the title are set in Fraunces and the players and seats in DM Sans, from
  static cuts in `apps/web/assets/fonts` (see its README). The title steps from
  50 to 42, 38 and 34px by length, measured so every catalogue game keeps to two
  balanced lines; a long seats line is 28px so it keeps to one.
- A Cancel the server refuses (a guest who did not send that invitation) shows
  the server's sentence and leaves the invitation listed.

Unit coverage: `apps/web/src/tests/room-setup-invites.test.tsx` and `invite-card.test.tsx`. Browser
coverage: `tests/browser/room-setup-invites.spec.ts` (two real multi-guest
flows per device, plus mocked lobby states for sharing and search errors).

An `organiser` game (Secret Santa) is a solo room whose table states its own
progress: like Tarot it has no turn banner, results panel or rematch lobby, and
its saved moves read as plain sentences ("You added a name").

## Game sounds (9 December 2026, house-party plan C12)

- `room-sounds.ts` (`useRoomSounds`, called before `Room.tsx`'s early returns) reads each room
  snapshot into a `RoomMoment` and asks `shared/sound-moments.ts` (`roomCues`, pure) which
  sounds the change makes: the deal, your turn, win or lose (players only), taking a seat,
  ready, and someone sitting down at your table. Nothing plays on the first reading of a room,
  so a reload never replays a moment; moments that arrive together play 450 ms apart.
- `StartCountdown` knocks for each number and rises at zero; `RailCheers` pops once per batch.
- `shared/sound.ts` is the only part on the room page's first load: the saved choice
  (`games.sounds`, `on` or `off`; the lounge's earlier "Click sound" counts as on),
  `useSoundChoice`, `setSounds` and `playSound`. The player (`shared/sound-player.ts`, Web
  Audio, the guard and gains from `shared/sound-cues.ts`) and the offer
  (`shared/SoundOffer.tsx`) load on demand, so no file under `/sounds` is fetched until
  someone turns sounds on. `setFireLevel` (the lounge's fire, house-party B5) sends a level
  from 0 to 1 only while sounds are on; the player loops Codex's `fire-crackle.mp3` (7.2 s,
  about −30 LUFS) through one gain that eases to each new level, and level 0 fades it out and
  stops it. Silence never loads the player.
- The offer, **Turn on game sounds?**, shows on the results of a match you played, under the
  rematch controls and above the final table, until you answer. It never shows mid-game, where
  a banner would move a table laid out to fit a phone. Its buttons are secondary and ghost so
  the rematch stays the one filled button. Options has a **Game sounds** switch
  (`.room-sound-switch`, styled with the listing switch).
- A page that states its own progress (a tarot reading, an organiser's draw) makes no game
  sounds and never offers them. A match that names no winner (a draw, a blackjack round
  nobody won) plays no result sound.
- Checks: `tests/browser/sounds.spec.ts` (nothing fetched before the choice; no offer
  mid-game; the offer on a first finished game, answered either way and kept after a reload;
  cues recorded through `window.__soundLog`) and `room-moments.test.tsx` (the result sound).

## Progress line, frames and card backs (23 November 2026)

- **Results**: `ResultsProgress.tsx` sits directly under `RoomResults`, above
  the rematch controls, for multiplayer and solo tables alike. It asks for
  progress once when the result appears (`staleTime: 0`, keyed per match) and
  shows the level ring, "N XP to level M", the streak when there is one and a
  "See rewards" link to `/rewards`. It states where the player stands now and
  compares nothing. Its box is the same height while loading, loaded or
  unavailable, and it never disables or delays Ready or Play again.
- **Rematch by vote and the staged result (1 December 2026)**: a finished room's
  `Lobby` shows the vote row (faces light up as players press **Play again**) above
  one Play again button for everyone; the host also gets **New game, same table**. The
  server starts the countdown on the last vote. `RoomResults` takes `selfId` for the
  viewer's own line and plays its reveal once per match per tab (`sessionStorage`), with
  final values on the server render and under reduced motion.
- **Avatar frames**: each member carries `frame` (an id or null). `Lobby`,
  `Chat` and every table that draws a seat or an avatar (`PlayerStrip`,
  `OpponentPanel`, Deal, Skyjo, the casino tables, the party tables, Uno's
  swap choice) pass it to `Seat` or `Avatar`. A frame is decoration: the
  avatar's accessible name is still the player's name, and an id this build
  does not know draws nothing. Bots have no frame.
- **Card backs**: `Room.tsx` sets `data-card-back` on `.room-page` from the
  viewer's own `profile.cardBack`, and only when it is one of the four known
  ids. The CSS in `rewards.css` restyles `.playing-card--back` under it, so
  only this viewer's screen changes and nobody else's cards look different.
  Without an earned back, a salon table (`games/table-themes.ts`) sets
  `salon-persian`, the Persian back from `salon-table.css`; the earned back
  always wins. The frame also carries `data-table-theme` for the salon look.
  Dialogs render outside the room root and keep the standard back. Tarot's
  deck is a different component and is not affected.
- **Invite panel**: the share half of `InvitePanel` is a `Ticket`. The stub
  holds "Room code" and `.room-code`, large and grouped; the body holds the
  heading, `.invite-link`, Share / Copy link / Copy code and the status line.
  On phones the stub is on top. The group name, classes and button names are
  unchanged; finding a friend by username sits beside it in its own card.
- **No outer panel**: the lobby sits on the canvas. The seats, the ticket and
  the friend search are the cards; nothing wraps them in another one.
