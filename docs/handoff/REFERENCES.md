# References, production tools and asset provenance

[Handover](README.md) · [Design](DESIGN.md) · [Decisions](DECISIONS.md) · [What we can verify](VERIFICATION.md)

This register reconstructs the work from release records, source and dated design notes. **Shipped** means a dependency, asset or implementation is in the product. **Reviewed** means it informed a decision. **Attempted** means the record describes a trial with a limitation. A link is a research lead. It carries no right to reuse someone else's files. Social links may require sign-in or disappear. The linked internal records preserve the decisions even if the source disappears.

## Player references from the brief

| Reference | What the player wanted to keep | How to evaluate the original Games implementation |
| --- | --- | --- |
| Gun Bros and its sequel | Move and aim independently while the crowd closes in. Change the feel of a fight by picking up a very different weapon. | Backpedal diagonally while tracking a target. Swap a shotgun for a beam weapon without opening a menu. Check the grip, shot shape and sound as well as damage. |
| Alive 4-Ever, RETURNS and SAS Zombie Assault on iPhone | Immediate overhead readability, distinct hit effects, dense waves from beyond the viewport and uncomplicated thumb controls | Play Open Field in portrait and landscape. Check enemy approach from all edges, aiming through a crowd, blood disabled and a two-thumb dodge. This brief does not establish the exact fire modes of any old app. |
| Town survival and weapon upgrades in Black Ops II Zombies | A dangerous trip to improve a favourite gun and the tension of retrieving it | Check the timing and readability of a station on a structured map. Leave Open Field free of mandatory upgrades. Original layouts, terminology, art and sounds belong to this project. |
| Rajasthan desert festivals, including Magnetic Fields, and a multi-floor house party | A recognisable social place with a route between acts, gathering points and smaller activities | Walk Dune Palace between stages and camp, then compare stairs, drinks, music, games and firepit at Frat House. These are fictional spaces, not surveyed replicas or affiliated venues. |
| Wedding venues, Tokyo streets, Bali, Dubai, Thai beach parties and European landmarks | A place should read through materials, props and a distinctive encounter | Compare silhouettes at game zoom and the [map index](LAST_LOCAL.md). Judge visibility during a fight before approving a close-up detail. |

### What shaped the look and controls

- [The iPhone review of SAS 4](https://www.148apps.com/zombies/sas-zombie-assault-4-review/) and [SAS 3 mobile release notes](https://amt-games.com/news/news/sas-zombie-assault-3-released-on-ios-and-android/) informed the twin-stick and crowd brief. [Out of Sight, Not Out of Bounds](https://last-minute-push.itch.io/survival-unleashed/devlog/1723683/out-of-sight-not-out-of-bounds) is useful for testing diagonal spawns at the widest viewport.
- [No Rest for the Wicked](https://store.steampowered.com/app/1371980/No_Rest_for_the_Wicked/) was a reference for pools of light, [Kill Knight](https://store.steampowered.com/app/2694420/KILL_KNIGHT/) for danger against a dark floor, [Halls of Torment](https://store.steampowered.com/app/2218750/) for dense overhead scenes and [Hades II](https://www.supergiantgames.com/blog/hades-ii-wins-best-action-game/) for silhouettes. Compare Ember, Ink wash, Rain noir, After hours and Night mist under [Art direction](../LAST_LOCAL.md#art-direction).
- The [painting notes](../../apps/web/src/games/last-local/ART.md) describe the darker seven-sheet selection studies. The 28 finished thumbnails in [the menu atlas](../../apps/web/src/games/last-local/atlas.json) are independent of playable geometry. Keep crop order and legible labels when testing a replacement. Use the current Games route and render checks when following older art notes that mention a standalone builder.
- [Ocupus’s festival stage work](https://ocupus.in/work/magnetic-fields-festival-2024) informed the Dune Palace brief. Compare the courtyard and the Afterglow tent by sightline and sound at the same volume. This is a useful reference for spatial staging without borrowing festival branding or recordings.

## Shooter research

The [combat reference notes](../LAST_LOCAL.md#combat-references-and-checks) record the original decisions. These are the most useful sources to reopen when working on a specific issue.

| Question | Links reviewed | Project decision or test |
| --- | --- | --- |
| Why did a quick tap feel lost? | [Maddy Thorson on X](https://x.com/MaddyThorson/status/1238338575545978880), [author's explanation of forgiveness](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/) | Buffer a fresh trigger or dodge for five simulation steps. Preserve direction. A held trigger must not generate an extra queued shot. |
| How can a gun feel heavy without spoiling aim? | [The art of screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U), [illustrated analysis](https://www.youtube.com/watch?v=ceQizahcB7I&t=257s), [Game Maker’s Toolkit on game feel](https://www.youtube.com/watch?v=216_5nu4aVQ) | Use a brief weapon-scaled sight response and directional impacts. Keep aim steady. Check reduced motion and compare a pistol with a heavy weapon. |
| Why move towards the enemies? | [Push-forward combat](https://www.youtube.com/watch?v=2KQNpQD8Ayo), [resource economy interview](https://www.gamedeveloper.com/design/the-aggressive-resource-management-of-i-doom-eternal-i-) | Optional seals on themed objects create a risk to earn supplies. Check line of sight, cover and the route to the drop. |
| Can players see and react to a threat? | [SHMUP Creator readability](https://www.shmupcreator.com/doc/?docs=shmupcreator/getting-started/gameplay-best-practices), [input delay](https://web.dev/articles/optimize-input-delay) | Distinguish incoming tails, elite sounds and the most urgent paths. Test muted. Record event, simulation and presented-frame timing separately. |
| What makes a quick prototype feel finished? | [V20 X examples](https://x.com/i/trending/2081696296902238682), [Instagram character UI](https://www.instagram.com/reel/DTPBtcriXQu/), [YouTube build](https://www.youtube.com/watch?v=qK4nV_LnXxQ) | Use these as visual prompts. Compare an identical crowded encounter before and after. Reject changes that obscure targets or merely decorate a menu. |

## Public skills, repositories and graphics experiments

| Source | Status and relevance |
| --- | --- |
| [game-juice](https://github.com/m4bwav/game-juice) and [MengTo’s Three.js optimisation skill](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/optimize-threejs-games/SKILL.md) | Reviewed as feedback and profiling checklists for V20. The evidence does not establish a runtime install. Keep a fixed workload, measure frame costs and inspect what the player can read. |
| [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html), [draw-call walkthrough](https://www.youtube.com/watch?v=NGMXRNxV9Yo) | Three.js ships. The V29 lounge groups body parts in an instanced batch. Check visible count, culling, hit testing and pose, as well as draw calls. |
| [Wawa Sensei on lighting](https://www.youtube.com/watch?v=YkHqpqJgLKw), [geometry ambient occlusion](https://github.com/F1shez/geo-ambient-occlusion-three) | Reviewed for the [V28 pass](../evidence/lastlocal28-2026-12-28/README.md). Precomputed contact, shadow and light cues informed locally authored geometry. No third-party scene or AO library was imported in that pass. |
| [Bruno Simon’s portfolio](https://github.com/brunosimon/folio-2025) | Reviewed for coherent materials and lighting, pooled effects and avoiding repetitive audio. Compare the identity of a whole scene before adding more props. |
| [meshoptimizer](https://github.com/zeux/meshoptimizer/tree/master/gltf) and Blender | glTF optimisation was researched. Blender failed during its Metal device check. The retained V28 models use indexed Three.js geometry and shared batches. There is no demonstrated Blender export, Blender MCP session or asset conversion pipeline for this release. |
| [Emil Kowalski’s animation review skill](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md), [related X post](https://x.com/emilkowalski/status/2084981497220456650), [Rauno’s guidance](https://github.com/raunofreiberg/interfaces), [web interface guidelines](https://github.com/vercel-labs/web-interface-guidelines) | Reviewed for purposeful motion, immediate interruption, touch and focus checks. Inspect [the shared UI](../../packages/ui/src) before importing a competing component pattern. |

The [V29 capture report](../evidence/lastlocal29-2026-12-28/README.md) identifies which fixes survived visual inspection. Searches on X and Instagram in the later graphics passes yielded no reliable extra implementation detail. The V20 social links above are earlier research. No performance estimate here comes from a social post.

## Shared spaces, sound and social design

The [3 December review and full bibliography](../LOUNGE_EXPERIENCE_REVIEW.md#sources) records 42 local screenshots, 15 talks examined through transcripts, 19 X posts and associated articles, and 27 repository checks. X access used search and a public mirror. It did not cover complete threads. Keep the platform claims about haptics provisional until reproduced.

- **Meet and respond.** [Designing Social Play for Sky](https://www.youtube.com/watch?v=lZE7Vv2Opuw), [Jackbox](https://www.youtube.com/watch?v=2zLGrF_T8qY), [Discord](https://www.youtube.com/watch?v=e0bHUae_GJw) and [X Spaces reactions](https://x.com/XSpaces/status/1494808468791906305) inform low-effort invitations and visible acknowledgement. Check that a guest can decline without losing their place.
- **Find people.** [SkyOffice](https://github.com/kevinshen56714/SkyOffice), [Hubs](https://github.com/Hubs-Foundation/hubs) and [WorkAdventure](https://github.com/workadventure/workadventure) were design references for prompts, recent speakers and proximity. No code import is documented. Test names at room zoom and groups at overview zoom.
- **Handle interruption.** [Fluid interfaces](https://www.youtube.com/watch?v=gttSJA-kDmQ), [drawer notes](https://emilkowal.ski/ui/building-a-drawer-component) and [Vaul](https://github.com/emilkowalski/vaul) informed panel behaviour. The review rejected an additional sheet dependency and free camera controls for this fixed-camera flow.
- **Make sound informative.** [UI sound design](https://www.youtube.com/watch?v=13jP9am-MK8), [audio haptic design](https://www.youtube.com/watch?v=qcO9NMKn3Ao), [ZzFX](https://github.com/KilledByAPixel/ZzFX) and [iOS haptics](https://github.com/tijnjh/ios-haptics) were reviewed. Preserve mute, avoid sound bursts and provide visible alternatives. Do not infer physical vibration from a simulated phone.

## Catalogue and asset lineage

[Design research](../DESIGN_REFERENCES.md) documents [Playdeal](https://playdeal.io/), [PlayingCards.io](https://playingcards.io/), [Card Hand](https://www.framer.com/marketplace/components/card-hand/) and the optional [Kenney board pack](https://kenney.nl/assets/boardgame-pack). An unsuccessful lobby capture was discarded as evidence. [Reuse decisions](../REUSE_RESEARCH.md) distinguish adopted Fuse.js search, existing Radix primitives and [54 static card faces](../../apps/web/public/playing-cards) from [their source](https://github.com/hayeah/playing-cards-assets). CVA, RLCard and OpenSpiel were evaluated and left out of those changes.

| Files | Provenance and edit boundary |
| --- | --- |
| [Lounge textures](../../apps/web/public/lounge) | Earlier local art notes in `design/lounge-assets/phase-1/NOTES.md` identify five original OpenAI ImageGen cutouts on 1 December. The Wave A notes also identify an original architecture sheet. These source notes live in the artist’s original workspace and may be absent in a fresh clone. Recheck atlas gutters, alpha edges and loading budgets before replacing served assets. |
| Invite frame and [photo booth](../../apps/web/public/photo-booth) | Original workspace `design/lounge-assets/invite-card/NOTES.md` records an ImageGen frame on 3 December. Keep the invitation and the photo booth separate. Never bake a real guest name or invite into a reusable asset. |
| [Tarot art](../../apps/web/public/tarot) | The [development journal](../../progress.txt) records four generated suit atlases for 56 minor illustrations. This is a different asset workflow from modelling a 3D venue. |
| [Sounds](../../apps/web/public/sounds) and [venue audio](../../apps/web/public/venue-audio) | Verify the specific file's attribution and source before replacing or redistributing it. Test the first user gesture, mute, distance, overlapping sources and switching spaces. A research video is not a source of game audio. |
| [Shooter](../../apps/web/src/games/last-local) and [lounge world](../../apps/web/src/features/lounge/world) | The latest material, actor and silhouette improvements were authored in code. Generated art does not substitute for collision, occlusion, real poses, seat heights or hit regions. |

The [Tarot art prompts](../../apps/web/public/tarot/ART_PROMPTS.md) and [current character provenance](../../apps/web/public/characters/README.md) take precedence over the older character-photo experiment. An early named-character batch yielded no usable images. The team tried individually credited photographs. Those legacy portraits are now archived. Consult the current versioned manifests before changing references or credits.

## Tools and MCP use

- **Development and review.** The journal and V29 evidence record Codex implementation and independent Claude review of seating, gestures, navigation and identity. V25 selectively integrated earlier party work. This guide is for the owner to assign. No additional assignment was sent during its preparation.
- **Verification.** Vitest, Playwright, Python verification groups, browser automation and custom simulation and WebGL probes answer different questions. Safari produced the retained local images. A browser viewport preset is not an iPhone. See [the test ledger](VERIFICATION.md).
- **GitHub and Vercel.** The 29 December release verified personal GitHub access through the CLI. The available Vercel MCP connection could not access the intended scope and returned 403. The authenticated personal Games release tooling verified the same project and completed deployment. No access token belongs in these notes.
- **Supabase and LiveKit.** These are service dependencies. The release checked the signed voice distribution and earlier schema receipt. No new database operation or live voice call was required by this redeployment. The presence of a connector does not establish its use.
- **Documentation.** A separate application repository was inspected read-only for how it separates product intent, flow, engineering ownership, design rules and verification. This handover uses the same separation with Games-specific routes, evidence and decisions. No external application code, credentials or confidential content were copied.

For a future external model trial, start with a single prop. Keep a source and licence record, export at the correct scale and pivot, inspect texture seams, compare a phone-size screenshot with the current geometry and measure first-load bytes, memory, draw calls and sustained frame cost. Only expand the pipeline if it improves the view the player actually sees.
