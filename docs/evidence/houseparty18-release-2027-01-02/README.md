# House party release 18: 2 January 2027

The owner answered "Yes, go live" to one change for players: someone who has just arrived in a lounge
stays visible to everyone else. What was checked before the release is in `progress.txt`, 2 January 2027.

## Release

| Step | Result |
| --- | --- |
| Before | Live was `dpl_9XYJLK6wjtX43e4JZ71KovnyqsRs` at `7ef17e3`. Nobody was at a party or in a room |
| Stage | 7,617 files listed. Voice files equal to the live ones. No private path |
| GitHub | `main` moved forward from `7ef17e3` to `1c311602aae9fe9a5575528c3ae34428488c18b4`, two commits |
| Deployment | One: `dpl_DWHDRCmUrdWDNmTNuQMZcLacsRTw`, ready in `bom1`, 1 minute 44 seconds with the upload |
| Database and settings | Unchanged, `c3e7a51d9b46` |

## The fix, measured on the live site

One test guest waited in a lounge. Three others came in within half a second, stood still and left, again and
again, in the Night fair and the Snow lodge. Each page noted whom it drew every 10 ms and the order of the live
service's messages. "Bad order" is the one that used to hide people: a position, then a list without that person.

| | Arrivals seen | Bad order | Appeared, then vanished |
| --- | --- | --- | --- |
| Before, `7ef17e3` | 144 | 21 | 21 |
| After, `1c31160` | 312 | 47 | 3 |

In this test later messages brought everyone back within a quarter of a second. In a quiet room nothing does.

## One case left

The three remaining cases are not the bad order above. One was traced message by message; the first two came
before the test kept the messages. Someone comes back at once, for example by refreshing the page. They say
where they are, then the list ends their old visit and removes them, and up to about a second and a half later
it has the new visit. Nobody asks them again. It was there before this release too. It is fixed in the code on
`claude/last-train`, tested on this Mac and **not live**.

## Other live checks

- The public address serves `1c31160`. Eight pages answer 200, voice files and settings are unchanged.
- `check_hosted_http.mjs` passes. `hosted.spec.ts` (desktop) passes with all 38 games.
- Two guests saw each other walk, speak and leave in the Salon and Snow lodge (desktop size) and the Beach house
  and Moonlit garden (phone size). No page error.
- Logs from 06:48:14 to 06:57:05 UTC, old and new deployment: no error, warning or 5xx answer.

## Not checked

A physical phone, Safari, Firefox or Edge, real voice, and hosting a party on the live site (needs a linked
account). Last Local's own live tests were not repeated, because nothing in it changed.

## Left behind

Twelve anonymous test guests and one closed test room. Nobody can sign in as them.
