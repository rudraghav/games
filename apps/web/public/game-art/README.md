# Games-owned illustrated pieces

The original Last Local cover shows a survivor in front of Charminar. The 640 × 360 WebP loads on the home page. Full paintings and game textures load only on the game route. The Cinder Cross and Tanker Yard covers are 640 × 360 pictures taken in the games themselves.

Created with the built-in ImageGen tool on 1 November 2026. Existing art masters
are preserved. Matching WebP files are delivery derivatives, not alternate art.
Original generation files remain in Codex's generated-image directory.

## boop. cat pieces

`boop-pieces-v1.png` is a transparent 1254×1254 atlas with four 627×627 cells:
coral kitten, coral cat, blue kitten, blue cat in reading order. The original
illustrations match the warm lounge and are not the publisher's wooden tokens.
`BoopPiece` uses complete clipped SVG viewports with aspect-ratio-preserving
meet alignment; no face or tail needs to be cropped to fit the board.

Prompt direction: four full-body sitting cats in an exact 2×2 transparent atlas,
coral/orange and dusky blue, visibly small curious kittens and larger confident
adult cats. Original gouache/cut-paper editorial illustration, soft shading,
restrained texture, clear ink contours and readable 48px silhouettes. All paws,
ears and tails visible; no words, numbers, clothing, logos, backgrounds or
existing franchise likenesses. The exact generation prompt is saved in PROMPTS.json; normalized reusable
direction is given here.

## Sea Salt & Paper symbols

`paper-symbols-v1.png` is a transparent 1254×1254 atlas with sixteen equal cells.
Reading order: crab, boat, fish, swimmer, shark, mermaid, shell, octopus, penguin,
sailor, lighthouse, shoal, penguin-colony, captain, decorative wave, decorative
star. The last two are unused. Fourteen original folded-paper illustrations
serve the complete base deck without reproducing publisher illustrations.

Generation direction: a square transparent 4×4 symbol atlas, one independent
complete object per cell with generous empty margins, cohesive editorial paper
folds and warm tactile shading, no text, logos or card borders. This direction
describes the supplied master; the exact original paper prompt was not retained.
The boop prompt in PROMPTS.json is retained verbatim. Both delivery files are
reproducible with `node scripts/prepare_game_art.mjs` (WebP quality 90, alpha 100,
no resizing). All generated original masters remain preserved.

### Padded delivery atlas and colour tones — 3 November 2026

The v1 master's subjects cross its nominal 313.5px cells (crab legs, the shark's
snout, the lighthouse tip, the penguin colony and the captain's hat reach their
neighbours), so exact cell clipping showed fragments and cut subjects.
`node scripts/prepare_paper_symbols.mjs` derives `paper-symbols-v2.webp` without
repainting anything: each opaque connected component is assigned to the cell that
holds its centroid, copied alone and centred in a 320px cell with at least 16px of
transparent margin (1280×1280, same reading order). The script fails unless every
cell keeps a fully transparent 2px border. The v1 PNG and WebP are preserved.

Cards re-tone the illustration to their scoring colour with an SVG duotone filter
(`PaperCardArt` `tone`), so a “Yellow Octopus” is drawn yellow; library art keeps
the original colours.

## Districts, tiles, materials and tokens — 1 November 2026

Four additional original ImageGen masters share the warm illustrated table style.
Exact prompts are retained in `DESIGN_PROMPTS_2026_11_01.json`; generated output
dimensions are authoritative even when a requested square composition differs.

| Master | Dimensions / cells | Reading order / use |
| --- | --- | --- |
| `gem-districts-v1.png` | 1254×1254; 4×4 | Pearl, sapphire, ruby, emerald, onyx each workshop/guild/palace; final patron crest. Gem Market tiers and Deal property art |
| `ceramic-tiles-v1.png` | 1536×1024; 3×2 square cells | Blue, yellow, red, dark, ivory, first-player sun. Original Azul motifs |
| `board-tokens-v1.png` | 1536×1024; 3×2 square cells | Coral, gold, ivory, dark discs; glass marble; poker chip. Board pieces, Mancala seeds and casino wagers |
| `table-surfaces-v1.png` | 1254×1254; three vertical strips | Walnut, pine felt, plum cloth. Table materials |

The first three masters preserve transparency. `AtlasArt` clips individual cells
before aspect-ratio-preserving alignment, so adjacent artwork cannot bleed into
letterbox space. Wrappers own typed colors/tiers/token variants; labels, counts,
controls and authoritative values remain accessible UI above the illustration.
Run `node scripts/prepare_game_art.mjs` for the four matching WebP delivery files
(quality 88, alpha 100, no resizing). Original PNGs and prompts remain committed.

## Persian salon — 29 November 2026

The owner's own art for the salon card tables (Teen Patti, Rummy, Bluff; 29 when
its table is built), made by the owner with an image generator and supplied on
29 November 2026. **The masters stay out of the app**: they are in the
repository's `output/` folder, which is excluded from deployment
(`.vercelignore`) and not committed, and the owner's zips are in `~/Downloads`
(`Persian_Salon_Art_Assets.zip`, `Persian_Salon_Gameplay_Assets.zip`).

- Pack 1, `output/persian-salon-art-20261129/`: carpet 2048² opaque, carpet tile
  1024² opaque seamless field, four cushions (madder red, indigo, saffron,
  turquoise) 1024², straight diwan 2048×640 and corner diwan 2048×1216, four 512²
  props (tea tray, side table, oil lamp, dates and pistachios), card back
  750×1050 and dealer marker 256². Its exact prompt is in `PROMPTS.json` under
  `persian-salon-v1`.
- Pack 2, `output/persian-salon-gameplay-20261129/` (its own `README.md` and
  `manifest.json`): the salon tables use `cards/standard/` (52 faces and two
  jokers, 400×560), `cards/backs/standard.png`, `currency/chips/` and
  `currency/chip-stacks/` (1, 5, 10, 25, 100). Its dealer marker differs only in
  encoding from pack 1's, which is used. The face-down hand fans, coins and
  `boards/trick-four-seats.png` are not used.

`persian-salon-v1/` here holds only WebP delivery files. Rebuild them with
`node scripts/prepare_game_art.mjs` (run from `apps/web`, where `sharp`
resolves). The script stops with a clear message if either pack is missing from
`output/`, checks every master's size and alpha, and writes each file at about
twice its largest on-screen size: carpet 1280px q80 (only its border is drawn;
the tile fills the centre), tile 640px, cushions 320px trimmed to their tassel
tips (they frame each seat plate as a nine-slice), diwan 1200px, props 288px,
marker 64px, chips and stacks 64px, and the card back and faces 180×252 (2× the
largest rendered card, 82px). Pack 2's back replaced pack 1's: they share the
medallion, and pack 2's dark keyline keeps overlapped backs apart at hand size.

Sizes: the table art (23 files a salon table can load: carpet, tile, cushions,
diwan, props, marker, back, chips) is 818,534 bytes; the 54 faces are 248,182
bytes in all, of which a table loads only the cards on show.

The standard faces sit behind one mapping, `apps/web/src/games/salon-deck.ts`
(card → `cards/standard/<suit>-<rank>.webp`, jokers `joker-red`/`joker-black`).
A new standard deck with the same file names is a file swap in `output/` plus a
rebuild, with no code change. The tables, the theme list and the CSS are
described in `apps/web/src/games/README.md` ("Table themes").
