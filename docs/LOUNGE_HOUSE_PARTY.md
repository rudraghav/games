# The lounge as a house party: experience plan

Written 1 December 2026 by Claude, from a look at the lounge today and three research passes
(social spaces, game lobbies, art and 3D). It reshapes phases 3–5 of
[LOUNGE_PARTY_PLAN.md](LOUNGE_PARTY_PLAN.md); phases 1–2 there are built and on preview.

## What the owner wants

> "like a houseparty with games... people should find joy and utility in throwing a party
> even when no one is playing any games and then if people want to play games, then every
> interaction and experience starting with finding a game, starting a game, joining a game,
> etc should all be superlative and fun experiences"

## Five spaces to try locally · 12 December 2026

The current brief brings the additional spaces forward. The salon stays the
default. Each room gives a small group something to do immediately, followed
by a set of games that fits the occasion. The directory shows occupancy so
people can find company even when the group spreads out.

| Space | Try together | Sound near the object | Games |
| --- | --- | --- | --- |
| Persian salon | Sit by the fire and raise a glass | Fire crackle | 17 card games |
| Monsoon terrace | Release three lanterns | Rooftop rain | Six icebreakers |
| Moonlit garden | Feed the koi | Water and bamboo chimes | Five two-player games |
| Coral club | Blow bubbles from the pearl shell | Underwater currents | Three strategy and dice games |
| Starlight observatory | Align the planets | Star chimes | Three team and quiz games, plus a private Tarot link |

Each room uses the same table positions for familiar navigation, with its own
horizon, flooring, rugs and social object. A link to a space is public. If an
instance fills up, arrivals can land in different copies of the same space.

### Private house parties · local implementation

From Spaces or an unlisted multiplayer lobby, a linked host can open a
private copy for room members. The same room carries invitations, access,
game membership and rematches. Hosts can call the group over, control
admission, replace an invitation, switch destinations and end a party.
Guests decide whether to walk over. The full flow, private access rules and
pilot sequence are in [Private parties](PRIVATE_PARTIES.md). The next work is
an actual group trial, smoother remote movement and a consent-based voice pilot.

Implementation references include MDN on [stereo panning](https://developer.mozilla.org/en-US/docs/Web/API/StereoPannerNode)
and [smooth gain changes](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/setTargetAtTime).
For the proposed voice work see [LiveKit track subscriptions](https://docs.livekit.io/home/client/tracks/subscribe/).

## Original assessment · 1 December 2026

What works: one coherent painted salon (teak, rugs, brass, jewel cushions), cheap baked
shadows and lamp glows, a frame-rate governor, decluttered name tags, a mini map, magnetic
seats, and since phases 1–2 a game started at a table, the lounge kept while you play, and
watching.

What doesn't, seen at 390 and 1440 px:

- **It reads as a hall, not a home.** Six identical tables on six identical rugs either side
  of a long empty runner. No corners with their own purpose (a bar, a fire, music).
- **Empty, listed and playing tables look the same.** Only a small "Uno · 2 of 4" pill differs.
- **Sitting doesn't read.** A seated person is the same disc on the same brass stand as a
  standing one, floating over the cushion, with the cushion rim showing under it. At far zoom,
  people are coloured dots almost the same colours as the cushions.
- **Nothing moves unless someone walks.** No breathing, steam, flicker, music or pet. A game
  starting changes nothing in the room.
- **The edges are dead.** A black void above the back wall on phones; the doorway is a blank
  yellow panel; the floor repeats visibly.
- **Arrival is a form.** "Choose a name for the salon", then you stand alone on the runner.
- **When nobody is there, there is nothing to do.** And with only a few people, the room is
  far too big for them to bump into each other.
- **Starting and joining are forms too.** A dropdown of game names, then a lobby where every
  player must press "I'm ready" before the host can start, then "X wins!".
- **The list view's copy is out of date** ("No tables are listed yet… A host can list their
  room from its Options"), though anyone Google-linked can now start a game at any table.

## What the research says (short)

Sources are in the research notes at the end.

1. **Show who is here, what they're doing and how to reach them.** This is what virtual event
   spaces most often fail at.
2. **A room that always exists and you drop into**, not an event you schedule.
3. **Crowding beats size.** A big room with few people feels empty; shrink it when it's quiet.
4. **People socialise in downtime.** Give them low-effort things to do with their hands:
   emotes, toys, music, a drink.
5. **Social spots sit where paths cross**: the doorway, a bar, between tables.
6. **Groups should look joinable** (an open circle) and joining should be walking up.
7. **A ladder of expression**: emote → preset line → text → push-to-talk. Never push the mic.
8. **Shared focal objects** (music, a game to watch) give people something to talk about.
9. **Recurring moments and a host** turn a space into a party (party nights, small souvenirs).
10. **Friends are why people come back.** Novelty alone fades (Houseparty, virtual offices).
11. **Safety and an easy exit are features.** Every new way to express yourself ships with mute,
    block and report.
12. **Phones get the full experience**, not a cut-down one.

For games:

13. **Fewer steps, fewer stalls.** One-click "seat me"; joining marks you ready; the host or a
    timer starts it; nobody idle blocks everyone.
14. **Moments, not forms.** Arrivals pop in, a shared countdown, cards deal in, a staged
    result, rematch by vote with buttons that never move.
15. **Late arrivals always have something to do**: watch, cheer, take the next seat.
16. **Juice where it matters** (start, your turn, win), small elsewhere; reduced motion, no
    flashing, every sound also shown, celebrations skippable.

## The plan: four waves

Each item says what changes and how we know it's done. Sizes: S about half a session, M one
to two, L three or more. **Art** means Codex paints it first (see "Art for Codex").

### Wave A — The room feels alive and readable

**Progress (1 December 2026, local):** A2 built with Codex's phase-1 art; A1 started (far-zoom people). The watch page's three phone layout issues from the phases 1–2 QA are fixed. Log: `docs/evidence/lounge-house-party-wave-a/README.md`. A6 idle life built (breathing, seated sway). C3 ready by default (every room) and C2 one-tap join from the lounge built. C4 shared countdown and C5 seat arrivals built. A8 done: the rug, sofas and props sheet were rebuilt from the masters at lower quality (841 → 759 KB). C8 rematch by vote and C7 the staged result built; C1 picture game picker built and released (art cards, kind filter, Surprise us); C6 tables calling for players and Quick seat built; B1 mostly built: the "Asha arrived · Wave" card and the Who's here sheet (grouped by closeness, as there is no friends list; Wave or Go to); the name card and chime are not built; B2 emote tray and quick lines built (text actions and a hop until Codex's emote badges arrive); B3 the toast built (Clink with <name> for 6 seconds, sparkling bubbles, "<name> clinked your glass") (the salon table's results card is now built too: "Uno · Hana won" on the label and a card in the table panel while the room is finished). C10 cheers from the rail built (six reactions from the watch page rise over the players' table, with no name). C9 late arrivals built (Save me the next seat and Watch now in the room; saved people sit down when the round ends, in join order, while seats are free). B4 drop-in toys built (roll a die, flip a coin, draw a card; the server draws every result; Draw against <name> for a high-card duel); they work anywhere until the salon has a bar, and the small props wait for art. A feel pass on 3 December 2026 (camera stops at the walls, bubble tails and placement, friendlier chips, instant emotes, draggable sheets, a welcome card with a name ready, Take a table, faster table updates) is recorded with its research in [LOUNGE_EXPERIENCE_REVIEW.md](LOUNGE_EXPERIENCE_REVIEW.md); B1's name card is built there, the chime still waits for sound. A7 deferred: moving people on arrival would surprise them; the same goal goes into B1 as a "go to where people are" chip. **9 December 2026 (released in house party release 6):** Codex's wave A art is fitted: A5 painted walls (the north wall's dusk windows at the top of a wide screen; the carved doorway between woven hangings at the top of a turned phone; the camera now shows the top wall whole), A4 the painted light map and a mood by the viewer's local hour, A3 sitting (no stand, sunk into the cushion, the painted cushion front over the circle; `table-rim-front.webp` is not fitted, because with this camera the table never overlaps a far-side sitter), A6 steam over the tea and lamp flicker. C12 the sound kit is built (off by default, offered once on the results of a first game, a switch in a room's Options and in the lounge's settings), with B1's arrival chime. **9 December 2026, later (released in house party release 7):** Codex's wave B art is fitted. B2's emote badges and B4's toy props lead the tray's buttons and each bubble (the coin shows heads or tails; the card its back, then its face). B5: the fireplace nook stands at the north wall between the diwans (the wide screen's far wall, as the doorway is the turned phone's) in place of a lamp, its fire burning (still under reduced motion), with two hearth seats ("By the fire"); the house cat naps on an empty cushion and walks across the runner, in the same place for everyone, worked out from the clock with no messages (under reduced motion it only sleeps, in its bed). B6: the jukebox stands by the east door, unlit until there is music. B7: chai, coffee, a soda or a sweet from the tray, held at your side and seen by everyone, one presence update per change. C11: the host's Share and Copy link send the secret /join/ link (the owner's choice, 9 December), whose preview is a 1200 × 630 card on Codex's frame (the game, "Join Mira for Uno", the seats left), drawn by the web server from a backend card only the secret link has; short links, guessed links and 18+ rooms preview only the site. Not done: B6's music (the owner chooses from Codex's shortlist, then Codex prepares the files), the big screen's QR code (it needs a QR library or a written encoder), the fire's crackle (no sound was delivered), and the brand fonts on the card (it uses Next's bundled Geist until Fraunces and DM Sans font files are added). **10 December 2026 (released in house party release 8):** C11's two leftovers are built, after the owner approved both downloads. The invite card is set in the site's fonts: Fraunces for the game and the title, DM Sans for the players and seats lines (static cuts with their licences in `apps/web/assets/fonts`); titles keep to two balanced lines for every game. Release 8's live check found a one-word game's name ("Uno") drawn right of centre on the card; release 9 centred it. The big screen's lobby shows a QR code of the room's short link (never the secret link), and macOS's barcode reader decodes it from browser screenshots at 390–1920 px. Evidence: `docs/evidence/card-fonts-qr-2026-12-10/README.md`. Still not done: B6's music and the fire's crackle. **10 December 2026, later (released in house party release 10):** B8 the guestbook is built. The doorway's panel and the list view show how many people came on each of the last seven days ("14 people came Friday", once a day per person on their own calendar day, counts only), the newest lines signed this week and a field to sign one line a day; leaving by the Games link offers it once a day. Two new private tables (migration `63889283cab3`) and no new Realtime messages. Log: `docs/evidence/lounge-house-party-wave-a/README.md`. **Later the same day (released in house party release 11):** Codex's fire crackle (B5) and guestbook stand (B8) are fitted. With game sounds on, the fire crackles, loudest by the hearth; the stand south of the door opens the guestbook and glints once someone signed today. **11 December 2026 (released in house party release 11):** B9 the photo booth is built with Codex's frame. The tray's **Group photo** calls one; people within earshot get **Get in <name>’s photo** for 12 seconds; then each person in it gets a framed picture of everyone in it (at most eight), with their names and the date, drawn on their own device to save or share. Only people who got in are in it, a picture never shows anyone in a block with its owner, and nothing about the picture reaches the server: the call and answers are chat bubbles, so no new kind of Realtime message is added. Log: `docs/evidence/lounge-house-party-wave-a/README.md`. **11 December 2026, later (released in house party release 12):** Codex's painted camera, the emote sheet's last cell, leads the tray's **Group photo** button in place of the drawn icon, and the call's bubble, like the other emotes. The real-phone checks of the photo booth wait at the owner's word. Still to come in wave B: B6's music (the owner's pick).

Outcome: at a glance, on a phone, you can tell people from furniture, which tables are free,
waiting or playing, who is sitting, and the room has gentle life even when empty.

| # | Item | Size | Art |
| --- | --- | --- | --- |
| A1 | **People stand out from cushions.** Cream rim and dark outline on every person; a small head-and-shoulders silhouette at far zoom; cushions slightly desaturated at far zoom. No person mark uses a cushion colour. | S | No |
| A2 | **Three table states.** *Free*: bare wood, slightly dim. *Waiting for players*: cloth on (card, board or party cloth by game type), lamp lit, gold markers on empty cushions, "Needs 1" on the pill. *Playing*: cards-in-play on the cloth, a warm light pool, a slow glow. *Just finished*: the results card with the winner's name for a few seconds. Uses Codex's phase-1 art, ready now. | M | Done (phase 1) |
| A3 | **Sitting reads as sitting.** Seated people drop their stand, sink into the cushion, lean a little toward the table; a cushion front lip is drawn over them; far-side sitters tuck behind the table rim. | M | Yes |
| A4 | **Light and mood.** A painted low-resolution light map: warm pools at tables and lamps, darker corners. Mood follows the viewer's local hour (amber evening, deeper night with brighter lamps). | S–M | Yes |
| A5 | **No more void.** A painted back wall with arched dusk windows and string lights, side hangings, a carved doorway with a curtain that sways when someone arrives; the camera never shows empty black. | M | Yes |
| A6 | **Idle life.** People breathe and sway gently, glance at whoever just spoke, hop when their bubble appears. Steam over tea at tables on screen, lamp flicker. All off under reduced motion. | S | Small (steam) |
| A7 | **A cosier room when it's quiet.** With few people, the back of the salon dims and newcomers arrive beside the busiest group, not alone by the door. | M | No |
| A8 | **Floor without visible repeats**, and recompress the rug and props atlas to make room for the new art under the 1,024 KB budget. | S | No |

Done when: a 390 px screenshot at far zoom lets a new tester point to every person, every free
table and every playing table without help (Codex runs this with the owner); phones hold 30+
frames a second with everything on; textures stay under 1,024 KB.

### Wave B — Things to do when nobody is playing

Outcome: ten minutes in the salon with two friends and no game is fun.

| # | Item | Size | Art |
| --- | --- | --- | --- |
| B1 | **Arrival moment.** Name and avatar on one friendly card (a fun name pre-filled), then a chime, "Asha arrived" for everyone near the door, and a "Who's here" sheet: friends first, what each person is doing, wave back in one tap. | S | No |
| B2 | **Emote tray and quick lines.** Thumb-reach tray: wave, cheer, laugh, clap, dance bounce, raise a glass. Quick lines: "Room for one?", "Deal me in", "GG!", "brb". Fixed set, so moderation stays simple. | S–M | Yes (emote badges) |
| B3 | **Toast.** Raise a glass; people nearby tap to clink; a small sparkle. | S | In B2 |
| B4 | **Drop-in toys** at standing spots and the bar: roll dice, flip a coin, high-card duel. The server owns the randomness and nobody sees it early. | S–M | Yes (small props) |
| B5 | **A corner with a purpose: the fireplace nook** with soft seats, a crackle you can turn on, and the house cat that naps on empty cushions and sometimes crosses the runner. | M | Yes |
| B6 | **Shared music.** A jukebox corner playing one track for everyone, in sync from a server timestamp (no message per listener); anyone can queue; avatars nod. Off by default for each person. Needs a music source (owner's decision). | M | Yes (jukebox) |
| B7 | **Drinks and snacks you hold.** Pick tea, coffee, a soda or a sweet at the bar; your avatar holds it. A conversation opener. | S–M | Yes |
| B8 | **Guestbook.** Sign as you leave; the wall shows "14 people came Friday". Filtered like chat. | S–M | Light |
| B9 | **Photo booth.** A framed group picture of a circle with names and the date, only of people who opt in. | M | Yes (frame) |

Done when: Codex and the owner spend 10 minutes in the salon with no game and use at least five
of these; nothing new adds Realtime messages per second beyond a measured, written budget.

### Wave C — Finding, starting and joining a game is fun

Outcome: from "let's play" to cards in hand in under 20 seconds and three taps, with moments
along the way.

| # | Item | Size | Art / sound |
| --- | --- | --- | --- |
| C1 | **Picture game picker at a table.** Cards with art, "fits 2–4", about how long, and the table's own kind of game first (card cloth → card games); one "Surprise us". Replaces the dropdown. | M | Reuse game art |
| C2 | **Sitting means joining.** Take a cushion at a waiting table and you're offered "Join Ravi's Uno?" with Join selected; one tap. | S–M | No |
| C3 | **Ready by default.** Joining a seat marks you ready (tap to un-ready); the host's button says "Start · 3 of 4 ready"; an optional "Start when full". Rematch becomes a vote. Applies to every room, not just the lounge. | S | No |
| C4 | **Shared countdown.** A server-timed 3-2-1 the host can cancel, reset if someone joins; then cards deal in. | M | Sound, motion |
| C5 | **Arrival in the lobby.** Each player drops into their seat with a chime; the salon's table updates "Priya joined · 3 of 4". | S–M | Sound, motion |
| C6 | **Tables call for players.** A waiting table's lamp glows across the room; nearby people get a gentle pulse; "Quick seat" walks you to the best open seat whose game fits. | S–M | Glow art |
| C7 | **A staged result.** 2–4 seconds, skippable: winner spotlight, scores counting up, "You came 2nd". Confetti only for the winner; the final board stays visible; the salon table shows the results card. | M | Sound, motion |
| C8 | **Rematch by vote.** One "Play again" in a fixed place; avatars light up as they vote; starts when everyone has; "New game, same table" beside it. | M | Motion |
| C9 | **Late arrivals.** Instead of "already underway", offer Watch now and "Save me the next seat"; seat them at the next round. | L | No |
| C10 | **Cheer from the rail.** Watchers send reactions the players see. | S–M | In B2 |
| C11 | **Invite cards that sell the game.** The link preview shows the game, the host and "2 seats left"; a pre-filled share message; a QR code on the big screen. | M | Yes (preview frame) |
| C12 | **One sound kit and haptics everywhere.** Sit, join, ready, countdown, deal, your turn, win and lose in one style; off by default with one "Turn on game sounds?" offer; haptics follow the existing setting. | M | Sounds |

Done when: a guest invited by link and a lounge visitor each go from arrival to their first move
in under 20 seconds and 3 taps (timed by Codex on a real phone); reduced motion turns every
celebration into a fade; screen readers hear the countdown, "your turn" and the result.

### Wave D — The bigger party (existing phases 3–5, reordered)

- **Groups and overhearing** (phase 3) as planned, with the open-circle look from A3's art.
- **Friends and "come over"**: see which table a friend is at; an invite link that drops them
  next to you; opt-in "Asha is in the lounge" notice (with batch 5's friends work).
- **Host kit**: a host badge, a pinned welcome line, "everyone to table 3", mood presets.
- **Party nights**: a weekly night with seasonal decor and a free souvenir frame for who came
  (earned by showing up, never sold).
- **Voice by distance** (phase 4), push-to-talk, after groups feel right.
- **More rooms** moved forward in the 12 December brief. Track occupancy before adding further spaces.

## Who does what

Claude writes all code, tests, budgets and releases. Codex makes art in
`design/lounge-assets/<wave>/` (a folder Claude never edits), tests on real browsers and phones
with the owner, and gathers the references our searches could not reach. The owner decides
and approves each release.

| Work | Claude | Codex |
| --- | --- | --- |
| Wave A | Fit phase-1 table art and table states (A2) now; people readability (A1), idle life (A6), cosier quiet room (A7), floor and recompression (A8), then fit A3–A5 art | Paint A3–A5 art (list below); far-zoom readability test with the owner on a phone |
| Wave B | Arrival, emotes and quick lines, toast, toys (server randomness), guestbook, jukebox sync, held items | Paint emote badges, toy props, fireplace nook, cat, jukebox, drinks; find CC0 or licensed music candidates with their licences for the owner |
| Wave C | Picker, sitting-joins, ready by default, countdown, lobby arrivals, table beacon, quick seat, result moment, rematch vote, late arrivals, invite cards, sound and haptics plumbing | A small original sound kit (or CC0 sounds with licences); a link-preview frame; time the 20-second / 3-tap check on real phones |
| References | — | Watch and capture real walkthroughs of hangout spaces and party-game lobbies on YouTube and X in a browser (our search tools couldn't reach those sites); note timestamps and what to learn, never copy art |

Same working rules as before: one shared log per wave (`docs/evidence/lounge-house-party-<wave>/README.md`),
each writes only its own lines, Codex records findings, Claude fixes, Codex rechecks.

## Art for Codex (Wave A first)

Match the salon: hand-painted, gouache-like flat colour, light from the upper left and warm
(#ffd9a8), no outlines on furniture, no photo textures, no pixel art. Palette: teak #5b3a24,
#6e4a31, #c9a27a; rug red #9c3a2e; brass #b8893f; indigo #2f3f6e, saffron #c98a2b, turquoise
#2f7f7a; glow amber #ffc978. People's marks use cream #fffcf7 and ink #2a1a10, never a cushion
colour. Fixed three-quarter view about 55° down: table-top items nearly top-down, wall pieces
front-on. Transparent WebP, quality 75–80, power-of-two cells with 4 px padding and a JSON
sidecar naming each cell; a byte count for every file. All original: no real card-game logos,
textiles, monuments or characters.

| File | What | Size | Budget |
| --- | --- | --- | --- |
| `cushion-lips.webp` | Front 40% of each of the four cushion colours, soft lower shadow, drawn over a seated person | 4 cells of 128×64 | 15 KB |
| `table-rim-front.webp` | The near arc of the octagonal table rim, to tuck far-side sitters behind | 256×96 | 10 KB |
| `lightmap.webp` | Low-detail warm pools at the six tables and lamps, darker corners, for the floor | 256×176 | 10 KB |
| `wall-north.webp` | Back wall: carved teak, arched windows at dusk (indigo to amber), string lights | 1024×256 | 70 KB |
| `wall-side.webp` | Side wall with a woven hanging | 512×256 | 35 KB |
| `doorway-arch.webp` | Carved arch with a curtain (2 frames: still, swaying) | 2 cells of 256×512 | 40 KB |
| `steam.webp` | Tea steam flipbook | 4 frames of 64×64 | 8 KB |

Wave B art (after Wave A): emote badges (8 × 128 px, cream disc, brass rim, painted glyph,
readable at 24 px), toy props (dice, coin, card pair), the fireplace nook, a generic tabby cat
(6 frames, readable at 48 px tall), a jukebox, drinks and snacks.

Texture budget: today 649 KB of 1,024 KB; Codex's phase-1 art adds 210 KB. Claude recompresses
the rug (178 KB) and props atlas (166 KB) in A8 before Wave A art lands.

## Decisions for the owner

**Decided 1 December 2026:** the owner approved every recommendation below ("Yes, go ahead").

| Question | Recommendation |
| --- | --- |
| Start with Wave A (looks) or Wave C (game flow)? | A2 and A1 first (art is ready, quick and visible), then C2–C5 (biggest friction), then the rest of A, then B. |
| Ready by default in every room, not just the lounge? | Yes; it removes the biggest stall. |
| Sitting at a waiting table offers Join with one tap? | Yes. |
| Music in the lounge? | Yes, off by default per person, one corner; you choose the source (a CC0/royalty-free library Codex finds, or none for now). |
| Game sounds? | Off by default, offered once at your first game. |
| A house cat? | Yes; a small, generic, original cat that naps on empty cushions. |
| Weekly party night with a free souvenir? | Later, once friends are using the lounge. |

## Research notes (sources)

Social spaces: [CHI 2022 social presence in virtual event spaces](https://www.microsoft.com/en-us/research/publication/social-presence-in-virtual-event-spaces/);
[Houseparty as a third place](https://techcrunch.com/2016/11/21/the-internet-third-place/);
[Gather map size and layout guidance](https://support.gather.town/hc/en-us/articles/15910372095508);
[Priya Parker on using space](https://www.priyaparker.com/art-of-gathering-newsletter/using-space-to-create-connection);
[Koster's laws ("socialization requires downtime")](https://raphkoster.com/gaming/laws.shtml) and
[ways to make a virtual space more social](https://www.raphkoster.com/2009/01/28/ways-to-make-your-virtual-space-more-social);
[F-formations for avatars](https://www.mdpi.com/2414-4088/3/4/69);
[Toontown postmortem](https://www.gamedeveloper.com/disciplines/postmortem-disney-online-s-toontown);
[Turntable.fm's shared music](https://www.npr.org/sections/alltechconsidered/2011/09/08/140247996/turntable-fm-a-social-medium-thats-actually-social);
[Discord activities in voice channels](https://discord.com/blog/server-activities-games-voice-watch-together);
[Jackbox's virtual work party](https://www.jackboxgames.com/how-the-party-game-people-throw-a-virtual-work-party/);
[Houseparty's decline](https://failory.com/cemetery/houseparty);
[Gather on phones](https://support.gather.town/hc/en-us/articles/17580563233684);
[harassment in open social VR](https://link.springer.com/article/10.1007/s10606-024-09498-7).

Games: [Jackbox design](https://builtin.com/media-gaming/jackbox-games-design-party-pack);
[Jackbox audience play](https://www.jackboxgames.com/how-audience-play-along-differs-in-each-jackbox-game);
[BGA "Play now"](https://forum.boardgamearena.com/viewtopic.php?p=49950);
[Among Us start countdown](https://among-us.fandom.com/wiki/Host);
[Kahoot lobby](https://support.kahoot.com/hc/articles/115016055107);
[Roblox joining friends](https://devforum.roblox.com/t/updates-to-invites-joining-friends-just-got-easier/2729692);
[rematch button pitfalls](https://www.chess.com/forum/view/site-feedback/fix-the-end-of-game-dialog-box-so-frustrating?lc=1);
[game feel / juice](https://www.wikipedia.org/wiki/Game_feel);
[Apple haptics guidance](https://developer.apple.com/design/human-interface-guidelines/playing-haptics);
[Xbox accessibility guidelines](https://learn.microsoft.com/en-us/gaming/accessibility/guidelines);
screen references from the Mobbin library (Apple Games, Discord, PlayStation App, Yubo).

Art and 3D: [A Short Hike's readability](https://blog.playstation.com/2021/08/05/crafting-a-tiny-open-world-a-look-behind-the-scenes-at-the-creation-of-a-short-hike/);
[layering characters in an isometric view](https://cross-couloir.itch.io/employee-a/devlog/307342/renpy-tutorial-layering-in-isometric-perspective);
[baked lighting on phones](https://developer.android.com/games/optimize/lighting-for-mobile-games-with-unity);
techniques (not code) from [three.js](https://github.com/mrdoob/three.js),
[drei](https://github.com/pmndrs/drei), [Hubs](https://github.com/Hubs-Foundation/hubs) and
[WorkAdventure](https://github.com/workadventure/workadventure). CC0 kits (Kenney, Quaternius)
don't fit the painted style; we keep all art original.

Gaps: our search tools could not reach YouTube or X, so no video or post evidence is included;
Codex covers that in a browser.
