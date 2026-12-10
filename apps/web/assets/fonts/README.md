# Invite card fonts

The invite card (`src/features/room/invite-card.tsx`, house-party C11) draws its
text in the site's two fonts: Fraunces for the game and the title, and DM Sans
for the players and seats lines. The card is drawn with `ImageResponse`, which
reads only TTF, OTF or WOFF files and draws one fixed cut per file. So these are
fixed cuts of the fonts that the site loads through `next/font/google`. The
owner approved the download on 10 December 2026.

| File | What it is | Source | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| `Fraunces-Medium.ttf` | Fraunces 36pt Medium (weight 500, optical size 36), version 1.000 | Google Fonts: `fonts.googleapis.com/css2?family=Fraunces:opsz,wght@36,500` | 71,648 | `2f8e7b5684e797bd9a103db53d66d6f7b78472d266e05ccea1beeb1cb303adc1` |
| `DMSans-Medium.ttf` | DM Sans Medium (weight 500, optical size 14), version 4.004 | Google Fonts: `fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@14,500` | 48,308 | `376427b5322148d8de1e03f263bcca4935a2d60ba71d9f94f4947ab664c711ae` |
| `Fraunces-OFL.txt` | Fraunces licence | `github.com/google/fonts`, `ofl/fraunces/OFL.txt` | 4,391 | `bdf4c22802eaf804f998195871c6b8938aac2ac14b2d78a8bd66a6f1eced833b` |
| `DMSans-OFL.txt` | DM Sans licence | `github.com/google/fonts`, `ofl/dmsans/OFL.txt` | 4,482 | `9af36190332437f5ecd09974de43c1f7c77a310a996cdd8ceb25628b458840e1` |

Both fonts are under the SIL Open Font License 1.1. Keep each licence file next
to its font.

- **Why these cuts.** The card is 1200 × 630, but chat apps show it at about a
  third of that size. So its 28–68 px text is read at about 9–23 px. Optical
  sizes 36 and 14 are drawn for text of that size, so thin strokes survive the
  shrink. Weight 500 matches the site's headings.
- **Coverage.** Both cover Basic Latin, nearly all of Latin-1 and most of Latin
  Extended-A, like the Geist font the card used before. For other scripts, such
  as Devanagari, `next/og` fetches a Noto font from Google Fonts while drawing,
  as it did before.
- **Fitting the text.** The title's sizes (50, 42, 38 and 34 px by length) were
  measured with these files, so every catalogue game fits two lines with a
  16-character host name. Measure again before changing a font.
- **Test.** `src/tests/invite-card.test.tsx` draws the card from these files and
  fails if one is missing.
