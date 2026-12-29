# Games design and interaction handover

[Handover index](README.md) · [Release checks and open assignments](VERIFICATION.md)

**Baseline · 29 December 2026 · V29.1**

Use this guide to decide which interaction owns a screen, where to make a change, and what to test. [Application flow](../APP_FLOW.md) covers routes and transitions. [UI system](../UI_UX_SYSTEM.md) and [craft checks](../UI_CRAFT.md) hold the longer design history. For current behaviour, check the linked components, styles and tests. Older evidence records a particular build.

## 1. What the player should understand in five seconds

| Surface | First question | What should survive a redesign |
| --- | --- | --- |
| Games | What can I play with this group? | Recognisable covers, player count, duration, search, one set of filters and a fast way to join by code. |
| Game page | Can I start, practise or invite friends? | A clear launch choice, illustrated rules and a way back. Opening a page creates no match. |
| Lobby | Who is here and what are we waiting for? | Seat status, invitation access, Ready, and a single clear host action when the group can start. |
| Table | Whose move is it, what can I do, what just happened? | The legal action, private hand or piece, current state and latest public move. Chat and rules can yield space. |
| Lounge | Where am I and what can I do here? | People, paths, seat availability, nearby actions and an equivalent list route to important destinations. |
| Last Local | Where is my character, which threat arrives first and can I shoot? | Unobstructed aim, incoming danger, ammunition and thumb space. Menus can carry detail between runs. |

## 2. Visual system and ownership

The catalogue and room shell look like a warm games lounge. The art supplies the personality. A recognisable board, an actual hand, a reading spread or a landmark should occupy the space that a generic promotional panel would consume. In the interface, group by distance, then by a change in surface, then by a line. Use one filled body action when there is a clear next step. Keep repeatable, equivalent choices visually equivalent.

[Root layout](../../apps/web/src/app/layout.tsx) supplies the fonts and the persistent lounge dock. [Global CSS](../../apps/web/src/app/globals.css) imports Tailwind and [the theme](../../packages/ui/src/styles/theme.css). Inspect the final cascade at the target width. Family sheets and game-specific controls can override the base styles.

| Decision | Current implementation |
| --- | --- |
| Type | DM Sans for reading and controls. Fraunces for display headings. The home heading scales from 26 to 38 px. The shell uses 400, 500, 600 and 700. Use tabular numerals for changing counters. |
| Ground and text | `--color-canvas` #F6F3ED, `--color-surface` #FFFCF7, `--color-ink` #272A25, `--color-ink-muted` #62665B, `--color-border` #DDDCD2. |
| Signals | Sage #4D6550 for the primary action, coral #DB654D for emphasis, pine #21493C for felt and plum #69506D for Tarot. Pair colour with text or shape. Check normal text against its actual background at 4.5:1. |
| Space and shape | `--space-1` through `--space-7` are 4, 8, 12, 16, 24, 32, 48 px. Small, control, card and panel radii are 8, 12, 20, 28 px. Preserve the physical shape of pieces. |
| Focus and targets | Base focus is a 3 px #AF7535 outline with a 4 px offset. Button minima are 40, 46, 52 px for sm, md, lg. Icon controls are 44 px square. A small button needs extra space or a larger variant to meet the 44 px phone target. |

### Reuse before introducing a new control

- [Shared components](../../packages/ui/src/components/) include `Button`, `ChoiceGroup`, `SegmentedTabs`, `Menu`, `HorizontalRail`, `Hand`, `Seat` and `GameTile`. [Button](../../packages/ui/src/components/Button.tsx) disables itself and sets busy state when pending. Supply a meaningful pending label too. Keep icon actions named.
- [Modal](../../packages/ui/src/components/Modal.tsx) uses a Radix portal and remembers the opening element. Returning focus to a removed opener or behind a second dialog breaks chained flows. Test Escape, closing by touch and the next Tab stop.
- Use [RoomDialog](../../apps/web/src/shared/RoomDialog.tsx) for setup, [GameArt](../../apps/web/src/shared/GameArt.tsx) for catalogue artwork and [TableDecisionPanel](../../packages/ui/src/components/TableDecisionPanel.tsx) for decisions where the board must remain visible. Preserve the existing feature boundary when sharing a primitive.
- [Control feedback](../../packages/ui/src/styles/polish.css) uses `--ease-out`. [Card motion](../../packages/ui/src/styles/card-motion.css) presents a change already made. A fast second action must work before a flourish ends. With reduced motion, verify the same result, receipt and focus location.

## 3. Discovery, starting and returning

[Home](../../apps/web/src/features/lounge/Lounge.tsx) owns Games and Your games. A time-sensitive invitation can appear above the heading. A compact Continue line handles a current session. Join stays in the header, with Create room under More. Where lounge access permits, a House party card leads the library with Host a party, Explore lounges and Join by code. Preserve the distinction between a destination, an invitation and an existing membership.

[GameLibrary](../../apps/web/src/features/lounge/GameLibrary.tsx) uses [occasions](../../apps/web/src/features/lounge/occasions.ts) and [search](../../apps/web/src/features/lounge/catalogue-search.ts). All, Quick with bots, With friends, Two players, Solo and For teams answer group questions. Search handles game kinds, names, aliases and limited typo recovery. Empty results have **Show all games**, which resets the filter and refocuses search. The result count is announced through a status region. Keep a query and occasion intact when moving to Your games and back.

[Home CSS](../../packages/ui/src/styles/home.css) uses two columns, then three at 620 px, four at 960 and five at 1200. Pop Tarot leads the unfiltered grid once, after the House party card where the lounges are open. Its featured action still opens the game page. [Last Local](../../apps/web/src/features/lounge/home-games.ts) adds one local title to the generated list and links directly to the shooter. Do not add it a second time to room setup.

[Game entry](../../apps/web/src/features/game-entry/README.md) separates browsing from committing. Play with friends fixes the game in setup. Variable-size bot tables ask for a count. Fixed-size tables state it on the action. Rules & tutorial can open without starting play. A launch request reuses its identifier after a lost response. Keep the same visual intent through a retry, block duplicate taps and avoid sending someone back to a match they already navigated away from.

## 4. The table must stay playable

[Room](../../apps/web/src/features/room/Room.tsx) owns the header, connection state, turn notice, tools and results. [Game modules](../../apps/web/src/games/README.md) render the current viewer’s permitted state. Keep hidden cards, unrevealed votes and private clues out of tooltips, accessible names, spectator views and animations as well as visible text.

- [TurnNotice](../../packages/ui/src/components/TurnNotice.tsx) covers the situation. [DecisionDock](../../packages/ui/src/components/DecisionDock.tsx) holds the move. Avoid repeating “Your turn” above every choice. Use stable footprints or `fit` where controls must grow.
- [Pinning](../../apps/web/src/features/room/pinned-dock.ts) reserves actions first. Hands join in reverse page order while the stack fits a 55% allowance. The allowance calculation subtracts at most 64 px for the peek area. Mark the hand with `.private-hand` or `data-viewer-pin="hand"`. Test a long hand alongside an unusually tall move.
- At 1100 px and up, [Room tools](../../apps/web/src/features/room/RoomTools.tsx) use a side rail and panel. Below that, test the sheet, peek bar and unread count. The panel must leave the current move reachable. Test arrow navigation, Home, End, Escape and focus return with a pending action.
- [Deal](../../apps/web/src/games/deal/README.md) is a useful decision example. A money card with banking as its sole action can bank directly. A multi-use card needs an explicit choice. Show up to three choices, expand to the full set and preserve a half-completed swap when collapsing it.
- For boards, expose positions as named read-only elements and give keyboard stops to legal moves. Compare the overview and the playable board after refresh. The [public screen](../../apps/web/src/features/room/screen/) needs a separate audience check. For [Tarot](../../apps/web/src/games/tarot/README.md), preserve the order of the question, drawn card, interpretation and saved reading. Keep the spread private.

## 5. Spaces and combat need different touch behaviour

### Walking through a room

[Map input](../../apps/web/src/features/lounge/world/map-input.ts) separates tap, drag, pinch and wheel. [Camera geometry](../../apps/web/src/features/lounge/world/model/camera.ts) turns a portrait viewport under 700 px by a quarter turn. Far is below 28 CSS pixels per world unit, close starts at 80. Check thumb direction, sound panning and label placement after a rotation.

The older design text describes medallions. In V29.1 [SalonScene](../../apps/web/src/features/lounge/world/SalonScene.tsx) draws [articulated guests](../../apps/web/src/features/lounge/world/guest-figures.ts) at room scale, keeps badge and speaking cues and uses dots and counts in the overview. The camera normally follows the visitor. Tapping a count inspects that group and allows a walk already underway to finish. A new route, steering, Fit or overview returns to following. Test this with the group on the opposite side of the room.

[Seat poses](../../apps/web/src/features/lounge/world/model/sitting.ts) offset the visible body from the walk target. Check the feet, shadow and ring together, then tap your own seated face. No table or floor action should fire. Repeat on both floors, on a bench and at a low cushion. Compare the [booth before](../evidence/lastlocal29-2026-12-28/dj-v28.webp), [booth after](../evidence/lastlocal29-2026-12-28/dj-v29.webp), [upstairs seat](../evidence/lastlocal29-2026-12-28/frat-loft.webp) and [bench](../evidence/lastlocal29-2026-12-28/salon-bench.webp).

### Surviving a wave

[Last Local styles](../../packages/ui/src/styles/last-local.css) scope the dark, high-contrast display to `.ll`. Its paper, gold and felt tokens are #F6F2E7, #F2B76A and #121519. Keep the environment quieter than entities, shots and imminent threats. Compare [Tokyo before](../evidence/lastlocal29-2026-12-28/tokyo-v28.webp) and [after](../evidence/lastlocal29-2026-12-28/tokyo-v29.webp) with 97 enemies. The [Open Field portrait](../evidence/lastlocal29-2026-12-28/open-field-portrait.webp) deliberately leaves open ground.

The Armory separates browsing and detail at portrait widths up to 619 px and at any width up to 519 px. Preserve rack position, family selection, previous/next controls, the [test range](../../apps/web/src/games/last-local/armory-range.ts) and visible Equip action. Check 320 × 700, 568 × 320 and 844 × 390. A successful standalone landscape screenshot says little about a portrait selection followed by a rotation.

[Touch options](../../apps/web/src/games/last-local/touch-controls.ts) support three sizes and floating, low or high placement. Exercise two simultaneous pointers, release either first and resume after pause. Verify arrow aiming, manual and auto fire, ammo and weapon cycling separately. [Label space](../../apps/web/src/games/last-local/label-space.ts) measures control bounds on layout changes. Check boss warnings, a wrapped pickup message and a reload at the same time. New per-frame DOM measurement would undermine that design.

### Sound has separate owners

[Room cues](../../apps/web/src/features/room/room-sounds.ts) load on opt-in and can offer sound after a played match. [Destination audio](../../apps/web/src/features/lounge/world/destination-audio.ts) uses proximity. [Party voice](../../apps/web/src/features/lounge/world/PartyVoice.tsx) has its own permission and audience controls. [Shooter audio](../../apps/web/src/games/last-local/audio.ts) layers weapons, impacts and ambience. Confirm mute, pause, leaving and re-entry in each context. Enabling game sound must never activate a microphone.

## 6. Experiments and unfinished design work

| Evidence | What to retain or investigate |
| --- | --- |
| [Earlier catalogue](../evidence/home-minimal-2026-11-23/README.md) and [later revision](../../apps/web/src/features/lounge/README.md) | Repeated rails made the old phone page about 7,300 px tall. One grid brought that iteration to 3,129 px. The later page also removed the three-action introduction. Re-measure current discovery before changing the hierarchy. |
| [Setup before](../evidence/room-setup-2026-11-02/before-create-320.webp) and [after](../evidence/room-setup-2026-11-02/create-320-base.webp) | Move optional settings behind a disclosure. Check that temporary palette and rule choices survive reopening. These are historical captures. |
| [Tarot touch trial](../evidence/tarot-table-touch-2026-11-22/README.md) | Overlap the printed cards while keeping hit regions distinct. Check the ends of the rail and the ability to inspect a drawn card without hover. |
| [V29.1 measurements](../evidence/lastlocal29-2026-12-28/README.md) | Frat House geometry rose from 23,298 to 91,102 triangles at room scale. Minimum draw calls stayed at 23. Profile a dense foreground session before increasing hair, fabric or prop detail. |

**Suggested next passes, in order**

1. Reproduce crowded states on a visible browser and a physical phone. V29.1 had a hidden Safari page during live checks. Local fixed-clock renders establish drawing and input logic. They leave sustained frame pacing, finger comfort and live party motion open.
2. Audit small interactive labels at actual layout size. The historical Mancala warning conflates count and caption. [MancalaPit](../../packages/ui/src/components/MancalaPit.tsx) places the number in `strong`, while [board CSS](../../packages/ui/src/styles/library.css) sizes a separate caption. Check the computed styles on the board and overview. Check compressed Armory labels and cycle controls under the same conditions.
3. Prototype improved silhouettes on a six-person dance floor, then check a 50-person room, far zoom, reduced motion and the list route. Preserve readable faces, distinct outlines and visible gestures at play scale. Compare the same camera and seat coordinates before choosing a higher-cost asset.

### Verification checklist for the next change

- Record revision, browser, visibility, viewport, zoom, input, motion setting, map or game, viewer role and the exact starting state. Use synthetic identities. Keep invite links and private player data out of captures.
- Test 320, 390, 768, 1024 and 1440 px widths. Include 1099 and 1100 for room tools. Verify focus, text wrapping, intended rail scrolling, keyboard access, tap size, safe areas and no page overflow.
- Start with the relevant cases in [discovery](../../tests/browser/dashboard-refinement.spec.ts), [launch](../../tests/browser/game-entry.spec.ts), [toolbar](../../tests/browser/room-toolbar.spec.ts), [board accessibility](../../tests/browser/board-accessibility.spec.ts), [destinations](../../tests/browser/destinations.spec.ts) and [combat](../../tests/browser/last-local.spec.ts). Use the [browser setup](../../tests/browser/README.md) for local sessions.
- Save matched scene crops and full screens with HUD, dialogs and labels. The renderer captures above omit HTML. Record what you saw locally, on the deployed route and on hardware separately.
