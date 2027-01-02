import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { decodeRig } from './Rig.test-utils';
import { screenPair } from './RecoveredLamps';
import { lensType } from './OpticsFit';
import { bindRig } from './vehicle';
import dims from './FleetDimensions';
import { rigAsset } from './RigAsset';
import { stockPair } from './StockLights';
import { rearPair } from './StockRear';
import { factory } from './model';
import { lampIslands, visibleSamples } from './LampIslands';

// Inspect the small GLB metadata before spending CPU time on Draco. Emit
// only unbound geometry candidates. Neither their colours nor their names
// alone are sufficient to add them to the replacement table.
type Rig = {
  nodes: { name: string; mesh?: number }[];
  meshes: { primitives: { material: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number; min: number[]; max: number[] }[];
  materials: { pbrMetallicRoughness: { baseColorFactor?: number[]; baseColorTexture?: unknown } }[];
};

it.skipIf(!process.env.BAY06_LAMP_SCAN)(
  'screens unassigned lamp pairs for geometry review',
  () => {
    const islands = process.env.BAY06_LAMP_SCAN === 'islands';
    let inspected = 0,
      candidates = 0;
    for (const { id } of dims) {
      const raw = readFileSync(new URL('../public/' + rigAsset(id), import.meta.url));
      const glb: Rig = JSON.parse(raw.toString('utf8', 20, 20 + raw.readUInt32LE(12)));
      if (
        islands &&
        ['front', 'rear'].every((end) => glb.nodes.some((n) => lensType(n.name) === end))
      )
        continue;
      if (
        !glb.nodes.some((n) => {
          if (!/^(trim|glass)_\d+$/.test(n.name) || n.mesh == null) return false;
          const pos = glb.accessors[glb.meshes[n.mesh].primitives[0].attributes.POSITION];
          if (islands)
            return (
              pos.count <= 36000 &&
              (pos.max[0] > 1 || pos.min[0] < -1) &&
              pos.min[2] < -0.35 &&
              pos.max[2] > 0.35
            );
          return (
            pos.count <= 6000 &&
            (pos.min[0] > 1.04 || pos.max[0] < -1.04) &&
            pos.max[2] > 0.4 &&
            pos.min[2] < -0.4
          );
        })
      )
        continue;
      const body = decodeRig(id);
      bindRig(body, id);
      inspected++;
      const meshes: T.Mesh[] = [];
      body.traverseVisible((o) => {
        if (o instanceof T.Mesh) meshes.push(o);
      });
      for (const end of ['front', 'rear'] as const) {
        if (meshes.some((o) => lensType(o.name) === end)) continue;
        if (end === 'front' ? stockPair(body, id) : rearPair(body, factory(id))) continue;
        for (const m of meshes) {
          const whole = islands ? undefined : screenPair(body, id, end, m);
          const samples = islands
            ? lampIslands(body, id, m, end)
            : whole
              ? [{ surface: whole, faces: [] as number[], ranges: [] as number[] }]
              : [];
          for (const { surface: f, faces, ranges } of samples) {
            const n = glb.nodes.find((n) => n.name === m.name);
            if (n?.mesh == null) continue;
            const mat =
              glb.materials[glb.meshes[n.mesh].primitives[0].material].pbrMetallicRoughness;
            const c = mat.baseColorFactor ?? [1, 1, 1];
            const tag = mat.baseColorTexture
              ? 'map'
              : c[0] > 0.12 && c[0] > c[1] * 3
                ? 'red'
                : c[0] > 0.27
                  ? 'white'
                  : 'dark';
            let hash = 0x811c9dc5;
            for (const v of m.geometry.index!.array) hash = Math.imul(hash ^ v, 16777619);
            const exposure = islands ? visibleSamples(meshes, m, faces, f, end) : [];
            candidates++;
            console.log(
              [
                id,
                end,
                m.name,
                m.geometry.attributes.position.count,
                m.geometry.index!.count / 3,
                hash >>> 0,
                tag,
                ...[f.width, f.height, f.x, f.y, f.z].map((v) => Math.round(1000 * v)),
                ...exposure,
                ranges.length < 18 ? ranges.join(',') : 'long',
              ].join(' '),
            );
          }
        }
      }
    }
    console.log({ inspected, candidates });
    expect(inspected).toBeGreaterThan(0);
  },
  120000,
);
