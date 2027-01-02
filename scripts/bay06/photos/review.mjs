// A private local build for reviewing fits with the real editor and parts.
// Never write a research fit to the deployable build or the asset directory.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, realpathSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve('apps/bay06'),
  scratch = resolve('.vercel');
assert.equal(realpathSync(scratch), scratch);
const file = realpathSync(process.argv[2]);
assert.ok(file.startsWith(scratch + '/'));
const report = JSON.parse(readFileSync(file, 'utf8'));
assert.equal(report.version, 1);
assert.equal(report.researchOnly, true);
const require = createRequire(root + '/package.json');
const { build, createServer } = await import(pathToFileURL(require.resolve('vite')));
const read = async (p) => server.ssrLoadModule('/src/' + p + '.ts');
const profiles = Object.create(null);
function checkView(test, depth) {
  assert.ok(
    test.n >= 3 &&
      test.after < 0.98 * test.before &&
      test.improved > test.n / 2 &&
      test.worstChange <= 0.3,
  );
  if (depth) {
    assert.ok(
      test.depth.length >= 3 && test.afterDepth < Math.min(test.beforeDepth, test.silhouetteDepth),
    );
  }
}
for (const row of report.results) {
  if (row.accepted !== true) continue;
  const { id, space, offsets, test } = row;
  assert.match(id, /^[a-z0-9_-]+$/);
  assert.ok(!profiles[id] && row.folds === 0 && row.training.after < row.training.before);
  checkView(test, report.method === 'depth');
  if (report.method === 'depth') {
    assert.ok(row.registered >= 5 && row.captures.length === (row.independent ? 2 : 1));
    if (row.independent) checkView(row.independent, true);
  }
  profiles[id] = { space, offsets };
}
assert.ok(Object.keys(profiles).length, 'No reviewable fits');
const define = { __BAY06_PHOTO_FITS__: JSON.stringify(profiles) };
const server = await createServer({
  root,
  define,
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, watch: null, hmr: false },
});
try {
  const { decodeRig } = await read('Rig.test-utils');
  const { rigAsset } = await read('RigAsset');
  const { bindRig } = await read('vehicle');
  for (const row of report.results) {
    if (row.accepted !== true) continue;
    const { id } = row;
    const hash = createHash('sha256')
      .update(readFileSync(resolve(root, 'public', rigAsset(id))))
      .digest('hex');
    assert.equal(row.hash, hash);
    // Cross-check every decoded vertex with the actual fitted OBJ, in metres.
    const lines = readFileSync(join(dirname(file), id + '.fit.obj'), 'utf8').split('\n');
    const expected = lines.filter((line) => line.startsWith('v '));
    const faces = lines.filter((line) => line.startsWith('f '));
    const scene = decodeRig(id);
    bindRig(scene, id);
    let max = 0,
      i = 0,
      face = 0;
    const p = scene.position.clone();
    scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      const index = o.geometry.index.array;
      for (let j = 0; j < index.length; j += 3) {
        assert.equal(
          faces[face++],
          'f ' + (i + index[j] + 1) + ' ' + (i + index[j + 1] + 1) + ' ' + (i + index[j + 2] + 1),
          'Triangle order changed on ' + id,
        );
      }
      const attr = o.geometry.getAttribute('position');
      for (let j = 0; j < attr.count; j++) {
        const [, x, y, z] = expected[i++].split(' ').map(Number);
        p.fromBufferAttribute(attr, j).applyMatrix4(o.matrixWorld);
        max = Math.max(max, Math.hypot(p.x - x, p.y - y, p.z - z));
      }
    });
    assert.equal(i, expected.length);
    assert.equal(face, faces.length);
    assert.ok(max < 1e-5, 'Offline and editor meshes disagree');
    console.log(id, i, 'vertices and', face, 'faces checked, max error', max);
  }
} finally {
  await server.close();
}
if (process.argv.includes('--check')) process.exit(0);
const outDir = mkdtempSync(join(scratch, 'photo-review-'));
const result = await build({ root, define, build: { outDir, emptyOutDir: false } });
assert.ok(
  [result]
    .flat()
    .some((bundle) =>
      bundle.output.some((chunk) => chunk.type === 'chunk' && chunk.code.includes('Bad photo fit')),
    ),
  'Fit code absent',
);
console.log('Private research preview', outDir);
