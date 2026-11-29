/**
 * The lounge's performance budgets, checked against a production build (`pnpm build`):
 *
 * - the lounge's own lazy JavaScript (its scene with three.js and its UI) is at most 260 KB
 *   gzip;
 * - no other route's first-load JavaScript contains lounge or three.js code, and none grows
 *   past `scripts/lounge-budget-baseline.json` by more than its allowance (the home page and
 *   the room carry the small entry points: a link and a shared flag query);
 * - the lounge's textures in `apps/web/public/lounge` are at most 1 MB delivered.
 *
 * Usage: node scripts/check_lounge_budget.mjs [--update]  (--update rewrites the baseline from
 * the current build; do that only for an intended change, and say so in progress.txt).
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const next = path.join(root, 'apps/web/.next');
const baselineFile = path.join(root, 'scripts/lounge-budget-baseline.json');
const LOUNGE_LIMIT = 260 * 1024;
const TEXTURE_LIMIT = 1024 * 1024;
/**
 * Growth allowed over the baseline, in gzip bytes. Pages that render the room carry the
 * host's new tools (listing, People, Banned) and the toolbar's lounge link; the home page
 * carries its menu entry. Every other page gets 1 KB for Turbopack re-splitting shared
 * chunks when routes change (measured: up to 0.9 KB), and none may load lounge code.
 */
const ROOM = 3072;
const ALLOWANCE = {
  '/': 2048,
  '/games/[gameId]/rooms/[id]': ROOM,
  '/games/[gameId]/play/[id]': ROOM,
  '/games/tarot/play/[id]': ROOM,
  '/rooms/[id]': ROOM,
  default: 1024,
};
// Text only lounge-specific code contains: the scene, the lounge UI, three.js's renderer.
const MARKERS = ['lounge-canvas', 'Setting out the cushions', 'WebGLRenderer', 'Persian salon as a list'];

if (!existsSync(path.join(next, 'build-manifest.json'))) {
  console.error('No production build in apps/web/.next; run `pnpm build` first.');
  process.exit(1);
}
const gzip = (file) => gzipSync(readFileSync(path.join(next, file))).length;
const text = (file) => readFileSync(path.join(next, file), 'utf8');
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const rootFiles = JSON.parse(text('build-manifest.json')).rootMainFiles ?? [];

function manifests(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) manifests(full, found);
    else if (entry === 'page_client-reference-manifest.js') found.push(full);
  }
  return found;
}

/** Each app route and the JavaScript files its first load needs. */
const routes = new Map();
for (const file of manifests(path.join(next, 'server/app'))) {
  const source = readFileSync(file, 'utf8');
  const json = JSON.parse(source.slice(source.indexOf('= {') + 2, source.lastIndexOf('}') + 1));
  const route = '/' + path.relative(path.join(next, 'server/app'), path.dirname(file)).split(path.sep).join('/');
  const entries = json.entryJSFiles ?? {};
  const files = new Set(rootFiles);
  const own = route === '/' ? '' : route;
  for (const [key, list] of Object.entries(entries)) {
    const at = key.indexOf('/apps/web/src/app');
    if (at < 0) continue;
    const segment = key.slice(at + '/apps/web/src/app'.length);
    // The route's page and every layout above it.
    const layout = segment.endsWith('/layout') && own.startsWith(segment.slice(0, -'/layout'.length));
    if (layout || segment === `${own}/page`) for (const item of list) files.add(item);
  }
  routes.set(route.replace(/\/$/, '') || '/', [...files]);
}

const sizes = {};
const failures = [];
const loungeRoute = '/lounge';
for (const [route, files] of [...routes].sort()) {
  sizes[route] = files.reduce((sum, file) => sum + gzip(file), 0);
  if (route === loungeRoute) continue;
  for (const file of files) {
    const body = text(file);
    const hit = MARKERS.find((marker) => body.includes(marker));
    if (hit) failures.push(`${route} loads lounge code on first load (${file} has "${hit}")`);
  }
}

// The lounge's own chunks: every static chunk with lounge or three.js code in it that no
// route loads on first load (they arrive lazily on /lounge only).
const firstLoad = new Set([...routes].filter(([route]) => route !== loungeRoute).flatMap(([, files]) => files));
const chunksDir = path.join(next, 'static/chunks');
let lounge = 0;
const loungeFiles = [];
for (const entry of readdirSync(chunksDir)) {
  if (!entry.endsWith('.js')) continue;
  const file = `static/chunks/${entry}`;
  if (firstLoad.has(file)) continue;
  if (!MARKERS.some((marker) => text(file).includes(marker))) continue;
  const size = gzip(file);
  lounge += size;
  loungeFiles.push(`${entry} ${kb(size)}`);
}
if (!loungeFiles.length) failures.push('Found no lounge chunk: has /lounge moved or been renamed?');
if (lounge > LOUNGE_LIMIT) failures.push(`The lounge's lazy JavaScript is ${kb(lounge)} gzip; the budget is ${kb(LOUNGE_LIMIT)}.`);

const textureDir = path.join(root, 'apps/web/public/lounge');
const textures = (existsSync(textureDir) ? readdirSync(textureDir) : []).reduce((sum, entry) => sum + statSync(path.join(textureDir, entry)).size, 0);
if (textures > TEXTURE_LIMIT) failures.push(`Lounge textures are ${kb(textures)}; the budget is ${kb(TEXTURE_LIMIT)}.`);

if (process.argv.includes('--update')) {
  const { [loungeRoute]: _ignored, ...others } = sizes;
  writeFileSync(baselineFile, JSON.stringify({ note: 'First-load JavaScript per route, gzip bytes, from scripts/check_lounge_budget.mjs --update.', routes: others }, null, 2) + '\n');
  console.log(`Baseline written for ${Object.keys(others).length} routes.`);
}
const baseline = existsSync(baselineFile) ? JSON.parse(readFileSync(baselineFile, 'utf8')).routes : {};
for (const [route, size] of Object.entries(sizes)) {
  if (route === loungeRoute || baseline[route] === undefined) continue;
  const allowed = ALLOWANCE[route] ?? ALLOWANCE.default;
  if (size - baseline[route] > allowed)
    failures.push(`${route} first-load grew ${kb(size - baseline[route])} gzip over the baseline (allowed ${kb(allowed)}).`);
}

console.log(`Lounge lazy JavaScript: ${kb(lounge)} gzip (budget ${kb(LOUNGE_LIMIT)})`);
for (const line of loungeFiles) console.log(`  ${line}`);
console.log(`/lounge first load: ${kb(sizes[loungeRoute] ?? 0)} gzip`);
for (const route of ['/', '/games/[gameId]/rooms/[id]', '/games/[gameId]']) {
  if (sizes[route] !== undefined)
    console.log(`${route} first load: ${kb(sizes[route])} gzip (baseline ${baseline[route] !== undefined ? kb(baseline[route]) : 'none'})`);
}
console.log(`Lounge textures: ${kb(textures)} (budget ${kb(TEXTURE_LIMIT)})`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('Lounge budgets pass.');
