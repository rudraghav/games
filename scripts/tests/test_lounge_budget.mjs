import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstLoadFiles, loungeMarker, topDownRooms, webpackBuild } from '../check_lounge_budget.mjs';

const turbo = ['static/chunks/turbopack-123.js'];
const webpack = ['static/chunks/webpack-123.js'];
const route = '/party/[id]';
const shared = 'static/chunks/123.js';
const layout = 'static/chunks/app/layout-123.js';
const page = 'static/chunks/app/party/[id]/page-fed.js';
const other = 'static/chunks/app/party/page-abc.js';

function entries(values) {
  return `globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};
globalThis.__RSC_MANIFEST["/party/[id]/page"] = ${JSON.stringify({ entryJSFiles: values })};\n`;
}

function groups(values) {
  return (
    'globalThis.__RSC_MANIFEST=(globalThis.__RSC_MANIFEST||{});' +
    'globalThis.__RSC_MANIFEST["/party/[id]/page"]=' +
    JSON.stringify({ clientModules: values }) +
    ';'
  );
}

test('Turbopack counts the root, parent layouts and exact page once', () => {
  const source = entries({
    '[project]/apps/web/src/app/layout': [layout, shared],
    '[project]/apps/web/src/app/party/page': [other],
    '[project]/apps/web/src/app/party/layout': [shared],
    '[project]/apps/web/src/app/party/[id]/page': [shared, page],
  });
  assert.deepEqual(firstLoadFiles(source, route, turbo, false), [...turbo, layout, shared, page]);
  assert.equal(webpackBuild(turbo, true), false);
});

test('Webpack decodes dynamic routes and counts shared chunks and boundary groups once', () => {
  const error = 'static/chunks/app/error-321.js';
  const source = groups({
    serverOnly: { chunks: [] },
    parent: { chunks: ['1', other] },
    shell: { chunks: ['2', shared, '3', layout] },
    error: { chunks: ['4', error] },
    page: { chunks: ['2', shared, '5', encodeURI(page)] },
    sibling: { chunks: ['6', 'static/chunks/app/user/layout-abcd.js'] },
  });
  assert.deepEqual(firstLoadFiles(source, route, webpack, true), [
    ...webpack,
    shared,
    layout,
    error,
    page,
  ]);
});

test('Webpack diagnostics cannot update the Turbopack baseline', () => {
  assert.equal(webpackBuild(webpack, false), true);
  assert.throws(() => webpackBuild(webpack, true), /Cannot update/);
  assert.throws(() => webpackBuild([], false), /Missing build/);
});

test('unknown, truncated and mixed formats fail closed without evaluating build output', () => {
  assert.throws(() => firstLoadFiles('bad', route, turbo, false), /Missing client/);
  assert.throws(() => firstLoadFiles(entries({}) + 'throw 1', route, turbo, false), SyntaxError);
  assert.throws(() => firstLoadFiles(entries({}), route, webpack, true), /Mixed bundler/);
  assert.throws(() => firstLoadFiles(groups({}), route, turbo, false), /Missing Turbopack/);
  assert.throws(() => firstLoadFiles(groups({}), route, webpack, true), /No Webpack page/);
  const broken = groups({ page: { chunks: ['1'] } });
  assert.throws(() => firstLoadFiles(broken, route, webpack, true), /Unexpected Webpack/);
  const outside = groups({
    page: { chunks: ['0', 'static/chunks/%2E%2E/private.js', '1', encodeURI(page)] },
  });
  assert.throws(() => firstLoadFiles(outside, route, webpack, true), /Invalid client chunk path/);
});

test('public lounge and private party controls stay in the same lazy budget', () => {
  for (const marker of [
    'lounge-canvas',
    'Setting out the cushions',
    'WebGLRenderer',
    'Persian salon as a list',
    'Private house party',
    'Conversation circle',
    'Join circle voice',
    'Dance together',
    'Game tables',
  ]) {
    assert.equal(loungeMarker(`label="${marker}"`), marker);
  }
  assert.equal(loungeMarker('Go to party'), undefined);
});

test('a room seen from above is charged for its own sheet, its map and the shared grounds', () => {
  const files = { 'beach.webp': 600, 'beach-map.webp': 50, 'fair.webp': 500, 'fair-map.webp': 40, 'sand.webp': 7, 'LEDGER.md': 1 };
  assert.deepEqual(topDownRooms(files), [['beach', 658], ['fair', 548]]);
});
