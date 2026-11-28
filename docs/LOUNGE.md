# The lounge: a social world around the tables

Status: **prototype** (29 November 2026). One zone, simulated people, presence between tabs of
one browser. Nothing here is linked from the app, stored, or shipped. Route `/lounge-preview`,
code in `apps/web/src/features/lounge/world/`.

## Vision

People who want a community, not just a game, arrive in a lounge. Everyone is a small circle
with their avatar (and earned frame) and their name, moving freely around a map of themed
rooms: a Persian card salon on rugs and mattresses, a tarot tent, a quiz hall, a party pit, a
board-game library, a concert stage, forts people build. They walk up to a table to join a
game, chat with whoever is near, and hosts can remove rude people.

Game rules never change. A table in the world is an ordinary room; sitting down opens today's
2D table. "Quick join" stays one click, as on today's home page.

## Decisions

- **Tilted top-down.** The camera looks down at about 55° (orthographic, so nothing shrinks
  with distance). The owner's salon art is painted from directly above, so rugs, cushions,
  diwans, tables and props are flat textured planes on the floor; only people stand up, as
  camera-facing circles. No 3D models are needed.
- **A table is an ordinary room.** Join opens the game's page with Play with friends first
  (today's setup dialog and room code); Play now opens it with bots first (`?mode=bots`). The
  world adds no room logic, and a seated room keeps every server rule (authorization, hidden
  cards, bots, 18+ confirmation).
- **Positions are ephemeral.** Positions and chat travel between browsers and are never
  stored. Who is in a zone comes from presence, not from a table.
- **About 50 people per zone instance.** A busy zone opens a second instance ("Persian salon
  2"); friends are placed together. 50 is what the measurements below show a phone can draw
  and what one Realtime channel can fan out comfortably.
- **Rendering:** three.js 0.187.0 with @react-three/fiber 9.8.2 (pinned in the pnpm catalog).
  drei was not used: nothing in it earned its weight here. Names, bubbles and table labels are
  HTML over the canvas (13–14px, crisp at any zoom); they are decluttered (you, then whoever is
  picked or talking, then the nearest, never overlapping, at most 8–18 by screen size) and
  fade with a 160ms opacity change (none with reduced motion).
- **The list view is a peer, not a fallback only.** The same zone as an accessible list:
  tables with Join and Play now, and everyone present with their options. It is also where the
  page goes when WebGL is missing or the map stays under 20 fps at the lowest resolution.

## What the prototype does

- `/lounge-preview` renders only in development, or in a build made with
  `NEXT_PUBLIC_LOUNGE_PREVIEW=1` (the server page calls `notFound()` otherwise). It is
  client-only and lazy: `LoungePreviewEntry` loads `LoungePreview` with `next/dynamic`
  (`ssr: false`), which loads the three.js scene with `React.lazy` only when the map is shown.
- **The salon:** 36 × 24 units, teak floor, a runner from the east doorway, six tables (rug,
  teak table, tray or dates, a cushion per seat): Uno 6, Texas Hold'em 6, Teen Patti 6, Rummy
  4, Bluff 5, Shithead 4 (all within each game's limits; a unit test checks). Four straight
  diwans and two corner diwans along the walls, brass lamps, and a lit doorway marking where
  the tarot tent, quiz hall and party pit would join.
- **People:** you plus 49 simulated guests (`?crowd=0..63`). Guests are deterministic for a
  seed (fixed 1/30 s steps, mulberry32): they path around furniture with A* on a 0.5-unit grid
  (string-pulled), take free cushions for 10–30 s, idle and wander, and now and then say a
  short line. 18% have picture avatars (the salon illustrations), 35% an earned frame drawn by
  the real `Avatar` component from `@games/ui`, rasterised once into a 1024px atlas.
- **Moving:** arrow keys or WASD (anywhere outside a field or dialog); tap or click the floor
  to walk there around the furniture; tap a table to walk up to it and open its panel; Enter
  on the focused map opens the table you are next to (a "Teen Patti table · 2 of 6 · Open"
  prompt shows when one is near). Walls and furniture block you; you slide along edges. The
  camera follows with damping and stops at the walls; wheel, pinch and the + / − buttons zoom
  within limits. Reduced motion: no camera easing, no tag fades, tap-to-walk arrives at once.
- **Presence:** `PresenceChannel` (`sim/presence.ts`): join, `move` offered every frame and
  throttled to at most 10 Hz (only when moved, 2 s heartbeat when still), `say`, `subscribe`,
  `leave`. `BroadcastPresence` implements it between tabs (channel
  `lounge-preview:persian-salon:1`); remote people are drawn 150 ms in the past, interpolated
  between samples stamped with local receive time, and dropped after 6 s of silence. Messages
  are validated on receipt. `sim/supabase-presence.ts` sketches the Realtime adapter (not
  wired).
- **Chat bubbles:** plain text up to 80 characters, shown above your circle for 5 s, heard
  only within 7 units of where it was said (checked by each receiver), at most six bubbles on
  screen. Simulated guests use the same path.
- **Moderation stubs (local only):** tap someone (or Options in the list) for Mute (hide their
  bubbles), Block (hide them and their bubbles) and Report (a dialog saying nothing is sent
  yet).
- **Quick join:** a dialog holding the home page's own `GameLibrary` (search, occasions,
  featured game, tiles), so it behaves exactly as the home page: one click on a game.
- **Fallbacks:** no WebGL (or `?webgl=0`) opens the list with a note. A slow map first lowers
  its resolution (2× → 1.5× → 1×, `sim/quality.ts`), then falls back to the list if it stays
  under 20 fps for 5 s at 1× (`?fallback=off` keeps the map for measuring and tests;
  `?adapt=off` disables the resolution steps; `?dpr=` caps it).

## Measured (29 November 2026)

Production build (`NEXT_PUBLIC_LOUNGE_PREVIEW=1 next build`, `next start` on port 3227),
headless Chromium 1248 via Playwright on an Apple M3 Pro with ANGLE/Metal, 50 people, the
viewer walking a square the whole time, 20 s windows after a 4 s settle, two runs each.

| | Desktop 1440×900, DPR 2 | Phone 390×844, DPR 3, 4× CPU throttle |
| --- | --- | --- |
| Median fps | 60 | 60 |
| 5th-percentile fps (per second) | 58–60 | 60 |
| Long tasks during the window | 0 | 0 |
| Main-thread time per frame | 1.2–1.9 ms | 3.6–5.4 ms |
| JS heap (used) | 13–16 MB | 14–17 MB |
| Draw calls | 13 | 12–13 |
| First contentful paint | 100–200 ms | 120–250 ms |
| Map with people on screen | 410–810 ms | 0.92–1.24 s |
| Canvas | 2880×1672 | 780×1560 (capped at 2×) |

Harder phone runs: 6× throttle 60 median / 57 p5 (8.6 ms main thread a frame); 64 people at
6× 60 / 60 (6.0 ms). Both targets (≥55 desktop, ≥30 throttled phone) are met with room to
spare on this machine. CPU throttling does not slow the GPU, so a real mid-range phone's GPU is
the open risk; to probe it the same runs were made with SwiftShader (software WebGL on the
throttled CPU) as a stand-in for a weak GPU:

| SwiftShader (weak-GPU stand-in) | Before fixes | DPR 1 only | After fixes |
| --- | --- | --- | --- |
| Phone 390×844, 4× throttle: median / p5 fps | 7.2 / 2.0 | 26.6 / 8.8 | 57 / 25.7 |
| Desktop 1440×900: median / p5 fps | 3.8 / 1.4 | 15.5 / 3.6 | 38 / 18.7 (settled at 1×) |

The fixes, in order of effect: no multisampling at 2× and above (the edges are fine without it;
fill rate is the limit), stepping the resolution down when two seconds average under 45 fps,
and keeping the Canvas's `dpr`, `camera` and `gl` options stable across React re-renders (the
page re-renders twice a second; a fresh `dpr` array reset the lowered resolution and caused
800 ms long tasks resizing the framebuffer). The scene was already instanced (one draw for all
circles, one for shadows, one per furniture texture) and texture-atlased, so those were not
needed; `frameloop="demand"` does not apply while 49 people keep walking.

- **Lazy chunks** (only `/lounge-preview` loads them): three.js + fiber + scene 917 KB raw /
  242 KB gzip; the preview UI 55 KB / 19 KB gzip; its CSS 6.5 KB / 1.6 KB. The route's own
  first load is the shared framework and a small entry (741 KB raw / 226 KB gzip; `/_not-found`
  is 736 / 224).
- **Other routes:** no lounge code in any other route's first-load JavaScript (checked by
  content). Turbopack re-split the shared chunks once the new route existed: every route's
  first-load total moved by +0.2 to +0.4 KB raw (+0.02%) with one or two more files; for
  example `/` 1,363.3 → 1,363.6 KB raw, `/games/[gameId]` 1,398.1 → 1,398.3 KB.
- **Textures:** seven WebP files, 646 KB on disk (rug 1024² 174 KB, corner diwan 137 KB, props
  atlas 1024×512 162 KB, straight diwan 94 KB, portraits 37 KB, floor 16 KB, runner 11 KB).
  On the GPU, about 22 MB with mipmaps (rug 5.6, avatar atlas 5.6, corner diwan 3.3, props 2.8,
  straight diwan 1.75, floor 1.4, runner 1.4, small canvases 0.15), plus the framebuffer.
- **Two tabs** see each other within one heartbeat, follow each other's walk smoothly, and a
  bubble said at the doorway reaches the other tab while one said 10 units away does not
  (`tests/browser/lounge-preview.spec.ts`).

Not measured: a real phone, Safari/WebKit, Firefox, a Supabase Realtime channel, memory over a
long session, battery.

## Verdict on the approach

Tilted top-down with the salon art holds up. The painted rugs, cushions and diwans read
clearly as a room from above, the standing circles separate people from furniture, and the
whole zone is 12–13 draw calls, so frame time is dominated by fill rate, not by people. Before
an MVP:

1. **Bundle:** fiber pulls in the whole three.js namespace (242 KB gzip). The scene uses about
   ten three classes; a plain three renderer with named imports (or fiber with a trimmed
   catalogue) should roughly halve it. Decide before the MVP; it is a contained rewrite of one
   file.
2. **GPU memory:** move the rug, diwans and props to KTX2/Basis (about 4–6× less GPU memory)
   and keep the avatar atlas at 1024px with a cell per present person only.
3. **Crowding:** at 50 people, tags still sit over other people's circles near busy tables.
   Group people at a table into one label ("Kofi, Nia and 3 more") and show names on hover or
   tap there.
4. **Art direction:** the salon needs walls and a doorway painted in the same style; the
   generated doorway glow and the plain dark wall edge are placeholders. The teak floor master
   was lifted 1.55× for contrast.
5. **Seats:** walking onto a cushion should mean "join this table" only after a confirm, and
   the seat count must come from the room's real members, not walkers.

## Phased plan

1. **Prototype (this).** One zone, simulated crowd, BroadcastChannel presence, measured.
2. **MVP.** Zones (salon, tarot tent, quiz hall, party pit, library) linked by doorways;
   presence on Supabase Realtime (private channel per zone instance, ~50 a shard; see
   `sim/supabase-presence.ts`); tables bound to real rooms (seat counts from the room, Join
   into its lobby); bubbles through a server endpoint with rate and length limits; mute,
   block and report persisted per account; host kick + ban (zone and room). The list view
   stays a first-class way in.
3. **Social with friends** (overlaps batch 5): see where friends are, follow them, invite to a
   table, "same instance as my friends".
4. **Voice and events.** Opt-in push-to-talk by proximity (needs a voice service account and
   stronger moderation: recording-free reports, quick mute, age gates). Events on the concert
   stage need licensed or royalty-free music, or rights-respecting embeds.
5. **Community halls and persistent forts.** Spaces people host and decorate; persistent
   layout data owned by a person or group, with moderators.

## Moderation model

- **Guests** may roam and type bubbles; rate-limited, short, plain text.
- **A Google account** is required for voice, hosting a public space or table, and building a
  fort, so bans stick to a person rather than a browser.
- **18+ areas** reuse the server-side confirmation from Truth or Dare's 18+ edition
  (`room_members.adult_confirmed_at`): nothing adult reaches a member who has not confirmed.
- **Mute and block** act at once on the viewer's side and are stored per account in the MVP;
  a block also hides you from them and stops their bubbles reaching you server-side.
- **Report** attaches the last few messages the reporter saw (a short retention buffer, not
  a chat log).
- **What the server needs (none exists yet):** today a host can only remove someone in the
  lobby (`RoomService.manage(..., "kick")`), it does nothing during play, and the removed
  person can rejoin with the same code. The lounge needs a room ban list checked on join (by
  code and invite token) and kick during play; a zone kick (revoke the channel token, refuse
  re-entry for a while) and a zone ban checked by the enter endpoint and by Realtime RLS.

## Open questions

- Does the owner want the camera to rotate (it is fixed today; flat art only works from one
  side), or are rooms drawn so north is always up?
- How do a table's seats map to rooms with more seats than cushions (20-seat Quiz night)?
  One long table, or a hall layout?
- Should guests appear in zones at all before they have played once?
- What does a phone show when you sit down: the 2D table full screen with the world paused
  behind it, or a split?
- Realtime quota and cost at the expected concurrency; 10 Hz may need to drop to 5 Hz.
- Are chat bubbles enough, or does each zone need a scrolling text chat for people who missed
  a bubble (and for screen readers)?

## Files

- `apps/web/src/app/lounge-preview/page.tsx`: the gated route.
- `apps/web/src/features/lounge/world/`: `LoungePreviewEntry` (lazy entry), `LoungePreview`
  (chrome, panels, list view, chat, keyboard), `SalonScene` (three.js scene, people layer,
  pointer input, overlay placement), `avatar-atlas.tsx`, `overlay.tsx`, `zoom.ts`,
  `lounge-world.css`; `sim/` holds the pure parts (layout, navigation, walkers, presence,
  declutter, quality, world) and their tests (`lounge-world.test.tsx`).
- `apps/web/public/lounge-preview/`: derived textures, made by
  `node scripts/prepare_lounge_preview_art.mjs <path to the masters' output/ folder>` from
  `output/persian-salon-art-20261129/` and `output/persian-salon-gameplay-20261129/` (read
  only; the masters stay in the main checkout).
- `tests/browser/lounge-preview.spec.ts`: walking, a table panel, the list view and its
  fallback, Block, Quick join, and two tabs.
