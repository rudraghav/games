/**
 * Derive the lounge's small WebP textures from the owner's Persian-salon masters.
 * The masters are read only; pass their folder (the main checkout's `output/`) as the first
 * argument. Usage: node scripts/prepare_lounge_art.mjs /Users/…/games/output
 */
import sharp from 'sharp';
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const masters = path.resolve(process.argv[2] ?? fileURLToPath(new URL('../output', import.meta.url)));
const art = path.join(masters, 'persian-salon-art-20261129');
const play = path.join(masters, 'persian-salon-gameplay-20261129');
const target = fileURLToPath(new URL('../apps/web/public/lounge/', import.meta.url));
await mkdir(target, { recursive: true });

const written = [];
async function save(pipeline, name, quality = 78) {
  const file = path.join(target, name);
  await pipeline.webp({ quality, alphaQuality: 90, effort: 6 }).toFile(file);
  written.push([name, (await stat(file)).size]);
}

// Opaque surfaces that repeat or stretch.
// The teak master is dark for a table top; lifted so the floor reads under people at a glance.
await save(sharp(path.join(play, 'materials/teak.png')).resize(512, 512).modulate({ brightness: 1.55 }), 'floor-teak.webp', 72);
// Quality 64: indistinguishable from 74 at the closest zoom, and 30 KB lighter (1 December 2026).
await save(sharp(path.join(art, 'carpet.png')).resize(1024, 1024), 'rug.webp', 64);
await save(sharp(path.join(art, 'carpet-tile.png')).resize(512, 512), 'runner.webp', 70);
// The same teak, as painted, for the side faces of tables, diwans and the walls.
await save(sharp(path.join(play, 'materials/teak.png')).resize(256, 256), 'teak-side.webp', 70);

// Diwans keep their aspect; transparent edges.
await save(sharp(path.join(art, 'diwan-straight.png')).resize(1024, 320), 'diwan-straight.webp', 66);
await save(sharp(path.join(art, 'diwan-corner.png')).resize(1024, 608), 'diwan-corner.webp', 66);

// One 1024×512 atlas of 256px cells: four cushions, then table, tea tray, lamp, dates.
const cells = [
  path.join(art, 'cushion-madder-red.png'),
  path.join(art, 'cushion-indigo.png'),
  path.join(art, 'cushion-saffron.png'),
  path.join(art, 'cushion-turquoise.png'),
  path.join(art, 'teak-side-table.png'),
  path.join(art, 'brass-tea-tray.png'),
  path.join(art, 'brass-oil-lamp.png'),
  path.join(art, 'dates-and-pistachios.png'),
];
const composites = await Promise.all(
  cells.map(async (file, index) => ({
    input: await sharp(file).resize(248, 248).png().toBuffer(),
    left: (index % 4) * 256 + 4,
    top: Math.floor(index / 4) * 256 + 4,
  })),
);
await save(
  sharp({ create: { width: 1024, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(composites),
  'props-atlas.webp',
  68,
);

// Picture avatars for a few simulated guests (people will upload their own later).
const portraits = ['captain', 'sailor', 'penguin-colony', 'lighthouse', 'cherries', 'lemon'];
const pictures = await Promise.all(
  portraits.map(async (name, index) => ({
    input: await sharp(path.join(play, `illustrations/salon/${name}.png`))
      .resize(128, 128, { fit: 'cover' })
      .png()
      .toBuffer(),
    left: index * 128,
    top: 0,
  })),
);
await save(
  sharp({ create: { width: 768, height: 128, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(pictures),
  'portraits.webp',
);

let total = 0;
for (const [name, size] of written) {
  total += size;
  console.log(`${name.padEnd(22)} ${(size / 1024).toFixed(1)} KB`);
}
console.log(`total                  ${(total / 1024).toFixed(1)} KB`);
