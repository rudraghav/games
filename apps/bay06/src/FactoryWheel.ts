import * as T from 'three';
import sections from './factoryTyres.json';
import { secSection } from './SecWheel';
import { carById, type Car } from './model';
import { sidewallFace } from './Tread';
import { lipMaterial, spokeMaterial } from './WheelStyles';
import { hasSportCast } from './SportCast';

// From the offline survey of decoded factory axles. Front then rear, in mm.
// Each row holds rolling radius, half-width, shift, bead, lip, rim face
// and maximum gap in degrees. Both sides must pass the survey.
export const machinedWheel = (id: string) =>
  hasSportCast(id) ||
  id === 'r34' ||
  id === 'lamdiablosv' ||
  id === 'fiapanda' ||
  id === 'merc560secclassic' ||
  id === 'cmu000690' ||
  id === 'isetta57' ||
  id === 'toyogt-onets020';
export const bespokeWheel = (id: string) =>
  machinedWheel(id) || id === 'ferr312f1' || id === 'honds2000standard';
export function hasWheelDetail(id: string) {
  return bespokeWheel(id) || Object.hasOwn(sections, id);
}
type Section = [number, number, number, number, number, number, number];
export function factorySection(c: Car, rear: boolean) {
  if (c.wheelDetail !== 'Refined') return;
  if (c.model === 'r34') {
    // Nissan specifies 245/40ZR18. Match the aspect ratio to the
    // imported rolling radius, keeping the same axle and floor contact.
    const radius = 346.965;
    const bead = (18 * 25.4) / 2;
    const scale = radius / (bead + 245 * 0.4);
    return [radius, (245 * scale) / 2, 0, bead * scale, 255, 127, 5] as Section;
  }
  // Measure the four rubber shells after separating the fixed well backs.
  if (c.model === 'lamdiablosv')
    return (
      rear ? [313.8, 165, 0, 239, 241.7, 155, 3.75] : [287.9, 151.5, 0, 219, 221.7, 139, 3.75]
    ) as Section;
  if (c.model === 'fiapanda') return [266.49, 67.5, 0, 165.1, 174, 58, 3.75] as Section;
  if (c.model === 'merc560secclassic') return secSection;
  // The Isetta's tiny drum protrudes through the inside of the rubber.
  // Measure the whitewall and actual outer lip separately from the drum.
  if (c.model === 'isetta57') return [251, 61, 0, 154, 159, 53, 22.5] as Section;
  if (c.model === 'honds2000standard') return [338, 169, 0, 211, 223, 174, 18] as Section;
  if (c.model === 'cmu000690') return [432, 153, 5, 318, 344, 158, 15] as Section;
  if (c.model === 'ferr312f1')
    return (rear ? [331, 175, 48, 191, 202, 223, 24] : [304, 144, 0, 191, 203, 144, 24]) as Section;
  if (!Object.hasOwn(sections, c.model)) return;
  return sections[c.model as keyof typeof sections][Number(rear)] as Section;
}

// Match the complete five-spoke assembly before fitting any rubber.
// The right front includes an extra brake marking. Only act on known
// casts and tyre meshes, leaving partial or revised sources untouched.
export function skylineAssembly(hub: T.Object3D) {
  const corners: Record<string, number[]> = {
    wheel_fl: [13, 10904, 28737, 648, 2754],
    wheel_fr: [14, 10745, 28740, 2544, 8874],
    wheel_rl: [13, 10233, 28737, 648, 2754],
    wheel_rr: [13, 10306, 28740, 648, 2754],
  };
  if (!Object.hasOwn(corners, hub.name)) return false;
  const [count, vertices, indices, rubber, faces] = corners[hub.name];
  const matches = (prefix: string, n: number, m: number) =>
    hub.children.some(
      (o) =>
        o instanceof T.Mesh &&
        o.name.startsWith(prefix) &&
        o.geometry.attributes.position.count === n &&
        o.geometry.index?.count === m,
    );
  return (
    hub.children.length === count &&
    matches('rim_wheel18_', vertices, indices) &&
    matches('tire_tyre_', rubber, faces) &&
    hub.children.every((o) => /^(brake|caliper|rim|tire)_/.test(o.name))
  );
}

export function roadPattern(model: string): Car['tyreTread'] {
  const info = carById(model);
  if (info.type === 'Race' || info.type === 'Prototype')
    return info.year > 1970 ? 'Semi slick' : 'Sport';
  if (['Truck', 'Van', 'SUV'].includes(info.type)) return 'Zigzag';
  if (['Sports', 'Supercar'].includes(info.type)) return 'Sport';
  return 'Asymmetric';
}

type Point = [number, number];
function turn(root: T.Object3D, points: Point[], sign: number, material: T.Material, name: string) {
  const ring = new T.LatheGeometry(
    points.map(([r, z]) => new T.Vector2(r, z)),
    112,
  ).rotateX(Math.PI / 2);
  const part = new T.Mesh(ring, material);
  if (sign < 0) part.rotation.y = Math.PI;
  part.name = name;
  part.userData.tab = 'Wheels';
  root.add(part);
}

// The Isetta's hub, smooth cap and steel disc form one casting in the
// source. Turn its measured profile as a unit, retaining the authored
// 86 mm cap height and the rear drum's 61 mm depth.
function isettaDisc(root: T.Object3D, c: Car, sign: number) {
  const rim = root.children.find((o) => /^rim_(fl|fr|rl|rr)$/.test(o.name));
  if (!(rim instanceof T.Mesh)) return;
  const rear = rim.name.startsWith('rim_r');
  if (
    rim.geometry.attributes.position.count !== (rear ? 461 : 481) ||
    rim.geometry.index?.count !== (rear ? 1278 : 1320)
  )
    return;
  rim.visible = false;
  const steel = spokeMaterial(c),
    cap = lipMaterial(c);
  const seam = new T.MeshStandardMaterial({ color: 0x252326, metalness: 0.76, roughness: 0.42 });
  const spin = (name: string, material: T.Material, profile: Point[]) => {
    material.side = T.DoubleSide;
    turn(
      root,
      profile.map(([x, y]) => [x / 1000, y / 1000]),
      sign,
      material,
      name,
    );
  };
  spin('Pressed steel centre', steel, [
    [149, -56],
    [149, 36],
    [151, 42],
    [152, 46],
    [152, 49],
    [151, 51],
    [149, 52],
    [147, 51],
    [145, 48],
    [144, 42],
    [140, 30],
    [137, 24],
    [134, 21],
    [131, 20],
    [127, 20],
    [124, 21],
    [120, 25],
    [111, 44],
    [106, 51],
    [103, 53],
    [99, 54],
    [94, 51],
    [90, 41],
    [0, 40],
  ]);
  spin('Brake drum', seam, [
    [0, -61],
    [104, -61],
    [108, -59],
    [108, 24],
    [105, 30],
    [0, 30],
  ]);
  spin('Cap retainer', seam, [
    [102, 52],
    [101, 54],
    [99, 55],
    [96, 55],
    [96, 49],
  ]);
  spin('Dished hubcap', cap, [
    [94, 50],
    [97, 52],
    [98, 55],
    [98, 58],
    [97, 62],
    [95, 66],
    [92, 69],
    [87, 72],
    [79, 76],
    [67, 80],
    [52, 83],
    [42, 84],
    [35, 84.5],
    [32, 84.5],
    [31, 84],
    [30, 82],
    [29, 81],
    [26, 81],
  ]);
  spin('Medallion reveal', seam, [
    [30, 81.5],
    [27, 81.5],
    [27, 79],
  ]);
  spin('Centre medallion', steel, [
    [28, 79],
    [28, 83],
    [27, 84.5],
    [24, 85],
    [13, 85.8],
    [0, 86],
  ]);
}

// Cover the chord between each pair of original rim corners. The inner
// radius reaches just inside the polygon, so the old spokes stay visible.
export function rolledLip(root: T.Object3D, c: Car, section: Section, sign: number) {
  if (c.model === 'isetta57') isettaDisc(root, c, sign);
  const [r, w, z, b, lip, face, gap] = section;
  const inside = lip * Math.cos((gap * Math.PI) / 360) - 2;
  const outside = Math.min(0.894 * r, lip + 3);
  const caulking = Math.max(face + 1, z + w - 3);
  const points: Point[] = [
    [inside - 1, face - 13],
    [inside - 1, face - 1],
    [inside + 0.7, face + 2],
    [outside - 4, caulking + 2.5],
    [outside - 1, caulking + 2.8],
    [outside, caulking + 1.9],
    [outside + 0.9, caulking],
    [outside, caulking - 3],
    [Math.min(inside, b) - 2, face - 14],
  ];
  const bright = lipMaterial(c);
  bright.side = T.DoubleSide;
  turn(
    root,
    points.map(([x, y]) => [x / 1000, y / 1000]),
    sign,
    bright,
    'Factory rim lip',
  );
  const barrel = new T.MeshStandardMaterial({
    color: '#383a3d',
    metalness: 0.52,
    roughness: 0.51,
    side: T.DoubleSide,
  });
  if (c.model === 'r34') {
    const guard = barrel.clone();
    guard.color.set('#17191c');
    guard.roughness = 0.78;
    // A rolled return closes the view from the outer rim through the
    // rear of the barrel to the painted underbody.
    turn(
      root,
      [
        [0.141, -0.099],
        [0.174, -0.097],
        [0.205, -0.104],
        [0.234, -0.106],
        [0.244, -0.112],
      ],
      sign,
      guard,
      'Brake shield',
    );
  }
  const seat = Math.min(inside, b) - 2;
  turn(
    root,
    [
      [seat / 1000, (face - 9) / 1000],
      [seat / 1000, (z - w + 9) / 1000],
      [(seat + 6) / 1000, (z - w + 4) / 1000],
    ],
    sign,
    barrel,
    'Factory rim seat',
  );
}

// Moulded shoulder ridges catch a narrow highlight in the close view.
// Keep the printable sidewall between them clear.
export function shoulder(
  root: T.Object3D,
  mode: Car['tyreTread'],
  r: number,
  half: number,
  shift: number,
  bead: number,
  sign: number,
) {
  const face = sidewallFace(mode, bead);
  const edge = 0.937;
  const points: Point[] = [];
  for (const [v, d] of [
    [-0.008, -0.0015],
    [-0.006, 0.00035],
    [-0.004, 0.00074],
    [-0.002, 0],
    [0, -0.00035],
    [0.002, 0.00055],
    [0.003, 0.00065],
    [0.007, -0.0012],
  ]) {
    const radius = edge + v;
    points.push([r * radius, shift + half * face(radius) + d]);
  }
  const side = new T.MeshStandardMaterial({
    color: '#202225',
    roughness: 0.63,
    side: T.DoubleSide,
  });
  turn(root, points, sign, side, 'Shoulder ribs');
}
