# Backend architecture

See [the V29.1 engineering handover](handoff/ENGINEERING.md) for change ownership, room and party boundaries, and the latest deployed migration recorded for this baseline.

Last Local has no service endpoint or room. Its solo runs remain on the device. Only the home library extends the 38 server entries with this title.

Next.js owns presentation and a same-origin proxy. FastAPI owns room, match,
profile and chat workflows. Supabase owns authentication, Postgres and private
Realtime Broadcast. Vercel Services deploys frontend/backend atomically; it is a
beta feature. The backend is private behind a service binding in hosted deployments.

Router → Service → Repository. Services own transactions and authorization.
Repositories own SQLAlchemy persistence. Game engines do no I/O. Registry entries
bind game IDs, rules versions, metadata and engines. Shared core provides cards,
randomness, projections and contracts; related games share family helpers.

Each move carries `actionId`, `expectedVersion`, and a validated action. The
service locks the room/match, validates membership, presence and engine rules,
persists state/action receipt atomically, then changes the room revision. Duplicate
action IDs return a fresh authorized snapshot without applying a second move;
conflicting actions fail safely. Receipts store the committed version and a
fingerprint, avoiding a second copy of private hands or chat in every receipt.

Casino receipts also store an allowlisted public action cue: committed version,
actor, action type and public payment amount. It is computed from the actor's
authorized pre-move view and saved in the same transaction. Only the current
version's cue is projected to match participants as `last_action`; older receipts without a
cue return null. No card identities, targets, choices, deck order or random state
enter this cue. Durable receipts let a fresh process produce the same cue without
adding a second event store or migration. Clients animate only contiguous live
versions, and never replay a cue on mount, refresh, reconnect or a version gap.

The separate `RoomView.activity` timeline now covers every game. Up to 80 newest
current-match public events are read in committed-version order from the same
private receipts; older receipts without an event are omitted. Events contain
only an allowlisted description, public participants/amount/destination and at
most 12 genuinely public card faces, with the larger affected-card count when
needed. The builder intersects explicit public zones across all participant
projections. It never copies private hands, raw actions, arbitrary detail, private
or uncommitted text, engine messages or randomness. A published Word Agents clue
is recorded only when every participant projection agrees. Waiting nonparticipants see no timeline.
Retries, rejected moves and stale requests cannot append events; fresh services
read the same durable history. See `backend/app/rooms/README.md` for the wire
shape, public reveal paths and privacy boundaries. Casino `last_action` retains
its existing narrow contract and animation behavior.

`GET /v1/rooms/{id}/screen` (members only) serves the shared big screen. Its
`ScreenView` table is the engine's projection for a viewer with no seat
(`SCREEN_VIEWER`), with actions and hand emptied, so the member who opens it
never receives their own private seat on a TV; chat, the invite token,
invitations and the bot schedule are left out, the read does not renew presence,
and the 18+ hold applies to the requester. `tests/test_screen.py` proves for every
game, through real matches at both seat limits, that the screen shows only what
every seat can see. See `backend/app/rooms/README.md`.

Private state is not available through Supabase's public Data API. A safe room
revision notification is broadcast transactionally. Channel policies check room
membership. Clients fetch a fresh viewer projection; raw state never enters
public broadcast payloads or logs. Private responses are `no-store`.

Anonymous Supabase users have authenticated JWTs but receive only membership-
scoped access. All requests verify the token's issuer/audience/signature. Local
development can explicitly enable signed development identities; hosted startup
rejects development auth. Reviewed Alembic migrations are the sole application
schema history. Preview and production require separate Games databases.
## Persisted rules-version boundary

GameManifest.rules_version is a nonempty string of at most sixteen characters,
matching the persisted Match column. Registry construction rejects an oversized
version before room creation; integration tests start and reload every game at
both seat limits to catch constraints that pure engine setup cannot exercise.
`house-deck-1` identifies the owner-approved Deal No Mercy Games inventory.

Game manifests also declare play_mode (competitive/cooperative/solo), score_label
and score_order (high/low/none). These additive catalogue fields do not change
persisted match state. Cooperative engines may finish with no winners on team
defeat; the service persists that result normally. Frontend results consume the
declared semantics rather than inferring a tie from an empty winner list.

Action card selections allow up to 115 identifiers, covering the largest current
selectable Deal asset inventory. A legal payment can include more than thirty
bank/property cards; the API must accept what the engine offers. Each engine
still rejects duplicate, foreign or insufficient selections. Isolated HTTP
integration tests pay thirty-three conserved assets in both Deal editions and
verify immutable engine inputs, rejected ineligible cards and persisted readback.

Visible card projections include additive printed-face `colors` and `effect`
metadata. Deal retains its current `color` orientation while exposing all printed
property/rent colors and the action identifier. This resolves ambiguous wilds
without exposing additional cards, engine state or shuffle randomness; other
families use empty defaults. The API client's shared `cardSchema` validates and
normalizes those fields for hands and nested casino/modern/cooperative/paper
details alike; older responses receive the same empty defaults. UI components
consume the domain card instead of rebuilding per-game wire-card shapes.

## Room bots

Room-owned bots use reserved `bot:` profile identifiers, not Supabase accounts.
Memberships declare `is_bot`; authentication accepts UUID subjects only, and
room services additionally reject bot identities at the human authorization
boundary. Only a human host can add/remove lobby bots. Human arrivals replace a
lobby bot when seats are full; running matches keep their fixed participants,
except that a host who removes a seated player mid-match hands that seat to a
new bot (or ends the match as abandoned where `app/rooms/removal.py` says a bot
cannot stand in); see "Removing and banning a member" in the rooms README.
Bots never claim hosting, and the last human leaving closes the room even if
bots remain. Retired memberships/profiles and match history are preserved.

Bots are ready/connected without a presence heartbeat. Human leases still pause
the whole match. A match persists bot policy memory and its next due timestamp.
`POST /rooms/{id}/bots/drive` accepts a match ID and expected version, locks the
room, and applies one due legal bot move. Simultaneous choices that are due
together (Most Likely votes, Hot Seat choices and predictions, Quiz night answers
whose thinking times fall within the base delay; `SIMULTANEOUS` and
`joins_batch` in `app/rooms/bots.py`) are applied in the same drive as separate
moves, each with its own receipt and version. Rooms hold at most `ROOM_SEATS`
(20) seats, `ROOM_BOTS` (19) bots and `ROOM_MEMBERS` (30) members including
watchers; each game stays within its manifest. Stale/concurrent drives return
the caller's fresh authorized snapshot without another move. Human and bot moves
share the same apply/result/receipt transaction; every committed bot move has a
deterministic receipt and version increment. There is no process-local worker or
sleeping request. Reconnect/redeploy resumes from persisted state.

Policy functions receive only `engine.project_view(state, bot_id)` and that bot's
own JSON memory (at most 16KiB per bot). Private independent 128-bit policy seeds
are persisted there; public room/seat identifiers cannot predict hidden votes.
Policies cannot inspect state, opponent hands, engine seed or deck order.
Trio and Flip 7 observe authorized public reveals even between their turns.
Strategies use ordinary rules/search/heuristics without an
LLM or network call. Bot memory stays in the private match table and is never
part of a player response or Realtime payload. A private room view exposes only
`bot_pending` and its safe next `bot_due_at` timestamp for frontend scheduling.

Migration `a6e442b15d80` adds three columns to existing private tables, with
backfills preserving all human memberships and old matches. It changes neither
public grants nor membership/Broadcast policies.

Migration `c4d19e7b52a6` adds nullable `profiles.username` (unique, stored
lowercase), nullable `room_members.bot_level` (NULL plays and shows as hard) and
the private table `room_invites` (room, invited player, inviter, time). The new
table has RLS enabled and no grant to PUBLIC, `anon` or `authenticated`, like
every Games table except the existing membership read. Existing rows are
unchanged and no policy is added. It is forward-only.

Migration `3f7c2b9e60da` adds `profiles.photo`, `profiles.photo_public` and the private table
`games.profile_photos` (one small JPEG per player, RLS on, no browser grants). `app/rooms/photos.py`
rebuilds each upload from its drawing segments only. A person view carries the photo's id; the bytes
are read through `POST /v1/photos`, which checks the reader every time. Not applied to production.

Migration `c3e7a51d9b46` adds `rooms.was_listed`, set for good when a room is listed. Private photos
stay hidden there, because strangers may still be seated. Every room from before the migration counts
as listed once. Not applied to production.

Migration `5b1d8e40c7f3` adds `rooms.party_record`, `party_record_at` and `party_record_by`: the one
record a private party is playing. Empty means the space's opening record. Not applied to production.

Migration `2f9a6c3e81b4` adds `rooms.house_tables`: who is at each house table and their match. The
server plays every throw. See [HOUSE_TABLES.md](HOUSE_TABLES.md). Not applied to production.

Migration `7b3e9d15c0a4` adds `rooms.arcade_runs`: which friends share a Last Local run. The run itself is
played in the first player's browser and never reaches the server. See [TEAM_RUNS.md](TEAM_RUNS.md). Not
applied to production.

Migration `6d0e4b7a92c5` adds the private tables `friendships` and `push_devices`. `app/friends` owns
them: friends who both agreed, and the browsers that get party invitations as alerts. See
[FRIENDS.md](FRIENDS.md). Not applied to production.

Migration `8c42a7f1d06e` adds `rooms.party_doors` (the spaces joined to a party's main one) and
`party_presence.annex` (which of them a guest is in). See [PARTY_ROOMS.md](PARTY_ROOMS.md). Not applied
to production.

Migration `3002383be1bd` adds `profiles.cosmetics` (JSON, not null, server
default `{}`): the rewards a player redeemed and the frame and card back they
wear. It joins the existing private, RLS-protected `profiles` table and adds no
grant or policy; existing profiles start empty. It is forward-only. XP, levels,
streaks and badges are not stored: they are recomputed from saved match results.

| Wire operation | Authorization and behavior |
| --- | --- |
| `POST /v1/rooms`, optional `bots` | Existing creation; atomically fills requested open seats with 0–19 bots (`ROOM_BOTS`) |
| `POST /v1/rooms/{id}/bots`, `{count}` | Human host; adds 1–19 bots to available lobby seats |
| `PUT`/`DELETE /v1/profile/photo`, `{image, public, confirmed_adult}` | Own photo. `image` is a square 256 px JPEG up to 48 KB in base64; without it only the audience changes. `public` needs a Google-linked account and `confirmed_adult` |
| `PUT /v1/rooms/{id}/party/record`, `{zone, record}` | Any guest puts one of seven records on for the whole party; null stops it. Returns the deck with `elapsed_ms`. 409 while another guest's pick is under 20 seconds old |
| `POST /v1/photos`, `{ids}` | Up to 12 photos the caller may see: their own, public ones, their friends', and those of people active in the same room, unless that room was ever listed. Blocked and unknown ids are left out |
| `DELETE /v1/lounge/photos/{user_id}` | A lounge moderator takes a photo down everywhere |
| `DELETE /v1/rooms/{id}/members/{bot_id}` | Existing human-host removal between matches; preserves the retired profile/history |
| `POST /v1/rooms/{id}/bots/drive`, `{match_id, expected_version}` | Human member; one due bot move, or several simultaneous bot choices due together (Most Likely votes, Hot Seat picks, Would you rather picks, Quiz night answers, Two truths and a lie writing and votes); stale/concurrent calls are safe no-ops |
| `POST /v1/rooms` with `bot_seats`; `POST .../bots` with `level`, `name`; `PATCH /v1/rooms/{id}/bots/{bot_id}` | Human host, between matches; each bot's name and easy/medium/hard level |
| `PUT`/`DELETE /v1/profile/username`, `GET /v1/players/search?q=` | Own username; prefix search returning username, name and avatar only |
| `POST /v1/rooms/{id}/invites`, `DELETE .../invites/{username}` | Active member invites by username; host or sender cancels |
| `POST /v1/invitations/{room_id}/accept`, `DELETE /v1/invitations/{room_id}` | The invited player joins as by code, or declines |
| `GET /v1/rooms/lookup/{invite}` | Room id and game only for an active member of that room; otherwise one 404 |
| `GET /v1/rooms/{id}/secret-santa/links` | The organiser of the room's current Secret Santa draw; one private link token per person |
| `GET /v1/secret-santa/{token}` | Any signed-in session holding a current token; that person's own draw and the event details |
| `GET /v1/progress?tz_offset=` | The caller's own XP, level, streak, totals, badges and rewards, computed from their finished matches; never another player's |
| `POST /v1/rewards/{reward_id}/redeem` | The caller redeems a reward the server finds earned; 404 unknown, 409 still locked, idempotent |
| `PUT /v1/profile/cosmetics`, `{frame, card_back}` | The caller wears redeemed rewards or takes them off; 422 unknown id or wrong kind, 409 not redeemed; a frame change bumps their open rooms |

Room setup, six-digit codes, the wrong-code limit, invitations and player
progress with its badge and reward tables are described in
`backend/app/rooms/README.md`; bot levels in `backend/app/bots/README.md`.
`ProfileView.frame` (the worn frame id, null for bots) is the only part of a
player's progress another player receives.

`MemberView.is_bot` is explicit; `bot_due_at` is epoch seconds and is returned
only when safe bot work is pending. The normal pacing interval is 800ms after a
committed action. Scheduling gives a bot its legal out-of-turn UNO announcement
before another bot catches it. Gang bots holding ranking chips wait for the
human instead of repeatedly stealing/returning chips. These are scheduling
choices over the existing engine's legal actions, not altered game rules.

Shithead's independent `palace` family keeps all 52 cards in stock, private
hands, hidden/public table slots, active pile or a burn archive. Projections
expose occupied hidden-slot booleans, never their card identities. Its bot reads
only its authorized view and stores at most 64 own/public rank signatures to
vary legal choices when a pickup cycle repeats. There is no forced turn limit,
hidden-state search or model request. An unscored outcome lists all escaped
players as winners and the final remaining player as the loser.

Housie (`housie`), Liar's Dice (`dice`), Bluff (`bluff`) and Truth or Dare
(`truth-dare`) are four independent families added on 25 November 2026. Housie
keeps every ticket and the whole call order in the saved state: a projection
carries the viewer's own ticket, the numbers already called and each player's
marked count. Its marks and claims are legal for every seat at any time while
`current_player` stays the caller, so the scheduler lets a bot that can mark or
claim act before a bot caller, and paces bot calls at 3 seconds. Liar's Dice
derives each round's roll from a private number and the round, projects only
the viewer's dice until a call, and then shows every die until the loser rolls
again. Bluff projects the viewer's hand and counts; a call turns over the one
called play in `community` for the length of the reveal, and the rest of the
pile is only ever seen as part of the hand that picks it up. Truth or Dare is a
shared table whose only hidden state is the undrawn prompts; its friendly and
adult decks are separate lists and the adult fate labels are sent only when the
room's adults-only rule is on. All four have bots that read only their own
projection, and none needed a schema change.

Quiz night (`quiz`, 26 November 2026) is a simultaneous table: the saved state
holds each question's correct option index and the current picks, and neither
reaches a projection before that question's reveal. A viewer sees who has
answered and their own pick only. `current_player` is the first seat still to
answer, and `null` while anyone may act. Its bot consults the static question
pack (public content) for the question in its own view, at a per-level
accuracy, and the scheduler spreads bot answers over a few seconds per
question. The manifest allows 20 seats; room capacity limits are unchanged
here. No schema change.

29 (`trick`, 29 November 2026) is a four-seat partnership game. The saved
state holds every hand, the undealt cards during the auction and the bidder's
face-down trump card; a projection carries the viewer's own hand, the public
tricks and, for the bidder alone, that hidden card until the reveal, when it
returns to the bidder's hand and becomes public. Its bot reads its own view
(counting cards from the public tricks), and `TRICK_PACE` in
`app/rooms/bots.py` slows bot cards to a table pace. No schema change.

Would you rather (29 November 2026) is a fourth mode of the party engine: one
locked `pick` per seat per round (a side plus a guess of the majority side),
hidden until every seat has decided. Two truths and a lie (`two_truths`,
family `party`) is its own engine: a simultaneous writing phase whose typed
statements, lie marks and per-player seeded display orders stay in the saved
state, then one spotlight round per seat in seat order with Quiz night's
vote/`reveal`/`next` pattern. Before a player's round, no other projection,
action label, message, history entry or bot input carries their text; the lie
position appears only in that round's reveal. Typed text is validated in the
engine (length, control/bidi characters, links, repeats) and lives only in
match state. Both have bots that read only their own projection; no schema
change.

Adult editions are held back in the room layer, not the engine. The registry in
`app/rooms/adult_content.py` says which game settings turn an adult edition on
and how to redact that game's projection. `room_view` sends a human member who
has no `room_members.adult_confirmed_at` (migration `5b8e2d0c41f7`) a redacted
game (Truth or Dare: no prompt text, candidates, fates, action labels or engine
message) and `adult_confirmation_required: true`. Creating or configuring a room
with the edition stamps the host; `POST /v1/rooms/{id}/adult-confirmation`
stamps any member (idempotent, no revision change, nothing stored for a room
that does not ask). `move` refuses an unconfirmed member with 403. Public
history already uses fixed wording, and the realtime broadcast carries only the
room id and revision, so neither ever held the adult text.

Secret Santa's `organiser` family is a solo table with no bot and no score. The
organiser types the people, pairs and groups; the engine decides exactly whether
a complete draw exists and draws from its own saved random number. Who drew whom
stays in the saved match state. The organiser's projection names a recipient
only while showing one person their name, and public history uses fixed labels.
Each person's link token is derived from the match, the draw number and the
person, signed with a key derived from the application secret, and never
stored; drawing again invalidates every earlier token. Opening a link marks
that person as having looked, under the room lock, without a receipt or an
activity entry. No schema migration was needed. See
`backend/app/games/secret_santa/README.md` and `backend/app/rooms/README.md`.

## Private parties

`app/rooms` owns party setup and movement. The room is the authorization
boundary. The public lounge registry supplies destinations, access and bans.
An exclusive room lock serializes admission changes. Pulses use a shared lock,
recheck membership and write only the latest pose. The party is incompatible
with a public listing. See the [room module](../backend/app/rooms/README.md)
for the API, expiry and migration `89b6d8abae21`. No public Realtime topic
carries these positions.

Migration `c83adf7015bf` adds nullable voice identity and renewal time to
that same private row. A room service transaction computes the caller's
authorized voice roster. Only the active voice tab can move the speaker.
`app/rooms/voice.py` signs a private grant and handles provider evictions
after commit. No game engine, public listing or Realtime topic handles
media. See [private voice](PARTY_VOICE.md).

## Lounge (server foundations)

`app/lounge` (Router → Service → Repository; the repository extends the room
repository) owns the live lounge's server side: the zone registry
(`zones.py`, five destinations with distinct sets of games, 50 people per instance), the
feature flag `LOUNGE_ACCESS` (`off` by default, `owner`, `allow-list`,
`everyone`; `access.py`, with the single `is_lounge_moderator` check), tickets,
the directory of listed rooms, blocks, reports and zone kicks and bans. Every
write uses the shared per-actor limiter (`spend_rate`, `rate_buckets`).

Zone membership comes from the game registry. Listing also requires the matching
placement in `lounge_spot`. The salon keeps its original unprefixed values. The other
four destinations use short prefixes even for automatic placement. A room that
changes audience loses its listing until the host lists it again. This also keeps
old dormant flags from publishing rooms when a game joins the directory.

A ticket (`lounge_tickets`, one per person, 5 minutes, renewed every 2) admits
its holder to the private Realtime topic `lounge:{zone}:{instance}`. The policies
on `realtime.messages` (`games_lounge_receivers`, `games_lounge_senders`) call
`games.lounge_ticket_holder(topic)`, a SECURITY DEFINER function answering only
for the caller, so `authenticated` gets no table grant and the room channel
policies are unchanged. Kicks and bans delete tickets and broadcast
`member_removed` through `games.notify_lounge` (a no-op without Realtime).
Positions, presence and lounge chat stay on Realtime and are never stored.

Rooms are private unless the host lists them (`rooms.listed_at`, a Google-linked
host). The directory shows a listed room's code, name, game, seats, status and
host name only. Room bans share `lounge_bans` (scope `room`) and are checked in
`RoomService._enter`, the one door for codes, links and invitations. Migration
`c2055535c88c` (revises `5b8e2d0c41f7`, with a downgrade) adds the four tables
with RLS and no grants, `rooms.listed_at` and the two functions. Contract, web
use of tickets and errors: `backend/app/lounge/README.md`.

## Optional Tarot astrology

`app.astrology` owns canonical city resolution, historical timezone validation,
and deterministic astronomical/chart calculations. It performs no room SQL.
The room service checks active membership and current solo Tarot participation
before place search/preview. External geocoding and generation happen outside
transactional locks; the current match/lease is rechecked before reserving the
one combined reading request. Location queries are bounded and rate-limited.

Western tropical and Vedic True Chitrapaksha charts use whole-sign houses with
explicit source/convention/precision labels. AI interprets computed positions;
it cannot create or change chart data. Birth date/time/place are not included in
provider context, database reading payloads, action receipts or public history.
Only a computed draft/chart and the private reading persist in the existing
Tarot JSON payload. A failed generation can resume that draft explicitly;
ordinary opt-out clears it. This requires no schema migration. The normal
reading lease, daily attempt budget, private no-store responses, legacy parser
and failure/retry behavior remain in force. See `backend/app/astrology/README.md`
for models and independent numerical references.

Room cache ingestion is monotonic for every response source, including normal
query success. Room revision spans rematches; equal revisions permit presence
updates. Waiting members receive no last-action cue or bot-driving metadata.
Proxy failure diagnostics include only normalized route, method, HTTP status,
duration and allowlisted failure class; request bodies, identifiers, URLs and
credentials are excluded. HTTP failures are measured separately from transport
retries and no game mutation gains an automatic retry.

## Private party tables

[Party tables](PARTY_TABLES.md) reuse room projections, game engines and bot
policies. The original unlisted room owns the invitation and membership.
A side room has a paired parent ID and slot. Migration `d4bc157f409e` adds
a self-reference and one-open-room-per-slot index. The service locks the
party before changing its child seats, checks parent access on child reads
and actions, and keeps the parent membership while the guest plays elsewhere.
The repository batches counts and viewer flags for the floor. Only the
individual room projection can disclose that viewer's game information.

## Shared dance phase

[Private dances](PARTY_DANCE.md) use the existing membership-checked
presence upsert. Migration `68d72a83c610` adds one nullable step with a
closed set of values. A pulse replaces the current step even without a
reaction. The response computes one phase for all visible guests. No
playlist, event stream, new grants or microphone data are stored.

## Private conversation circles

The room service locks the party and the ordered user set, builds an
eligible floor and applies the rules in `rooms/circles.py`. Migration
`7c93f0b21e46` adds nullable audience IDs and host state to party presence.
Each audience change discards the previous notes and voice leases. The
repository retains the old relay scope for post-commit removals. The pulse
includes only the requesting guest's projection. No additional game event,
public subscription or table is required. See [Conversation circles](PARTY_CIRCLES.md).
