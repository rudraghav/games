# Bay 06 on Games · 2 January 2027

[Home](https://games-seven-black.vercel.app/) has a direct **Bay 06 · Customise a car** link above the header. [The garage](https://games-seven-black.vercel.app/bay06) requires a connected Games account. The link is separate from the search and Solo filters. See the [garage guide](../../../apps/bay06/README.md) for credits, storage and build instructions.

| Check | Observed |
| --- | --- |
| Source | `ed9f3cd850c97acb5d031ffa69cf9b3934e1c8eb` from `3dc825a` on main. The following graphics-test commit `f87fe25` leaves the shipped application unchanged. |
| Artwork | Pinned `03f127d2f72bd2939f888ce3bc9859aa1b508996` on `bay06-assets-v1`. Clean download and model digest verified. |
| Local | Eight garage tests, 2,557 web tests, type checks, lint, production build, lounge budgets and tooling passed. All six kits round-tripped across 1,258 entries. |
| Browser | The exported photo, model swap, library reopen, two versions and second player isolation passed in temporary Chrome. The built Games route was also exercised with a local identity fixture. |
| Stage | 7,874 upload files. Signed voice files matched live. No private paths, review library or account server. |
| Production | One deploy `dpl_2qa2xucj3Qrv1owZzcnus5cYMEQp` to `bom1`. Confirmed the public alias, production state, source metadata and branch. |
| Live | Home link, sign-in gate, alternate route, studio JS and CSS, 15 byte-matched assets including credits, GLBs and lighting, 123 HTTP checks and both voice files passed. |

The hosted room suite passed for all 38 server games with four guest players. The single test room closed with zero active memberships. The owner check passed at database version `c3e7a51d9b46`. The release log check found no warnings, runtime errors or 5xx responses. Creating a private house party needs a linked account and was not exercised. The signed voice bundle and licence were verified separately.

## Screens

- Live [Games home](home-live.jpg), [sign-in page](gate-live.jpg) and [phone view](gate-phone-live.jpg).
- Local production build with a test player at [1440 pixels](embedded-1440.jpg) and [320 pixels](embedded-320.jpg).

The garage screenshots use the adapted [ARjun.JS Skyline](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The model was rigged and reworked for the editor. The deployed selection has 549 direct records and 709 trims with shared geometry. This release does not certify visual parity, part fit on every car, a physical phone, or a real player's Google sign-in and private library.
