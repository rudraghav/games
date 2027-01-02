import { expect, it } from 'vitest';
import * as T from 'three';
import { factory, readCar } from './model';
import { decodeRig } from './Rig.test-utils';
import { resurface, shapeBody } from './Surface';

it('smooths each skin independently and preserves folds and three-way seams', () => {
  function panel(rise: number, includeBack: boolean) {
    const g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, -1, rise], 3),
    );
    g.setIndex([0, 1, 2, 1, 0, 2, 1, 0, 3, ...(includeBack ? [0, 1, 3] : [])]);
    const rebuilt = resurface(g, 'Crisp');
    const normal = (index: number) =>
      new T.Vector3().fromBufferAttribute(rebuilt.attributes.normal, index);
    return { front: normal(0), reverse: normal(7), next: normal(13) };
  }
  const curved = panel(0.25, true);
  expect(curved.front.dot(curved.next)).toBeCloseTo(1);
  expect(curved.front.dot(curved.reverse)).toBeCloseTo(-1);
  expect(panel(2, true).front.z).toBe(1);
  expect(panel(0.25, false).front.z).toBe(1);
});

// Compare both ends of each shared edge in the original triangulation.
// A UV split alone is fine. A jump in the normals at both endpoints
// interrupts the softbox reflection even on a shallow curve.
function compareEdges(input: T.BufferGeometry, output: T.BufferGeometry) {
  const indices = input.index!.array;
  const { position, normal } = input.attributes;
  const vertices = Array.from({ length: position.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(position, i),
  );
  const keys = vertices.map((v) =>
    v
      .toArray()
      .map((c) => Math.round(c * 100000))
      .join('/'),
  );
  const at = (i: number) => 6 * Math.floor(i / 3) + (i % 3);
  const read = (i: number, rebuilt: boolean) =>
    rebuilt
      ? new T.Vector3().fromBufferAttribute(output.attributes.normal, at(i)).normalize()
      : new T.Vector3().fromBufferAttribute(normal, indices[i]).normalize();
  const gap = (i: number, j: number, rebuilt: boolean) =>
    read(i, rebuilt).dot(read(j, rebuilt)) < Math.cos(T.MathUtils.degToRad(4));
  const edges = new Map<string, { a: number; b: number; face: T.Vector3 }>();
  let before = 0,
    after = 0,
    displacement = 0;
  const actual = new T.Vector3();
  for (let i = 0; i < indices.length; i += 3) {
    const [x, y, z] = [i, i + 1, i + 2].map((j) => vertices[indices[j]]);
    const face = y.clone().sub(x).cross(z.clone().sub(x)).normalize();
    for (let j = 0; j < 3; j++) {
      const a = i + j,
        b = i + ((j + 1) % 3),
        p = indices[a],
        q = indices[b];
      actual.fromBufferAttribute(output.attributes.position, at(a));
      displacement = Math.max(displacement, actual.distanceTo(vertices[p]));
      const other = edges.get(keys[q] + ';' + keys[p]);
      if (!other) {
        edges.set(keys[p] + ';' + keys[q], { a, b, face });
        continue;
      }
      const angle = T.MathUtils.radToDeg(face.angleTo(other.face));
      if (angle < 4 || angle > 32 || vertices[p].distanceTo(vertices[q]) < 0.02) continue;
      if (gap(a, other.b, false) && gap(b, other.a, false)) before++;
      if (gap(a, other.b, true) && gap(b, other.a, true)) after++;
    }
  }
  return { before, after, displacement };
}

it.each([
  'rena8gordini',
  'toycorollae90',
  'zil130',
  'chevbiscayneclassic',
  'fordfiestaxr2',
  'pors911rwb',
  'lancrally037classic',
  'saabsonettiii',
  'lexulfastandard',
  'ferr512trstandard',
  'nissskyliner32gt-r',
  'ferrf430standard',
])('%s keeps panel corners and removes shallow shading seams on new builds', (model) => {
  const car = factory(model);
  expect(car.bodySurface).toBe('Crisp');
  expect(readCar({ ...car, bodySurface: 'Original' }).bodySurface).toBe('Original');
  const source = decodeRig(model);
  const body = source.clone();
  shapeBody(body, model, car.bodySurface);
  let before = 0,
    after = 0;
  body.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.name.startsWith('body')) return;
    const g = (source.getObjectByName(o.name) as T.Mesh).geometry;
    if (g === o.geometry) return;
    const result = compareEdges(g, o.geometry);
    expect(result.displacement).toBe(0);
    before += result.before;
    after += result.after;
    g.dispose();
  });
  expect(before).toBeGreaterThan(90);
  expect(after).toBeLessThan(before * 0.2);
});
