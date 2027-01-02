# Room workflows and public activity

Room services authorize human identities, lock the current room/match and apply
the pure engine. State, version, result, action receipt and public notification
commit atomically. Repository methods own SQL; the projection owns visibility.

Rules that more than one service needs have one home. `access.py` decides who is
in a room and who is its host. `people.py` builds the name, avatar, frame and photo
others see. `PartyPresence.end_voice` ends a voice lease, and `RoomService._tell_party`
decides which guests are asked to refresh; only the pulse picks its own.

Tarot generation reserves the selected Classic/Fun style as private match metadata with the request. The current and saved reading endpoints return it as `reading_style`. Fresh spreads use Fun. Older submitted readings without a recorded choice retain Classic. Reopening the archive reads the original result without another provider call.

## Private house parties

A party uses one unlisted multiplayer room. Its game, players, invite code,
invitation rotation, seat limits, host transfer and removals stay with that
room even when the host changes the game or the destination. All seven
destinations, including Dunes and Frat, support multiplayer tables. Party
members still need a public lounge ticket to enter a public space.

- `POST /v1/rooms` may include `party_zone` to create the room and its
  party together. Only a linked host with access to the requested lounge
  may start a party or change its space. The initial door is unlocked.
- `party_limit` counts everyone in the parent room, including the host,
  spectators and parent bots. It accepts 2–30 and defaults to 30. Each join,
  bot addition and limit change serializes on the parent. Limits below current
  attendance are rejected. Table seat counts remain independent.
- `party_hangout: true` leaves the first table vacant. Omit `game_id` for
  this mode. All other rooms require an explicit game. The backing room
  reserves a catalogue key for compatibility. No seat, readiness, match,
  public preview or history is created. The pulse omits slot 0. Only the
  host can open it through the standard party tables endpoint. Other
  members may open side games immediately. Filling the first table seats
  just its host and preserves any other members' side games.
- `party_access` defaults to `link`. In `named` mode the host must invite a
  username first. In `approval` mode the host can also review incoming
  requests. Both modes enforce host-issued identity grants in the same
  admission path for codes, secret links and direct invitation acceptance.
  A successful admission consumes the grant. Current members can reconnect.
- `POST /v1/rooms/party/requests` accepts the normal join body. It returns
  204 without revealing a room id or membership. Duplicate requests keep
  their original expiry. Up to 20 pending requests stay visible to the host
  for ten minutes. A later queue write or clearing the door removes stale
  ids. The room revision changes, with no requests on a pulse or screen.
  `POST /v1/rooms/{room_id}/party/requests` accepts `user_id` and `approve`
  from the host. Approval gives the requesting identity ten minutes to
  join once with the current link or code. It does not create a permanent
  invitation. Unused, unexpired approvals count toward the same limit
  of 20 as explicit username invitations. Admission still checks the
  current limit, bans, blocks, membership, door and destination.
- `PUT /v1/rooms/{room_id}/party` takes `zone`, `locked` and optional access
  and limit settings. A locked door stops new admissions. Changing access
  clears outstanding invitations and requests. Switching from restricted
  access to open link entry also replaces the link and code. A host transfer clears
  requests and restricted invitations. Rotating the invite clears both
  requests and approvals, preserving explicit username invitations.
  Ending a hangout closes it. Ending a party with a game leaves the unlisted
  game intact and rotates any restricted or limited door credentials.
- Apply revision `b6f841cd209e` after `a92f6d3b7ce1` before enabling the
  new backend. Existing parties start with link admission and 30 places.
  Old servers do not understand the new access rules. End restricted,
  limited and game-free parties before rolling back the application or
  schema. The downgrade refuses to remove an active protected door.
- `POST /v1/rooms/{room_id}/party/pulse` takes a zone, position, optional
  held item, dance step and cue. Send at most one update per second in the
  foreground, with a six-request margin per minute. The response contains
  the zone, current host ID, revision and visible guests, including the
  caller. Cues are fixed actions. Only the host can call everyone over.
  Each new cue gets an ID that stays constant for five seconds while the
  caller moves. Send no cue on subsequent position updates.
- `dance` is a pose. Send `sway`, `bounce` or `spin` on every update while
  dancing. Omit the step or send null to stop. This leaves the cue intact.
  The response includes each visible guest’s step and the current `beat_ms`
  phase from 0 to 7999 for a shared 16-beat cycle at 120 BPM. The server
  computes the phase at response time. No start time or history is stored.
  Apply migration `68d72a83c610` after `d4bc157f409e`. Existing poses start
  with a null step. A rollback discards only this optional field.
- A shared lock on the room lets pulses run together while serializing
  against changes to the door and membership. A pulse checks active human
  membership, current zone, lounge access, room and zone bans, the host's
  blocks and any required adult confirmation. Each guest sees only the
  active, eligible visitors outside their own blocks in both directions.
  The service never reads game state or publishes positions to Realtime.
- Movement never advances the game or room revision. A position disappears
  after ten seconds without an update. Each pulse sweeps expired positions
  in that room. An idle party may retain one last row per guest until the
  next update. A room departure or removal clears that guest's row. Moving
  spaces, ending a party or closing the room clears all its rows.

### Walk your answer, aimed waves and the keepsake

Apply migration `a4c81f0e6d27` after `7b3e9d15c0a4`. It adds four small
columns, empty for every current room, to tables that already have row-level
security. Ending or moving the party clears the round and everybody's answers.

- A pulse may aim a `wave` at one visible guest. Only that guest reads `cue_for_you`.
- `POST /v1/rooms/{room_id}/party/question` starts, skips, stops, or lets guests start.
  `party_questions.py` works the phase out from the server's clock and the saved start,
  so no client can jump ahead. `rooms.party_question` holds the round.
- An answer rides on the pulse and counts only while that exact question is open.
  `sides` is empty until the time is up. `match` names one person, never a list, and
  never someone with a block in either direction.
- `GET /v1/rooms/{room_id}/party/keepsake` returns the place, how many came, the caller's
  own wins and closest match. It answers 410 to a member whose party has ended and 404 to
  anyone who was removed or never joined.

See `backend/tests/test_party_questions.py` and `backend/tests/test_party_circles.py`.

### Private movement hints

Apply migration `a92f6d3b7ce1` after `7c93f0b21e46`. A private
`party:<room_id>:<zone>:<recipient_user_id>` subscription can receive
`party_changed` with an empty JSON object. Only the server can send it.
The caller's membership, human status and current destination are required
for subscription. The only effect is to request a fresh authorized pulse.
The event cannot grant entry, change a pose or renew a voice lease.

An arrival, a change of held item or dance, or a new cue can notify
up to 29 other eligible visitors. Movement alone targets at most
`floor(30 / N)` of the other guests, where N includes the sender and their
eligible recipients. This reaches everyone through six guests, four
recipients at seven, three at ten and one at thirty. The closest guests
take priority. Spare capacity allows one rotating observer. Equal-distance
ties rotate by sender and second. For one movement sample from everyone
on a common roster, there are at most 30 recipient hints. This is not a
per-second provider quota. Blocks may give each visitor a different roster,
and each pose is independently bounded to five recipients. Everyone else
still gets the latest position on the next regular pulse. Pulse queries
omit room invitation credentials, pending admissions and profile handles.
A delayed write cannot replace a newer pose. Voice distance
uses the accepted pose. The existing 66 pulses per minute per actor
limit applies. The sender's accepted pose and filtered visitor list
determine eligibility. The database rechecks membership, zone, bans and
blocks. A stale voice tab, a lone guest and unchanged polls emit nothing.
PostgreSQL reads the previous pose in the same query that sweeps expired
positions. No change history or new rate table is stored. Plain PostgreSQL
skips Realtime delivery and a failed send leaves the pulse intact. Test
the service with `test_party_change_hints.py` and the migration with
`test_party_change_policy.py` in an isolated database. Before rollout,
verify the hosted recipient policy, denied sends and polling fallback.

Voice is disabled by default. The extra migration `c83adf7015bf` is required
even then. `POST /v1/rooms/{room_id}/party/voice` takes a zone and adult
confirmation and returns a short-lived, private Cloud grant. An optional
`voice_id` on a pulse renews only the current voice tab. A null
`voice_peers` ends a session. An empty list keeps it open without peers.
The matching `POST /v1/rooms/{room_id}/party/voice/leave` is idempotent.
`voice.py` signs mic-only grants and removes identities after service commits.
The lounge service also queues evictions for blocks and zone moderation.
See `backend/tests/test_party_voice.py` and `docs/PARTY_VOICE.md`.

Migration `89b6d8abae21` adds the private presence table and the room's two
settings, protects the table with RLS and revokes direct client grants. A
database check prevents simultaneous public listing and party activation.
End all active parties before downgrading to preserve locked admission.
See `backend/tests/test_private_party.py` and `backend/tests/test_migrations.py`.

## Room codes, links and the wrong-code limit

A new room, a quick-play room and a rotated invite (`POST .../invite`) get a
six-digit code from `secrets`: first digit 1-9, never one repeated digit or a
straight run such as 123456 or 654321. `Repository.claim_code` takes a
non-blocking transaction advisory lock on the drawn code and checks that no
room holds it; a taken or contended code is redrawn, so two rooms created at
once cannot share a code and no claim waits on another.

`POST /v1/rooms/join` accepts a six-digit code (also typed as `482 913` or
`482-913`), an older eight-character code, or the long invite token. Rooms
created before this change keep their eight-character code and it keeps working.

When the last person leaves, the room becomes `closed`, its code is replaced by
a random eight-character value and its pending invitations are deleted. The
number is free for a new room at once and opens nothing.

Each actor may miss at most 10 code or token lookups in a 10-minute window
(`rate_buckets`, scope `wrong-invite`). The eleventh miss and every join or
lookup after it in that window answer 429 "Too many wrong codes. Wait ten
minutes, then try again." A wrong code and a closed room give the same 404 and
spend the same allowance. The existing 30-per-minute join limit is unchanged.
A valid code for a solo table still answers its own 409 and is not a miss.

`GET /v1/rooms/lookup/{invite}` returns `{id, game_id}` only when the caller is
an active human member of the room that code or token belongs to. An unknown
code, a closed room and a room the caller is not in all answer the same 404.
An unknown code and a closed room count as misses; an open room the caller is
not in does not, so opening a friend's link before joining costs nothing (it
tells the caller no more than joining with that code would). A lookup never adds
the caller to a room.

A solo table (Tarot, the wheel and reel games, Secret Santa) cannot be joined,
so it is given an eight-character code from the start and takes no six-digit number.

## Invite cards (9 December 2026, house-party C11)

`GET /v1/invites/{token}/card` returns `{game_id, host_name, seats_left,
seats_total, playing}` for a host's secret invite link, with nobody signed in.
Only the web server calls it (the browser proxy does not pass it on), to draw
the link preview a chat app shows for `/join/<token>`. It answers only for the
long secret token (32 or more URL-safe characters, matched by its hash): a
six-digit or eight-character code, a malformed, unknown or rotated token, a
closed room and an 18+ room (`adult_room`) all get the same 404 "No preview
for that link.", so the card tells a guesser nothing. Short links never have a
card because a million codes can be scanned. Tests:
`backend/tests/test_invite_cards_rooms.py` (in the multiplayer group).

## Ready by default (1 December 2026)

Taking a seat is saying "I'm in": the host who creates a room, anyone who joins a free seat
(by code, link, invitation or the lounge), a returning member who gets a seat back, and a
friend who takes over a lobby bot's seat are all marked ready at once. `PUT /rooms/{id}/ready`
with `ready: false` steps back. The host can start once everyone seated is ready and
connected (unchanged). Ready still resets, on purpose, when the host changes the game or
settings (everyone agrees to the new table) and when a match starts (a rematch is a fresh
"I'm ready" from each player).

## The shared start countdown (1 December 2026)

`POST /v1/rooms/{id}/countdown` (host only; body `{"cancel": false}`) checks the room could
start now (the same rule as `start`) and sets `rooms.starting_at` to 3 seconds ahead; every
member's room view then carries `starts_in` (seconds left, relative, so a phone with a wrong
clock still counts right). At zero the host's page calls `start`, which checks everything
again and clears the countdown. `{"cancel": true}` stops it. Someone taking a seat mid-count
restarts it; a player stepping back (`ready: false`), a settings change or someone leaving
stops it. If the host's page never starts (it closed), `starts_in` disappears 5 seconds after
zero and the lobby returns. Solo games, quick play and "Play with bots" start directly.

## Cheers from the rail (3 December 2026)

People watching a lounge table can cheer it (`POST /v1/lounge/zones/{zone}/tables/{table}/cheers`,
see `app/lounge/README.md`). A cheer is a `messages` row of kind `cheer`; `Repository.messages`
leaves cheers out of chat, and `Repository.cheers` returns the recent ones for a viewer without
anyone in a block with them. `RoomView.cheers` and `ScreenView.cheers` (`{id, emoji}`, the last
10 seconds, at most 12) are omitted when empty. The six reactions are `schemas.REACTIONS`,
shared with chat reactions.

## Late arrivals (3 December 2026)

Someone who joins while a match runs becomes a member without a seat, as before. Their
`PUT /rooms/{id}/ready {ready: true}` during the match is now **Save me the next seat**: it
sets `ready` without seating them (a seated player's ready mid-match is still 409 "Wait
until the current match finishes."), and `false` takes it back. When the match ends (a
finishing move, the host's abandon, or a removal that ends the game), `_seat_saved` seats
saved members in the order they joined while seats are free, only if they were seen in the
last 45 seconds (`CONNECTED_SECONDS`), so nobody away holds up the next round. In a finished
room they stay ready, which is their vote to play again; after an abandon everyone in the
lobby is unready as before. Anyone left over keeps waiting and can take a seat that frees up.
No new column: a saved seat is `ready` on a member without a seat.

## Rematch by vote (1 December 2026)

After a match every seated player's `ready` is false again (bots stay ready). Each player's
"Play again" is `PUT /rooms/{id}/ready` with `ready: true`. When that makes the room
startable (everyone seated ready and connected, enough players), `ready` also starts the
shared countdown, exactly as the host's `countdown` would: nobody waits for the host to press
Start. Taking a vote back (`ready: false`) stops it. At zero the host's page calls `start` as
for any countdown. Only finished rooms start on the last vote; a first match is still started
by the host.

## Bots: count, names and level

`CreateRoom.bot_seats`, when given, replaces the plain `bots` count: one bot per
entry with its `level` (`easy`, `medium`, `hard`) and optional `name`.
`POST .../bots` applies one `level` to every bot it adds; `name` is allowed only
with `count` 1. `PATCH /v1/rooms/{id}/bots/{bot_id}` lets the host rename a bot
or change its level between matches (409 while playing, 404 for anything that
is not an active bot of that room, 422 for an empty change).

A room holds at most 20 seats (`ROOM_SEATS`), so at most 19 bots
(`ROOM_BOTS`: `CreateRoom.bots`, `bot_seats`, `AddBots.count`,
`QuickPlay.bot_count`) and 30 members including watchers (`ROOM_MEMBERS`).
Every capacity is also bounded by the game's own `min_players`/`max_players`
(422 otherwise): Quiz night and Housie 20, the party games and Truth or Dare 16,
the rest as before. `tests/test_large_rooms.py` covers the limits and full-size
matches with bots.

A host-chosen name is stored as given and must differ, ignoring case, from every
current member's name (422). Default names stay `Bot Ada`, `Bot Bo` and so on
through 19 names (`BOT_NAMES`, mirrored in `apps/web/src/shared/bot-seats.ts`),
skipping names already in use. The level is stored on `room_members.bot_level`;
rows from before levels existed are NULL and are shown and played as hard.
`MemberView.bot_level` is the level for a bot and null for a person. Quick play
seats hard bots. `drive_bots` passes the acting bot's level to its policy.

### Bot pacing and order

After every committed move `app/rooms/bots.py` sets `bot_due_at`. An ordinary
bot move waits 0.8s. A bot that can only close a review waits longer
(`BOT_REVIEW_DELAY_SECONDS`): `continue` 5s (Trio, Bluff's reveal),
`next_selection` 4s, `next_prompt` 6s, `next` 6s (Truth or Dare's
burning-building result), `next_round` 8s (round summaries, Liar's Dice's
reveal) and `next_heist` 8s. A Housie bot whose only move is `call_number`
waits 3s before each call. Quiz night has its own timing
(`QUIZ_ANSWER_SECONDS`, `QUIZ_REVEAL_SECONDS`): each bot answers 3 to 9s after
a question appears (fixed per bot and question), a bot that has answered waits
25s before revealing for the table, and a reveal gets the 6s `next` pause.

Which bot goes first: a bot's own UNO announcement, then a Housie bot that can
mark or claim (before a bot caller draws again), then a Quiz night bot that can
still answer (shortest thinking time first), then the bot whose turn it
is, then any other bot with a legal move. These choose among each bot's own
legal actions and never change a rule.

## Usernames and player search

`PUT /v1/profile/username` sets the caller's username: 3 to 20 of a-z, 0-9 and
underscore, stored lowercase, unique. The caller needs a profile first (409).
Reserved names and anything starting with `bot` are refused (422); a taken name
answers 409 "That username is taken.", including when two requests race for it.
Setting the current username again succeeds unchanged. `DELETE` clears it and
withdraws invitations still waiting for that player. Limit: 20 a minute.

Only `GET /v1/me` and the profile endpoints return a username, and only the
caller's own. It is never part of `MemberView` or any room member list. Another
player sees it in two places: search results and a room's pending invitations.

`GET /v1/players/search?q=` is a case-insensitive prefix match (a leading `@`
is ignored, LIKE wildcards are escaped). It returns at most 8 players, an exact
match first and then alphabetically, never the caller, never a bot and only
profiles that have a username. Each hit is username, display name and avatar.
Fewer than two usable characters return an empty list. Limit: 30 a minute.

## Invitations by username

`POST /v1/rooms/{id}/invites {username}`: the caller must be an active human
member. A closed room and a solo table answer 409 (the solo wording is the one
join uses); an unknown username 404 "No player has that username."; the caller
themselves or an active member 409; more than 20 pending invitations 409.
Inviting someone already invited changes nothing. Limit: 20 an hour. A new
invitation bumps the room revision.

`RoomView.pending_invites` lists each invitee's username, name and avatar for
members of the room. `DELETE /v1/rooms/{id}/invites/{username}` cancels one;
only the host or the member who sent it may (403 otherwise, 404 for non-members).

`MeView.invitations` lists the caller's pending invitations to rooms that are
not closed, newest first: room id and name, game, the inviter's display name
and avatar, seated players and capacity. It never carries a code or token, and
an invitation alone gives no access to the room.

`POST /v1/invitations/{room_id}/accept` joins through the same path as a code
(`RoomService._enter`: seats, lobby-bot replacement, watcher during a match,
full room, solo refusal) with the caller's saved profile, then deletes the
invitation; 404 without one. `DELETE /v1/invitations/{room_id}` declines and
returns the fresh `MeView`; declining twice is a no-op. An invitation is also
deleted when its room closes, when the invitee joins by any route, when the
host removes that player, and when the invitee clears their username.

Tests: `test_room_codes.py`, `test_bot_setup_rooms.py`, `test_usernames_rooms.py`
and `test_room_invitations.py` run in the `multiplayer` verification group.

## Removing and banning a member

`DELETE /v1/rooms/{id}/members/{user_id}` (optional `?ban=true`) lets the host
remove a member at any time, in the lobby or during a match; it returns the
host's `RoomView`. Before this change a member could be removed only in the lobby
and could rejoin with the same code. Rules (`RoomService.remove_member`,
`removal.py`; 30 a minute on the `manage` limit):

- Host only (403); removing yourself is 409 "You can't remove yourself. Leave the
  room instead."; a non-member target changes nothing (200) unless banned.
- The member becomes inactive and unseated, loses access to the room (404) and
  any invitation waiting for them is withdrawn.
- A bot can be removed between matches only (409 "Bots can be removed between
  matches." while it holds a seat in the running match) and cannot be banned (422).
- A watcher (no seat in the running match) leaves the match untouched.
- A seated player during a match: the room service applies the game's seat rule
  (`removal.seat_rule`), never the client.
  - `bot` (every game that supports bots, except below): a new bot (`Bot Ada`,
    the next free default name, hard level) takes the seat. `hand_seat` replaces
    the removed id with the bot's throughout the saved state and
    `match.participants`, so the hand, score, turn and seat order carry over; the
    removed person's bot memory (none for people) is dropped, the match version
    goes up by one (open tables refresh before their next move) and the bot's
    next due time is set as after any move. The bot plays from its own seat's
    projection only, like any bot; nobody receives anything new. Earlier entries
    in the public timeline keep the removed person's id. The result belongs to
    the bot's id, so the removed person's history and progress never count it.
  - `end` (Two truths and a lie, whose spotlight rounds are the removed person's
    own statements, and any game without bots): the match ends as abandoned,
    exactly as the host's `abandon` records it (`{"abandoned": true, "winners":
    [], "scores": {}}`, room back in the lobby, bots ready, people not). A player
    who leaves on their own still pauses the table as before; when the last person
    leaves, the room closes as before.
  - `tests/test_seat_handover.py` proves for every `bot` game that a seat handed
    over a few moves in still plays to a finished match with no trace of the old
    id; `tests/test_room_removal_rooms.py` covers Four in a Row (board, played to
    the end), UNO (shedding: the bot holds the same cards), 29 (trick: hidden
    hands stay hidden) and Two truths (party: ends).
- `ban=true` also records a room ban (`lounge_bans`, scope `room`, no expiry),
  for anyone with a profile (404 "No player found." otherwise). It follows the
  room, not its code, and lasts until the room closes. A banned person gets 403
  "You can't join this room." from `POST /v1/rooms/join` with the six-digit code,
  an older code or the invite token, so also from `/r/<code>` (whose lookup
  already answers only members) and from `POST /v1/invitations/{id}/accept`.
  Inviting them is 409 "That player can't join this room."
- `GET /v1/rooms/{id}/bans` (host only: 403 for other members, 404 for anyone
  else) returns `{bans: [{user_id, name, avatar, created_at}]}`, oldest first.
  `DELETE /v1/rooms/{id}/bans/{user_id}` lifts one (host only, the `manage` limit)
  and returns the same list; lifting a ban that isn't there changes nothing. A
  lifted person may join again with the code; they are not put back in a seat.
  Logged as `games.room.unbanned`. The web host tools (the room's Options panel,
  `features/room/RoomPeople.tsx`) show both.
- Logged as `games.room.removed during_match=… seat=none|bot|end banned=…`, with
  no names or ids.

## Listed in the lounge

`rooms.listed_at` (migration `c2055535c88c`) marks a room the host listed in the
lounge's table directory; NULL, the default, is private. `RoomView.listed` is
`true` while listed and omitted otherwise. Listing and the directory are in
`app/lounge/README.md`. A room stops being listed when it closes and when its
host changes (claim or leave).

## Player progress and earned rewards

Progress is worked out by the server from saved results every time it is asked
for. No XP, level, streak or badge is stored, and no request carries a number
the server would believe. `progress.py` holds every rule and is pure: it takes
plain match facts and "now", so it has no database or clock access.

**Counted matches.** A player's finished matches whose result is not abandoned
and in which they were a participant (a watcher earns nothing).
`Repository.played` returns game, created time, result and participants for
every saved result the player can reach, with the same reach as the history in
`GET /v1/me` (including solo Tarot and wheel/reel sessions that outlive
membership) but with no limit and without the game state. A participant whose
id starts with `bot:` is a bot.

**XP.** 10 for each counted match, +10 for a win, +5 when at least one other
person (not a bot) took part, +15 for each different game finished at least
once. A win is being in `winners` of a match with at least two participants: it
needs someone to beat, a person or a bot. Games played alone (Tarot readings,
Secret Santa draws, the wheel and the reels) count as finished matches and are
never wins, whatever the engine names as the winner.

**Level.** Level L begins at `25 * L * (L - 1)` XP: 0, 50, 150, 300, 500, 750,
1050, 1400 (level 8) and so on. `level_xp` is where the current level began and
`next_level_xp` where the next begins.

**Streak.** Days in a row with at least one counted match, in the player's own
day: `tz_offset` (minutes east of UTC, -720 to 840) is added to each match's
created time and to now. `current` is the run ending today or yesterday, so a
streak is not shown as lost just after midnight; otherwise 0. `best` is the
longest run ever. `played_today` says whether today already counts. The offset
comes from the caller, so two offsets can split the same games into different
days; it can move a day boundary but cannot create a day nobody played.

**Totals.** `games`, `wins`, `different_games`, `with_friends` (matches with at
least one other person).

| Badge id | Name | Description | Goal | Counts |
| --- | --- | --- | --- | --- |
| `first-game` | First game | Finish your first game | 1 | finished games |
| `regular` | Regular | Finish 10 games | 10 | finished games |
| `veteran` | Veteran | Finish 50 games | 50 | finished games |
| `first-win` | First win | Win a game | 1 | wins |
| `five-wins` | Five wins | Win 5 games | 5 | wins |
| `twenty-five-wins` | Champion | Win 25 games | 25 | wins |
| `explorer` | Explorer | Finish 5 different games | 5 | different games |
| `collector` | Collector | Finish 15 different games | 15 | different games |
| `good-company` | Good company | Finish 5 games with other people | 5 | games with another person |
| `full-table` | Full table | Finish a game with 3 or more other people | 1 | games with 4 or more people, bots not counted |
| `streak-3` | Three in a row | Play 3 days in a row | 3 | best streak |
| `streak-7` | Full week | Play 7 days in a row | 7 | best streak |
| `reader` | Reader | Finish a Tarot reading | 1 | finished Tarot readings |
| `organiser` | Organiser | Finish a Secret Santa draw | 1 | finished Secret Santa tables |

A badge's `value` is its progress capped at `goal`; `earned` is `value >= goal`.

| Reward id | Kind | Name | Requirement |
| --- | --- | --- | --- |
| `frame-gold` | frame | Gold frame | Reach level 2 |
| `frame-laurel` | frame | Laurel frame | Earn the Five wins badge |
| `frame-flame` | frame | Flame frame | Earn the Three in a row badge |
| `frame-confetti` | frame | Confetti frame | Earn the Good company badge |
| `frame-crown` | frame | Crown frame | Reach level 8 |
| `back-midnight` | card_back | Midnight card back | Reach level 3 |
| `back-sunrise` | card_back | Sunrise card back | Earn the Explorer badge |
| `back-emerald` | card_back | Emerald card back | Earn the Regular badge |
| `back-royal` | card_back | Royal card back | Reach level 6 |

A reward's `value`/`goal` mirror its requirement: the level (capped at the
level needed) or the badge's own progress. `state` is `locked` until the
requirement is met, `available` once met and not yet redeemed, `redeemed` after
that. `equipped` is true for the redeemed frame or card back in use. `BADGES`
and `REWARDS` in `progress.py` are the only place these names, descriptions and
requirements exist; the web shows what the API sends.

Rewards are cosmetic and stay inside the app: there is no money, no code and no
outside offer.

**Routes.** All three answer the caller's own `ProgressView` and take the same
optional `tz_offset`.

- `GET /v1/progress`: a player with no profile or no games gets the empty
  level-1 view, never a 404, and no profile is created. Limit: 60 a minute.
- `POST /v1/rewards/{reward_id}/redeem`: unknown id 404; still locked 409
  "Gold frame is not earned yet. Reach level 2 first."; available becomes
  redeemed; already redeemed changes nothing. Limit: 30 a minute.
- `PUT /v1/profile/cosmetics {frame, card_back}`: each is null or a reward of
  that kind the caller has redeemed. An unknown id or the wrong kind is 422; a
  reward not yet redeemed is 409. Both fields are always applied, so a field
  left out or null takes that item off. Limit: 30 a minute.

**What is stored.** Only `profiles.cosmetics`:
`{"claimed": [reward ids], "frame": id or null, "card_back": id or null}`. It is
read defensively (`read_cosmetics`): unknown ids and ids of the wrong kind are
ignored. A stored claim counts only while its requirement is still met, so a
claimed reward that is no longer earned is shown as `locked`, is not `equipped`
and cannot be worn. Redeeming and wearing hold the profile row
(`FOR NO KEY UPDATE`, so joins are not blocked) and two redeems at once both
stick.

**What is public.** Only the worn frame id: `ProfileView.frame`, so
`MemberView.frame` in every `RoomView` and `OwnProfileView.frame`. A bot's frame
is null, and a stored id that is not a known frame is projected as null. The
projection checks that the id is a known frame, not that it is still earned;
earning is checked when it is redeemed and when it is worn.
`OwnProfileView.card_back` is returned to its owner only (`GET /v1/me`, the
profile and username endpoints). XP, level, streak, totals, badges and rewards
appear in no other response and nothing about another player's progress is ever
returned.

When the worn frame changes, every open room the player is an active member of
has its revision bumped so tables showing their seat refresh. The rooms are
locked in id order before the profile, the order a join uses. Changing only the
card back, or wearing the same frame again, bumps nothing.

Tests: `test_progress.py` (pure rules, `backend` group) and
`test_progress_rooms.py` (HTTP, `multiplayer` group).

## Direct solo and bot starts

`POST /v1/games/{game_id}/play` takes a UUID `request_id` and an optional
`bot_count`. Bot games accept one human plus the selected number of hard bots,
from `max(1, min_players - 1)` through `max_players - 1`. Omitting the count
uses the minimum. Solo games use zero bots. A replay with a different effective
count returns 409. A start preserves an existing profile or inserts Guest,
readies the human and starts through the same engine path in one transaction.
Failure rolls back the profile, room, members and match together. Creation/start
limits still apply.

Room and first-match IDs are derived from authenticated actor plus request ID.
A transaction-scoped advisory lock serializes duplicate launches even before a
room exists, without reversing ordinary room-before-profile lock ordering.
Retry returns the original authorized match; it never revives a departed,
closed or rematched session or changes its game. The separate quick-play
throttle bounds replays. `test_quick_play.py` covers every catalogue entry,
profile preservation, hidden cards, limits, rollback and concurrent launch/join.

`public_actions.py` retains the small, unchanged casino cue used by committed
chip/card animations. `public_history.py` builds the separate public timeline
for every registered game. It does not save or return a submitted action.

`RoomView.activity` contains up to 80 newest current-match events, ordered by
committed version. Each `PublicMoveView` carries version, actor ID, action type,
human-readable label, public target IDs, optional amount, public cards, optional
destination and optional affected-card count. Cards are limited to 12 per event;
`count` preserves the larger total, or the number of hidden cards drawn when
publicly observable. Destinations are display labels such as a property set,
board coordinate or pattern line, not raw private choices.

Events are stored under `public_move` in the existing private receipt JSON in
the same transaction as a valid move. No migration or second event store is
needed. Invalid/stale actions and retries cannot append a second event. The
match-prefix receipt index scopes reads to one match; the query sorts committed
versions and limits results to 80. Stored older events remain intact for retry
and historical integrity. Old receipts without activity are omitted, not
reconstructed. A fresh service/session reads the same saved public events.

History is available only to current match participants after normal active
room-membership authorization. A waiting late arrival receives no game history.
Rematch/switching selects the new match, so prior activity is not mixed in.

The builder reads only authorized participant projections. A face must be
identical in an explicit public zone for every participant before it can be
recorded. Private hands and arbitrary `detail` objects are excluded. The few
explicit public detail paths cover Trio reveals, 6 nimmt! rows/reveals, Sea Salt
& Paper discard tops and Shithead's already-public last play, including burns
and failed blind flips. A previously public discard may remain in history when
taken into a private hand; no newly hidden draw is revealed.

Party votes/predictions and locked number selections reveal no selected choice.
Once all 6 nimmt! players lock, the authoritative public reveal can be recorded.
Tarot events expose only the selection count, never cards, question, reading or
shuffle order. Unknown future actions fail closed to a generic description.
Targets and destination fields have per-family action allowlists. Private or
uncommitted free text, engine messages, deck order, bot memory and random state
are never copied. A Word Agents clue is recorded only from the authoritative
published clue after every participant projection agrees on the same text.
`_agreed` is that check, and a new label built from a `detail` value reads it
through `_agreed` too.

Verification lives in `test_public_history.py` (the full catalogue and secrecy
canaries), `test_public_actions.py` (unchanged casino amounts) and
`test_public_actions_rooms.py` (real HTTP moves, durable readback, membership,
waiting guests, retries, conflicts, rejected moves, bounds, rematch and bots).

## Match-participant boundary and recovery

Waiting members receive lobby/membership metadata, but no game, public activity,
last-action casino cue or bot-driving indicator/due time from the active match.
Only participants receive those match projections; outsiders still receive 404.
The frontend applies one revision acceptance rule to normal GET, action,
heartbeat and bot responses. Lower room revisions are rejected even across a
rematch; equal revisions may refresh presence. No schema or transaction changes.

## Adult editions: each member confirms on the server

`adult_content.py` registers each game with an adult edition (today Truth or
Dare's `adults_only`): which settings turn it on and how to redact its
projection. Each human member's answer is `room_members.adult_confirmed_at`
(nullable, migration `5b8e2d0c41f7`).

- `create` and `configure` with the edition on stamp the host: choosing it is
  their confirmation (the client requires "Everyone in this room is 18 or
  older" first). Other members, including earlier ones, start unconfirmed.
- `POST /v1/rooms/{id}/adult-confirmation` stamps the caller and returns their
  full `RoomView`. Members only (404 otherwise), 30 a minute, idempotent (the
  first time is kept), no revision change or broadcast. In a room that does not
  use an adult edition it stores nothing.
- `room_view` gives an unconfirmed member of such a room
  `adult_confirmation_required: true` and the game's redacted projection (see
  the Truth or Dare README). The field is omitted when false.
- `move` answers 403 "Confirm you are 18 or older before playing this room's
  18+ edition." to an unconfirmed member. Join, ready, leave, chat and bot
  driving still work; their responses are redacted the same way.
- Public history uses fixed labels for Truth or Dare, the realtime broadcast
  carries only room id and revision, and nothing logs a projection, so no other
  path carries the adult text.

Tests: `test_adult_confirmation_rooms.py` (HTTP: host stamped on create and on
configure, redacted joiner view through a burning-building round, refused move,
idempotent confirmation, full view after, friendly rooms untouched) and
`test_migrations.py` (upgrade and downgrade of `5b8e2d0c41f7`).

## Shared screen (big-screen host mode)

`GET /v1/rooms/{id}/screen` returns a `ScreenView`: the room as a TV or laptop
everyone can see shows it. Any active human member may read it (404 for
outsiders and members who left, 401 signed out); it has no side effects and no
rate limit, like `GET /v1/rooms/{id}`.

- The table is `screen_table(game_id, state)` in `views.py`: the engine's own
  projection for `SCREEN_VIEWER` ("shared-screen", never a UUID, so never a
  seat) with `actions` and `hand` emptied. Every engine already projects a
  viewer without a seat as a watcher (the "outsider"/"nobody" views each game
  tests), so the member who opens the screen gets none of their own hand,
  ticket, dice, vote or answer, even while seated.
- Unlike `room_view`, the screen carries the table and the public timeline
  (`activity`, `last_action`) for any member, including a late arrival waiting
  for the next seat: it is what everyone around the table can see.
- Left out: chat, the invite token, pending invitations and the bot schedule.
  Reading it does not renew presence, so a screen left on does not keep its
  member "connected", and it never drives bots.
- The 18+ hold applies to the member who asks, exactly as in `room_view`
  (`adult_confirmation_required` and the redacted projection).

Proof: `tests/test_screen.py` plays a real match for every registered game at
its smallest and largest room (capped at 20) and checks at every step that every
value on the screen is also in every seated player's view (common knowledge),
that no `deck`, `seed` or `bag` key appears, that cards held in hand stay off it
until a showdown, and the Quiz night, Housie and Liar's Dice specifics (no pick
before a reveal, no ticket or marks, no dice). Documented viewer-relative values
(the screen's own empty seat: "not blind", "0 own points") are listed there.
`tests/test_screen_rooms.py` covers the HTTP side: outsiders, a lobby with no
invite token or chat, presence untouched, every multiplayer game mid-match with
bots, solo rooms, a quiz answered by two people and the 18+ hold.

## Private saved Tarot archive

Generation uses a180-second saved lease around the bounded provider request.
Private `_progress` metadata in that lease persists each actual generation stage,
provider/attempt, original timestamps and bounded estimate. Authorized reading GETs
return its validated optional projection; public room events and archives never
expose it. Every milestone write rechecks the current match, attempt ID, status
and unexpired lease under a short room lock. Provider I/O happens outside locks.
Completion atomically replaces the draft with the validated reading. Legacy active
leases retain a compatible estimated writing state; expired leases can be retried.
`test_tarot_progress_rooms.py` covers polling during a held POST, duplicate POST,
outsider privacy, stale writers and legacy leases without external AI calls.

Every retry reserves the daily budget separately. If all eligible alternatives
fail, a final provider429 marks the attempt failed and returns a clear request-limit
message without raw provider details;
the exact spread remains available and a later retry can save/read back normally.

`GET /v1/readings/{match_id}` reads the exact historical match and saved reading.
Only that Tarot match's sole recorded participant may read it; current room
membership is not required. Unknown, non-Tarot and other players' matches all
return 404. The response includes only the chosen cards, private saved question,
backwards-compatible reading and a current-room return flag. Closed rooms and
rematches cannot be resumed from an old archive entry. Responses are private and
non-cacheable; archive reads never generate output or change the saved record.

The optional `style=fun|classic` query on this GET applies only to completed readings. The original request and an explicit request for the saved style return the original. A different style returns a participant-only presentation with the same cards and chart, plus `original_reading_style`. Reading a different style reserves no attempt, calls no generation provider and writes no data.

Complete legacy readings keep their original text and optional missing layers.
Missing, failed and expired attempts are explicitly incomplete; a live lease is
generating. Invalid stored output is explicitly unavailable and emits only a safe
warning, leaving the original payload intact. Profile history also discovers a
completed solo Tarot match when its old membership row is absent.
`test_tarot_archive.py` verifies these boundaries in an isolated database.

## Secret Santa private links

The people in a Secret Santa draw are names the organiser typed, not room
members. Each person reads their own draw through a private link. Rules and the
token scheme are in `app/games/secret_santa/README.md`.

`GET /v1/rooms/{room_id}/secret-santa/links` returns `SantaLinks`: one
`{id, name, token}` per person. Only the organiser gets them: an active human
member of the room who is the sole participant of its current match. Anyone
else gets the usual room 404. A room whose current match is not Secret Santa,
or has no match, answers 409 "Start a Secret Santa table and draw the names
first."; a table still being set up answers 409 "Draw the names first. The
links appear after the draw." Tokens are derived on each request, never stored.

`GET /v1/secret-santa/{token}` returns `SantaReveal`: title, day, location,
budget, the person's own name and the name they drew. The token is the
permission: any signed-in session may use it, a guest session included, without
a profile or a room. It works while that match is in the `drawn` or `finished`
phase, also after the organiser has left and the room has closed, and after the
table was abandoned. It stops working when the organiser goes back and draws
again.

A malformed, forged, outdated or unknown token gets one answer, 404 "This link
doesn't open a name. Ask the organiser for a new one." Each actor may miss 10
times in 10 minutes (`rate_buckets`, scope `wrong-santa-link`, counted apart
from wrong room codes); the eleventh miss and every read after it in that
window answer 429. Reads are also limited to 30 a minute per actor. Responses
are private and non-cacheable.

The first time a link is opened the service marks that person as having looked
(`SecretSantaEngine.mark_opened`) under the room's row lock and, unless the
room is closed or has moved on to another match, adds one to the room revision,
so the organiser's table refreshes. The match version is the organiser's move
counter and is left alone, so a move they were choosing at that moment still
goes through. No receipt, activity entry or message is written for a visit, and
opening the same link again changes nothing.

The organiser's `RoomView` and its activity never contain a recipient, except
`detail.showing` while the organiser shows one person their name. Tokens, names
and draws are never written to a log; the access log keeps the route and
replaces the token (`app.main.HidePrivateLinks`). The hosting platform's own
request log still records request paths. `test_secret_santa_rooms.py` covers
these routes in the `multiplayer` verification group.

## Saved wheel and reel sessions

`GET /v1/chance-sessions/{match_id}` returns the completed Roulette or Slots
projection for its original sole participant, including settled spins, final
balance and score. The service authorizes the participant and completion before
calling the engine. Missing, active, abandoned, unrelated and other players'
matches return the same 404. Responses use private, no-store caching.

Archived results remain available after a new round, room closure and loss of the
old membership row. Reopening one creates no moves or receipts. The isolated
`test_chance_archive.py` suite checks these paths against both games.

The private profile summary uses each game’s completed-match score for the requesting participant. Deal recalculates their distinct completed colours from the final public properties, because older results could retain the previous owner’s score after a winning transfer. Other games keep their saved score. This read preserves the archive and stored winners; abandoned matches stay out of player history.

## Parallel games in a private party

See [Party tables](../../../docs/PARTY_TABLES.md) for the routes and lifecycle.
The service checks the parent, destination and membership, then locks side
rooms in a stable order for table changes. One transaction releases an old
waiting seat and joins the requested room. A running turn prevents switching.
The party host and the side host can close an idle side table. Membership
removal, departure and deactivation clean up side seats. Side rooms have no
public listing, recent-room entry, code access or invitation. Coverage lives
in `backend/tests/test_party_tables.py` and `backend/tests/test_migrations.py`.

## Last Local teams

`POST /v1/rooms/{room_id}/party/run` opens, joins, marks or leaves a team of up to four. `party_runs.py`
holds the rules and `voice.py` signs a pass that carries data only. The first player's browser runs
the game, so this module never sees it. Reading never writes; every change runs under the party's
exclusive lock and withdraws the passes it ends. See [team runs](../../../docs/TEAM_RUNS.md) and
`backend/tests/test_party_runs.py`. Migration `7b3e9d15c0a4` adds `rooms.arcade_runs`.

## Conversation circles

`POST /v1/rooms/{room_id}/party/circle` accepts a zone and one action.
Invite with a target, accept or decline with the current offer ID, cancel
a pending invitation, send a note or leave. Include the current circle ID
for an active group. A stale group or offer returns 409. The response and
the viewer's next pulse project the same `PartyCircleView`. Never attach
that view to room or game broadcasts. Use the same circle ID for voice.

A pulse that finds its circle broken by a missing member mends it afterwards, in a
transaction of its own under the party's exclusive lock (`_mend_circle`). `seat` in
`circles.py` is the only place that writes a new circle: the host's row holds the
members, every other row its place, so `remaining` can carry on without the host.

See [eligibility, encryption and rollout](../../../docs/PARTY_CIRCLES.md)
and `backend/tests/test_party_circles.py`. Migration `7c93f0b21e46` follows
`68d72a83c610` and refuses to downgrade while a circle remains.

## End-to-end party check

`backend/tests/test_party_integration.py` follows four signed guests and
an outsider through dance, voice, circles and table play in five spaces.
The [local preview](../../../docs/PARTY_INTEGRATION.md) also exercises the
compiled Next gateway with the real API. Its four linked development
identities and disposable database are confined to the launcher.
