import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Car } from './model';

type XYZ = [number, number, number];
type Row = [height: number, inner: number, middle: number, outer: number];
type Section = (u: number, v: number) => XYZ;
const { lerp } = T.MathUtils;

// X depths measured across each seat bowl, in mm. The rear bench and
// front buckets have different rakes and different bolster tapers.
const frontY: Row[] = [
  [604, -69, -55, -66],
  [640, -56, -42, -52],
  [680, -38, -24, -39],
  [720, -19, -3, -19],
  [760, 4, 18, 1],
  [800, 26, 41, 23],
  [840, 49, 63, 49],
  [880, 72, 82, 73],
  [920, 91, 102, 91],
  [960, 107, 119, 106],
  [1004, 126, 136, 123],
];
const frontC: Row[] = [
  [558, 17, 27, 14],
  [600, 27, 42, 30],
  [640, 43, 62, 48],
  [680, 62, 84, 69],
  [720, 81, 106, 91],
  [760, 103, 127, 114],
  [800, 126, 147, 140],
  [840, 143, 159, 153],
  [880, 156, 169, 165],
  [920, 167, 178, 173],
  [960, 176, 185, 181],
  [1004, 189, 194, 192],
];
const rearY: Row[] = [
  [639, 822, 823, 816],
  [680, 842, 844, 835],
  [720, 864, 867, 858],
  [800, 913, 916, 906],
  [880, 962, 966, 955],
  [920, 985, 990, 979],
  [960, 1005, 1008, 993],
  [1000, 1022, 1025, 1013],
  [1040, 1041, 1042, 1034],
];
const rearC: Row[] = [
  [586, 964, 966, 965],
  [640, 993, 999, 1000],
  [720, 1046, 1059, 1061],
  [800, 1083, 1096, 1097],
  [880, 1120, 1133, 1133],
  [960, 1149, 1162, 1160],
  [1009, 1164, 1172, 1170],
];

// Batch all patches of one fabric together. Positions stay in body space,
// so rebuilding a preset never modifies the cached GLB.
class Cloth {
  points: number[] = [];
  colors: number[] = [];
  faces: number[] = [];
  patch(fn: Section, n: number, m: number, light: (u: number, v: number) => number = () => 1) {
    for (let i = 0; i <= m; i++)
      for (let j = 0; j <= n; j++) {
        const u = j / n,
          v = i / m;
        const [x, y, z] = fn(u, v);
        const shade = light(u, v);
        const k = this.points.length / 3;
        this.points.push(x * 0.001, y * 0.001, z * 0.001);
        this.colors.push(shade, shade, shade);
        if (i && j) this.faces.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
  }
  add(root: T.Group, name: string, color: string, roughness: number) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({
      color,
      roughness,
      vertexColors: true,
      side: T.DoubleSide,
    });
    const mesh = new T.Mesh(g, m);
    mesh.name = name;
    root.add(mesh);
  }
}

function at(rows: Row[], y: number): XYZ {
  const i = rows.findIndex((a) => a[0] >= y);
  if (i <= 0) {
    const a = rows[i === 0 ? 0 : rows.length - 1];
    return [a[1], a[2], a[3]];
  }
  const a = rows[i - 1],
    b = rows[i],
    t = (y - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
}

function insert(
  pads: Cloth,
  thread: Cloth,
  rows: Row[],
  sign: number,
  mid: number,
  r: number,
  shift = 0,
) {
  const start = rows[0][0],
    height = rows[rows.length - 1][0] - start;
  const rolls = 6;
  const seam = (v: number) => Math.abs(Math.sin(v * rolls * Math.PI));
  const roll = (u: number, v: number) =>
    Math.min(1, Math.min(u, 1 - u) * 21, Math.min(v, 1 - v) * 26);
  const face: Section = (u, v) => {
    const y = start + v * height;
    const [inside, center, outside] = at(rows, y);
    const a = 2 * u - 1;
    const side = (a < 0 ? inside : outside) - center;
    const taper = 1 - 0.055 * v - 0.09 * Math.max(0, 1 - 6 * Math.min(v, 1 - v)) ** 2;
    const x = center + side * a * a + shift;
    const lift = roll(u, v) * (5 + 5 * seam(v) ** 0.48 + 4 * (1 - a * a));
    return [x - 6 - lift, y, sign * (mid + a * r * taper)];
  };
  pads.patch(face, 16, rolls * 8, (u, v) => 0.42 + (0.46 + 0.27 * seam(v) ** 0.45) * roll(u, v));
  // Turn the welt into the original seat all around the insert.
  for (const side of [0, 1]) {
    for (const vertical of [true, false]) {
      pads.patch(
        (u, v) => {
          const [x, y, z] = vertical ? face(side, v) : face(v, side);
          return [x + 22 * u, y, z];
        },
        1,
        vertical ? rolls * 8 : 16,
        () => 0.32,
      );
    }
    const count = Math.round(height / 8.5);
    for (let i = 1; i < count - 1; i++)
      thread.patch(
        (u, v) => {
          const [x, y, z] = face(side ? 0.94 : 0.06, (i + 0.7 * v) / count);
          return [x - 1.1, y, z + 1.6 * (u - 0.5)];
        },
        1,
        2,
      );
  }
}

// B and C pillar sections follow the window returns. Each row is
// [height, forward edge, trailing edge, inner depth].
const yB: Row[] = [
  [660, 28, 211, 642],
  [890, 64, 216, 640],
  [1000, 78, 218, 631],
  [1100, 87, 219, 603],
  [1200, 98, 221, 566],
  [1300, 103, 234, 516],
  [1340, 105, 238, 498],
];
const cB: Row[] = [
  [645, 35, 233, 697],
  [900, 78, 257, 679],
  [1000, 99, 267, 656],
  [1100, 124, 278, 619],
  [1200, 152, 291, 574],
  [1300, 175, 307, 529],
  [1340, 183, 314, 512],
];
const yC: Row[] = [
  [960, 1034, 1295, 613],
  [1040, 1073, 1490, 574],
  [1090, 1066, 1524, 549],
  [1150, 1005, 1500, 523],
  [1200, 954, 1377, 502],
  [1290, 862, 1210, 478],
  [1340, 777, 1065, 477],
];
const cC: Row[] = [
  [943, 1203, 1460, 693],
  [1020, 1225, 1660, 658],
  [1100, 1201, 1590, 627],
  [1180, 1090, 1420, 589],
  [1260, 985, 1250, 554],
  [1340, 810, 1100, 507],
];
function pillar(trim: Cloth, web: Cloth, rows: Row[], s: number, b: boolean) {
  const bottom = rows[0][0],
    h = rows[rows.length - 1][0] - bottom;
  const surface: Section = (u, v) => {
    const y = bottom + v * h;
    const [a, d, z] = at(rows, y);
    return [lerp(a, d, u), y, s * (z + (b ? 46 : 7) * (2 * u - 1) ** 4)];
  };
  trim.patch(surface, 12, 22, (u) => 0.78 + 0.17 * Math.sin(Math.PI * u));
  if (!b) {
    // Return the exposed end behind the side glass and into the parcel shelf.
    for (const side of [0, 1])
      trim.patch(
        (u, v) => {
          const [x, y, z] = surface(side, v);
          return [x, y, z + s * u * (side ? 41 : 54)];
        },
        1,
        22,
        () => 0.61,
      );
    return;
  }
  // Flat webbing emerging from the upper shoulder guide.
  web.patch(
    (u, v) => {
      const [x, y, z] = surface(0.46 + 0.12 * v, v * 0.81);
      return [
        x + 47 * (u - 0.5),
        y,
        z - s * (12 + 9 * Math.sin(Math.PI * v) - 22 * Math.max(0, 1 - v * 9)),
      ];
    },
    6,
    21,
    (u) => (u < 0.1 || u > 0.9 ? 0.62 : 1),
  );
  web.patch(
    (u, v) => {
      const [x, y, z] = surface(0.557, 0.79 + v * 0.045);
      return [x + 67 * (u - 0.5), y, z - s * (8 + 10 * Math.sin(Math.PI * u))];
    },
    8,
    2,
    () => 1.6,
  );
}

// The front door cards in the Camry end at the grab rail, revealing
// the outer paint through a missing inner panel on both sides.
function doorCard(trim: Cloth, web: Cloth, thread: Cloth, sign: number) {
  const panel: Section = (u, v) => {
    const x = lerp(-883, 94, u);
    const y = lerp(454, 950, v);
    const edge = Math.max(0, 1 - 10 * Math.min(u, 1 - u)) ** 2;
    const rise = Math.max(0, 1 - 3 * v) ** 2;
    const upper = Math.max(0, 1 - 4 * (1 - v)) ** 2;
    const z = 692 + 44 * edge + 59 * rise + 39 * upper - 26 * Math.exp(-((v - 0.465) ** 2) / 0.006);
    return [x, y, z * sign];
  };
  trim.patch(panel, 14, 27, (_, v) => 0.92 - 0.36 * Math.exp(-((v - 0.537) ** 2) / 0.0008));
  // A recessed finger hold and stitch line above the armrest.
  web.patch(
    (u, v) => {
      const [x, y, z] = panel(0.52 + 0.39 * u, 0.59 + 0.088 * v);
      return [x, y + 6 * (2 * u - 1) ** 2, z - sign * (2 + 5 * Math.sin(v * Math.PI))];
    },
    12,
    5,
    (_, v) => 0.64 + 0.55 * v,
  );
  for (let j = 0; j < 68; j++)
    thread.patch(
      (u, v) => {
        const [x, y, z] = panel(0.23 + (j + 0.66 * u) / 100, 0.504 + 0.003 * v);
        return [x, y, z - sign * 1.6];
      },
      1,
      1,
    );
}

// Average adjacent normals on each foam island without moving any of the
// original geometry. The compressed GLBs have coarse triangular highlights
// on the continuous bolsters. Separate seat pads never share an index.
function softenBolsters(mesh: T.Mesh) {
  const g = mesh.geometry.clone();
  g.userData = { ...g.userData, shared: false };
  if (!g.attributes.normal) g.computeVertexNormals();
  const normal = g.attributes.normal;
  const index = g.index!.array;
  const next = new Float32Array(3 * normal.count);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < normal.count; i++) {
      next[3 * i] = normal.getX(i) * 2;
      next[3 * i + 1] = normal.getY(i) * 2;
      next[3 * i + 2] = normal.getZ(i) * 2;
    }
    for (let k = 0; k < index.length; k++) {
      const i = index[k],
        j = index[k % 3 === 2 ? k - 2 : k + 1];
      const dot =
        normal.getX(i) * normal.getX(j) +
        normal.getY(i) * normal.getY(j) +
        normal.getZ(i) * normal.getZ(j);
      if (dot < 0.27) continue;
      next[3 * i] += normal.getX(j);
      next[3 * i + 1] += normal.getY(j);
      next[3 * i + 2] += normal.getZ(j);
    }
    for (let i = 0; i < normal.count; i++)
      normal.setXYZ(i, next[3 * i], next[3 * i + 1], next[3 * i + 2]);
    g.normalizeNormals();
  }
  mesh.geometry = g;
}

function centre(root: T.Group, camry: boolean, c: Car, roughness: number) {
  const from = camry ? [881, 509] : [740, 578],
    to = camry ? [1090, 952] : [1003, 1051];
  const a = new T.Vector3(from[0] / 1000, from[1] / 1000, 0),
    b = new T.Vector3(to[0] / 1000, to[1] / 1000, 0);
  const arm = new T.Group();
  arm.position.lerpVectors(a, b, 0.5);
  arm.rotation.z = -Math.atan2(b.x - a.x, b.y - a.y);
  root.add(arm);
  const length = b.distanceTo(a);
  const pad = (
    name: string,
    color: string,
    d: number,
    h: number,
    w: number,
    x: number,
    y: number,
    r: number,
  ) => {
    const piece = new T.Mesh(
      new RoundedBoxGeometry(d, h, w, 2, r),
      new T.MeshStandardMaterial({ color, roughness }),
    );
    piece.name = name;
    piece.position.set(x, y, 0);
    arm.add(piece);
  };
  pad('Armrest surround', c.leather, 0.126, length + 0.04, 0.266, 0.066, 0, 0.023);
  pad('Folded armrest', c.seats, 0.081, length, 0.222, 0.022, 0, 0.021);
  pad('Armrest pull', '#24232a', 0.011, 0.027, 0.083, -0.019, length / 2 - 0.055, 0.005);
}

export function dressSedanSeats(body: T.Group, c: Car) {
  const camry = c.model === 'toycamry12';
  if (!camry && c.model !== 'toyaris10') return;
  const seat = body.getObjectByName('seat_pads');
  if (
    !(seat instanceof T.Mesh && seat.visible) ||
    seat.geometry.attributes.position.count !== (camry ? 11627 : 13912) ||
    seat.geometry.index?.count !== (camry ? 68106 : 83358) ||
    body.getObjectByName('Sedan upholstery')
  )
    return;
  softenBolsters(seat);
  const root = new T.Group();
  root.name = 'Sedan upholstery';
  const roughness = c.fabric === 'Leather' ? 0.48 : c.fabric === 'Suede' ? 0.88 : 0.68;
  const pads = new Cloth(),
    thread = new Cloth(),
    trim = new Cloth(),
    web = new Cloth();
  for (const s of [-1, 1]) {
    if (camry) {
      insert(pads, thread, frontC, s, 380, 135);
      insert(pads, thread, rearC, s, 351, 111, s === -1 ? -3 : 0);
    } else {
      insert(pads, thread, frontY, s, 340, 120);
      insert(pads, thread, rearY, s, 340, 108, s === -1 ? 7 : 0);
    }
    pillar(trim, web, camry ? cB : yB, s, true);
    pillar(trim, web, camry ? cC : yC, s, false);
    if (camry) doorCard(trim, web, thread, s);
  }
  // Bridge the gap below the rear squab, behind the rolled bottom edge.
  if (!camry)
    trim.patch(
      (u, v) => [883 + 38 * v, 550 + 205 * v, 970 * (u - 0.5)],
      3,
      2,
      () => 0.46,
    );
  centre(root, camry, c, roughness);
  pads.add(root, 'Seat inserts', c.seats, roughness);
  thread.add(root, 'Seat stitching', c.stitch, 0.76);
  trim.add(root, 'Pillar and door trim', c.leather, 0.73);
  web.add(root, 'Shoulder belts', '#23242a', 0.87);
  root.traverse((o) => (o.userData.tab = 'Cabin'));
  body.add(root);
}
