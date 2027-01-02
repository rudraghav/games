# Games API boundary

`pnpm gen:api` exports the actual FastAPI OpenAPI schema and public game catalogue,
then generates TypeScript wire types. Do not hand-edit `src/generated`.
`scripts/check_contracts.py` compares those artifacts against their owning backend.

`mappers.ts` validates essential room identity/status fields and maps wire names
into frontend domain names. `session-client.ts` owns the authenticated client,
`unwrap.ts` the safe error messages (`unwrapEmpty` for calls that answer 204), and
`index.ts` the calls. `detail-schema.ts` holds the match detail type and the count
schemas every game's detail parser shares. In `catalog.ts`, `findGame` is for an id
this build may not know; `gameById` throws. Legal action inputs include server-owned amount steps and payable
card IDs. Frontend modules render those choices without duplicating game rules.

`quickPlay(gameId, requestId, botCount?)` sends the chosen number of computer
players as `bot_count`. Omitting it keeps the server's default roster. Retrying
the same request ID and effective count returns the original match.

The shared HTTP client reads the current session at request time. A spectator
uses `@games/api-client/watch` for public screens and cheers. The full lounge
reuses those same methods. Neither regular rooms nor spectators need the
private party catalogue. The ordinary room parser imports only the zone enum.
The first pulse, circle action or voice admission loads `@games/api-client/house-party`
for full validation. Tarot requests similarly load `@games/api-client/readings`
on demand. The `createApi` methods and their response types remain unchanged.

Current Tarot reading GET/POST responses map optional generated `ReadingProgress`
wire fields into camelCase at this boundary. Stages, provider labels, attempt
counts, finite timestamps, estimated1–99 percent and a positive/null remaining
time are validated. Omitted/null progress remains compatible with old responses;
invalid estimates are rejected rather than rendered as a completed reading.

`astrology.ts` exports only generated wire aliases. Authenticated place search,
chart preview and reading calls stay under the current solo Tarot room/match.
Ordinary readings omit both astrology request fields; an explicit saved-chart
retry sends `reuse_saved_astrology: true`. Casino/Skyjo detail parsers expose
server-supplied bets, pot settlements, refunds and round closure at this boundary.

The `@games/api-client/characters` entry exports the public Tarot reference cast
and a discriminated artwork type. Active artwork comes from
the preserved `apps/web/public/characters/character-art-v2/manifest.json` and
the expanded `reference-art-v1/manifest.json`; regenerate it with
`backend/.venv/bin/python scripts/export_tarot_characters.py`. The default export
requires complete character/person image manifests and never falls back to the
original performer/cosplay manifest, which remains an explicitly checked archive.

Versioned character images use local 4:5 WebPs, an identity-specific alt, an origin
and reviewed credit/source metadata. Sourced images distinguish copyrighted
references, licensed files and public-domain files. A copyrighted reference has
an explanatory rights note and cannot claim a reusable image license. Generated
illustrations form a separate variant. Asset dimensions, bytes, hashes, canonical
paths, provenance and full cast coverage are checked before registry generation.

`savedReading(matchId)` reads the participant-only historical Tarot archive.
Its generated wire schema is mapped at the boundary with validated identities,
bounded chosen cards and explicit complete/generating/incomplete/unavailable
states. Complete output uses the backend's backwards-compatible saved parser;
opening the archive never requests fresh generation. `canResume` controls the
optional return link to the same current, open room and spread.

`santaDetails` validates the Secret Santa organiser's view with strict objects:
any field beyond the contract (for example who drew whom) is refused. The only
recipient it accepts is inside `showing`. `santaLinks(roomId)` and
`santaReveal(token)` map the organiser's links and one person's own draw; the
token is checked against `santaTokenPattern` and travels only in the path.

`progress()`, `redeemReward(id)` and `wearCosmetics({ frame, cardBack })` each
return the player's whole progress through `mapProgress` (`progress.ts`): XP,
level, the XP totals at which this level and the next begin, the streak,
totals, badges and rewards. Counts must be whole and non-negative, a reward's
state one of locked / available / redeemed, and the next level must begin
after this one; anything else is refused. Names, descriptions and requirements
pass through as the server's words. All three send `tz_offset` (minutes east
of UTC). `mapRoom` adds `frame` to every member and `mapProfile` adds `frame`
and `cardBack`; a missing value is `null`, an id the UI cannot draw passes
through for the UI to ignore, and a value of the wrong shape reads as `null`
rather than failing the room. `frameIds` and `cardBackIds` list what the UI
can draw.

## Private parties

With `partyZone`, `create` also accepts `partyLimit` (2–30 including the host),
`partyAccess` (link, named, approval) and `partyHangout` (leave Table 1 vacant).
`configureParty` changes the space and lock with optional access and attendance
settings or ends the visit. Hosts open the vacant first table through
`openPartyTable` with slot 0. The pulse may omit the parent table while the
hangout flag is set. Use that flag on recent rooms, accepted invitations and
short links to route to the floor. Never advertise the reserved game key.

`requestPartyEntry` uses the invite in the body of an explicit POST. It returns
no room or session data. Only the host's room includes `partyRequests`.
`reviewPartyEntry` approves or declines one identity. An approved visitor
still joins through the ordinary code, invitation link or invitation inbox.
Message and game state never appear in a guest's admission request.

`pulseParty` accepts a generated `PartyPulse` and an abort signal. The
`house-party.ts` boundary validates room revision, place, coordinates, cues
and guest IDs, rejects duplicate identities and projects only the fields
used for presence. Never serialize a Room or Match into a movement update.

`joinPartyVoice` validates the Cloud origin, opaque ID and admission token.
Keep this result in memory only. `leavePartyVoice` accepts the provider ID
for the current visit and expects a 204. `mapParty` also maps eligibility
and the optional voice roster separately from map people. It rejects
duplicate identities and references to absent people. A previous server
without voice fields keeps the client in silent mode.

## Party tables

`house-party.ts` validates the pulse directory against the generated wire
schema and game catalogue. It reads the generated JSON directly with a JSON
import attribute so Node can load the mapper alongside the web app in Playwright.
The generated fields supply each game's play mode and seat limits.
Each summary exposes only counts, status,
location and the viewer's own permissions. The room mapper requires the
parent and extra slot together and rejects invitation material on side
rooms. Opening and joining use the usual room boundary. Closing returns
no body. See [Party tables](../../docs/PARTY_TABLES.md).

A pulse can carry the requesting guest's current dance step. The mapper
validates the three known steps and a bounded phase. Missing phase data
from older servers maps to an unavailable dance floor. See
[Dance together](../../docs/PARTY_DANCE.md).

## Conversation circles

`changePartyCircle` maps a `CircleCommand` and expected circle ID onto
the generated request. It validates the response with the same mapper as
the private pulse. A missing circle on an older server hides the control.
The active membership, invitation and empty states are distinct. Voice
requests include the expected audience ID. See [Conversation circles](../../docs/PARTY_CIRCLES.md).
