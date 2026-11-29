/** Keep the original transparent masters; derive losslessly aligned delivery atlases. */
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/*
 * The Persian salon masters are the owner's originals and stay outside the app, in the
 * repository's ignored-for-deploy output/ folder (owner's zips: ~/Downloads). Check for
 * them before writing anything, so a missing folder fails clearly instead of half-way.
 */
const salonPacks = {
  room: fileURLToPath(new URL('../output/persian-salon-art-20261129/', import.meta.url)),
  play: fileURLToPath(new URL('../output/persian-salon-gameplay-20261129/', import.meta.url)),
};
for (const [pack, folder] of Object.entries(salonPacks))
  if (!existsSync(folder))
    throw new Error(
      `Persian salon masters (${pack} pack) not found at ${folder}. Restore the owner's pack ` +
        'into output/ (the zips are in ~/Downloads) before running this script.',
    );

for (const name of ['boop-pieces-v1', 'paper-symbols-v1']) {
  const source = fileURLToPath(new URL(`../apps/web/public/game-art/${name}.png`, import.meta.url));
  const metadata = await sharp(source).metadata();
  if (metadata.width !== 1254 || metadata.height !== 1254 || !metadata.hasAlpha) {
    throw new Error(`${name} must be the original transparent 1254px square atlas.`);
  }
  await sharp(source)
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(source.replace(/\.png$/, '.webp'));
  console.log(`Prepared ${name}.webp`);
}

for (const [name, width, height, alpha] of [
  ['gem-districts-v1', 1254, 1254, true],
  ['ceramic-tiles-v1', 1536, 1024, true],
  ['board-tokens-v1', 1536, 1024, true],
  ['table-surfaces-v1', 1254, 1254, false],
]) {
  const source = fileURLToPath(new URL(`../apps/web/public/game-art/${name}.png`, import.meta.url));
  const metadata = await sharp(source).metadata();
  if (
    metadata.width !== width ||
    metadata.height !== height ||
    Boolean(metadata.hasAlpha) !== alpha
  )
    throw new Error(`Unexpected original dimensions for ${name}`);
  await sharp(source)
    .webp({ quality: 88, alphaQuality: 100 })
    .toFile(source.replace(/\.png$/, '.webp'));
  console.log(`Prepared ${name}.webp`);
}

/*
 * Persian salon (owner-supplied, 29 November 2026). Two packs of PNG masters in output/
 * (see above); only WebP delivery files are written to public/game-art/persian-salon-v1.
 * Each is about twice its largest on-screen size: the carpet only frames the table (the
 * seamless tile fills its centre), cushions are trimmed to their tassel tips (they frame
 * each seat plate as a nine-slice), card faces and the back are 2x the largest rendered
 * card (82px), chips 2x their 18-30px. Every master's size and alpha is checked.
 * [pack, master, width, height, alpha, delivery path, delivery width, quality]
 */
const salon = fileURLToPath(
  new URL('../apps/web/public/game-art/persian-salon-v1/', import.meta.url),
);
const suits = ['clubs', 'diamonds', 'hearts', 'spades'];
const ranks = ['a', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'j', 'q', 'k'];
const faces = [
  ...suits.flatMap((suit) => ranks.map((rank) => `${suit}-${rank}`)),
  'joker-red',
  'joker-black',
];
const salonArt = [
  ['room', 'carpet', 2048, 2048, false, 'carpet', 1280, 80],
  ['room', 'carpet-tile', 1024, 1024, false, 'carpet-tile', 640, 80],
  ...['madder-red', 'indigo', 'saffron', 'turquoise'].map((colour) => [
    'room',
    `cushion-${colour}`,
    1024,
    1024,
    true,
    `cushion-${colour}`,
    320,
    82,
  ]),
  ['room', 'diwan-straight', 2048, 640, true, 'diwan-straight', 1200, 80],
  ['room', 'diwan-corner', 2048, 1216, true, null],
  ['room', 'brass-tea-tray', 512, 512, true, 'brass-tea-tray', 288, 82],
  ['room', 'teak-side-table', 512, 512, true, 'teak-side-table', 288, 82],
  ['room', 'brass-oil-lamp', 512, 512, true, 'brass-oil-lamp', 288, 82],
  ['room', 'dates-and-pistachios', 512, 512, true, 'dates-and-pistachios', 288, 82],
  ['room', 'dealer-marker', 256, 256, true, 'dealer-marker', 64, 86],
  // The first pack's back is kept as a master; the second pack's reads better small.
  ['room', 'card-back', 750, 1050, true, null],
  ['play', 'cards/backs/standard', 400, 560, true, 'card-back', 180, 86],
  ...faces.map((face) => [
    'play',
    `cards/standard/${face}`,
    400,
    560,
    true,
    `cards/standard/${face}`,
    180,
    86,
  ]),
  ...[1, 5, 10, 25, 100].flatMap((value) => [
    ['play', `currency/chips/${value}`, 256, 256, true, `chips/${value}`, 64, 86],
    ['play', `currency/chip-stacks/${value}`, 256, 256, true, `chip-stacks/${value}`, 64, 86],
  ]),
];
const salonBytes = { table: 0, faces: 0 };
for (const [pack, name, width, height, alpha, target, deliver, quality] of salonArt) {
  const source = `${salonPacks[pack]}${name}.png`;
  if (!existsSync(source)) throw new Error(`Missing Persian salon master ${source}`);
  const metadata = await sharp(source).metadata();
  // The opaque masters (carpet, tile) may carry an all-opaque alpha channel; the cut-outs must have one.
  const opaque = (await sharp(source).stats()).isOpaque;
  if (metadata.width !== width || metadata.height !== height || (alpha ? opaque : !opaque))
    throw new Error(`Unexpected original dimensions or alpha for ${pack} pack ${name}`);
  if (!target) continue;
  const trimmed = name.startsWith('cushion-')
    ? await sharp(source).trim({ threshold: 8 }).toBuffer()
    : source;
  const output = `${salon}${target}.webp`;
  mkdirSync(output.slice(0, output.lastIndexOf('/')), { recursive: true });
  const info = await sharp(trimmed)
    .resize({ width: deliver })
    .webp({ quality, alphaQuality: 90, effort: 6 })
    .toFile(output);
  salonBytes[target.startsWith('cards/standard/') ? 'faces' : 'table'] += info.size;
  if (!target.startsWith('cards/standard/'))
    console.log(
      `Prepared persian-salon-v1/${target}.webp ${info.width}×${info.height} ${info.size} bytes`,
    );
}
console.log(
  `Persian salon delivery: ${salonBytes.table} bytes of table art, ` +
    `${salonBytes.faces} bytes for ${faces.length} card faces`,
);
