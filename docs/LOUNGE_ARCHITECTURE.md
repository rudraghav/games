# Lounge architecture (MVP)

Status: accepted for the MVP on 29 November 2026. The prototype, its measurements and the
product vision are in `docs/LOUNGE.md` on branch `worktree-agent-a6224878331387ef2`. That
document joins main when the web MVP lands.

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
4. **Positions are client-reported, ephemeral and bounded.** A Realtime broadcast carries
   positions at most 10 times a second per person, and receivers interpolate between them.
   Positions are never stored. Receivers clamp positions to the zone and ignore impossible
   jumps. A spoofed position can't win anything, because nothing in the game depends on it.
   Identity comes from the authenticated channel, never from the payload.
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
