# Experiments, releases and trade-offs

[Handover](README.md) · [Project history](../HISTORY.md) · [Detailed development journal](../../progress.txt) · [Reference register](REFERENCES.md)

Use this page to avoid reopening decisions without evidence. The V numbers below refer to the Last Local release sequence. Earlier House Party release numbers form a separate timeline. Some versions were tested locally and shipped together later.

## The Games shell and the social world

| Observation or request | What changed | What to keep testing |
| --- | --- | --- |
| Even the earlier fourteen-tile home page was a long scroll on a phone | Added text, category and group-size discovery, one announced result count, consistent tiles and choice controls. See [the original review](../DESIGN_REFERENCES.md). | With 39 entries, try a typo, an alias, an empty list and a one-handed return from a game. Do not treat a longer grid as a discovery fix. |
| Teaching and playing used to compete for attention | A tutor can explain the next action in an actual session. Board overviews expose public positions to assistive technology and leave legal move controls in one place. See [flows](../APP_FLOW.md). | An explanation must match the committed move and bot response. Check every seat for hidden information. |
| An ordinary room gives friends little to do while waiting | The [original lounge plan](../LOUNGE_ARCHITECTURE.md) led to a shared place with a map, an equivalent list, seats, listed games, nearby chat and lightweight social actions. [First release](../evidence/houseparty1-release-2026-12-02/README.md). | Walking near a table, sitting and joining a match are three different actions. Preserve the difference. |
| Better art alone did not solve first-visit uncertainty | The [December review](../LOUNGE_EXPERIENCE_REVIEW.md) examined arrival, conversations, sitting, panels and crowds. It prioritised contextual actions, legible names, reactions, motion and acknowledgement. [Later release](../evidence/houseparty11-release-2026-12-11/README.md) documents the photo booth, guestbook and hearth audio. | On a phone, check whether a new guest can identify themselves, do one social action and undo or leave it. A local image capture cannot establish native sharing. |
| Private parties require membership across several games | The [earlier five-space integration](../PARTY_INTEGRATION.md) rehearsed rooms, tables, chat, circles, audio and play together. [Movement experiments](../evidence/lounge-motion/README.md) explored lower update delay. | Keep the five-space walkthrough as historical evidence. Recheck the current seven-zone registry, private permissions, bounded notifications and real voice separately. |

## How Last Local evolved

### First playable through V15 · 22 December

- **V4, `99eba0b`.** The [first Games integration](../evidence/lastlocal4-2026-12-22/README.md) put 28 maps and 60 weapons behind a home tile and dedicated route. A self-contained build made quick tests possible. The maintained product is now the Games module. Avoid fixing a stale exported HTML copy.
- **V5 and V6.** More scenery did little to change decisions. [Contracts and local elites](../evidence/lastlocal5-2026-12-22/README.md) gave the early maps objectives. The [combat pass](../evidence/lastlocal6-2026-12-22/README.md) tackled early input, moving crowds, sound direction and supplies. A brief input buffer accepts a fresh press near the end of a cooldown. Test release, pause and weapon swaps for accidental extra shots.
- **Through V9.** The original armory felt cramped on touch. The [phone and overhead pass](../evidence/lastlocal9-2026-12-22/README.md) combined a clearer picker and weapon pickups with two overhead arenas. Directional dodges, timing a reload and recovering a weapon left at a station made movement matter. Verify with the longest names and narrowest screens.
- **Through V12.** [Four further overhead arenas and larger Siege waves](../evidence/lastlocal12-2026-12-22/README.md) brought the total to 34. Players wanted both a route with upgrades and a vast field containing only enemies and supplies. Open Field deliberately breaks the extraction pattern. Avoid applying contracts, station requirements or an end gate globally.
- **Through V15, `83284a8`.** The visual brief changed from the shorthand “32-bit” to a precise goal of immediate overhead play at current display resolutions. [Character and motion work](../evidence/lastlocal15-2026-12-22/README.md) increased clarity. Bot practice and a separate LAN path explored teamwork. The hosted app does not offer a general online friend session.

### V16–V23 · combat and places

| Release | Experiment and result | Limitation or next decision |
| --- | --- | --- |
| [V16–19](../evidence/lastlocal19-2026-12-22/README.md) | Combined touch and combat improvements with the lounge arcade, seeded challenges and spectator radar. The short sweep fired 80 weapons across 34 maps. A longer script cleared 33 structured destinations. | A second player trying the seed is an independent simulation. Backgrounded fixtures paused. A passing synthetic pointer check does not prove a physical thumb can reach the controls. |
| [V20](../evidence/lastlocal20-2026-12-27/README.md) | Profiled a repeated encounter, reduced work in dense waves and kept threat feedback near the player. Busy simulation p95 dropped from 432.08 to 180.71 microseconds per step. Checked comparable replays. | That is CPU time for a step. Painting, audio, GPU, display, network and input latency are separate. |
| V21, `e4c9575` | Independent keyboard aim, a fire toggle, carried weapons and automatic collection made a laptop viable without continuous mouse aiming. Free travel removed the artificial perimeter from solo Open Field. | Preserve E for explicit interactions or the manual pickup mode. Test diagonal retreat and sustained travel well beyond the spawn point. |
| [V22](../evidence/lastlocal22-2026-12-27/README.md) | Freezing then shattering enemies gave players a reason to cycle weapons. A desert festival and a house with local games extended the social map beyond changes of decor. | Public game distribution and private party tables have different rules. Local house games do not make the other connected guests opponents. |
| [V23](../evidence/lastlocal23-2026-12-28/README.md) | Boss counter windows, the intercepting field brute, distinct weapon effects, animated venues and usable floor plans added feedback. | Test the warning, actual collision and reward window together. Keep the list usable if 3D is unavailable. |

### V24–V27 · selective integration and real depth

**V24, `e2a0022`.** A gravity and blast combination joined the range and live play. Rendering work isolated colour and context ownership and allowed retry from Light graphics. The costly failure mode is a renderer reset that silently starts a new game. Test lost context during play and pause. List-only lounge use should avoid allocating a WebGL context.

**V25, `3d2cbb0`.** The older party work contained useful behaviour and assumptions that had already aged. The integration retained pre-game hosting, guest policy, invitations, table selection, revisions and server permission checks across seven venues. It left behind the older five-place catalogue assumption and unrelated release and pool changes. Compare [the actual diff](https://github.com/rudraghav/games/commit/3d2cbb0) with [current private parties](../PRIVATE_PARTIES.md). Reapplying an old branch wholesale risks losing the two newer venues.

**V26, `a900e21`.** Flat graphics read as selection rectangles. The response was to model stage edges, pickups and place-specific furniture, give Frat House traversable levels and use physical props to identify activities. Collision, stair routing, action radius and projected hit targets must agree. A model that looks like stairs but cannot be climbed is a regression.

**V27, `e820332`.** The [combined release](../evidence/lastlocal27-2026-12-28/README.md) followed V23. It applied the social-party migration, trimmed unused art and scenery buffers, refined lighting, venue navigation and sound. Summed scenery buffers for 28 maps fell from 44,598,768 to 27,407,124 bytes. That is neither concurrently allocated GPU memory nor a frame-rate measurement. This receipt supersedes earlier local notes describing an unshipped migration.

### V28–V29.1 · inspecting actual pixels

**V28, `de46279`.** [Matched WebGL captures](../evidence/lastlocal28-2026-12-28/README.md) showed physical tiles hiding the palace foot marker, beams crossing lettering and a wire cutting across the firepit. The floor became woven, raised details stayed at the edges and lighting was adjusted. The temporary builder was retired. The important change in process was comparing real renderer output at identical camera and simulation settings. Geometry assertions alone had missed all three issues.

**V29, `2e78f5b`.** Added a shared surface atlas, contact cues, grip and attack poses, two prioritised regular threat warnings and an instanced lounge body batch. Existing far-zoom groups, accessible interactions and privacy checks remain necessary. A body batch adds useful silhouettes and pose but can make an already crowded map harder to select.

**V29.1, `af408f0`.** An independent lounge review identified tap-through, floating seat indicators, group framing and stale appearance problems. The fixes consume taps on the local sitter, align the seat and ground indicators, refresh profile appearance and keep inspection steady through an already-issued walk. New steering or Fit returns control. The shooter was unchanged from V29. See [the paired shots, interaction cases and cost table](../evidence/lastlocal29-2026-12-28/README.md).

**29 December, `ef4b2aa`.** The application was redeployed from the commit that added the previous evidence. All runtime files matched. [Current verification](VERIFICATION.md) records the live timer issue, which remains open. No V30 release or general online shooter co-op is implied.

## Decisions still open

- Should the four related lounge layouts become bespoke floor plans? First observe orientation and meeting behaviour in the current rooms. Prototype one changed route with its list equivalent and a 50-person comparison.
- Can people still distinguish a pickup, incoming attack and interactive prop when the player and a crowd overlap? Compare matched gameplay with the HUD visible, including reduced motion.
- Is the most useful next fidelity gain a better pose, a better surface or a new model? Test one change at a time against a fixed view, on a phone as well as desktop. Retain it only if the difference survives at play scale.
