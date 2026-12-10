# Card fonts and the big screen's QR code (10 December 2026, local)

These are house-party C11's two leftovers. They were built at the owner's word ("Card fonts and QR"),
after the owner approved each download on 10 December: two font files and their licences from
Google Fonts, and `qrcode.react` 4.2.0 from npm. Task `card-fonts-qr-20261210`. Committed for
house party release 8 at the owner's word ("Ship it"); the release record says where it stands.

## What changed

- **Invite card fonts.** The card at `/join/<token>/card` now uses the site's own fonts: Fraunces 36pt
  Medium for the game and the title, and DM Sans Medium for the players and seats lines. The files
  and their licences are in `apps/web/assets/fonts`; its README gives the sources, sizes and SHA-256.
  Fraunces is wider than Geist, so the "Monopoly Deal No Mercy" title with a long host name wrapped
  to three lines. The title sizes were measured again with the real font for all 38 games and
  16-character host names: 50, 42, 38 and 34 px by length, two balanced lines at most. The game's
  name in the inset is balanced too ("Two truths / and a lie"). The long seats lines ("Table full ·
  ask for the next round") are now 28 px, so they keep to one line; in Geist they wrapped out of
  Codex's field.
- **Big screen QR code.** The lobby of `/games/<game>/rooms/<id>/screen` shows the room's short link
  `<site>/r/<code>` as a QR code. It is the same link the screen prints, never the host's secret
  `/join/` link. The code is ink on the ivory surface, with the standard four-module margin and
  error correction level M, and it is 176–360 px wide. It sits left of the link on a TV or laptop,
  and under the room code on a phone. The lounge watch page and a late arrival's inline view use
  the same lobby but show no code, because they are on the viewer's own device. The QR library
  loads only when a lobby draws a code.

## Checks

- **Check groups.** Verify frontend and tooling PASSED (`verify-f7b95f3ea7c24cda9b101bef7aaf527d`):
  826 unit tests in 89 files, the type-check, lint, the production build and the budgets. Lounge
  JavaScript is 170.3 KB of 260 and textures 982.0 KB of 1,024. The big screen and the watch page
  are within their 2 KB allowance. The build's file list for the card route includes both font
  files and the frame, so a deployment carries them.
- **Card.** `invite-card.test.tsx` draws the real card from the font files: a 1200 × 630 PNG under
  300 KB. It fails when a font file is missing (tried by moving `DMSans-Medium.ttf` away, then
  putting it back unchanged). Four local renders were 263–285 KB; in Geist they were 262–283 KB.
- **QR code, unit.** `big-screen.test.tsx` checks that the code is the library's own drawing of
  exactly `https://games.example/r/482913`. It also checks that only the big screen's lobby holds a
  place for the code: no watch page, and no page that does not know its address yet.
- **QR code, browser.** `big-screen.spec.ts` passed on desktop and phone, 3 of 3 each. The lobby's
  code is visible and at least 176 px wide at 1280, 1920, 768 and 390 px. There is no sideways
  scroll and no text under 16 px. macOS's own barcode reader (Vision) decoded all eight lobby
  screenshots as the room's short link, for example `http://127.0.0.1:3217/r/243381`, with
  confidence 1.0.
- **Distance (a simulation).** A 55-inch 1080p TV shows the production-length link
  (`https://games-seven-black.vercel.app/r/482913`, a 41-module code) at its 1920 px size. It was
  shrunk and blurred to what a phone's 1920 × 1080 camera preview with a 70° view would see. Vision
  read it at 3 m and 4 m, but not at 5 m.
- **Production-length link.** With the 37-character production link, the lobby breaks the link only
  after a slash from 768 to 1920 px (two lines). On a phone it takes three lines, as before.
- **Found and fixed.** The first frontend run failed the route budget. The big screen's first load
  grew by 6.6 KB (compressed) and the lounge watch page's by 7.0 KB; the budget allows 2 KB. The code
  now loads on demand (`screen/JoinQr.tsx` through `next/dynamic`), with an empty tile of the same
  size in its place while it loads.

## Pictures

- `invite-card-before-after.jpg`: on the left, release 7's card in Geist; on the right, the new
  fonts. Uno; a long host name with Monopoly Deal No Mercy; and a full table with an accented host
  name.
- `big-screen-lobby-qr-1920.jpg` (scaled to 1280 px) and `big-screen-lobby-qr-390.jpg`: the local
  lobby. The code reads `http://127.0.0.1:3217/r/243381`, a local test room that is now closed.

## Not checked

- No real phone scanned a real TV; the distance figures come from the simulation above.
- The card has still not been tried in chat apps' own previews (WhatsApp, iMessage, Slack).
- The card route was drawn in a unit test with the real module, frame and fonts, not through the
  local web server. The local API on port 8217 runs older code without the card route.
