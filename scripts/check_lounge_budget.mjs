/**
 * The lounge's performance budgets, checked against a production build (`pnpm build`):
 *
 * - the lounge's own lazy JavaScript (its scene with three.js and its UI) is at most 260 KB
 *   gzip. A room seen from above loads its own drawing code on top, at most 20 KB;
 * - no other route's first-load JavaScript contains lounge or three.js code, and none grows
 *   past `scripts/lounge-budget-baseline.json` by more than its allowance (the home page and
 *   the room carry the small entry points: a link and a shared flag query);
 * - the lounge's textures in `apps/web/public/lounge` are at most 768 KiB delivered;
 * - one room seen from above loads at most 900 KiB of painted art from
 *   `apps/web/public/lounge-top-down`: its own sheet, its map and the grounds the rooms share.
 *
 * Usage: node scripts/check_lounge_budget.mjs [--update]  (--update rewrites the baseline from
 * the current Turbopack build; do that only for an intended change, and say so in progress.txt).
 * Webpack emits different chunks. Estimate its route loads for diagnosis only, never write
 * its sizes into the Turbopack baseline, and return 2 if the standard comparison is pending.
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const next = path.join(root, 'apps/web/.next');
const baselineFile = path.join(root, 'scripts/lounge-budget-baseline.json');
const LOUNGE_LIMIT = 260 * 1024;
const TOP_DOWN_CODE_LIMIT = 20 * 1024;
const TEXTURE_LIMIT = 768 * 1024;
const TOP_DOWN_LIMIT = 900 * 1024;
/**
 * Growth allowed over the baseline (main at ee28ca4), in gzip bytes: 2 KB for any route. That
 * covers Turbopack re-splitting shared chunks when routes change (measured up to 0.9 KB) and
 * the small entry points (the home menu's Lounge item, the room toolbar's link and listing
 * switch; the host's people tools load on demand). Anything more is real growth and fails.
 */
const ALLOWANCE = { default: 2048 };
// The public lounge, its renderer and the private party's lazy controls.
const MARKERS = [
  'lounge-canvas', 'Setting out the cushions', 'WebGLRenderer', 'Persian salon as a list',
  'Private house party', 'Conversation circle', 'Join circle voice', 'Dance together', 'Game tables',
];

/** Words that only the scenery of rooms seen from above, and the code that draws it, contain. */
const TOP_DOWN_MARKERS = ['springs', 'cocoa-bar', 'park-bench', 'parasol-coral'];

export function topDownCode(body) {
  return TOP_DOWN_MARKERS.some((marker) => body.includes(marker));
}

export function loungeMarker(body) {
  return MARKERS.find((marker) => body.includes(marker));
}

const gzip = (file) => gzipSync(readFileSync(path.join(next, file))).length;
const text = (file) => readFileSync(path.join(next, file), 'utf8');
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

function manifests(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) manifests(full, found);
    else if (entry === 'page_client-reference-manifest.js') found.push(full);
  }
  return found;
}

export function webpackBuild(rootFiles, update) {
  if (!Array.isArray(rootFiles) || !rootFiles.length) throw new Error('Missing build entry chunks.');
  const webpack = rootFiles.some((name) => name.startsWith('static/chunks/webpack-'));
  if (webpack && update) throw new Error('Cannot update the Turbopack baseline from Webpack.');
  return webpack;
}

// Webpack lists alternating IDs and URL-encoded filenames by client module.
// Groups can include parent pages. Count only this page and its ancestor
// boundaries, including shared layout, error and not-found dependencies.
function webpackFiles(manifest, route, files) {
  const page = (route === '/' ? '' : route) + '/page';
  let found = false;
  for (const { chunks } of Object.values(manifest.clientModules)) {
    if (!Array.isArray(chunks) || chunks.length % 2) {
      throw new Error(`Unexpected Webpack chunk group for ${route}.`);
    }
    if (!chunks.length) continue;
    const group = chunks.filter((_, i) => i % 2).map(decodeURIComponent);
    const entry = /^static\/chunks\/app(\/.*)-[0-9a-f]+\.js$/.exec(group.at(-1))?.[1];
    if (!entry) throw new Error(`Unrecognized Webpack page group for ${route}.`);
    if (entry === page) found = true;
    else {
      const boundary = /^(.*)\/(layout|error|not-found)$/.exec(entry);
      if (!boundary || !page.startsWith(boundary[1] + '/')) continue;
    }
    for (const name of group) files.add(name);
  }
  if (!found && route !== '/_global-error' && route !== '/_not-found') {
    throw new Error(`No Webpack page entry for ${route}.`);
  }
}

export function firstLoadFiles(source, route, rootFiles, webpack) {
  // Extract the JSON assignment without running build output as JavaScript.
  const match = /globalThis\.__RSC_MANIFEST\["[^"]+"\]\s*=\s*/.exec(source);
  if (!match) throw new Error(`Missing client reference manifest for ${route}.`);
  const manifest = JSON.parse(source.slice(match.index + match[0].length).trim().replace(/;$/, ''));
  const files = new Set(rootFiles);
  if (webpack) {
    if (manifest.entryJSFiles) throw new Error(`Mixed bundler manifests for ${route}.`);
    webpackFiles(manifest, route, files);
  } else {
    if (!manifest.entryJSFiles) throw new Error(`Missing Turbopack page entries for ${route}.`);
    const own = route === '/' ? '' : route;
    for (const [key, list] of Object.entries(manifest.entryJSFiles)) {
      const at = key.indexOf('/apps/web/src/app');
      if (at < 0) continue;
      const segment = key.slice(at + '/apps/web/src/app'.length);
      const layout = segment.endsWith('/layout') && own.startsWith(segment.slice(0, -'/layout'.length));
      if (layout || segment === `${own}/page`) for (const item of list) files.add(item);
    }
  }
  for (const name of files) {
    if (!name.startsWith('static/chunks/') || !name.endsWith('.js') || path.posix.normalize(name) !== name || name.includes('\\')) {
      throw new Error(`Invalid client chunk path for ${route}.`);
    }
  }
  return [...files];
}

/** What each room seen from above can load: its own sheet and map, and every ground they share. */
export function topDownRooms(files) {
  const rooms = Object.keys(files).flatMap((name) => /^(.+)-map\.webp$/.exec(name)?.[1] ?? []);
  const own = (room) => [`${room}.webp`, `${room}-map.webp`];
  const shared = Object.entries(files)
    .filter(([name]) => !rooms.some((room) => own(room).includes(name)))
    .reduce((sum, [, size]) => sum + size, 0);
  return rooms.map((room) => [room, own(room).reduce((sum, name) => sum + (files[name] ?? 0), shared)]);
}

function run() {
  if (!existsSync(path.join(next, 'build-manifest.json'))) {
    console.error('No production build in apps/web/.next; run `pnpm build` first.');
    return 1;
  }

  const rootFiles = JSON.parse(text('build-manifest.json')).rootMainFiles;
  const update = process.argv.includes('--update');
  const webpack = webpackBuild(rootFiles, update);
  if (webpack) console.log('Webpack diagnostics only. The Turbopack growth comparison is pending.');

  const routes = new Map();
  for (const file of manifests(path.join(next, 'server/app'))) {
    const source = readFileSync(file, 'utf8');
    const route = '/' + path.relative(path.join(next, 'server/app'), path.dirname(file)).split(path.sep).join('/');
    routes.set(route, firstLoadFiles(source, route, rootFiles, webpack));
  }
  if (!routes.has('/lounge')) throw new Error('Missing /lounge manifest.');

  const sizes = {};
  const failures = [];
  const loungeRoute = '/lounge';
  for (const [route, files] of [...routes].sort()) {
    sizes[route] = files.reduce((sum, file) => sum + gzip(file), 0);
    if (route === loungeRoute) continue;
    for (const file of files) {
      const body = text(file);
      const hit = loungeMarker(body);
      if (hit) failures.push(`${route} loads lounge code on first load (${file} has "${hit}")`);
    }
  }

  // The lounge's own chunks: every static chunk with lounge or three.js code in it that no
  // other route loads on first load. The two destinations share a single budget.
  const firstLoad = new Set([...routes].filter(([route]) => route !== loungeRoute).flatMap(([, files]) => files));
  const chunksDir = path.join(next, 'static/chunks');
  let lounge = 0;
  const loungeFiles = [];
  for (const entry of readdirSync(chunksDir)) {
    if (!entry.endsWith('.js')) continue;
    const file = `static/chunks/${entry}`;
    if (firstLoad.has(file)) continue;
    if (!loungeMarker(text(file))) continue;
    const size = gzip(file);
    lounge += size;
    loungeFiles.push(`${entry} ${kb(size)}`);
  }
  const above = readdirSync(chunksDir)
    .filter((entry) => entry.endsWith('.js') && !firstLoad.has(`static/chunks/${entry}`))
    .map((entry) => ({ entry, body: text(`static/chunks/${entry}`) }))
    .filter(({ body }) => topDownCode(body) && !loungeMarker(body))
    .map(({ entry }) => ({ entry, size: gzip(`static/chunks/${entry}`) }));
  const drawing = above.reduce((sum, { size }) => sum + size, 0);
  if (!above.length) failures.push('Found no code for the rooms seen from above: have their plans changed?');
  if (drawing > TOP_DOWN_CODE_LIMIT) failures.push(`The rooms seen from above need ${kb(drawing)} gzip of code; the budget is ${kb(TOP_DOWN_CODE_LIMIT)}.`);
  if (!loungeFiles.length) failures.push('Found no lounge chunk: has /lounge moved or been renamed?');
  if (lounge > LOUNGE_LIMIT) failures.push(`The lounge's lazy JavaScript is ${kb(lounge)} gzip; the budget is ${kb(LOUNGE_LIMIT)}.`);

  const pictures = (name) => {
    const dir = path.join(root, 'apps/web/public', name);
    return Object.fromEntries((existsSync(dir) ? readdirSync(dir) : []).map((entry) => [entry, statSync(path.join(dir, entry)).size]));
  };
  const total = (list) => list.reduce((sum, size) => sum + size, 0);
  const textures = [
    ['Textures in lounge', total(Object.values(pictures('lounge'))), TEXTURE_LIMIT],
    ...topDownRooms(pictures('lounge-top-down')).map(([room, size]) => [`Painted art for ${room}`, size, TOP_DOWN_LIMIT]),
  ].map(([what, size, limit]) => {
    if (size > limit) failures.push(`${what}: ${kb(size)}; the budget is ${kb(limit)}.`);
    return `${what}: ${kb(size)} (budget ${kb(limit)})`;
  });

  if (update) {
    const { [loungeRoute]: _ignored, ...others } = sizes;
    writeFileSync(baselineFile, JSON.stringify({ note: 'First-load JavaScript per route, gzip bytes, from scripts/check_lounge_budget.mjs --update.', routes: others }, null, 2) + '\n');
    console.log(`Baseline written for ${Object.keys(others).length} routes.`);
  }
  const baseline = !webpack && existsSync(baselineFile) ? JSON.parse(readFileSync(baselineFile, 'utf8')).routes : {};
  for (const [route, size] of Object.entries(sizes)) {
    if (route === loungeRoute || baseline[route] === undefined) continue;
    const allowed = ALLOWANCE[route] ?? ALLOWANCE.default;
    if (size - baseline[route] > allowed)
      failures.push(`${route} first-load grew ${kb(size - baseline[route])} gzip over the baseline (allowed ${kb(allowed)}).`);
  }

  console.log(`Lounge lazy JavaScript: ${kb(lounge)} gzip (budget ${kb(LOUNGE_LIMIT)})`);
  for (const line of loungeFiles) console.log(`  ${line}`);
  console.log(`Rooms seen from above: ${kb(drawing)} gzip more, all three together (budget ${kb(TOP_DOWN_CODE_LIMIT)})`);
  for (const { entry, size } of above) console.log(`  ${entry} ${kb(size)}`);
  console.log(`/lounge first load: ${kb(sizes[loungeRoute])} gzip${webpack ? ' (estimate)' : ''}`);
  for (const route of ['/', '/games/[gameId]/rooms/[id]', '/games/[gameId]', '/party/[id]']) {
    if (sizes[route] === undefined) continue;
    const prior = baseline[route] !== undefined ? kb(baseline[route]) : 'none';
    const note = webpack ? 'estimate' : `baseline ${prior}`;
    console.log(`${route} first load: ${kb(sizes[route])} gzip (${note})`);
  }
  for (const line of textures) console.log(line);
  if (failures.length) {
    console.error(failures.join('\n'));
    return 1;
  }
  if (webpack) {
    console.error('Incomplete budget check. Run pnpm build with Turbopack for the route growth comparison.');
    return 2;
  }
  console.log('Lounge budgets pass.');
  return 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = run();
}
