import * as T from 'three';
import type { Region } from './WindowFields';

// Each row follows one section of the opening, measured in mm in car space.
// Stations span the opening along Z for screens and X for side windows.
// The crown at the centre is positive towards the outside.
type Station = [height: number, depth: number, start: number, end: number, crown?: number];
type Aperture = { front: Station[]; rear?: Station[]; sides: Station[][] };
const panda: Aperture = {
  front: [
    [883, -718, -608, 608, 10],
    [937, -649, -593, 593, 10],
    [1100, -426, -551, 551, 9],
    [1260, -250, -509, 509, 6],
    [1327, -217, -494, 494, 5],
  ],
  rear: [
    [912, 1574, -534, 534, 9],
    [1040, 1468, -520, 520, 10],
    [1190, 1326, -490, 490, 9],
    [1257, 1259, -447, 447, 9],
  ],
  sides: [
    [
      [884, 637, -581, 401],
      [1040, 592, -440, 400],
      [1200, 546, -259, 399],
      [1274, 522, -177, 399],
    ],
    [
      [904, 643, 473, 1203],
      [1040, 598, 471, 1210],
      [1200, 543, 475, 1122],
      [1285, 515, 480, 1058],
    ],
  ],
};

const blazer: Aperture = {
  front: [
    [1331, -812, -875, 875, 80],
    [1510, -670, -816, 816, 65],
    [1792, -452, -736, 736, 34],
    [1826, -430, -714, 714, 8],
  ],
  rear: [
    [1297, 2205, -858, 858, 5],
    [1590, 2082, -768, 768, 5],
    [1844, 1979, -691, 691, 3],
  ],
  sides: [
    [
      [1328, 892, -709, 252],
      [1490, 848, -595, 246],
      [1680, 789, -439, 230],
      [1787, 755, -359, 211],
    ],
    [
      [1368, 890, 514, 1932],
      [1580, 825, 482, 1865],
      [1807, 751, 440, 1787],
    ],
  ],
};
const polara: Aperture = {
  front: [
    [1126, -981, -931, 931, 132],
    [1310, -803, -855, 855, 125],
    [1490, -626, -762, 762, 115],
    [1544, -584, -695, 695, 107],
  ],
  rear: [
    [1167, 1375, -795, 795, 81],
    [1330, 1091, -748, 748, 91],
    [1519, 768, -681, 681, 88],
  ],
  sides: [
    [
      [1144, 1021, -888, 273],
      [1326, 940, -721, 270],
      [1501, 863, -545, 275],
    ],
    [
      [1144, 1028, 283, 917],
      [1326, 941, 287, 631],
      [1501, 859, 291, 371],
    ],
  ],
};
const canter: Aperture = {
  front: [
    [1150, -2390, -719, 719, 61],
    [1260, -2363, -702, 702, 41],
    [1440, -2249, -682, 682, 33],
    [1607, -2132, -641, 641, 24],
  ],
  rear: [
    [1378, -1245, -343, 343],
    [1622, -1245, -343, 343],
  ],
  sides: [
    [
      [1080, 766, -2302, -2012],
      [1199, 754, -2303, -1946],
      [1224, 752, -2301, -1401],
      [1390, 730, -2222, -1401],
      [1619, 697, -2079, -1405],
    ],
  ],
};
const apertures = new Map<string, [string, number, Aperture]>([
  ['fiapanda', ['body_13', 5033, panda]],
  ['cheblazerk5', ['body_17', 2456, blazer]],
  ['dodgpolarastandard', ['body_8', 6718, polara]],
  ['mitsfusocanter', ['body_6', 141711, canter]],
]);
export const hasSurrounds = (id: string) => apertures.has(id);
export function surroundRegion(name: string): Region | undefined {
  if (!name.startsWith('trim_windowtrim_')) return;
  const part = name.slice('trim_windowtrim_'.length).split('_')[0];
  if (part === 'front' || part === 'rear' || part === 'left' || part === 'right') return part;
}

function pane(name: string, stations: Station[], side: 1 | -1, lateral = false) {
  const shape = new T.BufferGeometry();
  const points: number[] = [],
    faces: number[] = [];
  const steps = lateral ? 1 : 12;
  for (const [y, d, start, end, crown = 0] of stations) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        s = start + (end - start) * t,
        depth = d + side * crown * 4 * t * (1 - t);
      const k = points.length / 3,
        j = k - steps - 1;
      if (lateral) points.push(s, y, depth * side);
      else points.push(depth, y, s);
      if (j < 0 || !i) continue;
      if (lateral ? side === 1 : side === -1) faces.push(j - 1, j, k, j - 1, k, k - 1);
      else faces.push(j - 1, k, j, j - 1, k - 1, k);
    }
  }
  shape.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      points.map((p) => p / 1000),
      3,
    ),
  );
  shape.setIndex(faces);
  shape.computeVertexNormals();
  const mesh = new T.Mesh(shape, new T.MeshPhysicalMaterial());
  mesh.name = 'glass_' + name;
  return mesh;
}

// The glass extends behind the pillar. Trace the exposed edge of the sheet
// metal instead of outlining that hidden overlap. Values are transverse
// coordinate, height and outward depth (mm). Mirror half screens at Z=0.
type Seat = [number, number, number][];
const seats = new Map<Aperture, { front: Seat; rear: Seat; sides: Seat[] }>([
  [
    panda,
    {
      front: [
        [0, 941, 663],
        [395, 938, 658],
        [582, 931, 658],
        [539, 1092, 437],
        [483, 1295, 249],
        [455, 1323, 224],
        [0, 1323, 226],
      ],
      rear: [
        [0, 920, 1579],
        [229, 923, 1582],
        [524, 926, 1585],
        [512, 1028, 1497],
        [500, 1128, 1406],
        [463, 1219, 1318],
        [441, 1240, 1295],
        [0, 1247, 1292],
      ],
      sides: [
        [
          [-546, 891, 643],
          [-293, 892, 653],
          [-62, 900, 653],
          [176, 903, 653],
          [355, 910, 649],
          [392, 948, 634],
          [393, 1032, 608],
          [392, 1170, 563],
          [388, 1261, 532],
          [99, 1261, 536],
          [-52, 1256, 537],
          [-200, 1244, 541],
          [-344, 1121, 582],
          [-486, 987, 610],
          [-546, 914, 626],
        ],
        [
          [480, 922, 652],
          [809, 927, 652],
          [1000, 930, 644],
          [1176, 933, 641],
          [1224, 980, 631],
          [1188, 1079, 592],
          [1123, 1183, 557],
          [1063, 1264, 526],
          [962, 1278, 522],
          [768, 1284, 525],
          [490, 1278, 528],
          [482, 1171, 565],
          [479, 977, 626],
        ],
      ],
    },
  ],
  [
    blazer,
    {
      front: [
        [0, 1342, 883],
        [430, 1342, 861],
        [852, 1342, 819],
        [791, 1564, 639],
        [726, 1781, 462],
        [702, 1823, 433],
        [0, 1825, 439],
      ],
      rear: [
        [0, 1308, 2208],
        [846, 1308, 2202],
        [769, 1554, 2109],
        [692, 1795, 2007],
        [674, 1842, 1989],
        [0, 1844, 1986],
      ],
      sides: [
        [
          [-639, 1337, 898],
          [245, 1337, 901],
          [222, 1710, 783],
          [211, 1740, 773],
          [158, 1772, 765],
          [-35, 1770, 768],
          [-364, 1768, 768],
          [-665, 1372, 888],
        ],
        [
          [529, 1390, 887],
          [1907, 1404, 880],
          [1778, 1787, 761],
          [455, 1791, 761],
        ],
      ],
    },
  ],
  [
    polara,
    {
      front: [
        [0, 1154, 1115],
        [556, 1147, 1076],
        [912, 1135, 984],
        [830, 1322, 801],
        [741, 1506, 621],
        [555, 1523, 643],
        [0, 1538, 681],
      ],
      rear: [
        [0, 1185, 1435],
        [545, 1180, 1401],
        [779, 1176, 1368],
        [727, 1332, 1087],
        [650, 1487, 821],
        [545, 1502, 825],
        [0, 1513, 855],
      ],
      sides: [
        [
          [-884, 1146, 1026],
          [-299, 1143, 1022],
          [254, 1151, 1022],
          [259, 1312, 948],
          [265, 1497, 861],
          [-299, 1509, 855],
          [-545, 1501, 865],
        ],
        [
          [292, 1153, 1021],
          [884, 1152, 1020],
          [640, 1312, 950],
          [365, 1487, 863],
          [302, 1492, 861],
        ],
      ],
    },
  ],
  [
    canter,
    {
      front: [
        [0, 1185, 2442],
        [513, 1179, 2406],
        [698, 1174, 2386],
        [683, 1365, 2301],
        [654, 1602, 2163],
        [0, 1603, 2170],
      ],
      // The rear cab wall on this truck is ahead of the vehicle origin.
      rear: [
        [0, 1378, -1244],
        [343, 1378, -1244],
        [343, 1622, -1244],
        [0, 1622, -1244],
      ],
      sides: [
        [
          [-2299, 1097, 767],
          [-2012, 1108, 765],
          [-1934, 1228, 756],
          [-1417, 1234, 755],
          [-1418, 1611, 703],
          [-2079, 1609, 703],
          [-2241, 1333, 744],
        ],
      ],
    },
  ],
]);

function weatherstrip(glass: T.Mesh, seat: Seat, side: number, screen: boolean) {
  const { position: p, normal: n } = glass.geometry.attributes;
  const path: Seat = screen
    ? [
        ...seat,
        ...seat
          .slice(1, -1)
          .reverse()
          .map(([u, y, d]): Seat[number] => [-u, y, d]),
      ]
    : seat;
  const points = path.map(([u, y, d]) =>
    (screen ? new T.Vector3(side * d, y, u) : new T.Vector3(u, y, side * d)).multiplyScalar(0.001),
  );
  const triangles = glass.geometry.index!;
  const face = new T.Triangle(),
    closest = new T.Vector3();
  const section = [
    [-11, -5],
    [-11, 1],
    [-9, 5],
    [-6, 6],
    [-3, 5],
    [-2, 3],
    [0, 3],
    [2, 6],
    [6, 7],
    [10, 6],
    [13, 2],
    [13, -5],
  ];
  const xyz: number[] = [],
    faces: number[] = [];
  const scale = screen ? 0.001 : 0.00078;
  for (const [i, centre] of points.entries()) {
    // Recess the foot into the glass even where the frame stands proud.
    const foot = new T.Vector3(),
      normal = new T.Vector3();
    let distance = Infinity;
    for (let k = 0; k < triangles.count; k += 3) {
      const a = triangles.getX(k),
        b = triangles.getX(k + 1),
        c = triangles.getX(k + 2);
      face.setFromAttributeAndIndices(p, a, b, c).closestPointToPoint(centre, closest);
      const gap = closest.distanceToSquared(centre);
      if (gap >= distance) continue;
      distance = gap;
      foot.copy(closest);
      normal
        .fromBufferAttribute(n, a)
        .add(new T.Vector3().fromBufferAttribute(n, b))
        .add(new T.Vector3().fromBufferAttribute(n, c))
        .normalize();
    }
    if (foot.clone().sub(centre).dot(normal) > 0) centre.copy(foot);
    const incoming = centre
      .clone()
      .sub(points.at(i - 1)!)
      .normalize();
    const outgoing = points[(i + 1) % points.length].clone().sub(centre).normalize();
    const across = incoming.clone().add(outgoing).cross(normal).normalize();
    // A mitred corner keeps the bead at the same distance from both edges.
    const miter = 1 / Math.max(0.5, across.dot(incoming.cross(normal)));
    for (const [j, [width, height]] of section.entries()) {
      const point = (height < 0 ? foot : centre)
        .clone()
        .addScaledVector(across, width * scale * miter)
        .addScaledVector(normal, height * scale);
      xyz.push(point.x, point.y, point.z);
      const next = (j + 1) % section.length;
      const a = i * section.length,
        b = ((i + 1) % path.length) * section.length;
      faces.push(a + j, a + next, b + j, b + j, a + next, b + next);
    }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  const mesh = new T.Mesh(shape, new T.MeshStandardMaterial());
  mesh.name = 'trim_windowtrim_' + glass.name.slice(6);
  return mesh;
}

// Only repair surveyed holes. An unlabelled surface can already be covered
// by a painted or textured window, and adding a pane there would double it.
export function fitMissingGlass(root: T.Group, id: string) {
  const aperture = apertures.get(id);
  if (!aperture || root.getObjectByName('glass_front')) return;
  const [name, points, frame] = aperture;
  const body = root.getObjectByName(name);
  if (!(body instanceof T.Mesh) || body.geometry.attributes.position.count !== points) return;
  const edge = seats.get(frame)!;
  const install = (glass: T.Mesh, outline: Seat, side: number, screen: boolean) =>
    root.add(glass, weatherstrip(glass, outline, side, screen));
  install(pane('front', frame.front, -1), edge.front, -1, true);
  if (frame.rear) install(pane('rear', frame.rear, 1), edge.rear, 1, true);
  for (const [i, rows] of frame.sides.entries())
    for (const sign of [1, -1] as const)
      install(
        pane((sign === 1 ? 'left_' : 'right_') + i, rows, sign, true),
        edge.sides[i],
        sign,
        false,
      );
}
