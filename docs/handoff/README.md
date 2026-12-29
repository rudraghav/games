# Games · engineering and design handover

**29 December 2026** · V29.1 · [Production](https://games-seven-black.vercel.app) · [Deployed source](https://github.com/rudraghav/games/commit/ef4b2aa91dfce5b626f32ef0249ad3c5749ec6c2) · [Release checks and limitations](VERIFICATION.md)

Games has three ways to spend an evening. Pick a game and play immediately, invite friends to a table, or walk into a shared place and decide together. Last Local is the action game you can launch directly or from those places. A lounge can be shared even when the activity inside it runs entirely on one device.

**First issue to investigate** — the live game reached WebGL 2 in Safari but the timer stayed at 0:00 in the automated session. Establish whether a visible foreground tab advances before changing the game loop. Follow [the reproduction and decision tree](VERIFICATION.md). Co-op for friends at a private party is built but not released ([team runs](../TEAM_RUNS.md)).

## Read by assignment

| If you're taking over… | Start here | What to verify before editing |
| --- | --- | --- |
| Product, catalogue or sign-in | [Product and journeys](PRODUCT.md) | 39 entries, four types of play, who can see what, exact entry and return paths |
| The shooter | [Last Local](LAST_LOCAL.md) | All 34 maps, gun counts, controls, pickup rules, two renderers and progression exceptions |
| Public or private gatherings | [Lounges](LOUNGES.md) | Seven destinations, invitation vs membership, tables, voice, local activities and fallback |
| Visual craft or interaction | [UI and UX](DESIGN.md) | Components, tokens, mobile behaviour, input conflicts, visual and accessibility tests |
| API, persistence or deployment | [Engineering](ENGINEERING.md) | Source files for a vertical change, contracts, data boundaries, tests and release order |
| A design or technical decision | [Experiments and outcomes](DECISIONS.md) | What was tried, what shipped, what was discarded and what remains uncertain |
| Art, tools and outside examples | [Reference register](REFERENCES.md) | What influenced which feature, what ran, what failed and which assets are original |
| QA or the next sprint | [Verification and work queue](VERIFICATION.md) | Date-specific production record, priorities, reproduction steps and acceptance criteria |

## See the difference

These are **local scene captures** from the [V29 review](../evidence/lastlocal29-2026-12-28/README.md). Open the images at full size. They isolate rendering and omit the HTML interface. They cannot establish responsiveness or live frame rate.

| Scene | V28 | V29 |
| --- | --- | --- |
| Tokyo combat | ![Tokyo before the actor pass](../evidence/lastlocal29-2026-12-28/tokyo-v28.webp) | ![Tokyo after the actor pass](../evidence/lastlocal29-2026-12-28/tokyo-v29.webp) |
| Frat House DJ area | ![DJ area before](../evidence/lastlocal29-2026-12-28/dj-v28.webp) | ![DJ area after](../evidence/lastlocal29-2026-12-28/dj-v29.webp) |

For the opposite extremes, compare [Open Field on a phone viewport](../evidence/lastlocal29-2026-12-28/open-field-portrait.webp) with [a crowd in Dune Palace](../evidence/lastlocal29-2026-12-28/palace-crowd.webp). A clear empty field is intentional. In the palace, players need to recognise each other and find the next activity through the crowd.

## First ten minutes

1. Open [Games](https://games-seven-black.vercel.app). Find a familiar game, inspect the player choices, then go back. Try [Last Local](https://games-seven-black.vercel.app/games/last-local) in Open Field and Indian Wedding. Compare what the player must learn to survive in each.
2. Compare [the salon](https://games-seven-black.vercel.app/lounge), [Dune Palace](https://games-seven-black.vercel.app/lounge?zone=dunes) and [Frat House](https://games-seven-black.vercel.app/lounge?zone=frat). Check what a visitor can do before granting microphone access. Use test identities in a local environment for multi-user work.
3. Read [AGENTS.md](../../AGENTS.md), [the product contract](../PRD.md), [screen flows](../APP_FLOW.md) and the relevant guide above. Match your checkout to the intended baseline. A folder named `games` may contain older or concurrent work.

```sh
git status --short --branch
git remote -v
git fetch origin main
git log -1 --oneline origin/main
git worktree list
# Pick an unused branch and directory for the assignment.
git worktree add -b review/foreground-play ../games-foreground origin/main
```

Use the new checkout for the assignment, including the [kickoff process](../process/feature-kickoff.md). Keep existing checkouts and their uncommitted work intact. If main has advanced, compare the relevant changes since `ef4b2aa` before applying these notes.

## Brief to give Claude

> Work in Games from current personal main. Read AGENTS.md, docs/handoff/README.md, the guide for the assigned area and the matching ticket in docs/handoff/VERIFICATION.md. Start by reproducing the issue and recording the revision, device, viewport, visibility, account role and renderer. If no other task is selected, start with the foreground Safari check. Preserve existing lounge work, private data boundaries, both shooter views and the intentionally empty Open Field. Keep shooter co-op with strangers out of scope. Make one independently testable change if the evidence warrants it. Show before and after, commands and results, performance cost, untested cases and files touched. Update the owning documentation. Separate local, hosted and physical-device evidence. Coordinate release with the project owner.

## Keeping this useful

This directory is a dated orientation guide. The [workflow guide](../WORKFLOW_VERIFICATION.md) and feature owners govern changes. When sources disagree, use deployed revision and observations for what users experienced, executable contracts and tests for current behaviour, and the PRD for intent. Label disagreements. A green screenshot test does not settle gameplay, and a proposed feature in a historical plan does not establish that it shipped.

Update the affected owner guide and the matching page here when changing public behaviour. Add a dated evidence record for a new release. Preserve old records, including failed attempts and superseded measurements.
