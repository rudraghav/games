/**
 * Write the garden's standing geometry for Blender: `node` prints nothing and saves JSON.
 * Bundle with the app's aliases, then run with the output path (see README.md here).
 */
import { writeFileSync } from 'node:fs';
import { furnish } from '@/features/lounge/world/destination-furniture';
import { garden, gardenPlan, moon } from '@/features/lounge/world/model/garden';

const { fixtures } = furnish('garden', garden, 0.36);
const at = fixtures.geometry.getAttribute('position').array;
const index = fixtures.geometry.index!.array;
// Leave the lanterns out: they are the lights.
const nearLamp = (x: number, z: number) =>
  gardenPlan.lamps.some((p) => Math.hypot(p.x - x, p.z - z) < 0.42);
const faces: number[] = [];
for (let i = 0; i < index.length; i += 3) {
  const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
  const x = (at[a * 3] + at[b * 3] + at[c * 3]) / 3;
  const z = (at[a * 3 + 2] + at[b * 3 + 2] + at[c * 3 + 2]) / 3;
  if (!nearLamp(x, z)) faces.push(a, b, c);
}
writeFileSync(
  process.argv[2],
  JSON.stringify({
    positions: Array.from(at, (v) => Number(v.toFixed(3))),
    faces,
    lamps: gardenPlan.lamps,
    moon,
  }),
);
