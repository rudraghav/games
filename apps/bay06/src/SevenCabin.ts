import * as T from 'three';
import { Hardware } from './hardware';
import { auxiliaryInstrument, instrument } from './Instrument';
import type { Car } from './model';

type Point = [number, number, number];
type View = [Point, Point];

export const sevenViews: { Cabin: View; Driver: View } = {
  Driver: [
    [0.811, 1.042, 0.282],
    [0.02, 0.796, 0.217],
  ],
  Cabin: [
    [-0.412, 1.739, 0.825],
    [0.612, 0.603, 0.012],
  ],
};

// The seven markings in the artist's dashboard texture, projected back to the
// sloping panel. The instrument centre sits 5 mm proud so its case sinks into
// the panel and the moving needle and bezel clear the original face.
const dials = [
  [0.1768, 0.7534, 0.3808, 0.041, 0],
  [0.1773, 0.7529, 0.1597, 0.041, 0.163],
  [0.1744, 0.76, -0.13, 0.032, 0.56],
  [0.1752, 0.757, -0.2041, 0.032, 0.42],
  [0.1766, 0.7543, -0.2783, 0.032, 0.69],
  [0.1773, 0.7529, -0.358, 0.032, 0.81],
  [0.1749, 0.7529, -0.4392, 0.032, 0.38],
] as const;

export function dressSeven(body: T.Group, c: Car) {
  if (c.model !== 'lotusseven' || body.getObjectByName('Seven instruments')) return;
  const panel = body.getObjectByName('interior_20');
  if (!(panel instanceof T.Mesh) || panel.geometry.index?.count !== 108 * 3) return;
  panel.material = new T.MeshStandardMaterial({ color: c.dash, metalness: 0.18, roughness: 0.55 });
  panel.userData.tab = 'Cabin';
  const cluster = new T.Group();
  cluster.name = 'Seven instruments';
  body.add(cluster);
  const angle = Math.atan(0.5);
  for (const [x, y, z, radius, reading] of dials) {
    (reading ? auxiliaryInstrument : instrument)(
      cluster,
      [x + 0.005 * Math.cos(angle), y + 0.005 * Math.sin(angle), z],
      radius,
      T.MathUtils.radToDeg(angle),
      reading,
      c.gauge.needle,
      c.gauge,
    );
  }
  const controls = new Hardware(cluster, 'Cabin');
  const chrome = new T.MeshStandardMaterial({ color: '#aea89e', metalness: 0.91, roughness: 0.24 });
  const dark = new T.MeshStandardMaterial({ color: '#171415', roughness: 0.34 });
  const axis: Point = [0, 0, angle - Math.PI / 2];
  for (const z of [0.067, 0.026, -0.015, -0.056]) {
    controls.rod(chrome, [0.184, 0.744, z], 0.011, 0.012, axis);
    controls.rod(chrome, [0.198, 0.751, z], 0.0032, 0.023, axis);
    controls.rod(dark, [0.211, 0.7575, z], 0.006, 0.014, axis);
  }
  const carpet = new T.MeshStandardMaterial({ color: c.carpet, roughness: 0.93 });
  const leather = new T.MeshStandardMaterial({ color: c.leather, roughness: 0.49 });
  for (const side of [-1, 1]) {
    // Inside each footwell, between the transmission tunnel and door skin.
    controls.box(carpet, [0.166, 0.249, 0.282 * side], [0.583, 0.025, 0.388]);
    controls.box(carpet, [-0.111, 0.464, 0.278 * side], [0.02, 0.44, 0.38]);
    controls.box(leather, [0.432, 0.402, 0.491 * side], [0.643, 0.277, 0.011]);
    controls.box(chrome, [0.432, 0.537, 0.485 * side], [0.646, 0.006, 0.009]);
  }
  for (const z of [0.163, 0.267, 0.372]) {
    controls.box(dark, [-0.042, 0.49, z], [0.024, 0.205, 0.019], [0, 0, 0.33]);
    controls.box(chrome, [0.004, 0.385, z], [0.019, 0.087, 0.064], [0, 0, 0.33]);
    for (let i = -2; i <= 2; i++)
      controls.box(dark, [0.015 - i * 0.0045, 0.388 + i * 0.0135, z], [0.006, 0.005, 0.052]);
  }
  // The original tunnel slopes from 425 to 397 mm across the socket.
  controls.rod(chrome, [0.443, 0.409, 0], 0.066, 0.018, [0, 0, -0.132]);
  for (let i = 0; i < 4; i++)
    controls.rod(dark, [0.444, 0.421 + 0.012 * i, 0], 0.058 - 0.009 * i, 0.015);
  controls.rod(chrome, [0.458, 0.511, 0], 0.008, 0.118, [0, 0, -0.22]);
  const knob = new T.Mesh(new T.SphereGeometry(0.031, 24, 16), dark);
  knob.position.set(0.471, 0.58, 0);
  knob.userData.tab = 'Cabin';
  cluster.add(knob);
  controls.flush();
}
