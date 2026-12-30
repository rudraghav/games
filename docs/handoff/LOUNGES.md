# Lounges and house parties

[Handover index](README.md) · [Release checks and open assignments](VERIFICATION.md)

**Handover for the V29.1 application, 29 December 2026.** A good first visit gives two people something to do together before anyone chooses a game. A successful longer visit lets them split into different games, talk with consent and meet again without trading another invitation. The most important design question for a new feature is who else can see, hear or join it.

Start with [Frat House](https://games-seven-black.vercel.app/lounge?zone=frat) for the most varied walk, [Dune Palace](https://games-seven-black.vercel.app/lounge?zone=dunes) for spatial music, and the [Persian salon](https://games-seven-black.vercel.app/lounge) for the original social loop. See the [current build record](../evidence/lastlocal29-2026-12-28/README.md), [product contract](../PRD.md), [lounge module guide](../../apps/web/src/features/lounge/README.md) and [party walkthrough](../PRIVATE_PARTIES.md).

## Choose the right kind of gathering

| Player intent | Path and authority | Important limit |
| --- | --- | --- |
| Visit a public place | Home → **Explore lounges** → choose a destination. The API grants a ticket for an instance. | A shared place link can send friends to separate copies. |
| Play a listed game | In a public lounge, walk up to a table or use the list. Join or watch through the ordinary room flow. | Sitting on a cushion alone never claims a match seat. |
| Keep a group together | A linked host chooses **Host a party** or converts an eligible unlisted friends lobby. Join through the party's door. | The party path identifies an existing visit. It cannot admit a new person. |
| Start multiple independent games | **Tables** inside a private party. The main room owns membership and up to three additional tables. | Each guest has one current game table. Walking past another is safe. |
| Play a house activity | **House games** → a Frat House game → house opponent or two players sharing one device. | No network opponent, server ranking or party-wide match state. |
| Play Last Local | Cabinet, **Quick join**, list or private **Arcade**. | A wave challenge starts another local run. A radar audience does not join the simulation. |

The URL helpers in [lounge-path.ts](../../apps/web/src/shared/lounge-path.ts) generate public paths, watch paths and member-only party paths. Preserve that separation in copy, share buttons and analytics. Never put an invitation, account identifier or party credential into a public destination URL.

## Tour all seven places

The [server registry](../../backend/app/lounge/zones.py) controls which public games belong where. The [destination model](../../apps/web/src/features/lounge/world/model/destinations.ts) supplies the labels, landmark and action. [Furniture](../../apps/web/src/features/lounge/world/destination-furniture.ts), [scenery](../../apps/web/src/features/lounge/world/scenery.ts) and [landmarks](../../apps/web/src/features/lounge/world/landmarks.ts) give a place its visual identity.

| Destination | What to look for and do | Public table selection |
| --- | --- | --- |
| Persian salon · `salon` | Inlaid octagonal tea tables, hearth seating, a wandering cat and crackling fire. Raise a glass and have someone nearby clink. | Card games including Uno, Deal, Hold'em, Bluff and 29. |
| Monsoon terrace · `terrace` | Bamboo trestles with a rain gap, rooftop rain and a lantern stand. Release three lanterns. | Social prompts, including Hot Seat, Would You Rather and Two Truths. |
| Moonlit garden · `garden` | Irregular stone slabs, lily seats, water and bamboo chimes. Feed koi at the pond. | Four in a Row, Boop, Mancala, Checkers and Reversi. |
| Coral club · `reef` | Scalloped shell tables, underwater ambience and a pearl shell. Blow bubbles. | Azul, Gem Market and Liar's Dice. |
| Starlight observatory · `stars` | Azimuth dials, brass instruments and star chimes. Align planets on the orrery. | Word Agents, Housie and Quiz Night. |
| Dune Palace · `dunes` | Visit two stages, a camp and a chai stall. Light the mirror tower's beacons. | Activity venue. No public catalogue games assigned. |
| Frat House · `frat` | Move between rooms, climb the stairs, try four house games, use the bar or visit the firepit. Rally at the trophy. | Activity venue. No public catalogue games assigned. |

**Where the repetition comes from.** Terrace, garden, reef and stars inherit the salon layout, remove the hearth anchors and add a central solid landmark. Changing the table mesh or skyline leaves most walking routes familiar. Dunes and Frat use dedicated station and seating layouts. For another truly different floor plan, preserve stable table identities while changing circulation, sightlines, landmarks and interaction points together.

### Frat House route

1. Open **House games** and use **Jump to…**. Section selection browses destinations without moving you. Choose a stop to walk there or start its activity. On a narrow screen, repeat via **List view**.
2. **Downstairs** has a drinks bar, DJ booth and dance floor. Chai, coffee and soda each have two mixes. Others can see the base drink. The recipe stays local. Each listener can independently change the DJ or loft record. The downstairs light tiles support a local public dance. Party dance steps can be shared.
3. **Game rooms** offer Beer pong, Flip cup and Pool. **Upstairs** adds Darts and the Vinyl loft. Beer pong targets cups, Flip cup needs three successful flips, Pool races to four balls and Darts scores three throws. See [house rules](../../apps/web/src/features/lounge/world/commons-games/rules.ts) and [pool physics](../../apps/web/src/features/lounge/world/commons-games/pool.ts). Keep the four match stations first in the model array because they have separate animated meshes.
4. Take either stair to the gallery. The loft, chapter library and darts gallery share the upper strip. [house.ts](../../apps/web/src/features/lounge/world/model/house.ts) derives one elevation from each horizontal position. The loft rises 1.8 world units over two sloping stairs. This supports a split level. Adding a basement directly below a walkable room would require another way to distinguish floors in presence, placement, audio and hit testing.
5. **Backyard** → bonfire. Lift a marshmallow after three seconds for golden, six for dark, or start again at eight when it burns. Untimed play takes two turns. Add chocolate and crackers and take the s’more. Others receive the sweet token. [HouseActivities.tsx](../../apps/web/src/features/lounge/world/HouseActivities.tsx) owns this sequence.

### Dune Palace route

The Rajasthan festival inspiration comes from [Ocupus's Magnetic Fields stage design](https://ocupus.in/work/magnetic-fields-festival-2024). This fictional courtyard uses original geometry and two local loops. In **Festival map**, compare the Palace stage under the arches with the Afterglow tent. Enable game sounds and walk between them. Check the transition in gain and camera-relative pan. Then try the camp roast and carry a drink away from the chai stall. These are four stops, with two music sources. There is no broadcast performance schedule or synchronized DJ control.

The [station list](../../apps/web/src/features/lounge/world/model/venues.ts) ties dimensions and approach points to the [guide](../../apps/web/src/features/lounge/world/VenueGuide.tsx) and [floor plan](../../apps/web/src/features/lounge/world/VenuePlan.tsx). Keep the [palace geometry](../../apps/web/src/features/lounge/world/palace.ts), [animated parts](../../apps/web/src/features/lounge/world/venue-motion.ts) and [sound sources](../../apps/web/src/features/lounge/world/venue-audio.ts) aligned. For each new prop, check that the path ends outside its collision footprint and the list offers an equivalent action.

## Public admission, movement and safety

[Access](../../backend/app/lounge/access.py) supports off, owner, allow-list and everyone. Everyone includes authenticated guest sessions. Directory visibility in the build is only discovery. [LoungeService](../../backend/app/lounge/service.py) checks eligibility, capacity and restrictions. The owner moderates zones. A linked account is required to start or list a public table and to report someone. Guests can walk and speak by text where admitted.

- **Arrival.** The client reads `GET /v1/lounge/zones`, then requests entry for the chosen zone. Assignments prefer a busy instance below the soft threshold of 40. The hard cap is 50. Tickets last 300 seconds with renewal after 120 seconds. A failed admission needs a visible recovery path. A stale ticket must never preserve interaction rights.
- **Movement.** [LoungeWorld](../../apps/web/src/features/lounge/world/lounge-world.ts) handles walking, navigation, seating and remote visitors. [Transport](../../apps/web/src/features/lounge/world/transport.ts) uses private Supabase Realtime in hosted public lounges. The local BroadcastChannel path is useful for same-browser checks. Position is transient. A sender claim alone cannot establish identity or grant voice or game access. Roster, presence and block state govern visibility.
- **Traffic.** [BroadcastMotion](../../apps/web/src/features/lounge/world/model/broadcast-motion.ts) coalesces movement, suppresses solo sends and adjusts pacing to connection count. Each mover sends at most five times per second. The hosted pacing target is 70 delivered events per second per instance. Corrections, joins and interactions complicate that target. Measure network traffic with separate connected clients.
- **Chat.** Normalized public bubbles have a 140-character limit. The server sends to eligible individual inboxes in the instance. The client applies earshot and mute. A nearby bubble is therefore unsuitable for confidential communication. Use block for unwanted contact and the reporting flow for review. Keep names, transcripts and credentials out of diagnostics. The guestbook is separate from passing chat. The photo booth composes a picture of participants on each device.
- **Seats.** Six physical table identifiers in directory order are `t3`, `t6`, `t2`, `t5`, `t1`, with 6, 4, 6, 5, 6 and 4 cushions. The public directory exposes only listed eligible rooms. Match admission, player capacity and viewer-specific hands belong to the room service. See the [layout parity tests](../../backend/tests/test_lounge_tables_match_layout.py).

## Private party lifecycle

Start with [PartySetup](../../apps/web/src/features/lounge/PartySetup.tsx), [PrivateParty](../../apps/web/src/features/lounge/world/PrivateParty.tsx) and [RoomService](../../backend/app/rooms/service.py). The host names the gathering, chooses a space and a **People limit** from 2 to 30. Count the host, spectators and main-table bots. Game seats are a separate choice.

| Door or action | Expected outcome |
| --- | --- |
| Anyone with the link | A forwarded current invitation or code can admit an eligible guest. |
| Invited usernames only | The visitor must use the invited account. |
| Ask to join | Host admits or declines. A guest checks approval to enter. Requests and single-use approvals each expire after ten minutes. Neither reserves a place. |
| Change rule or replace invite | Rule changes clear outstanding invitations, requests and approvals. Returning to link entry rotates the link and code. Existing members keep their places. |
| Lock, remove or ban | A lock blocks new arrivals while members can return. Removal ends current access. An active ban also refuses re-entry. |
| Gather or change space | Each guest chooses whether to approach the host. Moving venues preserves membership, games and invitations. Check destination access for each guest. |
| End party | Finish active side games first. A main game survives as an unlisted room. An empty gathering closes. |

**Just hang out** starts before a game with four logical tables. Only the party host opens Table 1. Members can open Tables 2–4 even while Table 1 is empty. A waiting seat can be relinquished on switching. Active players must use the game's leave flow or finish the round. Spectators can move. Returning to the floor preserves the seat and game clock. Child tables cannot invite outsiders. See [table decisions](../../apps/web/src/features/lounge/world/model/party-tables.ts) and [server tests](../../backend/tests/test_party_tables.py).

[PartyFloor](../../apps/web/src/features/lounge/world/PartyFloor.tsx) and [PartyStage](../../apps/web/src/features/lounge/world/PartyStage.tsx) reuse the scene with a private roster. Private poses go through an authorized room pulse. The latest pose can persist until cleanup. Display drops inactive visitors after ten seconds. [Pacing](../../apps/web/src/features/lounge/world/model/party-pacing.ts) targets 2 s idle, 1.2 s walking and 1.08 s during active voice, circles or dance. A change hint requests a fresh authorized read. It carries no permission or match state. The [earlier experiment](../evidence/lounge-motion/README.md) fell back to polling above six visitors. Current `motion_targets` still signals a bounded subset in larger groups. A sender with six eligible peers wakes four, and one with 29 wakes one. Near peers get priority, with a rotating slot when the budget permits. Everyone reconciles on later pulses. See [fan-out tests](../../backend/tests/test_party_change_hints.py).

### Who hears what

- **Dance** offers sway, bounce or spin. Joining copies a step once. Everyone can choose their own audio. The shared beat does not need microphone permission. Reduced motion keeps the controls and steady feedback.
- **Circle** requires consent for two to four guests. An offer expires after 30 seconds. Keep at most eight notes from the last minute, each up to 160 characters. Membership changes clear the thread and require fresh voice consent. Party hosts cannot read other circles by virtue of hosting. See [circle service](../../backend/app/rooms/circles.py).
- **Voice** is an optional private-party capability, disabled by configuration default. Check server eligibility and the live environment before promising availability. It requires a Google-linked adult who explicitly confirms eligibility. Start by listening. Microphone consent is separate. Hold to talk, release to stop. Nearby eligibility requires distance strictly under seven units and recent reciprocal presence. Circle voice uses a different audience. See [server grants](../../backend/app/rooms/voice.py), [client session](../../apps/web/src/features/lounge/world/model/party-voice.ts) and [voice checks](../PARTY_VOICE.md).
- **Play inside the party** parks the avatar while preserving an existing voice session. Navigating to a separate game page, hiding the tab or changing audiences ends that consent. Do not infer provider delivery from signed SDK files or the simulated microphone rehearsal.
- **Arcade** loads [Last Local](../LAST_LOCAL.md) independently. A public host may opt into sharing a radar. A private circle can send an invitation to try a seeded wave. Private parties have no radar. Friends at a private party can share a run once [team runs](../TEAM_RUNS.md) are released.

## Rendering and regression checks

**Controls.** Tap to walk or select. Drag on touch to bring up the joystick. Pinch or use the wheel to zoom. Arrows or WASD steer. Enter opens a nearby interaction. Plus and minus change zoom, and zero resets framing. Test portrait and landscape, overlays open and closed. A WebGL failure should leave list navigation usable. The lounge and arcade own separate rendering surfaces.

**What changed.** The [original MVP](../LOUNGE_ARCHITECTURE.md) used avatar circles. Early party walkthroughs covered five spaces. V23 added animated station details, V24 separated colour and canvas lifecycles, V26 introduced room-specific furniture and split-level geometry, V27 refined navigation, and V28 refined stage lighting and props. V29 renders articulated bodies in a shared batch at room zoom. Dots and group counts remain at overview scale. On 30 December 2026 the overview was fitted to the screen, kept everyone's face, and gained place names. People have been round pictures, not bodies, since 29 December 2026. Start at [SalonScene](../../apps/web/src/features/lounge/world/SalonScene.tsx), [guest figures](../../apps/web/src/features/lounge/world/guest-figures.ts) and [seat poses](../../apps/web/src/features/lounge/world/model/sitting.ts).

| Check | Pass condition and evidence |
| --- | --- |
| Crowd focus and seating | Tap a count while walking. Let the original walk finish. Start a new walk, use keys or joystick, or reset. Camera follows you again. Tap your seated figure, then a neighboring guest. Only the latter opens person controls. Inspect bench, loft, ring, shadow and held drink. |
| Visual budget | V29.1 measured 220.6 KiB compressed lazy lounge JS against 260 KiB, 665.4 KiB textures against 768 KiB. Frat and Dunes cap backing pixels at 2.4 million, other rooms at 3.6 million. More geometry increased cost in some scenes. Check on a phone before raising detail. |
| Public fallback | Run [destinations](../../tests/browser/destinations.spec.ts) and [lounge](../../tests/browser/lounge.spec.ts) on an isolated development server. Include context loss, list actions, touch reach and the untimed bonfire. |
| Private isolation | Run [party social](../../tests/browser/party-social.spec.ts), [three-friend integration](../../tests/browser/party-integration.spec.ts) and [voice rehearsal](../../tests/browser/party-voice.spec.ts). Recheck old links after a rule change, simultaneous final-seat attempts, blocked pairs and a removed member reconnecting. |
| Release boundary | [V27](../evidence/lastlocal27-2026-12-28/README.md) recorded migration [b6f841cd209e](../../backend/alembic/versions/b6f841cd209e_social_parties.py) after `a92f6d3b7ce1`. V29.1 needed no new schema. Do not rerun the historical build migration. |

**Open checks in order.** First, verify foreground movement on the live site. The V29.1 Mac reported a hidden page and zero animation frames on a control page. Local pixel checks and guest UI checks passed, but live lounge motion remained unverified. Second, test physical touch, native photo saving, heat and sustained frame pacing. Third, use consenting accounts on separate devices for admission, audience changes, latency and actual speech delivery. Record the device, rendered view, human connection count, control used, observed result and any reproduction steps.

**Next design experiment.** Prototype a new walking route in one of the four salon-derived spaces. Compare time to find a friend, join a table and return using both the map and the list. Keep the existing social and game contracts. Expand the layout only after those tasks work in both orientations.
