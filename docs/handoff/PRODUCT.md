# What Games is building

[Handover](README.md) · [Product requirements](../PRD.md) · [Full route behaviour](../APP_FLOW.md) · [Game library](../GAME_LIBRARY.md) · **V29.1, 29 December 2026**

The product question is how to get from “we have a few minutes” to a first move, a conversation or a satisfying fight. The player should be able to try something alone, bring friends with a single invitation, or meet people and split up for different games. Visual style and input change across those contexts. Identity, privacy and the route back must remain predictable.

## Which experience is this?

| Experience | Start | What determines success | Ownership |
| --- | --- | --- | --- |
| A game with seats | Open a game, play bots or create/join a room | A legal first move, the right state after refresh, a result each seat can understand | Server rules, per-viewer projections, bot policies |
| A personal session | Open a reading, draw or solo table | Reach the actual activity without organising a multiplayer lobby | Server session with game-specific access and persistence |
| A social visit | Explore a public destination or enter a private party | Find someone or something interesting, act with consent, leave a game without losing the group | Membership, presence and permissions on server. Camera, drawing and many toys local |
| Local action | Launch Last Local or choose a house activity | Responsive play on touch or keyboard, clear restart and return | Browser. A shared invitation or score challenge never creates a second controller |

The home catalogue has **38 server games plus one browser entry**. The 34 multiplayer games include 33 competitive games and one cooperative game. All 34 support bots. Four server entries use the solo flow. The four Frat House activities and lounge interactions belong to their venues. Counting them again would inflate the game list.

## Walk through the product

### Someone has never signed in

- At `/`, use search, categories and group size. A catalogue visit or game rules page must not create a session. Account-only shortcuts appear in context. Try a misspelled name, an empty search result and clearing filters using only the keyboard.
- `/games/[gameId]` explains the game and choices. Starting a bot game bypasses manual setup. Reuse the player's identity when present. The default fills the smallest supported table with at least one Hard bot. Blackjack's dealer is separate. Check games with unusual seat limits, team play and hidden information individually.
- Where a tutorial is offered, explain the next legal move, make the real move and show the consequence. Closing the tutor leaves the player in that game. Never illustrate a secret opponent hand by drawing from a full server snapshot.
- Last Local has a dedicated route. It is playable locally without booking an API room. [Home entries](../../apps/web/src/features/lounge/home-games.ts) and [the library UI](../../apps/web/src/features/lounge/GameLibrary.tsx) explain why the generated catalogue alone cannot reproduce the home screen.

### Friends want to play one game

1. The organiser selects a game, reviews player count and options and creates a room. The host can invite, manage seats and start when the server allows it. A guest can play without first linking Google. Linked-only features such as party hosting and moderation reports have separate eligibility.
2. Join via code, `/r/[code]` or `/join/[token]`. The [invite parser](../../apps/web/src/shared/room-invite.ts) handles grouped six-digit codes, legacy codes and links. Short-code previews must not leak hosts or room details. Keep invitations out of logs, screenshots and public place links.
3. Resolve the room, game and role from the authorised response. [Route helpers](../../apps/web/src/shared/game-paths.ts) choose `/games/[gameId]/rooms/[id]` or `/games/[gameId]/play/[id]`. Refresh and rejoin with the same identity. A stale client must refresh its legal choices if someone else acted first.
4. At the table, identify whose move it is, what just changed and the legal actions. Never depend on colour alone. The shared `/screen` view is for a group display, especially Quiz Night and Housie. Check public information and private seat controls separately.
5. Inspect the result, any rematch option and Your games. Check a completed game, an unfinished room, a stale invite, a full room and a removed guest. A result lives at `/games/[gameId]/results/[matchId]` where supported. A browser-local best belongs to a different system.

### One person wants a private experience

- Pop Tarot uses a 78-card deck and a three-card spread. `/games/tarot/play/[id]` and `/games/tarot/readings/[matchId]` distinguish active and saved experiences. Reopening a saved spread or changing presentation must not create another paid generation or spend another reading allowance. Preserve honest provider-unavailable states and the original saved interpretation.
- Roulette and Slots are solo casino experiences. Keep controls, balance changes and results tied to the authoritative session. Do not assume every game has multiple human seats.
- Secret Santa is organised through a solo entry with individual `/santa/[token]` links. Keep recipient information private when testing links and previews. Its catalogue seat count describes the session, not a limit on the people in the draw.

### A group wants to hang out or change activities

[The seven-space guide](LOUNGES.md) covers each destination. Test two different journeys. Strangers use the public lounge and listed tables. Friends use a private invitation, stay on the same floor instance and can split across tables. Opening the same public zone link is insufficient to guarantee a meeting. A change of voice audience requires renewed consent.

Try the cabinet from the lounge and a direct launch from home. The former should offer a way back to the visit. The latter should return to Games. In [Last Local](LAST_LOCAL.md), compare aiming while retreating in a dense 3D map with endless travel in a plain top-down field. New content must leave both play styles viable.

## Catalogue at the deployed revision

This snapshot comes from the [generated catalogue](../../packages/api-client/src/generated/catalog.json). Seat ranges and modes are machine-readable. Rule details come from the individual engines and their rules documents. Change the registry and regenerate before refreshing this table.

| Game | ID | Family | Seats | Mode | Bots |
| --- | --- | --- | ---: | --- | --- |
| Uno | `uno` | shedding | 2–10 | competitive | Yes |
| Uno No Mercy | `uno-no-mercy` | shedding | 2–6 | competitive | Yes |
| Monopoly Deal | `deal` | property | 2–5 | competitive | Yes |
| Monopoly Deal No Mercy | `deal-no-mercy` | property | 2–5 | competitive | Yes |
| Texas Hold’em | `holdem` | casino | 2–9 | competitive | Yes |
| Rummy | `rummy` | rummy | 2–6 | competitive | Yes |
| Teen Patti | `teen-patti` | casino | 2–6 | competitive | Yes |
| Blackjack | `blackjack` | casino | 1–7 | competitive | Yes |
| Roulette | `roulette` | casino | 1 | solo | No |
| Slots | `slots` | casino | 1 | solo | No |
| Skyjo | `skyjo` | grid | 2–8 | competitive | Yes |
| Pop Tarot | `tarot` | tarot | 1 | solo | No |
| Four in a Row | `four-in-a-row` | board | 2 | competitive | Yes |
| Reversi | `reversi` | board | 2 | competitive | Yes |
| Word Agents | `word-agents` | words | 4–10 | competitive | Yes |
| Gem Market | `gem-market` | gems | 2–4 | competitive | Yes |
| Checkers | `checkers` | board | 2 | competitive | Yes |
| Mancala | `mancala` | mancala | 2 | competitive | Yes |
| Flip 7 | `flip-7` | flip-seven | 3–10 | competitive | Yes |
| Trio | `trio` | trio | 3–6 | competitive | Yes |
| Azul | `azul` | azul | 2–4 | competitive | Yes |
| Spill or Chill | `spill-or-chill` | party | 3–16 | competitive | Yes |
| Most Likely | `most-likely` | party | 3–16 | competitive | Yes |
| Hot Seat | `hot-seat` | party | 3–16 | competitive | Yes |
| Would you rather | `would-you-rather` | party | 3–16 | competitive | Yes |
| The Gang | `the-gang` | cooperative-poker | 3–6 | cooperative | Yes |
| 6 nimmt! | `six-nimmt` | number-rows | 2–10 | competitive | Yes |
| Sea Salt & Paper | `sea-salt-paper` | paper | 2–4 | competitive | Yes |
| boop. | `boop` | boop | 2 | competitive | Yes |
| Shithead | `shithead` | palace | 2–5 | competitive | Yes |
| Secret Santa | `secret-santa` | organiser | 1 | solo | No |
| Housie | `housie` | housie | 2–20 | competitive | Yes |
| Liar’s Dice | `liars-dice` | dice | 2–6 | competitive | Yes |
| Bluff | `bluff` | bluff | 2–6 | competitive | Yes |
| Truth or Dare | `truth-or-dare` | truth-dare | 2–16 | competitive | Yes |
| Quiz night | `quiz-night` | quiz | 2–20 | competitive | Yes |
| 29 | `twenty-nine` | trick | 4 | competitive | Yes |
| Two truths and a lie | `two-truths` | party | 3–12 | competitive | Yes |
| Last Local | `last-local` | Shooter | 1 local player | Solo or field practice | Field teammate only |

## Questions to measure next

These are proposed measurements. No production conversion rates have been inferred from synthetic test data.

| Decision | Useful measurement | Inspect alongside it |
| --- | --- | --- |
| Is picking a game easy? | Time from catalogue open to a first legal move, split by bot, friends and solo | Empty search, backtracking, repeated launch taps and invite-recovery failures |
| Does the lounge help friends meet? | Time between an admitted guest arriving and the first shared action | List vs map, failed join, unexpected audience change, return from a table |
| Is combat readable? | Time to first successful shot, voluntary weapon swaps, early deaths by threat and pause usage | View, automatic fire, touch vs keyboard, scene cost at the same enemy count |
| Is mobile improving? | Input-to-visible-response samples and missed controls on representative devices | Sustained heat, display scale, rotation, context recovery and interruptions |

Use local test observations first. Any future telemetry should collect only what is necessary. Do not include raw questions, chat, invitation tokens, voice, precise movement histories or identifiable screenshots.
