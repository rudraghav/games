import * as T from 'three';
import { Hardware } from './hardware';
import type { Car } from './model';
import { splitReviewedParts } from './FactorySpoiler';
import { railHeight, truckBed, type Bed } from './TruckSpecs';

type XYZ = [number, number, number];
type Finish = T.MeshStandardMaterial;
function metal(color: string, metalness = 0.58, roughness = 0.29) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
function part(group: T.Group, shape: T.BufferGeometry, mat: Finish, name: string) {
  const item = new T.Mesh(shape, mat);
  item.userData.tab = 'Boot';
  item.name = name;
  group.add(item);
  return item;
}

function bar(group: T.Group, material: Finish, r: number, path: XYZ[], name: string) {
  const points = path.map((v) => new T.Vector3(...v));
  const curve =
    points.length === 2 ? new T.LineCurve3(points[0], points[1]) : new T.CatmullRomCurve3(points);
  part(group, new T.TubeGeometry(curve, points.length === 2 ? 1 : 40, r, 14), material, name);
}
const sides = [-1, 1];
// The gate handle surround, camera and bright lettering share materials
// with the chassis. Split the reviewed islands before any bumper cuts.
export function freeTailgate(body: T.Group, model: string) {
  if (model !== 'ram1500big23' || body.getObjectByName('trim_gate')) return false;
  return splitReviewedParts(body, [
    [
      'trim_0',
      109977,
      118382,
      1244647115,
      {
        trim_gate: [
          7795, 8171, 15714, 16126, 16778, 17183, 109656, 109811, 110189, 110799, 114814, 115623,
          117965, 117972, 117999, 118015, 118029, 118030, 118279, 118282, 118284, 118288, 118329,
          118337,
        ],
      },
    ],
    [
      'chrome_1',
      26955,
      30190,
      3915913199,
      { chrome_gate: [0, 23, 26063, 26541, 29489, 30121, 30131, 30133, 30189, 30190] },
    ],
  ]);
}
function flipGate(body: T.Group, b: Bed, steel: Finish) {
  if (!b.gate) return;
  const { x, y, panels, width } = b.gate;
  const parts = panels.map((name) => body.getObjectByName(name));
  if (!parts.every((o) => o instanceof T.Mesh)) return;
  const pivot = new T.Group();
  pivot.name = 'Lowered tailgate';
  body.add(pivot);
  pivot.position.set(x, y, 0);
  for (const mesh of parts) pivot.attach(mesh!);
  pivot.rotation.z = -Math.PI / 2;
  const h = new Hardware(body, 'Boot');
  for (const sign of sides) {
    const side = sign * (width / 2 - 0.034);
    const top: XYZ = [x - 0.07, b.yBack - 0.122, side];
    const lower: XYZ = [x + (b.yBack - y) * 0.76, y + 0.048, side];
    bar(body, metal('#30343a'), 0.0065, [top, lower], 'Tailgate check cable');
    for (const end of [top, lower]) h.rod(steel, end, 0.018, 0.045, 'z');
  }
  h.flush();
}

type Kit = {
  g: T.Group;
  h: Hardware;
  black: Finish;
  steel: Finish;
  l: number;
  w: number;
  pad: number;
  wedge?: Bed['wedge'];
  c: Car;
};
function tonneau({ g, h, black, steel, l, w, pad, wedge, c }: Kit) {
  // Continuous runners bridge the stake pockets even with no cover fitted.
  for (const side of sides) h.box(black, [l * 0.5, 0.002, side * w], [l, 0.035, pad]);
  // The early F-1 has a flared steel lip. A flat shoe would only touch
  // the outside edge. Match the underside to the flare and keep the
  // upper face level across the box, including shortened wing clearances.
  if (wedge)
    for (const side of sides) {
      const shape = new T.BoxGeometry(l, 1, pad);
      const p = shape.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.setY(i, p.getY(i) > 0 ? -0.014 : -wedge.drop + side * p.getZ(i) * wedge.slope);
      shape.computeVertexNormals();
      part(g, shape, steel, 'Tapered runner').position.set(l * 0.5, 0, side * w);
    }
  if (c.cargo.bedCover === 'Open') return;
  const skin = metal(
    c.cargo.coverPaint,
    c.cargo.bedCover === 'Canvas' ? 0.04 : 0.39,
    c.cargo.bedCover === 'Canvas' ? 0.79 : 0.36,
  );
  // Lips fit inside the rack stanchions. The slider draws slats into a
  // transverse canister. Full extension keeps both edges inside the stops.
  const span = 2 * (w - 0.054);
  for (const side of sides) {
    h.box(black, [l * 0.5, 0.021, side * (w - 0.027)], [l, 0.031, 0.064]);
    h.box(steel, [l * 0.5, 0.038, side * (w - 0.046)], [l - 0.018, 0.006, 0.009]);
  }
  const latch = (x: number, y: number) => {
    h.box(black, [x, y, 0], [0.051, 0.013, 0.164]);
    h.box(steel, [x, y + 0.009, 0], [0.012, 0.01, 0.112]);
  };
  if (c.cargo.bedCover === 'Roll top') {
    const depth = Math.min(0.132, l * 0.17);
    h.box(black, [depth * 0.5, 0.009, 0], [depth, 0.086, span]);
    const length = (l - depth - 0.03) * (1 - c.cargo.coverSlide / 100);
    const count = Math.ceil(length / 0.064);
    for (let i = 0; i < count; i++) {
      const size = length / count;
      h.box(skin, [depth + (i + 0.5) * size, 0.02, 0], [size * 0.96, 0.027, span]);
    }
    const end = depth + length;
    h.box(black, [end, 0.019, 0], [0.047, 0.035, span]);
    latch(end - 0.015, 0.044);
  } else if (c.cargo.bedCover === 'Tri-fold') {
    const size = l / 3;
    for (let i = 0; i < 3; i++) {
      const ix = Math.min(2 - c.cargo.coverFold, i);
      const layer = i - ix;
      const y = 0.017 + 0.046 * layer;
      const center = (ix + 0.5) * size;
      h.box(black, [center, y, 0], [size - 0.002, 0.034, span]);
      h.box(skin, [center, y + 0.015, 0], [size - 0.021, 0.012, span - 0.02]);
      if (i < 2)
        for (const s of sides)
          h.rod(steel, [center + size * 0.5, y + 0.014, s * span * 0.34], 0.011, 0.158, 'z');
      if (i === 2) latch(center + size * 0.5 - 0.065, y + 0.028);
    }
  } else if (c.cargo.bedCover === 'Canvas') {
    const cloth = new T.PlaneGeometry(l, span, 56, 18);
    const attr = cloth.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      const u = attr.getX(i) / l + 0.5,
        v = (attr.getY(i) * 2) / span;
      attr.setXYZ(
        i,
        l * u,
        0.027 + (1 - v * v) * (0.043 + 0.007 * Math.cos(8 * Math.PI * u)),
        -v * span * 0.5,
      );
    }
    cloth.computeVertexNormals();
    skin.side = T.DoubleSide;
    part(g, cloth, skin, 'Tensioned canvas');
    for (const s of sides) {
      h.box(black, [l * 0.5, 0.021, s * (span / 2 - 0.01)], [l, 0.023, 0.03]);
      for (let i = 0; i <= 10; i++)
        h.rod(steel, [0.03 + ((l - 0.06) * i) / 10, 0.033, s * (span * 0.5 - 0.011)], 0.007, 0.004);
    }
  } else {
    h.box(black, [l * 0.5, 0.009, 0], [l, 0.026, span]);
    h.box(skin, [l * 0.5, 0.034, 0], [l - 0.012, 0.034, span - 0.008]);
    if (c.cargo.bedCover === 'Ribbed') {
      for (let i = -6; i <= 6; i++)
        h.box(skin, [l * 0.5, 0.055, span * 0.065 * i], [l - 0.14, 0.015, 0.046]);
    } else {
      h.box(skin, [l * 0.452, 0.053, 0], [l * 0.783, 0.018, span - 0.18]);
      for (const s of sides)
        h.box(black, [l * 0.92, 0.054, s * span * 0.418], [0.045, 0.015, 0.037]);
    }
    latch(l - 0.072, 0.061);
  }
}

function carrier({ g, h, black, steel, l, w, pad, c }: Kit, roof: number) {
  if (c.cargo.bedRack === 'None') return;
  const over = c.cargo.bedRack === 'Overland',
    ladder = c.cargo.bedRack === 'Ladder rack',
    chase = c.cargo.bedRack === 'Chase rack';
  const paint = metal(c.cargo.rackPaint);
  const high = Math.max(
    0.29,
    roof + (over ? 0.096 : ladder ? 0.083 : 0.015) + c.cargo.rackLift * 0.01,
  );
  const x0 = Math.min(0.145, l * 0.16),
    x1 = l - Math.min(0.128, l * 0.145),
    r = 0.033;
  const hoops = over || ladder ? [x0, x1] : [x0];
  const across = w - 0.105;
  for (const x of hoops) {
    for (const sign of sides) {
      h.box(black, [x, 0.019, sign * w], [0.177, 0.066, pad]);
      h.box(paint, [x, 0.069, sign * w], [0.174, 0.034, 0.078]);
      for (const shift of [-0.068, 0.068]) h.rod(steel, [x + shift, 0.091, sign * w], 0.009, 0.012);
    }
    const shoulder = high - 0.122;
    const points: XYZ[] = [
      [x, 0.076, w],
      [x, shoulder, w - 0.044],
      [x, high - 0.044, w - 0.062],
      [x, high - 0.008, across],
      [x, high, across - 0.101],
      [x, high, 0.08],
      [x, high, -0.08],
      [x, high, -across + 0.101],
      [x, high - 0.008, -across],
      [x, high - 0.044, -w + 0.062],
      [x, shoulder, -w + 0.044],
      [x, 0.076, -w],
    ];
    bar(g, paint, r, points, 'Bed hoop');
    if (ladder) h.box(black, [x, high + 0.035, 0], [0.081, 0.02, 2 * across - 0.075]);
  }
  for (const sign of sides) {
    const side = sign * w;
    if (over || ladder) {
      bar(
        g,
        paint,
        0.021,
        [
          [x0, high, sign * across],
          [x1, high, sign * across],
        ],
        'Side rail',
      );
      if (over) {
        h.box(paint, [(x1 + x0) / 2, high + 0.038, sign * across], [x1 - x0 + 0.089, 0.072, 0.043]);
        h.box(
          black,
          [(x1 + x0) / 2, high + 0.053, sign * (across + 0.022)],
          [x1 - x0 - 0.049, 0.012, 0.006],
        );
      }
    } else {
      const x2 = Math.min(l - 0.094, x0 + (chase ? 0.757 : 0.522));
      h.box(black, [x2, 0.023, side], [0.15, 0.075, pad]);
      h.box(paint, [x2, 0.071, side], [0.144, 0.026, 0.074]);
      bar(
        g,
        paint,
        0.027,
        [
          [x0, high - 0.069, side - sign * 0.064],
          [x2, 0.075, side],
        ],
        'Diagonal stay',
      );
      if (chase) {
        for (let i = 0; i < 3; i++) {
          const t = 0.16 + 0.22 * i;
          h.box(
            paint,
            [x0 + t * (x2 - x0), 0.102 + (high - 0.172) * 0.37 * (1 - t), side - sign * 0.03],
            [0.05, (high - 0.172) * 0.86 * (1 - t), 0.023],
          );
        }
        h.box(paint, [(x0 + x2) / 2, 0.111, side - sign * 0.028], [x2 - x0, 0.062, 0.04]);
      }
    }
  }
  if (over) {
    for (let i = 0; i <= 7; i++) {
      const x = T.MathUtils.lerp(x0, x1, i / 7);
      h.box(paint, [x, high + 0.025, 0], [0.081, 0.047, across * 2]);
      h.box(black, [x, high + 0.051, 0], [0.04, 0.006, across * 2 - 0.04]);
    }
  }
  if (c.cargo.rackLight === 'Off') return;
  const light = metal(c.cargo.rackLight === 'Amber' ? '#f99929' : '#e1e8f5', 0.31, 0.23);
  if (c.lamps) {
    light.emissive.copy(light.color);
    light.emissiveIntensity = 3.3;
  }
  if (c.cargo.rackLight === 'Four spots') {
    for (const f of [-0.75, -0.25, 0.25, 0.75]) {
      const z = f * across;
      h.box(steel, [x0, high + 0.081, z], [0.053, 0.11, 0.036]);
      h.rod(black, [x0, high + 0.163, z], 0.093, 0.092, 'x');
      h.rod(steel, [x0 - 0.045, high + 0.163, z], 0.087, 0.016, 'x');
      h.rod(light, [x0 - 0.055, high + 0.163, z], 0.078, 0.014, 'x');
      for (const q of [-0.032, 0.032])
        h.box(black, [x0 - 0.064, high + 0.163, z + q], [0.008, 0.151, 0.006]);
    }
  } else {
    for (const s of sides) h.box(steel, [x0, high + 0.087, s * across * 0.7], [0.035, 0.098, 0.03]);
    h.box(black, [x0, high + 0.134, 0], [0.083, 0.069, across * 1.7]);
    for (let i = -10; i <= 10; i++)
      h.box(light, [x0 - 0.043, high + 0.134, across * 0.078 * i], [0.009, 0.038, across * 0.061]);
  }
}

// The source floor is not parallel to the caps. Seat storage in body
// space on the front ribs, leaving space above the wheel tubs.
function loadBed(body: T.Group, b: Bed, c: Car, black: Finish, steel: Finish) {
  if (!b.gate || c.cargo.bedLoad === 'Empty') return;
  const group = new T.Group();
  group.name = c.cargo.bedLoad;
  body.add(group);
  // Leave the gate clear on short utility beds. Restrict the load to the
  // actual usable width and depth, including tyre tread and box hardware.
  const short = b.back - b.front < 1;
  const offset =
    c.cargo.bedLoad === 'Spare tyre' ? (b.back - b.front) * (short ? 0.5 : 0.43) : 0.325;
  if (short)
    group.scale.setScalar(
      Math.min(
        1,
        (b.yFront - b.floor - 0.031) / (c.cargo.bedLoad === 'Spare tyre' ? 0.293 : 0.363),
        (b.back - b.front - 0.09) / 0.81,
      ),
    );
  group.position.set(b.front + offset, b.floor + (offset - 0.325) * b.gate.floorSlope, 0);
  group.rotation.z = Math.atan(b.gate.floorSlope);
  const h = new Hardware(group, 'Boot');
  if (c.cargo.bedLoad === 'Spare tyre') {
    const tyre = metal('#16181a', 0.05, 0.78);
    const lathe = new T.LatheGeometry(
      [
        [0.209, 0],
        [0.316, 0],
        [0.365, 0.021],
        [0.391, 0.052],
        [0.391, 0.185],
        [0.365, 0.22],
        [0.324, 0.235],
        [0.209, 0.235],
      ].map(([r, y]) => new T.Vector2(r, y)),
      72,
    );
    part(group, lathe, tyre, 'Spare rubber');
    for (let i = 0; i < 62; i++) {
      const t = (i * Math.PI) / 31;
      for (const s of sides)
        h.box(
          tyre,
          [Math.sin(t) * 0.389, 0.118 + s * 0.046, Math.cos(t) * 0.389],
          [0.029, 0.091, 0.017],
          [0, t, 0.26 * s],
        );
    }
    h.rod(black, [0, 0.112, 0], 0.216, 0.231);
    h.rod(steel, [0, 0.225, 0], 0.205, 0.02);
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      h.rod(black, [Math.sin(a) * 0.158, 0.236, Math.cos(a) * 0.158], 0.029, 0.005);
    }
    h.rod(black, [0, 0.239, 0], 0.074, 0.022);
    h.rod(steel, [0, 0.253, 0], 0.017, 0.029);
    h.box(steel, [0, 0.27, 0], [0.132, 0.015, 0.026]);
  } else {
    const twin = c.cargo.bedLoad === 'Twin boxes';
    const width = twin ? 0.516 : 1.125;
    const material = metal(c.cargo.trunk, 0.34, 0.4);
    for (const z of twin ? [-0.293, 0.293] : [0]) {
      for (const s of sides) h.box(black, [0, 0.013, z + s * width * 0.424], [0.446, 0.035, 0.05]);
      h.box(material, [0, 0.165, z], [0.462, 0.289, width]);
      h.box(black, [0, 0.298, z], [0.482, 0.022, width + 0.011]);
      h.box(material, [0, 0.331, z], [0.483, 0.047, width + 0.015]);
      for (let i = -2; i <= 2; i++)
        h.box(material, [0.079 * i, 0.356, z], [0.041, 0.014, width * 0.83]);
      for (const s of sides) {
        h.box(steel, [0.237, 0.281, z + s * width * 0.329], [0.014, 0.092, 0.075]);
        h.box(black, [0.247, 0.292, z + s * width * 0.329], [0.01, 0.043, 0.05]);
      }
      h.box(steel, [0.244, 0.212, z], [0.024, 0.026, 0.18]);
    }
  }
  h.flush();
}

export function dressBed(body: T.Group, c: Car, roof: number) {
  const bed = truckBed(c.model);
  if (!bed) return;
  const black = metal('#101214', 0.21, 0.61),
    steel = metal('#a1a8af', 0.8, 0.255);
  if (c.boot) flipGate(body, bed, steel);
  loadBed(body, bed, c, black, steel);
  if (c.cargo.bedCover === 'Open' && c.cargo.bedRack === 'None') return;
  // End the side runners before any wing feet or adapter on the rails.
  const wing = body.getObjectByName(c.wing + ' wing');
  const back = wing
    ? Math.max(bed.front + 0.56, Math.min(bed.back, wing.position.x - 0.213))
    : bed.back;
  const rise = railHeight(bed, back) - bed.yFront;
  const g = new T.Group();
  g.name = 'Bed rails';
  g.position.set(bed.front, bed.yFront, 0);
  g.rotation.z = Math.atan2(rise, back - bed.front);
  body.add(g);
  const h = new Hardware(g, 'Boot');
  const kit = {
    g,
    h,
    black,
    steel,
    l: Math.hypot(rise, back - bed.front),
    w: bed.side,
    pad: bed.pad ?? 0.03,
    wedge: bed.wedge,
    c,
  };
  tonneau(kit);
  carrier(kit, roof - bed.yFront);
  h.flush();
}
