import * as T from 'three';
import { it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { decodeRig } from './Rig.test-utils';
import { bindRig } from './vehicle';
import { lensType } from './OpticsFit';
import { sectionPair } from './LampSections';
import { sectionSources } from './LampSectionSources';
import { connected } from './LampIslands';
import { cars } from './model';

// Optional offline discovery pass. Use BAY06_SECTION_SCAN=1 for all unmeasured
// tagged lamps and photo leads, or a comma-separated list of IDs to inspect
// additional trim and glass on individual cars. Every record still needs
// review for indicators, fog lights, split lamps, painted gaps and wiring.
const query = process.env.BAY06_SECTION_SCAN;
type Detection = { id: string; parts: Record<string, { node: string }> };
it.skipIf(!query)(
  'screens the outstanding lamp assemblies for section fitting',
  () => {
    const file = new URL('../../../docs/evidence/bay06-refine/coverage.csv', import.meta.url);
    const [headers, ...rows] = readFileSync(file, 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((s) => s.split(','));
    const inventory = new URL(
      '../../../.vercel/depth/results/fleet/inventory.json',
      import.meta.url,
    );
    const photos: Detection[] = existsSync(inventory)
      ? JSON.parse(readFileSync(inventory, 'utf8'))
      : [];
    const leads = new Map(photos.map((row) => [row.id, row.parts]));
    const byId = new Map(cars.map((car) => [car.id, car]));
    const focus = query === '1' ? undefined : new Set(query?.split(','));
    let inspected = 0,
      exposed = 0;
    for (const row of rows) {
      const id = row[0],
        car = byId.get(id)!;
      if (focus && !focus.has(id)) continue;
      const parts = leads.get(id);
      let body: T.Group | undefined;
      for (const end of ['front', 'rear'] as const) {
        if (sectionSources[id]?.[end] || (!focus && row[headers.indexOf(end + 'Measured')] === '1'))
          continue;
        const part = parts?.[end + 'Light']?.node;
        if (!part && !focus && row[headers.indexOf(end + 'Tagged')] !== '1') continue;
        if (!body) {
          body = decodeRig(id);
          bindRig(body, id);
          inspected++;
        }
        const targets: T.Mesh[] = [];
        body.traverseVisible((o) => {
          if (o instanceof T.Mesh) targets.push(o);
        });
        for (const mesh of targets) {
          if (
            mesh.name !== part &&
            lensType(mesh.name) !== end &&
            !(focus && /^(glass|trim)_/.test(mesh.name))
          )
            continue;
          const g = mesh.geometry;
          if (
            !g.index ||
            g.attributes.position.count > 60000 ||
            !mesh.matrixWorld.equals(new T.Matrix4()) ||
            mesh.name.startsWith('body')
          )
            continue;
          const sign = end === 'front' ? -1 : 1;
          const groups = connected(g);
          for (const a of groups) {
            const size = a.bounds.getSize(new T.Vector3()),
              center = a.bounds.getCenter(new T.Vector3());
            if (
              a.faces.length < 2 ||
              center.x * sign < car.length * 0.29 ||
              center.y < car.waist * 0.35 ||
              center.y > car.waist * 1.4 ||
              center.z < car.width * 0.13 ||
              size.z < 0.028 ||
              size.y < 0.024 ||
              size.x > 0.79 ||
              size.y > 0.6 ||
              size.z > 0.74
            )
              continue;
            const seed = a.faces[0],
              pair = sectionPair(g, groups, end, seed);
            if (!pair) continue;
            const { contour, opposite, theta, pitch, faces } = pair;
            let hits = 0;
            for (const side of [1, -1])
              for (const u of [0.2, 0.5, 0.8])
                for (const v of [0.36, 0.64]) {
                  const f = side < 0 ? opposite : contour;
                  const [x, y, z] = f.point(u, v, 0);
                  const d = new T.Vector3(
                    Math.cos(theta) * sign * Math.cos(pitch),
                    Math.sin(pitch),
                    Math.sin(theta) * side * Math.cos(pitch),
                  );
                  const at = new T.Vector3((x + f.x) * sign, y + f.y, (z + f.z) * side);
                  const hit = new T.Raycaster(
                    at.clone().addScaledVector(d, 0.75),
                    d.negate(),
                    0,
                    0.8,
                  ).intersectObjects(targets, false)[0];
                  if (hit?.object === mesh && faces.includes(hit.faceIndex!)) hits++;
                }
            if (hits !== 12) continue;
            let signature = 0x811c9dc5;
            for (const v of g.index.array) signature = Math.imul(signature ^ v, 16777619);
            const key = [
              mesh.name,
              g.attributes.position.count,
              g.index.count / 3,
              signature >>> 0,
              [seed, ...[contour.x, contour.y, contour.z].map((x) => Math.round(x * 1000))],
            ];
            exposed++;
            console.log(JSON.stringify({ id, end, photo: part === mesh.name, key }));
          }
        }
      }
    }
    expect(inspected).toBeGreaterThan(0);
    console.log({ inspected, exposed });
  },
  120000,
);
