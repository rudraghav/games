# The lounge: a social world around the tables

Status: **prototype** (29 November 2026). One zone, simulated people, presence between tabs of
one browser, and opt-in live faces and proximity voice between those tabs (see "Faces and
voice"). Nothing here is linked from the app, stored, or shipped. Route `/lounge-preview`,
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

## Faces and voice (prototype, 29 November 2026)

The owner's idea: in the lounge a person may allow camera and microphone; their live face then
fills their small avatar circle, and people nearby hear them, louder when closer and silent
beyond earshot. Opt-in, nothing recorded or stored. The prototype adds this between tabs of one
browser with no accounts and no outside service. Code: `world/lounge-media.ts` (browser side),
`world/sim/media.ts` (pure parts), the `VideoCircles` layer in `SalonScene.tsx`.

### How it works

- **Opt-in, separately.** Camera and Microphone are two 44px toggles beside the chat box, off
  by default. The first time each is turned on, a panel says in one sentence what is shared and
  with whom ("People near you see your face in your circle. It goes straight to them; nothing is
  recorded or stored.") before the browser asks. After that, each is one tap. Turning one off
  stops its track (`readyState` "ended"), so the browser's camera light goes out; turning it on
  again asks `getUserMedia` again (no prompt once allowed). While either is on, the bar shows a
  coral "Live" pill and your name tag carries small camera and mic marks; other people's tags,
  the list view and the person panel show the same marks.
- **Refusals.** A denied permission shows "Camera is off" with the reason and a Try again
  button, only after the person tapped; nothing asks again by itself. No WebRTC or capture (or
  an http page) hides both toggles with one dismissible line saying why (`?media=0` forces
  it). No WebGL hides the camera (faces need the map) and keeps the microphone.
- **Your face in your circle.** The camera is asked for 160 × 160 at 15 fps
  (`CAMERA_CONSTRAINTS.circle`). A muted, inline `<video>` feeds a three.js `VideoTexture` on a
  small camera-facing disc drawn over your avatar circle (inside its ivory edge), cover-cropped
  to a square a little above centre, zoomed 14%, and mirrored for you only. With the camera off
  the disc goes and the avatar picture shows.
- **Peer to peer between tabs.** One `RTCPeerConnection` per pair of people while either of
  them is live. Offer, answer and ICE candidates travel as addressed `signal` messages on the
  existing BroadcastChannel presence transport, validated on receipt (`parseSignal`). Perfect
  negotiation (`Negotiator`): whoever has the larger id is polite and gives way when offers
  cross; the other ignores the crossing offer. No STUN or TURN between tabs; `ICE_SERVERS` in
  `sim/media.ts` is the one place to add them.
- **The receiver chooses, like an SFU subscription.** Every 50 ms (`MEDIA_UPDATE_HZ` 20) each
  tab works out whose video it wants (the nearest `VIDEO_LIMIT` = 6 within `VIDEO_RADIUS` = 9
  units, with 1 unit of slack so circles do not flicker) and whose audio (mic on, not muted,
  within `EARSHOT` = 7). It sends `{ subscribe: { video, audio } }` to each person; the sender
  sets `encodings[].active` on that connection's senders, so nothing is sent, and nothing
  decoded, for someone far away. A received video is attached to a `<video>` only while
  wanted; otherwise the element is emptied and the circle shows the avatar.
- **Proximity audio, through `<audio>` elements.** Each remote voice plays through its own
  hidden `<audio>` element (`srcObject` = a stream of that one track), and distance sets the
  element's `volume`: 1 within 2 units, then an S-curve (`1 − smoothstep`) to 0 at 7 units,
  updated every 50 ms. Beyond earshot (or when muted) the element is paused and emptied, and the
  sender is asked to stop sending that audio. **Not through Web Audio's output:** the owner's
  teaching-simulator (a LiveKit 3D classroom) found that Chrome's echo canceller removes sound
  that media elements play from your own microphone, but not sound played out of an
  `AudioContext`; with remote voices on a `GainNode` to `destination`, anyone without
  headphones sends everyone's voices back into the room as echo. The first version of this
  prototype did exactly that and was changed. If the browser refuses to start a voice before a
  tap (autoplay rules), a pill says "Someone near you is talking · Allow audio"; one tap starts
  them all. The mic keeps `echoCancellation`, `noiseSuppression` and `autoGainControl` on.
- **No stereo pan, on purpose.** Panning needs Web Audio's output (`StereoPannerNode`), which
  the echo canceller does not see. Left/right placement is nice with headphones and harmful
  without them, so it is left out. If it is wanted later, it belongs behind a "Headphones on"
  toggle, off by default, that routes voices through Web Audio only while it is on. Web Audio
  may still *analyse* a voice (an `AnalyserNode` not connected to the destination) for a
  speaking ring or level meter; the prototype does not draw one yet.
- **Mute and block.** Mute (per person) silences their audio and bubbles; video stays. Block
  closes the connection at once (`pc.close()`, both elements emptied, audio disconnected), sends
  them `{ bye: true }` so they stop offering, and ignores their signalling; unblocking sends
  `{ bye: false }`. Report is still a stub.
- **Background tabs.** A hidden tab gets no animation frames, so it stopped sending presence
  heartbeats and others dropped it (and its call) after 6 s. A 100 ms timer now ticks the world
  whenever frames stop (list view or hidden tab); the browser slows it to about once a second
  in the background, which keeps the 2 s heartbeat inside the 6 s timeout.
- **Test video guests (measuring only).** `?synthetic=1..6` stands up to six guests named "Test
  video N" around the doorway, each with a looping canvas animation (`captureStream`, 160 × 160
  at 15 fps; `&synthsize=standard` for 640 × 480 at 30) and a quiet tone. By default each goes
  through a pair of peer connections inside the page, so the circle shows a really decoded
  track (`&loopback=0` skips the codec). The list view labels them "Synthetic test video and
  tone (measuring only)". Other measuring switches: `&videoupload=every` (upload the texture on
  every render instead of only on a new video frame), `&camres=standard`, `&videos=N`.

### Measured (29 November 2026)

Production build on port 3227 (`NEXT_PUBLIC_LOUNGE_PREVIEW=1`), headless Chromium via
Playwright with its fake camera and microphone, 49 walkers plus the viewer walking a small
square, 15 s windows after a 6 s settle. "Faces" are test guests standing near the viewer whose
synthetic 160 × 160 / 15 fps video goes through a real encode and decode (a loopback peer
connection in the page), so each one costs what a received camera costs. Main-thread time and
script time come from the CDP Performance domain, divided by frames; renderer and GPU CPU from
`SystemInfo.getProcessInfo` (100% = one core). WebRTC decodes off the main thread, so renderer
CPU is where face cost shows.

**Caveat:** another session was running ffmpeg renders on 6–8 of the M3 Pro's 11 cores the whole
time. Two interleaved rounds ran at a 1-minute load average of 19–34 and a final round at 11–15.
Under the heavy load the desktop was GPU-bound at 21–26 fps *with media on or off*, so its frame
rate there says nothing about faces; script time and renderer CPU moved consistently in all
three rounds. The table is the final (lighter) round; ranges in the text include the others.

| Final round | 0 faces | 2 faces | 6 faces | 4 tabs (3 remote + own camera) |
| --- | --- | --- | --- | --- |
| Desktop 1440×900: median / p5 fps | 60 / 55 | 54 / 43 | 56 / 51 | 55 / 53 |
| Desktop: long tasks in 15 s | 0 | 4 | 0 | 0 |
| Desktop: script ms a frame | 0.46 | 0.58 | 0.69 | 0.60 |
| Desktop: renderer CPU | 18% | 26% | 37% | 48% |
| Phone 390×844 DPR 3, 4× CPU throttle: median / p5 fps | 55 / 53 | 60 / 60 | 60 / 59 | 60 / 57 |
| Phone: long tasks in 15 s | 0 | 0 | 0 | 0 |
| Phone: script ms a frame | 1.38 | 1.79 | 2.30 | 2.15 |
| Phone: renderer CPU | 88% | 96% | 107% | 115% |
| JS heap (used) | 11–18 MB | 13–15 MB | 13–15 MB | 13–16 MB |

- With the media layer present but nothing live, cost is nil: media off vs on with no faces was
  58 / 46 vs 60 / 55 fps on desktop and 52 / 49 vs 55 / 53 on the phone, with the same script
  time (0.44 vs 0.46 ms; 1.32 vs 1.38 ms).
- **Each face costs about 0.04 ms of desktop script time a frame and 0.15 ms on the throttled
  phone** (texture upload and placement), **and about 3% of one core in the renderer**
  (decode). Six faces add about 0.9 ms a frame on the 4×-throttled phone, inside a 16.7 ms
  frame. The adaptive resolution stepped the phone to 1.5× in some runs.
- The 4-tab run is real people (fake cameras in three other tabs, each sending to the measuring
  tab, which also sends its own). The phone drew all four faces; the desktop sample drew three
  of its four at the moment it was read.
- Not measured: a real phone's GPU, Safari or Firefox, a real network (only host candidates
  between tabs), battery, and a real camera's face crop.

**Before and after** (6 faces; phone 390×844 at 4× throttle unless said):

| Change | Before | After |
| --- | --- | --- |
| Camera capture 640 × 480 at 30 fps → 160 × 160 at 15 fps (`CAMERA_CONSTRAINTS.circle`; test guests with `synthsize=standard`) | script 7.4–8.4 ms a frame, renderer 119–129%, fps 39–57 | script 2.0–2.3 ms, renderer 103–107%, fps 53–60 |
| Same on desktop | script 1.7–2.3 ms, renderer 38–53% | script 0.7–0.8 ms, renderer 23–37% |
| Texture upload on every render frame → only when the video has a new frame (`requestVideoFrameCallback`, three's `VideoTexture`; `videoupload=every` for before), heavy-load rounds | script 2.55–2.71 ms | script 1.98–2.06 ms (−22–25%) |
| Decode cost alone: test video drawn straight from the canvas (`loopback=0`) vs through a real encode and decode, heavy-load rounds | renderer 91–93%, script 1.8–1.9 ms | renderer 103%, script 2.0–2.1 ms |
| Receiver-side subscription: faces beyond the nearest N or the radius are not sent at all (`encodings.active = false`), checked by `decodes and draws only the nearest N faces` | (every live person's video would be sent and decoded) | only the chosen ones; others show the avatar |

The capture size is by far the largest saving; a circle never needs more than 160 × 160.

**Verified in the browser spec** (`tests/browser/lounge-preview.spec.ts`, 11 passed on the
production build, desktop 1440 and phone 390): a neighbour tab receives your face and draws it
in your circle; its voice element's `volume` is 1 up close, follows the curve within 0.01 at
about 4–5 units (0.05–0.95), and at 7.5 units the voice is detached (volume null, not playing)
while the face stays; beyond 10.5 units the face goes back to the avatar; back within 2 units
the face returns; Block on one side drops the connection on both, with no feed or face left; camera
off ends the track (`readyState` "ended") while the mic and the Live pill stay; mic off removes
the pill; only the nearest N attach (`?videos=3` with six test guests draws three); the
controls are at least 44 px with no sideways scroll at 390 and 1440; without WebRTC they hide
and say why.

### Verdict on faces and voice

It feels right, and it is cheap enough. A live face inside the small circle reads instantly as
"this person is here and on camera", the "Live" pill and the marks make it obvious who is
sharing, and voices that fade over a few steps make the salon feel like a room rather than a
call: walking up to a table is how you join a conversation, and walking away is how you leave
it. On the 4×-throttled phone, six decoded faces held 59–60 fps with no long tasks, and the cost
of a face is small next to the map itself. Before an MVP:

1. **Move to an SFU (LiveKit Cloud) with TURN**, keeping the receiver-side choice as
   subscriptions; peer to peer was only for the prototype.
2. **Fix the phone-specific gaps:** iOS Safari ignores `volume` on media elements, so distance
   falloff needs another route there; test echo on speakerphone, and battery and heat on a
   mid-range Android with six faces for 20 minutes.
3. **Draw faces in depth order with the circles.** Faces are separate meshes drawn over all the
   avatar circles, so a face can sit on top of someone standing in front of it. Fold faces into
   the people layer's sort (or one texture array) before crowds are real.
4. **Real face crop.** The crop is a fixed square a little above centre; real cameras frame people
   off-centre. A cheap face box (the browser's `FaceDetector` where present, or a tiny model)
   would keep the face in the circle.
5. **Speaking rings** from the relay's active speakers, so you can tell who is talking when
   faces are off; and a push-to-talk option for busy rooms.
6. **Safety first:** Google sign-in for camera and voice, server-side block, host kick and ban
   during play, the 18+ gate on the token server, and the "cameras are for faces" rule, all
   before any stranger's face is shown.

### What a real version needs

Tabs talking peer to peer do not scale: in a zone of 50, everyone sending to everyone nearby
means up to 6 uploads per live person and a connection per pair. A real version sends each
person's camera and mic once to a **selective forwarding unit (SFU)**, which forwards to each
listener only what that listener subscribed to. The prototype's receiver-side choice (nearest
6 faces within 9 units, audio within 7) is exactly an SFU subscription, so the client logic
carries over; only the transport changes.

**SFU options** (official pricing pages, read 29 November 2026; a *participant minute* is one
person connected for one minute):

| | Free | Paid | Video vs audio | Notes |
| --- | --- | --- | --- | --- |
| [LiveKit Cloud](https://livekit.com/pricing) | Build: 5,000 participant min/month, 50 GB downstream, 100 concurrent | Ship $50/month: 150,000 min + 250 GB, then $0.0005/min and $0.12/GB. Scale $500/month: 1.5M min + 3 TB, then $0.0004/min and $0.10/GB | Same minute price; bandwidth billed separately | Open-source server, so it can move to self-hosting later |
| [Daily](https://www.daily.co/pricing/video-sdk/) | 10,000 participant min/month | Video $0.004/min (first paid tier, down to $0.0015 at 50M+); audio-only $0.00099/min (down to $0.00036) | A session that sends any camera track is billed at the video rate | No platform fee; no hard spending cap |
| [Self-hosted LiveKit](https://github.com/livekit/livekit) | Server is Apache 2.0 | The machines and their egress | The same | LiveKit's [benchmark](https://docs.livekit.io/home/self-hosting/benchmark/): one 16-core node (GCP c2-standard-16) carried 150 video publishers + 150 subscribers in one room at 85% CPU. We would run it, monitor it and run TURN ourselves |

A rough hour for one person who is live and receives 6 faces at about 150 kbps plus a few
voices: about 1.1 Mbps, or about 0.5 GB an hour downstream. On LiveKit Ship, after the
included amounts, that is $0.03 of minutes plus about $0.06 of bandwidth an hour; on Daily,
$0.24 an hour at the video rate. Daily's free minutes are double LiveKit's, but at volume
LiveKit is several times cheaper, and it alone can be self-hosted later on the same API.
**Recommendation: LiveKit Cloud for the MVP** (start on Build, Ship from the first real
traffic), with the client behind an interface the way `PresenceChannel` is, so moving to
self-hosted LiveKit stays a server change.

**The plan for the real relay** (patterns from the owner's teaching-simulator, a LiveKit
classroom):

- Join with `new Room({ adaptiveStream: true, dynacast: true })`. `adaptiveStream` lowers what
  a subscriber receives to the size it is drawn at (a circle is small) and pauses video that is
  not visible; `dynacast` stops a publisher encoding layers nobody is subscribed to. Our
  nearest-6-within-9-units choice becomes `setSubscribed` on remote track publications, and
  earshot becomes audio subscriptions.
- Speaking rings from `RoomEvent.ActiveSpeakersChanged` (the server's own voice detection), not
  a level meter per voice.
- Voices still play through LiveKit's `<audio>` attachments (`track.attach()`), with `volume`
  by distance, never Web Audio output, for the echo reason above.
- **Frame governor.** The map's resolution already only steps down within a visit, never back up
  (`sim/quality.ts`: 2 → 1.5 → 1 when two seconds average under 45 fps). The classroom's trigger
  is better and is the planned change: step down when a 2-second window's 95th-percentile frame
  time exceeds 20 ms, which catches the stutter an average hides (decoding several faces makes
  frame times uneven rather than uniformly slow). Never step back up, so the view cannot
  oscillate.

**TURN for real networks.** Between tabs, host candidates connect. On phones and office or
school networks, a large share of people sit behind NAT or firewalls that need a relay. LiveKit
(Cloud or self-hosted) ships TURN with the SFU; for any direct peer-to-peer use, add STUN plus a
TURN service with short-lived credentials issued by our server (for example
[Cloudflare TURN](https://developers.cloudflare.com/realtime/turn/), $0.05 per GB outbound,
free with its own SFU). `ICE_SERVERS` is the one place to put them.

**Safety before anyone's face reaches a stranger:**

- **Google sign-in for camera and voice.** Guests may roam and type; turning on a camera or mic
  requires a Google account, so a ban sticks to a person. The SFU join token is issued by our
  server (FastAPI, Router → Service → Repository) only to a signed-in member of that zone
  instance, and carries what they may publish.
- **Block and report on the server.** Block today is local. Stored per account, a block must
  also stop the SFU forwarding either person's tracks to the other (server-side subscription
  permissions), not just hide them. Report sends the last few bubbles the reporter saw, the
  zone and the time; **no audio or video is captured for a report**, because nothing is
  recorded.
- **Host remove-and-ban on the server.** Today a host can remove someone only in a room's
  lobby (`RoomService.manage(..., "kick")`), not during play, and the removed person can
  rejoin with the same code. The lounge needs: kick during play; a room ban list checked on
  join by code and by invite token; a zone kick that revokes the SFU and Realtime tokens at
  once (LiveKit's server API can remove a participant); and a zone ban checked by the enter
  endpoint.
- **No video in 18+ areas without the server-side confirmation.** Reuse
  `room_members.adult_confirmed_at` (Truth or Dare's 18+ edition): the token server refuses
  camera publish and subscribe in an adult zone until the member has confirmed on the server.
  Nothing on the client decides this.
- **"Cameras are for faces."** One line beside the camera toggle the first time, and the rule
  in the code of conduct: faces only, no nudity, no screens, no one filmed without knowing.
  Hosts and moderators can turn off a person's camera for the zone (server-side publish
  permission), and repeated reports suspend camera rights.
- **No recording, anywhere.** SFU recording and egress stay off in the project settings;
  nothing on our side stores audio, video or transcripts. Say so in the privacy notice.
- **Minors.** If under-18s can use Games, camera and voice need an age gate and probably stay
  off for them entirely; that decision comes before the MVP.

**Battery and data on phones.** Each face received costs decoding and a texture upload every
frame it changes; each second of your own camera costs encoding and upload. At 160 × 160 and
15 fps, six faces in plus your own out is roughly 1–1.3 Mbps, about 0.5 GB an hour: fine on
Wi-Fi, a lot on a capped mobile plan. The MVP should: default to voice only on mobile data
(`navigator.connection.saveData`, or a setting), drop received faces to 3 and 10 fps when the
battery is low or the map is backgrounded, stop all received video while the tab is hidden
(keep audio), and pause your own camera when the app is backgrounded on iOS (Safari does this
itself). Echo: voices already play through `<audio>` elements so Chrome's echo canceller
covers them; Safari on iOS (where `volume` on media elements is read-only, so distance falloff
needs another route, such as subscribing at fixed volume steps or a server-side mix) and
speakerphone use on Android must be checked on real phones.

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
4. **Voice, faces and events.** Opt-in proximity voice and faces in circles, prototyped between
   tabs (see "Faces and voice"); the real version needs an SFU account (LiveKit Cloud), TURN,
   Google sign-in and the server-side safety listed there. Events on the concert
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
  `lounge-world.css`, `lounge-media.ts` (camera, mic, peer connections, subscriptions, Web
  Audio); `sim/` holds the pure parts (layout, navigation, walkers, presence, media,
  declutter, quality, world) and their tests (`lounge-world.test.tsx`, `lounge-media.test.tsx`).
- `apps/web/public/lounge-preview/`: derived textures, made by
  `node scripts/prepare_lounge_preview_art.mjs <path to the masters' output/ folder>` from
  `output/persian-salon-art-20261129/` and `output/persian-salon-gameplay-20261129/` (read
  only; the masters stay in the main checkout).
- `tests/browser/lounge-preview.spec.ts`: walking, a table panel, the list view and its
  fallback, Block, Quick join, two tabs, and faces and voice with Chromium's fake camera and
  mic (a neighbour's face in the circle, gain by distance, video dropped beyond the radius,
  block detaching, camera off ending the track, the controls at 390 and 1440, no WebRTC).
