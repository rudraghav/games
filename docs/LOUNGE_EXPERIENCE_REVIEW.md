# The lounge experience: review, research and what changed

Written 3 December 2026 by Claude, after release 4. The owner asked for the built lounge to be
improved "as much as possible", using research from YouTube, X and GitHub. This file records
what the audit found, what the research said, what was built from it, and what is next. The
plan itself stays in [LOUNGE_HOUSE_PARTY.md](LOUNGE_HOUSE_PARTY.md).

## How the review was done

- **Audit:** 42 screenshots of the local build at 390 px (phone) and 1440 px (desktop), across
  arrival, walking, three people talking, the reactions tray, panels, sitting, starting a
  game, the lobby, a playing table, watching and a crowd of 30. Checked against
  [UI_CRAFT.md](UI_CRAFT.md).
- **Research:** three helpers, each returning sources and concrete lessons.
  - **YouTube:** 15 talks, read from their transcripts.
  - **X:** 19 posts and the articles they link to. The helper could not use the signed-in
    Chrome (three browsers were connected and it could not pick one), so it read posts
    through web search and a public read-only mirror. Threads were not unrolled.
  - **GitHub:** 27 repositories checked for licence, size and upkeep.

## What the audit found

| # | Finding | Where | Status |
| --- | --- | --- | --- |
| 1 | Up to a third of the screen showed the dark outside of the room: by the door on a desktop, and above the back wall on a phone. The camera had a "stop at the walls" rule that was never used. | Map, both sizes | Fixed |
| 2 | On wide screens, panels (a person, a table, Who's here) are meant to sit at the side. A CSS transform on their container pinned them to the bottom centre, over the chat box and cut off. | Desktop | Fixed |
| 3 | A bubble near the screen edge was cut off. A bubble had no tail, and "laughs" with three people close together had no owner. A long bubble hid the person standing behind the speaker, sometimes you. | Map | Fixed |
| 4 | Next to a stranger the main buttons were Say hi, View, **Mute** and **Block**: two of four were hostile. | Map | Fixed |
| 5 | The reactions tray stayed open under other panels, did not close on Escape or a tap elsewhere, and stacked on top of a row of chips on a phone. | Map | Fixed |
| 6 | Your own wave or cheer appeared only after the server answered. | Map | Fixed |
| 7 | Arrival was a bare form with an empty box and a greyed-out button. | First visit | Fixed |
| 8 | Alone in the salon there was no button at all: nothing to do next. | Map | Fixed |
| 9 | A game someone just started took up to 15 seconds to appear on other people's maps. | Map | Fixed |
| 10 | The list view said "No tables are listed yet. A host can list their room from its Options", which is out of date. | List view | Fixed |
| 11 | "Who's here" said only "Sitting" or "Walking around". | Sheet | Fixed |
| 12 | The arrival card stayed 6 seconds each, queued, and covered bubbles near the top. | Map | Shortened to 4 seconds |
| 13 | Bottom sheets on phones could only be closed with the small Close button. | Phone | Fixed |
| 14 | The back wall and doorway are plain colour. | Map | Waiting for Codex's Wave A art |
| 15 | The countdown was not captured in the audit (the capture's start call was refused). | Room | Not reviewed |

## What the research said

Only lessons that led to a change, or to an item in "Next", are listed. Full source lists are
at the end.

| Lesson | Source | Used for |
| --- | --- | --- |
| React on the tap and never wait for the network to show your own action; batch other people's. | WWDC 2018 "Designing Fluid Interfaces"; Liveblocks on Vercel Ship's live reactions | Instant emotes; the toy's "rolls a die…" |
| A short hold before a result makes it land ("hit-stop", about 20 ms in action games; longer for a reveal). | Vlambeer, "The art of screenshake"; GMTK, "Secrets of Game Feel and Juice" | The die, coin and card show "…" for half a second, then the result pops once |
| Pick motion by how often it is seen: none for things seen all day, a little for sheets, delight only for rare moments. Never ease-in. Press feedback is a 0.97 scale in about 160 ms. | Emil Kowalski's animation standards and "You don't need animations"; Rauno Freiberg's interface guidelines | Tray buttons press to 0.97 in 120 ms; hover styles only where there is a real pointer; no new looping motion |
| A sheet closes on a fast flick or a long drag, resists being dragged past its place, and always keeps a non-gesture way to close. | Vaul drawer (MIT): 0.4 px/ms or 25% of its height; Vercel web interface guidelines | Drag-to-close sheets, with the Close button kept |
| The camera should not waste the screen: frame what matters, stop at edges. | Itay Keren, "Scroll Back"; Squirrel Eiserloh, "Juicing your cameras with math" | Camera stops at the walls |
| Goals crowd out socialising; do not force social acts, and never add "wave at everyone". | thatgamecompany on Sky | The Wave chip is to one person; nothing was added that pushes people into games |
| Presence should answer "can I play with them now, and if not, how soon?" | Discord, GDC 2026 | Who's here says "At Uno · 2 seats free", "Playing Uno", "Just finished Uno" |
| Show the start control only when it can work; a reaction above the avatar beats a chat line. | Jackbox on X; Roblox on X | Emotes over someone else read "Ben waves" |
| A room should be readable in three reads: the core, the key rule, then context. | Zach Gage, GDC 2018 | "Take a table" as the one next step when alone |

## What was built (3 December 2026, local)

1. **The room fills the screen.** The camera now stops at the walls, then keeps your circle
   clear of the controls. What little shows beyond the walls is a warm haze, not black.
2. **Side panels on wide screens** sit at the right, clear of the chat.
3. **Bubbles** stay on screen, have a tail that points at the speaker, and avoid other
   people's circles: they slide, go a row up, or sit under the speaker with the tail up.
   An action over someone else leads with their name ("Cyrus laughs").
4. **Friendlier chips near a person:** Say hi, Wave to Ben, Options. Mute, Block and Report
   are in Options, one tap away. With a Clink or a Draw-against chip there are at most two.
5. **The tray** closes on Escape or a tap elsewhere and hides the chips while open. Its
   buttons have press feedback.
6. **Instant emotes.** A wave shows on the tap. A toy shows "rolls a die…" at once, and the
   server's result after a beat with one small pop (none with reduced motion).
7. **Sheets drag closed** on phones, with a grab handle. The Close button stays.
8. **A welcome card** with a two-word name already filled in ("Copper Otter") and "Another".
9. **"Take a table"** when you stand alone with nothing else offered: it walks you to the
   nearest free table, where "Start a game here" appears.
10. **Tables update quickly.** While a table waits for players, or someone sits at an empty
    one, the table list is read every 4 seconds instead of 15.
11. **Who's here** says what each person is doing in words that help you join them.
12. **Copy:** the list view's empty text is current. The arrival card stays 4 seconds.

No new dependency was added. Nothing changed on the server.

## Next, in order

| # | Item | Why | Needs |
| --- | --- | --- | --- |
| 1 | **Sound kit** (plan C12), off by default with one offer. A hierarchy: soft tick for small things, one "big" sound for a win; repeats vary by a semitone; nothing closer than 100 ms. | Every source calls sound the cheapest feel there is. | Codex's sounds, or ZzFX (MIT, 1.3 KB, no audio files) as the engine |
| 2 | **Chat and chips follow the phone keyboard** (`visualViewport`). | The X research ranked it first for phones. | A real iPhone to check: it cannot be verified in the test browser |
| 3 | **Sit, arrive and deal with a small squash and settle** (about 180 ms; fades with reduced motion). | The verbs of this room are arriving, sitting, joining. | Nothing |
| 4 | **Cheers batched as "👏 ×4"** when many arrive at once; sound guard to match. | Ten watchers should not bury the table. | Nothing |
| 5 | **The result shows people**: each player's disc with their place; cheers drift to the winner. | The fun of a reveal is other people. | Room page size budget (0.1 KB left): needs a reviewed baseline |
| 6 | **Pinch-zoom smoothing**: ignore a reading that jumps more than 20%, blend the rest. | Raw finger distance can flicker. | A real phone to check |
| 7 | **Haptics honesty**: hide "Vibration" where the browser cannot vibrate (every iPhone). The hidden-switch trick was patched in iOS 26.5 for script-triggered taps. | The setting promises something iPhones never do. | Nothing |
| 8 | **Lasting marks above people** ("Room for one?", "Saved a seat") that stay until cleared. | Fleeting emotes fade; joinable signals should last. | Nothing |
| 9 | **A table pulses once when its state changes.** | Brings the change into the first read. | Nothing |

Rejected after checking: Vaul and react-modal-sheet as dependencies (Vaul is unmaintained and
18.5 KB; the other would pull `motion` into the lounge), camera-controls (the camera is
fixed), KTX2 textures (the decoder is larger than the saving), three.quarks and troika (40 KB
and more each), screen shake (wrong for a social room).

## Sources

**YouTube (transcripts read):**
[Juice it or lose it](https://www.youtube.com/watch?v=Fy0aCDmgnxg);
[The art of screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U);
[Juicing Your Cameras With Math](https://www.youtube.com/watch?v=tu-Qe66AvtY);
[How Cameras in Side-Scrollers Work](https://www.youtube.com/watch?v=pdvCO97jOQk);
[Designing Social Play for Sky](https://www.youtube.com/watch?v=lZE7Vv2Opuw);
[Designing Fluid Interfaces](https://www.youtube.com/watch?v=gttSJA-kDmQ);
[The Jackbox Party Pack Unboxed](https://www.youtube.com/watch?v=2zLGrF_T8qY);
[Discord Social Design Principles](https://www.youtube.com/watch?v=e0bHUae_GJw);
[Hearthstone: Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8);
[Controls You Can Feel](https://www.youtube.com/watch?v=OIOitNx9RHI);
[What Was That Noise: UI Sound Design](https://www.youtube.com/watch?v=13jP9am-MK8);
[Secrets of Game Feel and Juice](https://www.youtube.com/watch?v=216_5nu4aVQ);
[Practice audio haptic design](https://www.youtube.com/watch?v=qcO9NMKn3Ao);
[Games Understood at a Glance](https://www.youtube.com/watch?v=YISKcRDcDJg);
[Designing Fall Guys](https://www.youtube.com/watch?v=4lMFTf-FXzM).

**X and linked articles:**
[Emil Kowalski's animation standards](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md)
([post](https://x.com/emilkowalski/status/2084981497220456650));
[You don't need animations](https://emilkowal.ski/ui/you-dont-need-animations);
[Building a drawer component](https://emilkowal.ski/ui/building-a-drawer-component);
[Building a toast component](https://emilkowal.ski/ui/building-a-toast-component);
[Rauno Freiberg's interface guidelines](https://raw.githubusercontent.com/raunofreiberg/interfaces/main/README.md);
[jh3yy on the iOS haptics switch](https://x.com/jh3yy/status/2028544698055299220);
[pugson on its patch in Safari 26.5](https://x.com/pugson/status/2038938647991337433);
[Andy Allen's satisfying checkbox](https://x.com/asallen/status/1536475821757431808);
[LocalThunk on Balatro's cards](https://x.com/LocalThunk/status/1860092451660398933);
[XSpaces on reactions](https://x.com/XSpaces/status/1494808468791906305);
[Roblox on emoji reactions above avatars](https://x.com/Roblox_RTC/status/2125854915948097905);
[Liveblocks on Vercel Ship's live reactions](https://liveblocks.io/blog/how-vercel-used-live-reactions-to-improve-engagement-on-their-vercel-ship-livestream);
[Jackbox's start button](https://x.com/jackboxgames/status/1243526644222042122).

**GitHub (read, not added):**
[emilkowalski/vaul](https://github.com/emilkowalski/vaul) (MIT; the sheet rules);
[KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) (MIT; candidate for sound);
[tijnjh/ios-haptics](https://github.com/tijnjh/ios-haptics) (MIT; the switch trick and its limits);
[brunosimon/folio-2025](https://github.com/brunosimon/folio-2025) (MIT; sound spam guard, pooled confetti);
[kevinshen56714/SkyOffice](https://github.com/kevinshen56714/SkyOffice) (MIT; prompt in front of the player);
[pmndrs/math](https://github.com/pmndrs/math) (MIT; closed-form spring);
[Hubs-Foundation/hubs](https://github.com/Hubs-Foundation/hubs) (MPL-2.0; name tags for recent speakers);
[workadventure/workadventure](https://github.com/workadventure/workadventure) (AGPL: ideas only, no code);
[vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) (MIT; the checklist).

What could not be verified: anything that needs a real phone (keyboard behaviour, haptics,
pinch), and the X claims about iOS versions, which come from posts and READMEs, not Apple.

## Two versions compared (30 December 2026)

Codex's lounges (commit 9dc43de) beside this branch, all seven rooms, 24 simulated guests, at
1440 by 900 and on an emulated 390 by 844 phone.

| Question | Codex's version | This branch before | Now |
| --- | --- | --- | --- |
| Do people and tables stand out? | Better: plain floors | Busy floors in Coral club and on the terrace | Plain paths, 7 puddles instead of 20 |
| Is each room its own place? | Much the same room in other colours | Better: seven different plans | Kept |
| Can you read who is who? | Small whole bodies | Larger faces, pale colours | Larger faces, strong colours |
| Whole-room view | A third of the screen empty, people as dots | The same | Fills a desktop screen (a phone's width already limited it), faces stay, you are marked |
| Does it say what is where? | Large painted boards in two rooms | Small painted boards in two rooms | Names in every room that can be tapped |
| Buttons, party on a phone | 18, covering 30% | 21, covering 36% | 16, covering 27% |
| Buttons, Frat House on a phone | 18, covering 28% | 18, covering 28% | 14, covering 21% |
| Triangles drawn, close up | 90,000 to 129,000 | 26,000 to 58,000 | 26,000 to 58,000 |

The Persian salon is the same room in both versions and is still the plainest of the seven.

What makes a roomy social map easy, from Gather, Kumospace and Club Penguin: small corners to talk
in, a few landmarks, one clear path, it is obvious what can be touched, and a few hidden things.
The beach house sample follows that list.
