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
const server = await createServer({
  root,
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, watch: null, hmr: false },
});
const profiles = Object.create(null);
try {
  const { decodeRig } = await read('Rig.test-utils');
  const { rigAsset } = await read('RigAsset');
  const { bindRig } = await read('vehicle');
  const { applyPhotoFit } = await read('PhotoFit');
  for (const row of report.results) {
    if (row.accepted !== true) continue;
    const { id, space, offsets, test } = row;
    assert.match(id, /^[a-z0-9_-]+$/);
    assert.ok(
      !profiles[id] &&
        row.folds === 0 &&
        test.n >= 3 &&
        test.after < 0.98 * test.before &&
        test.improved > test.n / 2 &&
        test.worstChange <= 0.3 &&
        row.training.after < row.training.before,
    );
    const hash = createHash('sha256')
      .update(readFileSync(resolve(root, 'public', rigAsset(id))))
      .digest('hex');
    assert.equal(row.hash, hash);
    // Cross-check every decoded vertex with the actual fitted OBJ, in metres.
    const expected = readFileSync(join(dirname(file), id + '.fit.obj'), 'utf8')
      .split('\n')
      .filter((line) => line.startsWith('v '));
    const scene = decodeRig(id),
      profile = { space, offsets };
    bindRig(scene, id);
    applyPhotoFit(scene, profile);
    let max = 0,
      i = 0;
    const p = scene.position.clone();
    scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      const attr = o.geometry.getAttribute('position');
      for (let j = 0; j < attr.count; j++) {
        const [, x, y, z] = expected[i++].split(' ').map(Number);
        p.fromBufferAttribute(attr, j).applyMatrix4(o.matrixWorld);
        max = Math.max(max, Math.hypot(p.x - x, p.y - y, p.z - z));
      }
    });
    assert.equal(i, expected.length);
    assert.ok(max < 1e-5, 'Offline and editor meshes disagree');
    console.log(id, i, 'vertices checked, max error', max);
    profiles[id] = profile;
  }
} finally {
  await server.close();
}
assert.ok(Object.keys(profiles).length, 'No reviewable fits');
const outDir = mkdtempSync(join(scratch, 'photo-review-'));
const define = { __BAY06_PHOTO_FITS__: JSON.stringify(profiles) };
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
