# The lounge as a party: plan

Status: **proposal, 30 November 2026.** Nothing here is built. The owner asked for the plan
before any building starts. Each phase below ends in something people can use, and each
needs the owner's go-ahead before it starts.

**Update, 1 December 2026:** phases 1–2 are built and on a protected preview (see "Build
record" below). Phases 3–5 are reshaped by [LOUNGE_HOUSE_PARTY.md](LOUNGE_HOUSE_PARTY.md), the
house-party experience plan (looks, things to do when nobody plays, and a fun game flow).

## What we want

The lounge should feel like a party, not a lobby. You walk in and see people. You drift to a
group, overhear them, join in, meet someone new, sit down at a table, play a game with them
without leaving the room, stand up, and wander off to the next group.

The loop we are building:

1. **Arrive** → see where people and friends are.
2. **Mingle** → stand with a group, read or hear them, talk.
3. **Play** → sit at a table, start or join a game, play it right there.
4. **Return** → stand up and you are back in the room, where you were.

## How it works today (the starting point)

- **One room** (the Persian salon), 6 tables with 31 cushions (4, 4, 5, 6, 6, 6), sofa spots
  and 4 standing spots.
- **Tables have no game of their own.** Rooms that hosts list fill the tables in order,
  newest first, starting by the doorway. A table without a room is furniture.
- **A cushion is not a game seat.** Sitting shows **Join this table**; joining is a separate
  step.
- **No starting a game at a table.** A host makes a room on a game page and switches on
  "List this room in the lounge". **Quick join** opens the normal game list, and a room made
  there is not listed.
- **Joining leaves the lounge.** The room page replaces the 3D room; you vanish for everyone
  else. **Open the lounge** brings you back by the door, not to your table.
- **Talking** is short chat bubbles, seen within 7 world units. No groups, no voice.

## Rules every phase keeps

- **The server owns game outcomes.** Nobody watching a table ever receives hidden cards,
  deck order or another player's private view.
- **Guests** may walk around, sit, chat and play. **A Google account** is needed to start a
  listed table, report someone, use voice, or host anything public (bans then stick to a
  person, not a browser).
- **18+ content** stays behind the existing server-side confirmation.
- **Phone first.** Every action works with a thumb on a 390-pixel-wide screen; the list view
  stays a full way in for people who don't want 3D.
- **Within the free tiers** until the owner decides otherwise: Supabase Realtime (Free: 200
  connected at once, 2,000,000 messages a month, each message counted once per sender and once
  per receiver), LiveKit Cloud's free tier for voice.
- **Budgets hold:** the lounge's own code stays out of other pages; lounge textures under
  1,024 KB (649 KB today); a phone keeps 30+ frames a second.

## Phase 1 — Tables you start games at

**Outcome.** Walk up to an empty table, start a game there, and friends who sit down can join
it in one tap. Tables feel like places, not slots.

**What changes**

- **A table belongs to its room.** The server records which table a listed room holds (zone,
  table id). A room started at a table keeps that table until the room closes or has had
  nobody in it for 10 minutes; then the table is free again. Rooms listed the old way still
  take the next free table.
- **"Start a game here"** appears at an empty table (Google-linked players). It opens a short
  game picker showing only games that fit the table's cushions (a 4-cushion table offers
  2–4-player games). Choosing one creates the room, lists it at this table and seats you.
- **Sitting means joining, at a table with a game.** Taking a free cushion at a listed table
  asks once: "Join Ravi's Uno?" with **Join** and **Just sit**. Bots are offered only when
  the host chooses them.
- **Table character.** Each table gets a look and a default kind: a card table (green felt),
  a board-game table, a party corner. The picker puts that kind first; any fitting game is
  still allowed.
- **A table shows its state:** open (free cushions), playing (cards on the cloth, seated
  players facing in), finished (results card for a few seconds).

**Done when**

- From an empty table, a Google-linked player starts Uno in at most 3 taps, and the table
  shows "Uno · 1 of 4" for everyone within 2 seconds.
- A second player sits and joins in at most 2 taps.
- A table whose room closed or emptied for 10 minutes is free again (server test).
- Two people starting games at the same table at once: one wins, the other is told and
  offered the nearest free table (server test and a two-browser test).
- Guests see "Sign in to start a game here", not a dead button.

**Work:** server (table claims, start endpoint, expiry), web (chip, picker, join prompt,
table looks), tests. Art: table cloths and props per kind (Codex).

## Phase 2 — Play at the table, without leaving

**Outcome.** The game opens on top of the lounge. You are still in the room, still seated, and
people walking by see your table playing. Standing up closes the game and you are back on
your feet at the table.

**What changes**

- **The game as a sheet over the room.** The existing room screen (lobby, table, chat) opens
  in a large panel: on desktop about two-thirds of the screen with the room visible beside
  it; on a phone a full-screen sheet with a handle to peek at the room. The lounge stays
  connected underneath (ticket renewals, presence, your seat).
- **Your table in the world** shows players seated, facing in, with a "playing" glow, and the
  game name and round.
- **Watching.** People standing near a playing table can tap **Watch**. They see the same
  public view as today's big screen (no hidden cards, no controls), in the same sheet. The
  server allows the public view to anyone in that zone instance near that table, and never
  more.
- **Leaving and coming back.** **Stand up** (or closing the sheet) asks whether you are
  leaving the game or just stepping away (the game holds your seat for a short time, as it
  does on a lost connection). From a room page outside the lounge, **Open the lounge** now
  returns you to your table, not the door.
- **Performance.** While the sheet covers the room, the 3D room draws at a low rate and stops
  animating what nobody can see.

**Done when**

- Join → play a full Uno round → stand up, without a page change; your position and seat
  stay the same throughout (two-browser test).
- Someone watching sees every public move within 1 second and never a hidden card (server
  test on the public projection, browser test for the watcher).
- On a 390-pixel phone the sheet fits with no sideways scroll; the 3D room behind keeps 30+
  frames a second when visible.
- A player who closes the tab mid-game is handled exactly as today (seat held, then bot or
  forfeit by the game's rules).

**Work:** web (sheet, routing, low-power mode, return-to-table), server (public view for
nearby watchers, holding a seat while stepping away), tests. Codex: real-phone checks.

## Phase 3 — Groups and overhearing

**Outcome.** People standing together form a group. You can read your group easily, catch
bits of nearby groups, and join one with one tap. Strangers have an easy way in.

**What changes**

- **Circles.** 2–8 people standing within about 2.5 units of each other, mostly facing in,
  become a circle. It is worked out on each device from positions (no extra messages) and
  drawn as a soft ring on the floor.
- **Your circle's chat.** Bubbles from your circle show in full; a small scrollable chat holds
  the circle's recent lines (also for screen readers and anyone who missed one).
- **Overhearing.** Bubbles from other circles within 7 units show faded and cut to their
  first few words (always the real words, never a summary). Further away, only a "talking"
  shimmer shows that a group is chatting.
- **Join this group.** Near a circle, a chip walks you into the gap facing in. A circle can be
  marked **Open to new people** (a small open-door mark) by anyone in it; closed circles
  still show, but the chip says "Say hi" instead of "Join".
- **Meeting new people.** Standing spots get a light prompt card ("What's the last game you
  lost badly?") that anyone there can flip. New arrivals get a quiet "3 open groups" hint.
- **Moderation** carries over: mute and block still hide people and their words; reports
  attach the circle's last lines.

**Done when**

- Four test people standing together form one circle on all four screens within 1 second;
  a fifth walking in joins it.
- A bubble in circle A shows in full to A and faded to circle B 5 units away, and not at
  all 9 units away.
- No new Realtime messages per second compared with today (circles come from positions).

**Work:** web (circle detection, rings, chat lane, chips, prompts), small server change for
prompts, tests. Art: prompt cards, floor rings (Codex).

## Phase 4 — Voice by distance

**Outcome.** Opt-in voice: your circle at full volume, the next circle as a murmur, nothing
further away. This is what makes "hear a group and join them" real.

**What changes** (designed already in `docs/LOUNGE.md`, "Voice and video: the LiveKit phase")

- LiveKit Cloud (free tier to start; the owner creates the account and keeps the keys).
- The server mints short tokens: Google-linked, 18+-confirmed, not banned. Kicks and bans
  also remove you from voice; blocks stop audio both ways.
- Push-to-talk by default, a microphone test before the first use, an explicit "Allow audio"
  step when the browser blocks sound.
- Volume by circle and distance; on iPhone Safari (which ignores volume on media elements)
  fixed steps: full, murmur, off.
- Faces in circles (camera) only after voice works well, and only by choice.

**Done when**

- Two people in one circle hear each other; a third 5 units away hears a murmur; a fourth
  12 units away hears nothing (two-machine test, Codex on a real phone).
- A banned or blocked person cannot be heard by, or hear, the people concerned.
- Monthly use stays inside the free tier at the expected number of people (measured).

**Work:** server (tokens, removal), web (client, controls), owner (account), tests.

## Phase 5 — A bigger party

**Outcome.** Several connected spaces with their own mood, things to do between games, and
friends you can find.

**Ideas, to be picked with the owner**

- **More rooms joined by doorways:** a courtyard (fountain, standing groups, fairy lights), a
  games hall (more tables, a long table for big games such as Quiz night), a rooftop (music,
  dancing spot). Each room is its own zone with its own people limit; doorways move you
  between them.
- **Music:** royalty-free or licensed tracks only, on in one room, off by default elsewhere.
- **Reactions and emotes:** wave, clap, laugh, cheer, a short bounce; free, local, no voice
  needed.
- **Avatars:** choose a style and colours for your circle; a few unlockable frames from
  Rewards.
- **Friends:** see which room a friend is in, walk to them, invite them to your table (ties in
  with the friends work in batch 5).
- **Events:** a host can run a quiz on the stage for everyone in the room.

**Done when** each idea has its own small plan and checks; this phase is a menu, not one
build.

## Art and 3D assets

The lounge uses flat, painted art in a fixed three-quarter view (the camera does not turn).
New art must be original, match that style and stay within the texture budget.

| Asset | Phase | Who |
| --- | --- | --- |
| Table cloths and props for card, board and party tables; "playing" glow | 1 | Codex makes, Claude fits |
| Results card on a table | 1 | Codex |
| Sheet frame for a game over the room (phone and desktop) | 2 | Claude, Codex reviews |
| Floor rings for circles, open-to-new-people mark, prompt cards | 3 | Codex |
| Microphone, speaking and volume marks | 4 | Codex |
| Courtyard, games hall, rooftop rooms; doorways; avatar styles; emote animations | 5 | Codex makes, Claude fits |

If the owner wants the camera to turn, the flat art no longer works and the rooms need real 3D
models. That is a large change and a separate decision (see below).

## How Claude and Codex share the work

- **One plan file per phase** (like `docs/evidence/joint-qa-2026-11-30/README.md`): goal, the
  checks, who does what, a shared log, findings.
- **Claude** writes all code: server, web, tests, migrations, budgets, releases.
- **Codex** owns art and real-world testing: makes asset files in a folder Claude does not
  edit (`design/lounge-assets/<phase>/`), reviews feel and looks, tests with real accounts in
  real browsers and on phones, and does anything in a dashboard (LiveKit, Supabase) alongside
  the owner. Codex records findings; Claude fixes them; Codex rechecks.
- **Never two writers on one file.** Assets move into the app only through Claude.
- **The owner approves** each phase start, each production release, account creation and
  spending.

## Decisions for the owner

| Question | Recommendation |
| --- | --- |
| On a phone, does a game take the whole screen or share it with the room? | Whole screen, with a handle to peek at the room. |
| Can anyone in the room watch any table? | Yes for the public view; a host can switch watching off for their table. |
| Who may start a game at a table? | Google-linked players; guests may join. |
| When does voice start? | After phase 3, once circles feel right. You create the LiveKit account then. |
| Should the camera turn? | Not now. It would mean redrawing every room as real 3D. |
| How many people per room before a second copy of it opens? | 50, as today. |

## Risks and costs

- **Realtime messages.** Walking people send up to 5 positions a second, and every receiver
  counts again. A busy room of 30 walking people for an hour could use a large share of the
  2,000,000 monthly messages. Measure in phase 1; drop to 3 a second or move positions to a
  cheaper channel if needed.
- **Phones.** A game sheet over a live 3D room is heavy. Phase 2 lowers the room's frame rate
  while covered; check on a mid-range Android and an iPhone.
- **Moderation load.** Groups and voice bring more reports. The owner is the only moderator;
  more moderators will need a small role change in one function (`is_lounge_moderator`).
- **Safety for younger players.** Voice and faces stay behind Google and 18+; text stays
  short and filtered by the same rules as today.

## Suggested order and size

| Phase | Rough size | Can be released alone |
| --- | --- | --- |
| 1 Tables you start games at | 3–4 working sessions | Yes |
| 2 Play at the table | 4–6 sessions | Yes |
| 3 Groups and overhearing | 3–4 sessions | Yes |
| 4 Voice | 4–6 sessions plus the owner's account | Yes |
| 5 Bigger party | a menu; pick items | Each item |

Phases 1 and 2 together make the core loop (walk up, start or join, play at the table,
stand up, mingle) and are the recommended first build.

## Build record: phases 1 and 2 (started 30 November 2026)

### The owner's decisions

- **Switching must be easy on phone and desktop**, with the social view always one tap away
  (a picture-in-picture or map). → The **lounge dock**, below.
- **Watching** is allowed at tables whose host allows it. → Each listed room has a host
  switch, **Allow watching**, on by default; the server refuses watching when it is off.
- **Voice:** a free LiveKit account; Codex may create it in the owner's Chrome and the owner
  signs in where needed. Not part of phases 1–2.
- **Camera:** Claude decides. → **It stays fixed.** The rooms are painted flat art seen from
  one side; turning the camera would mean rebuilding every room as real 3D for little social
  gain. The minimap and the dock give the overview instead.

### How switching works: the lounge dock

Playing a game keeps its own page (the room screen is large and already tested on every
game); what changes is that **the lounge no longer ends when you leave its page.**

- The lounge connection (ticket, presence, your seat, the people list) moves into a small
  provider at the top of the app. It loads only after you have entered the lounge in this tab,
  so other pages pay nothing until then.
- **In a game** you stay seated at your table for everyone else. A **mini map** floats in a
  corner: the room around your table, people as dots, who is talking. Tap it to go back to
  the lounge; drag it to move it; it can shrink to a small round button. On desktop it is a
  larger card.
- **Back in the lounge** you return to the same spot (no walk from the door), and a **Your
  game** pill takes you back to the table's room in one tap.
- **Watching** opens the table's public view (the same view as the big screen: no hidden
  cards, no controls) on its own page, with the same mini map.
- Leaving the lounge for good (**Leave the lounge**, or closing the tab) ends the connection
  as today.

### Server changes

- Rooms gain `lounge_spot` (the table a room holds) and `watchable` (default on). A reviewed
  Alembic migration adds both.
- Zones list their tables and cushions (salon: t3 6, t6 4, t2 6, t5 5, t1 6, t4 4, in that
  order); a test keeps this equal to the web layout.
- **The server assigns tables.** A room started at a table keeps it. Other listed rooms take
  the free tables in order. A table is free again when its room closes, is unlisted, or has had
  no human member seen for 10 minutes.
- `POST /v1/lounge/zones/{zone}/tables/{table}/start` creates a room at that table and lists
  it there in one transaction (Google-linked players with a live pass; the game must belong to
  the zone, not be solo, and fit the cushions). Two people starting at one table: one wins,
  the other gets 409 "Someone just started a game at this table."
- `POST /v1/rooms/{id}/watching` (host): allow or stop watching.
- `GET /v1/lounge/zones/{zone}/tables/{table}/screen`: the public view of that table's room,
  for anyone with a live pass to the zone, while watching is allowed; never for 18+ rooms.

### Acceptance checks

- Server tests: start at a free table; refused at a held table, for guests, for a game of
  another zone, for a solo game, for more seats than cushions; two starts at once give one
  room; a table frees after close, unlisting and 10 quiet minutes; watching allowed, refused
  when switched off, refused for 18+ rooms, never contains a hand.
- Web model tests: the table chips (start, sign in to start, join, watch) for each case.
- Browser (two people, desktop and phone): start Uno at an empty table in at most 3 taps;
  the other sees "Uno · 1 of 4" at that table and joins in at most 2 taps; both play a move,
  each with the mini map showing the other at the table; tapping the mini map returns to the
  lounge at the same spot; **Your game** returns to the room; a third person watches and sees
  the move with no hand shown.
- The checks in `docs/LOUNGE.md` still hold (budgets, frame rate, no lounge code on other
  pages before entering).

### Built locally (30 November – 1 December 2026)

Everything in the build record above, with these choices made while building:

- **Where the small lounge button lives.** On rooms and the watch page it sits in the page's
  top bar (a slot, `#lounge-dock-anchor`); opened, the card hangs just below the bar like a
  menu. Floating in a corner covered "Copy link" and would cover a hand on a phone.
- **Back to your game** is one of the lounge's action buttons (at your own table it replaces
  "Join this table"), not a header button: on a phone the header had no room for it.
- **Liveness** counts a human member who holds a live pass to the zone, so a host mingling in
  the lounge keeps the table; quiet rooms (10 minutes) leave the directory.
- **After a refused start** ("Someone just started a game at this table") the lounge reloads
  its tables at once.
- **Watching ends at once** when the server refuses (switched off, emptied, left the lounge);
  only network trouble keeps the last table on screen.
- **Bundle:** the slot costs about 1 KB on every page; the per-route baseline was updated for
  this intended growth (`scripts/lounge-budget-baseline.json`). No lounge or three.js code is
  on any other page.

Not done in phases 1–2: table art (Codex), sitting-means-joining (the explicit Join stays),
the table's "playing" look in 3D, and the Google-linked hosted checks (Codex, on the preview).

On preview (1 December 2026): the shared database has `b9e4c1f07a32`; protected preview
`dpl_CDm8r5jdCnSMW4Rn5AC71vLs3nhC` serves `753a062`; HTTP, all-games and table API checks
passed there. Production still serves the earlier release. See
`docs/evidence/lounge-party-phase-1-2/README.md`.
