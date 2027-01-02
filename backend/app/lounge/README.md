# Lounge (server foundations): the web contract

The live lounge is a shared space people walk around in, seeing each other on a
private Supabase Realtime channel. This module owns who may be where: zones and
their instances, short-lived tickets the channel policy checks, the directory of
listed rooms, blocks, reports and zone moderation. Positions and presence travel
on Realtime only. Text passes through the server for sender verification, blocks
and a brief report buffer. See `docs/LOUNGE_ARCHITECTURE.md` for the design and
`app/rooms/README.md` for room removal and bans.

Files: `zones.py` (the one zone registry), `access.py` (the feature flag, by
session or by user id, and `is_lounge_moderator`), `schemas.py`, `router.py`,
`service.py` (authorization and transactions), `repository.py` (SQL; extends the
room repository). Tables and policies: migration `c2055535c88c`.

## The feature flag

`LOUNGE_ACCESS` (setting `lounge_access`), read with the other settings:

| Mode | Who may enter, list a room or read a zone's tables |
| --- | --- |
| `off` (default) | nobody, the owner included |
| `owner` | `LOUNGE_OWNER_ID` only |
| `allow-list` | the owner and the user ids in `LOUNGE_ALLOW_LIST` (a JSON list) |
| `everyone` | any signed-in session, guests included |

`LOUNGE_OWNER_ID` is also the only moderator (`is_lounge_moderator`, one check
to widen later). Moderation, blocks, reports, leaving and unlisting work whatever
the mode. Turning the flag off refuses every renewal, which deletes the ticket.

## Zones

`GET /v1/lounge/zones` (any session; no limit) returns `{zones: [ZoneView]}`:
`id`, `name`, `capacity` (50, people per instance), `people` (live tickets across
the zone's instances), `may_enter` (the flag admits you and no zone ban holds), and
`banned` / `banned_until`: your own ban, if one holds (null `banned_until`: until
lifted). Only someone the flag admits learns of their ban, and nobody learns of
another person's.
Each zone also lists `tables` (`[{id, cushions}]`, in the order listed rooms take
them) and `games` (the game ids played there).

Each multiplayer game belongs to exactly one zone in `zones.py`. Solo games,
including Pop Tarot, stay private. Each destination has its own passes, guestbook,
moderation, table directory and chat. They share the same initial table layout.
In directory order, t3, t6, t2, t5, t1 and t4 have 6, 4, 6, 5, 6 and 4 cushions.
`tests/test_lounge_tables_match_layout.py` checks every zone against the web map.

| Zone | Destination | Games | Local emote |
| --- | --- | --- | --- |
| `salon` | Persian salon | 17 card games | — |
| `terrace` | Monsoon terrace | Six party games | `/lanterns` |
| `garden` | Moonlit garden | Five two-player games | `/koi` |
| `reef` | Coral club | Azul, Gem Market, Liar's Dice | `/bubbles` |
| `dunes` | Dune Palace | Festival activities, no public listings | `/beacons` |
| `frat` | Frat House | Local games, no public listings | `/rally` |
| `beach` | Beach house | Pool and beer pong, no public listings | `/bonfire` |
| `fair` | Night fair | Darts, beer pong and flip cup, no public listings | `/fireworks` |
| `lodge` | Snow lodge | Pool and darts, no public listings | `/lights` |
| `stars` | Starlight observatory | Word Agents, Housie, Quiz Night | `/planets` |

## Tickets and the Realtime channel

- `POST /v1/lounge/zones/{zone}/enter` returns a `TicketView`:
  `zone`, `instance`, `topic` (`lounge:{zone}:{instance}`), `inbox`
  (`{topic}:to:{your user id}`, your own channel for chat bubbles), `expires_at`
  (Unix seconds, now + 300), `renew_after` (120 seconds) and `profile` (`id`,
  `name`, `avatar`, `frame`: what others in the zone see for you). Checks in
  order: rate limit (30 a minute, 429), zone (404), flag (403 "The lounge isn't
  open to you yet."), a display name (409 "Choose a display name before entering
  the lounge."; guests may enter once they have one), a zone ban (403 "You can't
  enter this zone."). Copies fill livelier (`zones.choose_instance`): a newcomer
  joins the fullest copy below the soft cap of 40 (lowest number on a tie), and a
  new copy (the lowest unused number) opens only when every copy has reached 40.
  The hard cap per copy stays 50; the room above 40 is for people who already hold
  a ticket there. Someone already holding a live ticket for the zone keeps their
  instance. Each person has one ticket. Entering another zone replaces both the
  topic and inbox and sends `member_removed` to the previous topic. Ticket changes
  are serialized per person. A late leave for the previous zone is harmless.
- `POST .../renew` extends the ticket by 300 seconds and returns the same shape.
  409 "Your lounge pass has expired. Enter the zone again." when there is no live
  ticket (kicked, banned, expired or never entered). Call `enter` again.
  If the flag closed or a ban holds, the server deletes the pass and returns 403.
  All operations requiring a live pass also return 403 for a pass now held in
  another zone. The old tab should close the channel without automatic re-entry.
  The newer pass stays valid. 30 a minute.
- `POST .../leave` deletes your ticket for that zone: 204, idempotent. 30 a minute.

How the client uses a ticket with Supabase Realtime:

1. `enter`, then `supabase.channel(ticket.topic, { config: { private: true } })`
   and subscribe, and the same for `ticket.inbox`. The user's own Supabase session
   authenticates the socket.
2. Call `renew` every `renew_after` seconds while on the page (it is well inside
   the 300-second life, so one missed call is survivable). On 409, `enter` again
   and switch channel if the topic changed. On 403, leave the channel and show
   the refusal.
3. `leave` when the page closes or the person walks out.

The policy (`games_lounge_receivers` for receiving, `games_lounge_senders` for
sending broadcast or presence) admits an authenticated user to `lounge:%` topics
only while `games.lounge_ticket_holder(topic)` is true: an unexpired ticket of
theirs for exactly that topic, or for the topic whose inbox this is when it ends
in `:to:` and their own id (migration `d7a41c9e5b20`; nobody may join another
person's inbox). A kick or ban deletes the ticket; an expiry needs
no delete. Supabase Realtime evaluates these policies when a client joins a
channel and again when the client sends a refreshed access token, not on every
message, so a removed client that ignores the refusal is cut off at its next
join or token refresh (the hosted check measures how soon). Honest clients drop a
removed person at once: kicks and bans broadcast `member_removed` with
`{userId}` on each topic the deleted tickets opened, so every receiver stops
showing and hearing that id. The room channel policies are unchanged.

Identity: Realtime does not stamp a verified sender id on broadcast payloads, and
presence keys are chosen by clients. So the web client binds presence entries to
`GET .../people` (below), shows the server's names and avatars, never a payload's,
and takes chat only from `say`, which the server sends with the verified sender.

## Who is here

`GET /v1/lounge/zones/{zone}/people` (flag 403; a live ticket for that zone, 409
otherwise; 60 a minute) returns `{zone, instance, moderator, people: [ProfileView]}`:
everyone holding a live ticket for the caller's own instance, the caller included,
in arrival order, with the server's names, avatars and worn frames. Anyone who
shares a block with the caller, whoever blocked whom, is left out, so two people
with a block between them never see each other's circle. `moderator` says whether
the caller may remove people from the zone and ban them. Clients refetch it when a
presence key appears that the list does not hold, and every 30 seconds.

## Chat bubbles

`POST /v1/lounge/zones/{zone}/say {body}` returns `{message: {id, zone, instance,
user_id, body, sent_at}, relay_to}`. Rules, in order: 8 in 20 seconds (429; a
refused attempt counts), zone (404), flag (403), a live ticket (409, as renew),
no zone ban (403). `body` is plain text: the control-character, invisible-character
and link rules of Two truths' statements (`app.core.plain_text`), spaces collapsed,
1 to 140 characters (422 with the reason), and not the same words as your own
previous bubble within a minute (409 "You just said that."). The emote tray's fixed set
(`/wave`, `/cheer`, `/laugh`, `/clap`, `/dance`, `/toast`, `/clink`, `/photo`) and
answers to photo calls can repeat. The local emote in the zone table above can
repeat only in its own zone. In any other zone it is ordinary chat. All count
toward the same limit of eight per 20 seconds.

Drop-in toys (house-party B4, `app/lounge/toys.py`): a body whose first word is `/roll`,
`/flip` or `/draw` (any case) becomes a result the server draws with `secrets` at send time:
`/roll 1`–`/roll 6`, `/flip heads|tails`, or `/draw <rank><suit>` (ranks 2–10, J, Q, K, A;
suits S, H, D, C). Anything after the command is ignored, so nobody picks their own number,
and the result exists nowhere before the message is sent. The stored and delivered body is
the result, so the speaker's own bubble, everyone who hears it and the report buffer all
read the same thing. Toys skip the repeat rule like emotes and count toward the same limit.
A high-card duel is two people drawing; both cards are public and each client compares
them (ace high; suits never break a tie). There is no bar in the salon yet, so toys work
anywhere in the zone rather than only at standing spots.

Delivery: to everyone in the speaker's instance except the speaker and anyone who
shares a block with them (either way), each on their own `inbox` topic, as a
private `say` broadcast `{id, userId, body, sentAt}` with the verified sender id,
sent with `realtime.send` like `notify_lounge`. A shared zone channel can't leave
anyone out, hence the inbox. Receivers show a bubble only within earshot of the
speaker's circle (7 units), and never one from someone they blocked or muted.
Plain Postgres has no Realtime, so locally nothing is sent and `relay_to` lists who
may receive it, for the local BroadcastChannel transport; it is always null where
Realtime exists (it would tell a speaker who blocked them).

Kept: the newest 20 bubbles per instance, and none older than an hour, in
`lounge_messages`, as report context only; nothing reads them back to people. A
zone report from someone holding a live ticket stores this copy of their
instance's last 20 bubbles instead of what the client sends, so it can't be
invented (it keeps the target's bubbles even after the reporter blocked them; the
owner alone reads reports). Without a live ticket the client's copy is stored as
before.

## The guestbook (house-party B8)

Entering counts a visit. `POST /v1/lounge/zones/{zone}/enter` takes an optional
`{day}`: the visitor's own date (`YYYY-MM-DD`). A day within one day of the server's
UTC date (every time zone is) is used as sent; anything else, or none, counts on the
server's date, and the person still enters. `lounge_visits` keeps one row per person,
zone and day for eight days (older rows go on the next entry), read only as counts.

`GET /v1/lounge/zones/{zone}/guestbook?today=YYYY-MM-DD` returns:

- `days`: the reader's seven days, today first, each with `visitors` (a count, never who);
- `entries`: the newest 20 lines from those days, newest first, each with the signer's
  lounge name, avatar and frame as they are now, the line's `day` and `mine`;
- `own`: the reader's line for today, if any; `moderator`: may they remove any line.

Lines from anyone who shares a block with the reader are left out, both ways.
`PUT .../guestbook {body, day}` signs for the signer's own day (422 when the day is more
than a day from the server's). The body follows the chat bubble rules
(`app.core.plain_text`: no links, no hidden characters, spaces collapsed), 1 to 80
characters. Signing again the same day replaces the line and keeps its id; 5 in 60
seconds (429); lines older than 30 days go on the next signing.
`DELETE .../guestbook/{entry_id}` (204) removes the signer's own line, or any line for a
lounge moderator (403 otherwise; 404 for an unknown or malformed id). All three need the
lounge open to the reader (403), a live ticket for the zone (409, as renew) and no zone
ban (403). Nothing is broadcast: the guestbook is read when it is opened.

## The table directory and listing

`GET /v1/lounge/zones/{zone}/tables` (flag and zone ban as for entering; no
ticket needed; no limit) returns `{zone, tables: [TableView]}`, newest listing
first, at most 100: `code` (the room's join code), `name`, `game_id`,
`seats_taken` (seated humans and bots), `seats_total` (capacity), `status`
(`open` for a lobby or between matches, `playing`), `host_name`, `listed_at`,
`spot` (the table it is drawn at) and `watchable` (the host's "Allow watching",
always false for an 18+ room).
Only listed, not-closed, **live** rooms of the zone's games appear, and not those
whose host is banned from the zone. A room is live while a human member was seen
in the last 10 minutes, the room is younger than that, or a human member holds a
live pass to the zone (a host mingling in the lounge keeps the table).
**Tables** (`tables.py`, pure): a room started at a table keeps it while live; other
live rooms take the free tables in the zone's order, newest listing first; rooms
beyond the last table are left out. There is no room id, member list or name other
than the host's and, below, a just-finished match's winners, and nothing about
unlisted rooms.

**The results card** (house-party C7): while a listed room is `finished` (its match
ended and the next round has not started), its `TableView` carries `result:
{winners: [names]}`, the winners' display names (at most 4; empty when the match had
no winner). It is omitted for a table nobody may watch (the same names a watcher sees
anyway), an 18+ room, an abandoned match, and for a viewer who shares a block with a
winner. No timestamp is stored: the result lasts exactly as long as the room is
finished. Joining uses the normal
`POST /v1/rooms/join {invite: code}` with its seat limits and room bans.

`POST /v1/rooms/{room_id}/listing {listed: bool}` returns `{room_id, listed,
zone}`. 20 a minute. Active human members only (404 otherwise); the host only
(403 "Only the host can do that."). Listing (`true`) also needs a Google-linked
account (403 "Link a Google account to list a room in the lounge."), the flag
(403), an open room (409), a multiplayer game (409 for a solo table), a game with
a zone (422 "This game has no table in the lounge yet.") and no zone ban (403).
Unlisting always works. A listing bumps the room revision; `RoomView.listed` is
`true` for every member while listed and omitted otherwise. A room stops being
listed when it closes, its host changes or a new game would move it into a
different zone. The host can explicitly list it again in the new destination.
Changing games in the same zone keeps the table.

Stored table keys in `rooms.lounge_spot` distinguish the audience the host chose.
The salon keeps its original table IDs or NULL for any free table. New zones use a
short stable prefix, e.g. `gard:t3` for garden table t3, or `gard:` for any free
garden table. A room switched away from a card game before these zones existed
could have a dormant salon listing. The directory and room view require both a
matching zone key and a listing timestamp, so a dormant listing stays private.
Clients only see public table IDs like `t3`.

### Starting a game at a table

`POST /v1/lounge/zones/{zone}/tables/{table}/start` takes the room-creation body
(`CreateRoom`: name, avatar, game_id, capacity, room_name, …) and returns 201
`{zone, spot, room: RoomView}`: the room is created, listed and given that table
in one transaction under the zone's advisory lock. It needs the flag (403), a
Google-linked account (403 "Link a Google account to start a game at a table."),
a live pass to the zone (409), no zone ban (403), a game of this zone (422), not a
solo game (409/422), and a capacity and minimum players within the table's
cushions (422 "This table has N cushions."). A table held by a live room gives
409 "Someone just started a game at this table." (two starts at once: one 201,
one 409). It spends the room `create` rate (12 an hour). Unlisting forgets the
table (`rooms.lounge_spot`); closing or going quiet frees it.

### Watching a table

`POST /v1/rooms/{room_id}/watching {allowed}` (host only, as listing) returns the
listing view with `watchable`; `RoomView.watching_off` is true while it is off
(omitted otherwise). `GET /v1/lounge/zones/{zone}/tables/{table}/screen` returns
the table's `ScreenView`: exactly the big screen's public projection (no hand,
no controls, no chat or invite), for anyone with a live pass to the zone and no
zone ban, while watching is allowed (403 "The host doesn't allow watching this
table."), never for an 18+ room (403 "This table is for adults only."); 404
when nobody is playing at that table; 240 a minute.

### Cheers from the rail

`POST /v1/lounge/zones/{zone}/tables/{table}/cheers {emoji}` (204) sends the
table one of the room's six reactions (❤️ 😂 🔥 👏 😮 🎉; anything else is 422).
The same gates as watching apply (live pass, no zone ban, watching allowed, not
18+, someone at the table); a member of the room gets 409 "You're at this table.
Use its chat instead."; 20 a minute. The cheer is stored as a room message of
kind `cheer` (no migration: `messages.kind` is free text), which raises the
room's revision, so players refresh at once. `RoomView.cheers` and
`ScreenView.cheers` carry the cheers of the last 10 seconds, oldest first, at
most 12, as `{id, emoji}`: a cheer names nobody, and the server leaves out any
from someone the viewer blocked or who blocked the viewer. Cheers never appear
in `messages` and never push chat out of the 100 messages a room shows.

## Blocks

`GET /v1/lounge/blocks`, `POST /v1/lounge/blocks {user_id}` and
`DELETE /v1/lounge/blocks/{user_id}` each return `{blocks: [{user_id, name,
avatar, created_at}]}`, oldest first. Anyone with a display name may block
(409 otherwise); 30 writes a minute; at most 500 blocks (409). Blocking yourself
or a bot is 422; an unknown person 404. Blocking twice and unblocking someone
not blocked change nothing. Only the blocker ever sees their list. The server
stores blocks; the client hides a blocked person locally at once (their circle,
bubbles and voice).

Private-party voice also rechecks these relationships on the server.
A block within a shared room removes one voice connection to break the pair.
If either party is the host, the guest loses access. Between two guests the
blocker’s own connection ends and their next authorized roster excludes
the other person. Zone moderation evicts affected voice sessions after
commit. See `docs/PARTY_VOICE.md`.

## Reports

`POST /v1/lounge/reports {user_id, zone | room_id, reason, note, messages}`
returns 201 `{id, created_at}`. A Google-linked account (403 "Link a Google
account to send a report."), a display name (409), 10 an hour per reporter (429;
a refused attempt counts too). `reason` is one of `harassment`, `hate`,
`sexual`, `spam`, `cheating`, `other`; `note` at most 500 characters. Exactly one
of `zone` and `room_id` (422 otherwise); reporting yourself 422; an unknown
person or zone 404.

- A zone report uses the server buffer for the reporter’s current instance.
  A report naming another zone while a pass is active receives 403. After the
  pass expires or the reporter leaves, the server accepts their own copy of
  up to 20 recent `messages`, oldest first (21 or more is 422).
- A room report ignores `messages` and stores the room's own last 20 text
  messages (no reactions), so it cannot be invented. The reporter must be an
  active member (404) and the target must have been a member (404).

`GET /v1/lounge/reports` (the moderator only, 403 otherwise) lists the newest 100, each
with `reporter_name` and `target_name` as the profiles are named now (null if gone).
Reports are readable by the owner only; the table has RLS and no grant.

## Zone moderation

All moderator-only (403 "Only a lounge moderator can do that."), 60 a minute:

- `POST /v1/lounge/zones/{zone}/kick {user_id}` deletes their ticket for the zone
  and broadcasts `member_removed`: `{zone, user_id, removed}` (`removed` is 0 when
  they were not there). They may enter again.
- `POST /v1/lounge/zones/{zone}/bans {user_id, reason?, minutes?}` bans them (until
  lifted, or for `minutes`, 1 to 90 days' worth) and kicks them: `{zone, user_id,
  expires_at, removed}`. Banning again replaces the earlier ban. Banning yourself
  422; an unknown person 404.
- `GET /v1/lounge/zones/{zone}/bans` lists the bans in force, newest first: `{zone,
  bans: [{user_id, name, avatar, reason, created_at, expires_at}]}` (`expires_at` null:
  until lifted).
- `DELETE /v1/lounge/zones/{zone}/bans/{user_id}` lifts a ban: 204.

## Stored data

`lounge_tickets` (one row per person, minutes long), `lounge_bans` (scope `zone`
or `room`, shared with room bans), `lounge_blocks`, `lounge_reports`,
`lounge_messages` (at most 20 bubbles per instance, at most an hour old; report
context only), `lounge_visits` (one row per person, zone and day, eight days, read as
counts only), `lounge_guestbook` (one line per person, zone and day, 30 days; migration
`63889283cab3`) and `rooms.listed_at`. Every table has RLS, no policy and no grant to `anon` or
`authenticated`; `scripts/cloud_preview.py migrate` enforces that. The channel
policy reads tickets only through `games.lounge_ticket_holder(text)`, a
SECURITY DEFINER function with an empty search path that answers true or false
about the caller alone; `authenticated` may execute it. `games.notify_lounge`
sends `member_removed` and is a no-op without Realtime, like `games.notify_room`.

## Observability

Info lines on the `games.events` logger (`app/core/event_log.py`: INFO to stdout and
warnings to stderr, so they reach Vercel's logs, where uvicorn's own loggers are not
set up), with counts and reasons only (no message text, names or ids): `games.lounge.enter zone=…`,
`games.lounge.refused zone=… reason=closed|banned|no-profile`,
`games.lounge.kick zone=… removed=…`, `games.lounge.ban zone=… timed=…`,
`games.lounge.unban zone=…`, `games.lounge.report place=zone|room reason=…`,
`games.lounge.guestbook zone=… action=sign|remove|remove-moderator`, and
from rooms `games.room.removed during_match=… seat=none|bot|end banned=…` and
`games.room.unbanned`. Chat bubbles are not logged at all.

## The web client

`/lounge` (`apps/web/src/features/lounge/world/`, `docs/LOUNGE.md`) uses every
route above through the web proxy's allowlist
(`apps/web/src/lib/backend-routes.ts`) and strict zod parsers in
`packages/api-client/src/lounge.ts`.

Local development only: `POST /v1/dev/session?linked=true` (404 outside local
development, like the plain dev session) mints a non-guest session, so local
browser checks can list a room and send a report.

## Tests

`tests/test_lounge_rules.py` (backend group: registry, copy filling, flag modes,
input bounds, local emotes, legal seat counts and public views),
`tests/test_lounge_rooms.py` (multiplayer group:
flag modes over HTTP, filling copies and capacity, expiry, renew and leave, kicks
and bans, listing and the directory, who is here, chat delivery around blocks,
chat rules and limits, the inbox broadcast, the bounded buffer and zone report
context, blocks, reports, rate limits, log lines, concurrent destination
changes, isolation of tickets, listings and guestbooks, and game changes),
`tests/test_lounge_guestbook_rooms.py` (multiplayer group: visits counted once a day on
the visitor's day, eight days kept, one plain line a day, newest first and never across
a block, who removes a line, ticket and ban, the rate limit and the 30-day drop),
`tests/test_lounge_realtime_policy.py` and `tests/test_migrations.py`
(migrations group: the ticket and inbox check with a stand-in `auth.uid()`, the
Realtime policy where Realtime exists, privacy, both migrations' downgrade and
upgrade).
