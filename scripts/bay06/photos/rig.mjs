// Run from the repository root. Read the exact pinned meshes and catalogue
// used by the game, including its initial role splits and corrected pivots.
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { replay } from './lamp_replay.mjs';
import { bumperReplay } from './bumper_replay.mjs';
const root = resolve('apps/bay06');
const require = createRequire(root + '/package.json');
const { createServer } = await import(pathToFileURL(require.resolve('vite')));
const [out, ...ids] = process.argv.slice(2);
const bumpers = ids[0] === '--bumpers';
const combined = ids[0] === '--combined';
const probe = bumpers || combined || ids[0] === '--replay';
if (probe) ids.shift();
if (!out) throw Error('Expected output directory and optional model IDs');
const server = await createServer({
  root,
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, watch: null, hmr: false },
});
try {
  const { cars } = await server.ssrLoadModule('/src/model.ts');
  const { variants } = await server.ssrLoadModule('/src/specs.ts');
  if (ids.length === 1 && ids[0] === '--all') ids.splice(0, 1, ...cars.map((c) => c.id));
  if (ids.length === 1 && ids[0] === '--lamp-sources') {
    const { lampSources } = await server.ssrLoadModule('/src/LampSources.ts');
    ids.splice(0, 1, ...Object.keys(lampSources));
  }
  if (!probe) writeFileSync(resolve(out, 'catalogue.json'), JSON.stringify({ cars, variants }));
  const { decodeRig } = await server.ssrLoadModule('/src/Rig.test-utils.ts');
  const { bindRig } = await server.ssrLoadModule('/src/vehicle.ts');
  const { lensType } = await server.ssrLoadModule('/src/OpticsFit.ts');
  const { rigAsset } = await server.ssrLoadModule('/src/RigAsset.ts');
  for (const id of ids) {
    const car = cars.find((c) => c.id === id);
    if (!car) throw Error('Unknown base vehicle ' + id);
    const body = decodeRig(id);
    bindRig(body, id);
    const positions = [],
      faces = [],
      nodes = [];
    const v = body.position.clone();
    body.traverseVisible((o) => {
      if (!o.isMesh) return;
      const { position } = o.geometry.attributes;
      const start = positions.length / 3;
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
        positions.push(v.x, v.y, v.z);
      }
      const first = faces.length / 3;
      for (const i of o.geometry.index.array) faces.push(start + i);
      nodes.push({
        name: o.name,
        lens: lensType(o.name),
        parent: o.parent.name,
        start,
        count: position.count,
        first,
        end: faces.length / 3,
      });
    });
    const hash = createHash('sha256')
      .update(readFileSync(resolve(root, 'public', rigAsset(id))))
      .digest('hex');
    const raw = Buffer.concat([
      Buffer.from(Float32Array.from(positions).buffer),
      Buffer.from(Uint32Array.from(faces).buffer),
    ]);
    const geometryHash = createHash('sha256').update(raw).digest('hex');
    const data = {
      car,
      hash,
      geometryHash,
      nodes,
      vertices: positions.length / 3,
      triangles: faces.length / 3,
    };
    const path = resolve(out, id);
    if (probe) {
      const record = JSON.parse(readFileSync(resolve(out, '..', id + '.json'), 'utf8'));
      if (record.id !== id || record.hash !== hash || record.geometryHash !== geometryHash)
        throw Error('Stale geometry checks for ' + id);
      const check = bumpers ? bumperReplay : replay;
      const rows = await check(server, await server.ssrLoadModule('three'), body, record, combined);
      console.log(JSON.stringify({ id, rows }));
      continue;
    }
    writeFileSync(path + '.bin', raw);
    writeFileSync(path + '.json', JSON.stringify(data));
    console.log(id, data.vertices, data.triangles);
  }
} finally {
  await server.close();
}
