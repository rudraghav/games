import { closeSync, openSync, readSync, readdirSync } from 'node:fs';
import { rigAsset } from './src/RigAsset.ts';
import { join } from 'node:path';
import labels from './src/paintRoles.json' with { type: 'json' };

type Geometry = {
  nodes: { name?: string; mesh?: number }[];
  meshes: { primitives: { indices?: number; mode?: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number }[];
};
const overrides: Record<string, string[]> = labels;

export function paintedFaces(doc: Geometry, id: string) {
  const extra = new Set(overrides[id]);
  let count = 0;
  for (const { name = '', mesh } of doc.nodes) {
    if (mesh === undefined || (!name.startsWith('body') && !extra.has(name))) continue;
    for (const p of doc.meshes[mesh].primitives) {
      if ((p.mode ?? 4) !== 4) continue;
      const size = doc.accessors[p.indices ?? p.attributes.POSITION].count;
      if (size % 3 !== 0) throw new Error('Invalid triangle count in ' + id);
      count += size / 3;
    }
  }
  return count;
}

// The GLB JSON chunk carries accessor counts even for compressed geometry.
// Only the small numerical index goes to the picker. No runtime GLB fetches.
export function detailedBodies(directory: string, minimum = 50000) {
  const index: Record<string, number> = {};
  for (const file of readdirSync(directory).sort()) {
    if (!file.endsWith('.glb')) continue;
    const fd = openSync(join(directory, '..', rigAsset(file.slice(0, -4))), 'r');
    try {
      const header = Buffer.alloc(20);
      if (
        readSync(fd, header) !== 20 ||
        header.toString('ascii', 0, 4) !== 'glTF' ||
        header.readUInt32LE(4) !== 2 ||
        header.toString('ascii', 16, 20) !== 'JSON' ||
        header.readUInt32LE(12) > Math.min(16000000, header.readUInt32LE(8) - 20)
      )
        throw new Error('Invalid model header in ' + file);
      const json = Buffer.alloc(header.readUInt32LE(12));
      if (readSync(fd, json) !== json.length) throw new Error('Incomplete model header in ' + file);
      const id = file.slice(0, -4);
      const count = paintedFaces(JSON.parse(json.toString('utf8')), id);
      if (count >= minimum) index[id] = count;
    } finally {
      closeSync(fd);
    }
  }
  return index;
}
