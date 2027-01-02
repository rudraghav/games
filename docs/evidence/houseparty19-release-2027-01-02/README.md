# House party release 19: 2 January 2027

The owner answered "Yes, go live" to one change for players: someone who refreshes the page in a lounge, or
leaves and comes straight back, stays visible. It closes the case found while
[house party 18](../houseparty18-release-2027-01-02/README.md) was checked.

## Release

| Step | Result |
| --- | --- |
| Before | Live was `dpl_DWHDRCmUrdWDNmTNuQMZcLacsRTw` at `1c31160`. Nobody was at a party or in a room |
| Stage | 7,617 files listed. Voice files equal to the live ones. No private path |
| GitHub | `main` moved forward from `1c31160` to `3dc825af2c904bd59a8f613b6e583ab47b7d1f40`, two commits |
| Deployment | One: `dpl_HNFXqqFS4f3bvoV5LtHuqUZpehNy`, ready in `bom1`, 1 minute 51 seconds with the upload |
| Database and settings | Unchanged, `c3e7a51d9b46` |

## The fix, measured on the live site

Four test guests stood still in a lounge. Two at a time refreshed the page within half a second of each other, and
every other guest's page was read about four seconds after they were back. Each page also noted, every 10 ms, who was
on the live list but not drawn.

| | Views of a returning guest | Still hidden at the reading |
| --- | --- | --- |
| Before, `1c31160` | 378 | 2 |
| After, `3dc825a` | 324 | 0 |

Two is a small number, so the message order matters more than the rate. Both hidden guests had the same one: they
spoke, the list ended their old visit, and 1 to 1.6 seconds later it had the new one, with no further
position. After the release that order came up 11 times. Nine of the eleven were drawn without any delay, the other two within 110 ms.

One guest refreshing alone, with everyone else still, was never left hidden: 54 views before the release. The fault
needed two people coming back at about the same time.

Three guests arriving together, the test of house party 18: 72 arrivals, none vanished, seven times the bad order.

## Other live checks

- The public address serves `3dc825a`. Eight pages answer 200, voice files and settings are unchanged.
- `check_hosted_http.mjs`: 123 answers as expected. `hosted.spec.ts` (desktop) passes with all 38 games.
- Two guests saw each other walk, speak and leave in the Salon and Snow lodge (desktop size) and the Beach house
  and Moonlit garden (phone size). No page error.
- Logs from 07:13:21 to 07:20:08 UTC, old and new deployment: no error, warning or 5xx answer.

## Not checked

A physical phone, Safari, Firefox or Edge, real voice, and hosting a party on the live site (needs a linked
account). Last Local's own live tests were not repeated, because nothing in it changed.

## Left behind

Sixteen anonymous test guests and one closed test room. Nobody can sign in as them.
