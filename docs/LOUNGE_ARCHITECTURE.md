# Lounge architecture (MVP)

The public release opened five destinations on 21 December 2026. The
[responsiveness changes](evidence/lounge-motion/README.md) in this checkout
are local. Earlier prototype measurements and voice constraints are in
`docs/LOUNGE.md`. See `PRIVATE_PARTIES.md` for the separate invited-room path.

## Outcome

People who want a community can walk around a shared lounge on phone or desktop,
seeing each other live as avatar circles. They can join real game tables from the world,
or in one click from a list. They can talk by text, then by voice. Rude people can be
muted, blocked, reported, removed and banned. Game rules and room secrecy do not change:
a table in the lounge is an ordinary room.

## Decisions

1. **Look.** Tilted top-down camera with the owner's painted salon art as flat planes, and
   people as avatar circles. The prototype measured 60 fps on desktop and on a phone with
   its processor slowed to a quarter speed. Full 3D character models are out of scope for
   the MVP.
2. **Rooms stay private by default.** A host chooses to list a room in the lounge, and only
   listed rooms appear there. Joining a listed table uses the normal join flow and seat
   limits. Unlisted rooms never appear, are never counted and never hint they exist.
3. **The server owns who may be where.** `POST /v1/lounge/zones/{zone}/enter` checks the
   account, bans and capacity. It assigns a zone instance of at most 50 people and returns
   a short-lived ticket. The ticket is a row the Realtime private-channel policy checks,
   which reuses the room channel pattern. Kicks and bans delete tickets. Tickets expire
   within minutes and are renewed while the person stays, so a ban takes effect even for a
   client that ignores it.
4. **Public movement.** Each client suppresses solo sends, coalesces changes
   and sends at most five times a second. Hosted pacing uses the number of
   connections, counting multiple tabs, with a 70-event/s movement target
   for one instance and a two-second maximum correction interval. Stops,
   join refreshes, seating, drinks, and very large groups can exceed that
   target. The server never stores these public positions. A validated
   velocity is optional. Clients stop visual prediction at obstacles or
   1.5 seconds, then blend corrections from the current displayed point.
   The sender field is a client claim even on a private channel. A server
   roster gates visibility. Only accepted positions affect earshot. Neither
   a visual prediction nor a position message grants voice or game access.
5. **Presence lists who is here** (id, display name, avatar and frame, flags). It also
   comes from the authenticated channel.
6. **Moderation is server-side and durable.** Blocks, reports, zone and room removals, and
   bans live in tables, with a reviewed migration and RLS. A block also hides that person
   locally at once. A room host can remove and ban someone at any time. If a match is in
   progress, the removed person's seat becomes a bot or forfeits per the game's existing
   leave rule; the room service decides, never the client. Today a host can only remove
   someone in the lobby, and that person can rejoin with the same code. Bans close that gap.
7. **Accounts.** Guests may walk around and type. Voice, video, listing a room and
   reporting need a Google-linked account, so a ban can't be dodged with a fresh guest.
8. **Media (phase 2).** Voice, and later face video in the circle, go behind a
   `MediaTransport` interface. The relay service (LiveKit Cloud, Daily or self-hosted
   LiveKit) is chosen from the face-and-voice prototype's measurements and price
   comparison. It needs an owner-created account. Nothing is ever recorded.
9. **Rollout.** A server-side feature flag (owner, allow-list, then everyone) gates the
   lounge. The lounge code loads only on its own route, and the rest of the app keeps its
   bundle size.

## Engineering rules for this work

- **Contracts:** Router → Service → Repository. Wire types are generated from OpenAPI.
  Strict zod parsers sit at the client boundary.
- **Pure logic:** movement, collision, interpolation, nearest-N, earshot and tag
  decluttering live in pure, unit-tested modules with no rendering inside them.
- **Transport seam:** a `PresenceChannel` interface. Supabase Realtime is the hosted
  implementation. An in-memory or BroadcastChannel fake serves local runs and tests, since
  local development has no Realtime.
- **Tests:**
  - Backend: tickets, capacity, bans, kicks, listing, blocks, reports and RLS.
  - Multiplayer: removal and ban across a live match.
  - Web: unit tests for the pure modules.
  - Browser: two contexts moving, joining and blocking each other.
  - A hosted check on preview or production for Realtime authorization and expiry.
- **Performance budgets checked by tests:**
  - lounge chunk at most 260 KB gzip;
  - no growth for other routes;
  - median 55 fps or better on desktop and 30 fps on a throttled phone, with 50 people;
  - textures at most 1 MB delivered.
- **Accessibility:** a list view with the same actions as the map (join, mute, block,
  report), keyboard movement and visible focus.
- **Privacy:** no positions or media stored. Reports keep the reporter, target, reason and
  the last 20 nearby text messages only, and are readable by the owner only.
- **Observability:** counts of enters, refusals, kicks, bans and reports go into existing
  logs with no message text. A Supabase concurrent-connection budget is checked before
  each rollout step.

## Borrowed from teaching-simulator (read 29 November 2026)

The owner's private `raghav-shikha/teaching-simulator` (a 3D classroom with LiveKit audio)
has proven patterns. Adopt these:

- **Audio through media elements.** Remote voices play through `<audio>` elements, and
  distance sets `element.volume`. Chrome's echo cancellation removes media-element output
  from the user's microphone but not Web Audio output, so Web Audio only analyses streams
  (speaking rings, meters) and never plays them by default. Choosing **Use stereo with headphones**
  for a single private floor voice join enables a Web Audio path when available.
- **A scene descriptor.** A pure function turns the zone's public state (people, listed
  tables, layout) into a `SceneSpec`, and the renderer reads only that spec. The descriptor
  is unit-tested without WebGL.
- **Presentation-only HUD parts.** Values and callbacks in, no network or media inside:
  - a name tag as pill, stem and bubble, with actions;
  - a mic control with its state in words and a "connect audio" step;
  - a voice row with name, state and level meter;
  - an edge chip for someone nearby who is off screen, on the side they are on;
  - tools that fade while you move and wake on any pointer or key.
- **Frame governor.** Sharpness starts at the screen's pixel ratio (at most 2). It steps
  down by 0.5 when a 2-second window's 95th-percentile frame time exceeds 20 ms, and never
  steps back up within a session, so the view can't oscillate.
- **Walking.** A coarse grid with furniture blocked out, and A* paths simplified to a few
  waypoints for tap-to-walk. Exponential damping for the camera and turns. Pure geometry,
  unit-tested.
- **Assets** are fetched once into an in-memory map shared by prefetch and loader, which
  avoids duplicate-request cache failures.
- **A painted fallback** when 3D fails, besides the list view.
- **LiveKit, phase 3:**
  - The server mints each token with identity taken from the authenticated user, one
    LiveKit room per zone instance, and a short TTL renewed with the zone ticket.
  - The publish grant goes only to Google-linked, 18+-confirmed, unbanned people.
  - Kicks and bans also remove the participant through LiveKit's server API.
  - The client uses `new Room({ adaptiveStream: true, dynacast: true })` and
    `RoomEvent.ActiveSpeakersChanged`.
  - A refused autoplay shows an explicit "Allow audio" step.
  - A short microphone test runs before joining voice.
- **Minors.** India's DPDP Act 2023 requires verifiable parental consent for under-18s'
  personal data, so camera and voice are for 18+-confirmed adults only.
- **Later option, not in the MVP:** that project's GLB avatars with face blend shapes and
  visemes give lip-synced 3D faces. Moving from circles to such figures would reuse the
  same descriptor and HUD.

## Phases

1. **Server foundations:** zones, instances, tickets, the listing flag, a directory of
   listed rooms with live seat counts, blocks, reports, room remove-and-ban, Realtime
   policies, and the feature flag.
2. **Web MVP:** the prototype's scene moved onto the presence seam and the hosted channel,
   with real people, listed tables, Join and Quick join, bubbles, mute/block/report, host
   tools and the list view.
3. **Voice, then face video:** after the relay choice.
4. **More zones:** tarot tent, quiz hall, party pit and stage; events; friends (overlaps
   batch 5).

## Owner decisions (29 November 2026)

- **Voice and video:** start on LiveKit Cloud's free tier, behind the `MediaTransport`
  seam. The owner creates the account when voice is ready to try. Move to a paid plan only
  if people use it.
- **Crowd size:** friends and early testers first, a few dozen at a time. The current
  Supabase plan is kept, and connection usage is watched before each rollout step. The
  plan (Free or Pro) still needs reading from the dashboard before opening to everyone.
- **Zone moderators:** the owner only for now. Hosts always moderate their own tables, and
  reports reach the owner.

## Phase 2 design decisions (29 November 2026)

- **Filling zone copies:** fill the fullest open copy first, up to a soft cap of 40, and
  open a new copy only when every copy is at the soft cap. The hard cap stays at 50. A
  zone then feels lively instead of spreading people thinly.
- **Verified senders:** Supabase Realtime doesn't stamp a verified sender on broadcasts,
  and presence keys are chosen by the client.
  - Chat bubbles, and anything a block or report relies on, go through the server
    (`POST /v1/lounge/zones/{zone}/say`). The server checks the ticket and block lists,
    rate-limits, and broadcasts with the verified sender id.
  - Positions stay client-sent (at most 5 Hz, only when moving): they are low-harm, clamped and rate-limited.
    Receivers bind them to presence entries the server confirms through the zone's
    people list.
  - Voice and video identity comes from LiveKit tokens minted by the server.
- **Room bans:** add a host list of a room's bans, with unban (`GET` and `DELETE
  /v1/rooms/{id}/bans`). Bans still end when the room closes.

## Hosted checks

Local Postgres has no Supabase `auth` or `realtime` schema, so the lounge channel
policies are installed only on Supabase. `tests/test_lounge_realtime_policy.py`
proves the ticket check locally with a stand-in `auth.uid()` and skips the
policy test. Before the lounge is opened on preview, then production:

1. `scripts/cloud_preview.py migrate` passes (upgrade, schema check, RLS and no
   grants on the four lounge tables), and `pg_policies` lists
   `games_lounge_receivers` and `games_lounge_senders` on `realtime.messages`
   next to the unchanged room policies.
2. Two signed-in sessions, A with a ticket from `POST /v1/lounge/zones/salon/enter`
   and B without one: A joins `lounge:salon:{instance}` with `private: true` and
   sends a broadcast and presence that a second ticket holder receives; B's join
   to the same topic is refused; A's join to another instance's topic is refused.
3. Expiry: with a ticket left to lapse (no renew), a fresh join after
   `expires_at` is refused.
4. Kick: the owner kicks A; other members receive `member_removed`; record how
   long A's existing socket can still send (until its next join or access-token
   refresh) and A's next join is refused. Repeat for a ban.
5. A room channel (`room:{id}`) still works for a member and refuses an outsider.
6. Logs show `games.lounge.*` counts with no names, ids or text.

Phase 2 adds migration `d7a41c9e5b20` (the chat buffer and each holder's inbox topic) and
the web flow. On preview, with `LOUNGE_ACCESS=allow-list` naming two test accounts (A and B,
both Google-linked, on two devices or browser profiles) and `LOUNGE_OWNER_ID` set to A:

7. Migration: `scripts/cloud_preview.py migrate` reaches `d7a41c9e5b20`; `lounge_messages`
   has RLS and no grants; `pg_get_functiondef('games.lounge_ticket_holder(text)')` contains
   `':to:'`; the two lounge policies are unchanged.
8. Inbox: A's join to `lounge:salon:{n}:to:{A}` succeeds; A's join to `…:to:{B}` and an
   outsider's join to A's inbox are refused.
9. The not-open page: a third account outside the allow-list sees "The lounge isn’t open
   yet" at `/lounge`, and no Lounge item in the home page's More menu or the room toolbar.
10. Presence: A and B open `/lounge` (the Realtime transport is chosen automatically where
    Supabase is configured). Each sees the other within two seconds; walking on one shows
    smooth movement on the other (adaptive rate with interpolation); the browser's network panel
    shows `pos` broadcasts at most five a second while walking and none while still (one
    more when someone joins). Closing B's tab removes B from A's view within six seconds.
11. Seats: B taps a cushion; A sees B seated (the presence flag) facing the table. Both tap
    the same free cushion at once: one keeps it, the other slides to the next cushion.
12. Chat: B says something near A; A sees the bubble with B's name. B walks more than seven
    units away and says something; A shows nothing. A blocks B: B disappears from A's view
    and A from B's within one people refresh (30 seconds at most, at once for A), and B's
    next bubble is not delivered to A (A's inbox receives nothing; check the network panel).
    A unblocks B afterwards.
13. Listing and joining: A lists a room from its Options; on B the table by the doorway
    shows "Uno · 1 of 4" within 15 seconds; B sits (no join happens), then taps "Join this
    table" and joins through the normal dialog; A's seat count shows 2 within 15 seconds.
14. Reports: B reports A from the person panel; `GET /v1/lounge/reports` as the owner
    shows it with the last bubbles from B's instance as context.
15. Moderation: A (the owner) removes B from the salon: B sees "A moderator removed you from
    the salon" (via `member_removed` then a refused renewal). A bans B for an hour: B is
    refused on reload with the ban message. A lifts the ban (`DELETE …/bans/{B}`) and B can
    enter. Record how long B's open socket kept receiving after the kick (until its next
    join or token refresh).
16. Renew and reconnect: leave A's tab open ten minutes (renewals every 120 s keep it);
    turn the network off for 30 seconds and back on: A shows "Reconnecting…" and returns
    to the same copy without a reload.
17. Logs: `games.lounge.*` counts and reasons only, no names, ids or bubble text; no 5xx.
18. Connection budget: read the Supabase plan's concurrent-connection and message limits
    and note them in `progress.txt` before each rollout step (owner, allow-list, everyone).
