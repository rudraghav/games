# House party release 17: 31 December 2026

The owner answered "Yes, go live". The release carries the 31 commits made on `claude/last-train`
since live version `ef4b2aa`: ten lounges (three seen from above), photos, friends and invitations,
one DJ, doors between party spaces, house tables, Walk your answer, and the new Last Local modes
and maps. What was checked before the release is in `progress.txt`, 30 December 2026.

![Beach house, two test guests and one more](live-beach-desktop.webp)

## Release

| Step | Result |
| --- | --- |
| Before | Live was `dpl_DBvc1RpvynRatQwaoGrZsFspHt8D` at `ef4b2aa`. Nobody was at a party or in a room |
| Stage | 7,616 files listed. Voice files equal to the live ones (`livekit-client` 2.26.3 from npm). No private path |
| Database | `b6f841cd209e` to `c3e7a51d9b46`, eight updates. Row security, grants and schema drift checked. All 30,174 rows in 17 tables were the same in every old column before and after |
| GitHub | `main` moved forward from `9dc43de` to `7ef17e3bcda1a6fd5b032e070cc9c29da984a12d` |
| Deployment | One: `dpl_9XYJLK6wjtX43e4JZ71KovnyqsRs`, ready in `bom1`, 3 minutes 13 seconds with the upload |
| Settings | Unchanged. Camera, playing Last Local together and alerts stay off |

The first staging run stopped itself: its rule for the private `.vercel` folder also matched the
harmless file `.vercelignore`. The rule now names the folder. Nothing had been sent.

## Live checks

- The public address serves `7ef17e3`. Eight pages answer 200, voice files are unchanged.
- `check_hosted_http.mjs`: 123 checks pass (118 × 200, one 401 and four 404 as expected); 38 games, 34 with bots.
- `hosted.spec.ts` (desktop): passed, all 38 games. `last-local.spec.ts`: 8 of 8 at desktop and 8 of 8
  at phone size. Each ran twice, because the settings also found the staged copy; all passed.
- New rules with two guests: asking and answering a friend request, a private photo seen by the
  people in the room, "show strangers" refused without a linked account, hosting a party refused to
  a guest, photo and friendship removed again.
- Two guests in the same lounge over the real live connection: they saw each other arrive, move and
  speak in the Beach house, Night fair, Snow lodge and Salon at desktop size, and in the three new
  rooms at phone size. The Beach house at phone size failed once and passed when repeated; see below.
- Logs from 06:22:41 UTC, for the old and the new deployment: no error, warning or 5xx answer.
- The owner's account, profile, 17 rooms and 17 memberships are the same as before. All four test
  rooms are closed.

## One fault found, older than this release

Someone who has just arrived can vanish for another person until they next move. Their position can
reach the other browser before the live service's list of who is in the room. If an older list
arrives in between, `setPresenceKeys` in `lounge-world.ts` removes them. Nothing brings them back
until they send a position again. A small test reproduces the rule, and it
fits the failed Beach house run, where the other guest was gone at the moment of reading. The same lines
are in `ef4b2aa`, and `transport.ts` did not change. In the repeat run the guest was never missing in six seconds.

Update, 2 January 2027: fixed in [house party 18](../houseparty18-release-2027-01-02/README.md). The list may now only
remove someone it has had before. Sending the position a second time, the fix first suggested here,
would not have been enough: an older list can still arrive after the second message.

## Not checked

- A physical phone, Safari, Firefox or Edge, and voice between real people.
- Hosting a party on the live site. It needs a linked account, and the only Chrome browsers connected
  were on Windows, which the owner does not want used. Parties were checked on this Mac before the release.
- The realtime, tarot-art-hosted and paid-AI Tarot tests.

## Left behind

About 28 anonymous test guests and one friendship between two of them, from a run that stopped early
on a wrong expectation of mine. Nobody can sign in as them. Older records say the lounge is open to
the owner only. That is out of date: any guest can enter all ten lounges, and could before this release.
