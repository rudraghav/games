import * as T from 'three';
import { tailSeats } from './FormulaTail';
import { formulaSeats } from './FormulaSeats';
import { addFasteners, forgeSpoke } from './ForgedSpokes';
import { buildBrakeKit } from './BrakeKit';
import { spokeMaterial, lipMaterial } from './WheelStyles';
import { customMount, mapWeave, shapeBlade, wingFoot, wingMaterial, wingProfile } from './Wing';
import { pickup } from './TruckSpecs';
import { crossbar, mountContact, type railContact, uprightSupport } from './WingFit';
import { type Adapter, shoeGeometry } from './WingBacking';
import { mountMast } from './RaceWingMast';
import { hasUprights } from './WingStyles';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { type Car, carById, type Tab } from './model';
type XYZ = [number, number, number];
type Mat = T.Material;
const pi = Math.PI;
const ink = '#151619',
  alloy = '#a3a5a8';
function finish(color: string, metalness = 0.52, roughness = 0.36) {
  return new T.MeshStandardMaterial({ color, metalness, roughness });
}
// Batch identical pieces of machined metal. Each batch shares a picking target.
export class Hardware {
  private batches = new Map<string, { base: T.BufferGeometry; mat: Mat; matrices: T.Matrix4[] }>();
  constructor(
    private parent: T.Object3D,
    private tag: Tab,
  ) {}
  private put(
    base: string,
    make: () => T.BufferGeometry,
    mat: Mat,
    pos: XYZ,
    scale: XYZ,
    turn: XYZ,
  ) {
    const id = base + mat.uuid;
    let bucket = this.batches.get(id);
    if (!bucket) {
      bucket = { base: make(), mat, matrices: [] };
      this.batches.set(id, bucket);
    }
    bucket.matrices.push(
      new T.Matrix4().compose(
        new T.Vector3(...pos),
        new T.Quaternion().setFromEuler(new T.Euler(...turn)),
        new T.Vector3(...scale),
      ),
    );
  }
  box(mat: Mat, pos: XYZ, size: XYZ, turn: XYZ = [0, 0, 0]) {
    this.put('box', () => new RoundedBoxGeometry(1, 1, 1, 1, 0.065), mat, pos, size, turn);
  }
  rod(mat: Mat, pos: XYZ, r: number, len: number, axis: 'x' | 'y' | 'z' | XYZ = 'y') {
    this.put(
      'rod',
      () => new T.CylinderGeometry(1, 1, 1, 36),
      mat,
      pos,
      [r, len, r],
      Array.isArray(axis)
        ? axis
        : axis === 'x'
          ? [0, 0, pi / 2]
          : axis === 'z'
            ? [pi / 2, 0, 0]
            : [0, 0, 0],
    );
  }
  flush() {
    for (const { base, mat, matrices } of this.batches.values()) {
      const mesh = new T.InstancedMesh(base, mat, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.userData.tab = this.tag;
      this.parent.add(mesh);
    }
  }
}
function tube(parent: T.Object3D, mat: Mat, points: XYZ[], radius: number, tab: Tab) {
  const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
  const mesh = new T.Mesh(new T.TubeGeometry(path, 28, radius, 10, false), mat);
  mesh.userData.tab = tab;
  parent.add(mesh);
}
function label(
  parent: T.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rx: number,
  ry = 0,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#111418';
  ctx.fillRect(0, 0, 512, 128);
  ctx.textAlign = 'center';
  ctx.font = 'bold italic 78px Arial';
  ctx.fillStyle = '#fff';
  ctx.fillText(name, 256, 91, 474);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0);
  parent.add(mesh);
}
export function compartments(parent: T.Group, c: Car) {
  const ford = c.model === 'mustang',
    mid = c.model === '458';
  const black = finish(ink, 0.12),
    rubber = finish('#232328', 0.04, 0.82),
    steel = finish(alloy, 0.9, 0.21);
  const cobra = c.model === 'cobra',
    def = c.model === 'defender';
  if ((c.hood || mid) && !cobra && !def && carById(c.model).open) {
    const p = new T.Group();
    parent.add(p);
    p.position.set(mid ? 1.295 : ford ? -1.47 : -1.52, mid ? 0.707 : ford ? 0.73 : 0.652, 0);
    if (mid) p.rotation.y = pi;
    const unit = new Hardware(p, 'Engine');
    const cover = finish(c.engine, 0.45, 0.32),
      pipes = finish(c.pipes, 0.83, 0.21),
      hose = finish(c.hose, 0.12, 0.6);
    const w = mid ? 0.57 : ford ? 0.62 : 0.655;
    unit.box(black, [0, -0.28, 0], [1.42, 0.12, w * 2]);
    for (const s of [-1, 1]) {
      unit.box(black, [0, -0.097, s * w], [1.35, 0.39, 0.076]);
      unit.box(rubber, [s * 0.66, -0.119, 0], [0.08, 0.352, w * 2]);
      unit.rod(steel, [0.17, 0.092, s * (w - 0.08)], 0.102, 0.043);
      unit.rod(black, [0.17, 0.118, s * (w - 0.08)], 0.056, 0.022);
      for (let j = 0; j < 3; j++)
        unit.rod(
          steel,
          [0.17 + 0.07 * Math.cos(j * 2.094), 0.12, s * (w - 0.08) + 0.07 * Math.sin(j * 2.094)],
          0.009,
          0.02,
        );
    }
    unit.box(rubber, [0, -0.059, 0], [0.88, 0.25, 0.5]);
    for (const s of [-1, 1]) {
      const off = s * (ford || mid ? 0.185 : 0.108);
      unit.box(cover, [0.018, 0.068, off], [0.812, 0.117, 0.147]);
      for (let j = 0; j < 6; j++) {
        const x = 0.348 - 0.134 * j;
        unit.rod(steel, [x, 0.131, off + s * 0.05], 0.009, 0.01);
        unit.box(black, [x, 0.115, off - s * 0.067], [0.04, 0.022, 0.029]);
        tube(
          p,
          pipes,
          [
            [x, 0.03, s * 0.175],
            [x + 0.02, 0.03, s * 0.27],
            [x + 0.043, -0.081, s * 0.319],
            [x + 0.083, -0.122, s * 0.31],
          ],
          0.025,
          'Engine',
        );
      }
      unit.rod(pipes, [-0.05, -0.105, s * 0.315], 0.048, 0.8, 'x');
      unit.box(black, [0.406, 0.01, s * 0.413], [0.332, 0.12, 0.215]);
      for (let j = 0; j < 5; j++)
        unit.box(rubber, [0.296 + 0.058 * j, 0.076, s * 0.413], [0.026, 0.017, 0.19]);
      tube(
        p,
        pipes,
        [
          [-0.54, -0.04, s * 0.46],
          [-0.42, 0.072, s * 0.45],
          [-0.29, 0.073, s * 0.38],
          [0.02, 0.075, s * 0.38],
          [0.12, 0.05, s * 0.33],
        ],
        0.049,
        'Engine',
      );
      for (const a of [-0.215, -0.03]) {
        unit.rod(hose, [a, 0.075, s * 0.38], 0.052, 0.064, 'x');
        unit.rod(steel, [a + 0.022, 0.075, s * 0.38], 0.053, 0.012, 'x');
      }
    }
    unit.rod(black, [-0.278, 0.14, -0.11], 0.04, 0.025);
    unit.box(steel, [-0.569, 0.03, 0], [0.091, 0.114, 0.674]);
    for (let i = 0; i < 12; i++)
      unit.box(black, [-0.567, 0.092, 0.29 - i * 0.053], [0.066, 0.012, 0.015]);
    unit.rod(finish('#ffc136'), [-0.55, 0.102, 0.196], 0.034, 0.023);
    if (ford) {
      unit.rod(steel, [0, 0.149, 0], 0.165, 0.048);
      unit.rod(black, [0, 0.175, 0], 0.131, 0.008);
      unit.rod(steel, [0, 0.18, 0], 0.012, 0.014);
    } else label(p, mid ? 'V8' : 'RB26', 0.015, 0.13, 0, 0.288, 0.078, -pi / 2);
    if (c.strut)
      tube(
        p,
        finish(c.brace, 0.8, 0.22),
        [
          [0.17, 0.128, -w + 0.08],
          [0.24, 0.184, -0.36],
          [0.26, 0.206, 0],
          [0.24, 0.184, 0.36],
          [0.17, 0.128, w - 0.08],
        ],
        0.021,
        'Engine',
      );
    unit.flush();
  }
  if (c.boot && carById(c.model).open) {
    const box = new T.Group();
    parent.add(box);
    box.position.set(mid ? -1.48 : ford ? 1.971 : 1.865, mid ? 0.537 : ford ? 0.85 : 0.765, 0);
    if (cobra) {
      box.position.set(1.59, 0.66, 0);
      box.scale.set(0.6, 0.76, 0.48);
    }
    if (def) {
      box.position.set(1.6, 0.91, 0);
      box.scale.set(1.1, 1, 1);
    }
    const b = new Hardware(box, 'Boot'),
      mat = finish(c.cargo.trunk, 0.02, 0.84),
      trim = finish(c.cargo.box, 0.25);
    const width = mid ? 1.014 : 1.165,
      depth = mid ? 0.782 : ford ? 0.45 : 0.588;
    b.box(mat, [0, -0.23, 0], [depth, 0.088, width]);
    for (const s of [-1, 1]) {
      b.box(mat, [s * depth * 0.49, -0.086, 0], [0.039, 0.3, width]);
      b.box(mat, [0, -0.086, s * width * 0.49], [depth, 0.32, 0.042]);
      b.box(steel, [0, 0.081, s * width * 0.49], [depth, 0.014, 0.023]);
    }
    if (c.cargo.subs > 0) b.box(trim, [0, -0.095, 0], [depth * 0.86, 0.2, width * 0.94]);
    for (let i = 0; i < c.cargo.subs; i++) {
      const z = ((i + 0.5 - c.cargo.subs) * width * 0.934) / c.cargo.subs;
      for (const [r, y, m] of [
        [0.164, 0.014, black],
        [0.153, 0.021, finish(c.cargo.subRing)],
        [0.144, 0.029, rubber],
        [0.108, 0.037, black],
        [0.048, 0.049, steel],
      ] as const)
        b.rod(m, [0, y, z], r, 0.019);
      for (let j = 0; j < 8; j++)
        b.rod(
          steel,
          [0.148 * Math.cos((j * pi) / 4), 0.032, z + 0.148 * Math.sin((j * pi) / 4)],
          0.005,
          0.007,
        );
    }
    b.flush();
  }
  if (c.cage || c.harness) {
    const sMat = finish(c.stitch, 0.23, 0.36),
      unit = new Hardware(parent, 'Cabin');
    for (const s of [-1, 1]) {
      if (c.cage) {
        tube(
          parent,
          sMat,
          [
            [0.46, 0.25, s * 0.63],
            [0.495, 0.82, s * 0.654],
            [0.61, 1.135, s * 0.547],
            [0.61, 1.145, 0],
          ],
          0.024,
          'Cabin',
        );
        tube(
          parent,
          sMat,
          [
            [0.58, 1.05, s * 0.485],
            [0.58, 0.72, 0],
            [0.58, 0.315, -s * 0.485],
          ],
          0.025,
          'Cabin',
        );
      }
      if (c.harness)
        for (const side of [-1, 1])
          unit.box(
            sMat,
            [0.052, 0.698, s * 0.36 + side * 0.108],
            [0.028, 0.677, 0.052],
            [0, 0, -0.29],
          );
    }
    unit.flush();
  }
}
export function customWheel(
  wheel: T.Object3D,
  c: Car,
  sign: number,
  radius: number,
  width: number,
) {
  const g = new T.Group();
  wheel.add(g);
  // Recess the entire cast and brake assembly together. Bound the travel
  // by both the radius and the distance to this individual hub.
  const recess = (c.lip.depth / 100) * Math.min(width * 0.32, radius * 0.23, 0.089);
  g.position.z = sign * (width * 0.5 - 0.006 - recess);
  if (sign < 0) g.rotation.y = pi;
  const rim = spokeMaterial(c),
    lip = lipMaterial(c),
    nuts = finish(c.lug, 0.8, 0.25),
    dark = finish(ink);
  const r = (radius * 0.765 * c.rimSize) / 100,
    hw = new Hardware(g, 'Wheels');
  hw.rod(rim, [0, 0, 0], r * 0.287, 0.044, 'z');
  hw.rod(dark, [0, 0, 0.024], r * 0.128, 0.012, 'z');
  for (const [R, t, m] of [
    [r, 0.011, lip],
    [r * 0.913, 0.013, rim],
    [r * 0.128, 0.002, lip],
    [r * 0.279, 0.0025, rim],
  ] as const) {
    const mesh = new T.Mesh(new T.TorusGeometry(R, t, 8, 72), m);
    if (R === r) mesh.position.z = recess;
    if (R < r * 0.35) mesh.position.z = R < r * 0.2 ? 0.029 : 0.021;
    g.add(mesh);
    mesh.userData.tab = 'Wheels';
  }
  const forged = forgeSpoke(c.wheel, r);
  if (forged) {
    const spokes = new T.InstancedMesh(forged.geometry, rim, forged.count);
    const turn = new T.Matrix4();
    for (let i = 0; i < forged.count; i++)
      spokes.setMatrixAt(i, turn.makeRotationZ((2 * pi * i) / forged.count));
    spokes.userData.tab = 'Wheels';
    spokes.name = c.wheel + ' face';
    g.add(spokes);
  }
  addFasteners(g, r, c.fixing, nuts, dark, lip);
  hw.flush();
  buildBrakeKit(g, r, sign, wheel.name.startsWith('wheel_r'), c.caliper, c.brakeRotor);
  return { g, r, rim, lip, recess };
}
export function bodyKit(
  parent: T.Group,
  c: Car,
  axles: number[],
  mounts?: { nose: number; tail: number; sill: number },
) {
  const info = carById(c.model),
    l = info.length / 2,
    w = info.width / 2;
  const trim = finish(c.aero, 0.5, 0.28),
    kit = new Hardware(parent, 'Body');
  if (c.splitter && !formulaSeats[c.model]) {
    const fitted = c.model === 'bmw1m' && c.frontBumper === 'Stock';
    const lip = new T.Shape(),
      reach = fitted
        ? (0.036 * Number(!!c.forms.frontBumper.name) * c.forms.frontBumper.amount) / 100
        : 0,
      nose = -l - (0.085 * c.splitter) / 100 - reach,
      edge = w * (fitted ? 1.007 : 1.035),
      end = fitted ? axles[0] - info.arch - 0.067 : -l + 0.536;
    lip.moveTo(nose, 0);
    lip.bezierCurveTo(nose, edge * 0.88, nose + 0.065, edge * 0.98, end, edge);
    lip.lineTo(end, -edge);
    lip.bezierCurveTo(nose + 0.065, -edge * 0.98, nose, -edge * 0.88, nose, 0);
    const mesh = new T.Mesh(
      new T.ExtrudeGeometry(lip, {
        depth: 0.025,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        bevelSegments: 2,
      }),
      trim,
    );
    mesh.rotation.x = -pi / 2;
    mesh.position.y = Math.max(
      c.model === 'defender' ? 0.304 : fitted ? 0.145 : 0.123,
      (mounts?.nose ?? 0) - 0.021,
    );
    mesh.userData.tab = 'Body';
    parent.add(mesh);
    for (const side of [-1, 1])
      kit.box(
        trim,
        [
          fitted ? end - 0.125 : -l + 0.417,
          mesh.position.y + 0.053,
          side * w * (fitted ? 0.867 : 0.935),
        ],
        [fitted ? 0.202 : 0.298, 0.088, 0.052],
        [0, side * -0.112, 0],
      );
  }
  for (const s of [-1, 1]) {
    if (c.skirts && c.skirtStyle === 'Stock')
      kit.box(
        trim,
        [(axles[0] + axles[1]) / 2, Math.max(0.149, mounts?.sill ?? 0), s * (w - 0.043)],
        [axles[1] - axles[0] - 0.638, 0.045 + c.skirts * 0.00053, 0.1 + c.skirts * 0.0007],
      );
  }
  if (c.diffuser && !tailSeats[c.model]) {
    const lift = Math.max(0, (mounts?.tail ?? 0) - 0.185);
    kit.box(trim, [l - 0.164, 0.175 + lift, 0], [0.34, 0.086, w * 1.59], [0, 0, 0.16]);
    for (let z = -3; z <= 3; z++)
      kit.box(
        trim,
        [l - 0.083, 0.169 + lift, z * 0.169],
        [0.17 + c.diffuser * 0.00134, 0.134, 0.018],
        [0, 0, 0.15],
      );
  }
  if (!['Stock', 'Delete'].includes(c.wing)) rearWing(parent, c, trim);
  kit.flush();
}

// Sample the stationary shell in closed-car coordinates. This also handles
// a boot that is currently open, where the rendered vertices have moved.
function wingSeat(parent: T.Group, c: Car, feet: number) {
  const info = carById(c.model);
  const target = info.length / 2 - 0.259;
  const samples: { x: number; y: number; score: number }[] = [];
  parent.traverse((node) => {
    if (!(node instanceof T.Mesh) || !/^body/i.test(node.name) || !node.visible) return;
    const pos = node.geometry.attributes.localCar;
    if (!pos) return;
    const step = Math.max(1, Math.ceil(pos.count / 10000));
    for (let i = 0; i < pos.count; i += step) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = Math.abs(pos.getZ(i));
      const dx = Math.abs(x - target),
        dz = Math.abs(z - feet);
      if (dx > 0.305 || dz > 0.207 || y < info.deck * 0.612 || y > info.deck + 0.302) continue;
      samples.push({ x, y, score: Math.abs(y - info.deck) * 0.32 + dx + dz * 0.48 - y * 0.44 });
    }
  });
  if (!samples.length) return { x: target, y: info.deck };
  samples.sort((a, b) => a.score - b.score);
  return { x: samples[0].x, y: samples[0].y };
}

// Keep the upper flange level under both stands. Machine the lower face
// of each support separately so it follows the slope at that bed rail.
function bedBridge(
  base: T.Group,
  rail: NonNullable<ReturnType<typeof railContact>>,
  hw: Hardware,
  graphite: Mat,
  steel: Mat,
) {
  const top = rail.y - base.position.y;
  const beamHeight = crossbar.height,
    bottom = top - beamHeight;
  const beam = new T.Mesh(
    new RoundedBoxGeometry(
      2 * crossbar.halfDepth,
      beamHeight,
      2 * (rail.radius + crossbar.overhang),
      2,
      0.007,
    ),
    graphite,
  );
  beam.name = 'Wing crossbar';
  beam.position.y = top - beamHeight / 2;
  beam.userData.tab = 'Body';
  base.add(beam);
  for (const side of [-1, 1]) {
    const z = side * rail.radius;
    const splay = side * (rail.splay ?? 0);
    const anchor = side < 0 ? rail.left : rail.right;
    const foot = anchor.y - base.position.y - 0.005,
      depth = bottom - foot;
    const shoe = new RoundedBoxGeometry(crossbar.footLength, depth, rail.padWidth, 2, 0.003);
    const p = shoe.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (splay) p.setZ(i, p.getZ(i) + splay * p.getX(i));
      const t = p.getY(i) / depth + 0.5;
      const rise = anchor.dx * p.getX(i) + anchor.dz * p.getZ(i);
      p.setY(i, foot + t * depth + (1 - t) * rise);
    }
    shoe.computeVertexNormals();
    const pad = new T.Mesh(shoe, graphite);
    pad.name = 'Bed rail pad';
    pad.position.z = z;
    pad.userData.tab = 'Body';
    base.add(pad);
    for (const dx of [-0.04, 0.04]) {
      hw.rod(steel, [dx, top + 0.002, z + splay * dx], 0.007, 0.006);
    }
  }
}
// A level saddle supports the original mounting foot. On a vertical
// tailgate, a pair of triangular gussets connects it to the bolted plate.
function mountAdapters(base: T.Group, pair: Adapter, hw: Hardware, graphite: Mat, steel: Mat) {
  for (const side of [-1, 1]) {
    const z = side * pair.feet;
    const contact = new T.Mesh(shoeGeometry(pair, side < 0 ? pair.left : pair.right), graphite);
    contact.name = pair.rear ? 'Tailgate plate' : 'Contour pad';
    contact.position.z = z;
    contact.userData.tab = 'Body';
    contact.castShadow = true;
    base.add(contact);
    if (pair.landing !== undefined) {
      // Triangulate each contoured shoe to its shelf aft of the engine.
      const x = pair.station - pair.x,
        y = pair.landing - pair.y + 0.009;
      hw.box(graphite, [0, -0.024, z], [0.155, 0.021, 0.06]);
      for (const [offset, top] of [
        [-0.042, -0.058],
        [0.042, 0.058],
        [0.042, -0.058],
      ]) {
        const start = new T.Vector3(x + (pair.compact ? Math.sign(offset) * 0.013 : offset), y, z);
        const axis = new T.Vector3(top, -0.029, z).sub(start);
        const stay = new T.Mesh(
          new T.CylinderGeometry(0.009, 0.009, axis.length() + 0.006, 12),
          steel,
        );
        stay.position.copy(start).addScaledVector(axis, 0.5);
        stay.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
        stay.name = 'Bank stay';
        stay.userData.tab = 'Body';
        stay.castShadow = true;
        base.add(stay);
      }
      continue;
    }
    if (!pair.rear) continue;
    const centre = pair.station - pair.y + 0.009;
    hw.box(graphite, [-0.008, -0.021, z], [0.18, 0.02, 0.082]);
    const plate = new T.Shape();
    plate.moveTo(-0.094, centre - 0.054);
    plate.lineTo(-0.076, centre - 0.054);
    plate.lineTo(0.065, -0.033);
    plate.lineTo(0.065, -0.027);
    plate.lineTo(-0.094, -0.027);
    plate.closePath();
    for (const direction of [-1, 1]) {
      const brace = new T.Mesh(
        new T.ExtrudeGeometry(plate, { depth: 0.008, bevelEnabled: false }),
        graphite,
      );
      brace.position.z = z + direction * 0.021 - 0.004;
      brace.userData.tab = 'Body';
      brace.name = 'Tailgate gusset';
      base.add(brace);
      hw.rod(steel, [-0.091, centre + direction * 0.041, z], 0.007, 0.007, 'x');
    }
  }
}
function rearWing(parent: T.Group, c: Car, trim: Mat) {
  const info = carById(c.model),
    style = c.wing,
    span = c.wingWidth / 100;
  const nominal = wingFoot(c, info.width, span);
  const finishOverride = wingMaterial(c);
  const profile = wingProfile(style);
  const support =
    hasUprights(style) || pickup(c.model) || c.model === 'lola05study'
      ? uprightSupport(parent, info, nominal)
      : undefined;
  const contact = support?.direct,
    rail = support?.rail;
  const feet = support?.seat.feet ?? nominal;
  const seat = support?.seat ?? wingSeat(parent, c, feet);
  const base = new T.Group();
  base.name = style + ' wing';
  base.position.set(seat.x, seat.y - 0.009, 0);
  const pivot = parent.getObjectByName(c.model === '458' ? 'hood' : 'trunk');
  if (!rail && info.open && pivot && pivot.parent === parent && pivot.position.x > 0) {
    base.position.sub(pivot.position);
    pivot.add(base);
  } else parent.add(base);
  const hw = new Hardware(base, 'Body');
  const steel = finish('#99a1aa', 0.89, 0.22),
    graphite = finish('#13161b', 0.54, 0.24),
    paint = finish(c.paint, 0.49, 0.24);
  if (rail) bedBridge(base, rail, hw, graphite, steel);
  if (support?.mast) mountMast(base, support.mast, hw, graphite, steel);
  if (support?.adapter) mountAdapters(base, support.adapter, hw, graphite, steel);
  const duck = style === 'Ducktail',
    whale = style === 'Whale tail',
    gurney = style === 'Gurney';
  const club = style === 'Clubsport',
    swan = style === 'Swan neck',
    dual = style === 'Twin plane',
    riser = style === 'Riser';
  const pitch = duck ? 0.205 : (c.wingPitch * pi) / 180;
  const height = duck
    ? 0.044
    : gurney
      ? c.wingHeight * 0.002
      : whale
        ? c.wingHeight * 0.004
        : club
          ? c.wingHeight * 0.005
          : riser
            ? c.wingHeight * 0.01 + 0.05
            : c.wingHeight * 0.01;
  const chord = whale ? 0.369 : gurney ? 0.118 : club ? 0.242 : dual ? 0.211 : swan ? 0.281 : 0.257;
  const half = span / 2;
  function panel(
    section: T.Shape,
    depth: number,
    mat: Mat,
    pos: XYZ,
    angle = 0,
    bevel = 0.004,
    steps = 1,
  ) {
    const geom = new T.ExtrudeGeometry(section, {
      depth,
      steps,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 9,
    });
    geom.translate(0, 0, -depth * 0.5);
    if (finishOverride?.map && mat === finishOverride) mapWeave(geom);
    const mesh = new T.Mesh(geom, mat);
    mesh.position.set(...pos);
    mesh.rotation.z = angle;
    mesh.userData.tab = 'Body';
    mesh.castShadow = true;
    base.add(mesh);
    return mesh;
  }
  // Each blade has a rounded nose, thin trailing edge and a curved underside.
  function blade(
    x: number,
    y: number,
    width: number,
    length: number,
    tilt: number,
    mat: Mat,
    thickness: number,
  ) {
    const shape = new T.Shape(),
      h = length / 2;
    shape.moveTo(-h, 0.002);
    shape.bezierCurveTo(-h, thickness * 0.46, -h * 0.44, thickness * 0.568, h, thickness * 0.187);
    shape.lineTo(h, -thickness * 0.067);
    shape.bezierCurveTo(h * 0.157, -thickness * 0.254, -h * 0.98, -thickness * 0.991, -h, 0.002);
    const blade = panel(
      shape,
      width,
      finishOverride ?? mat,
      [x, y, 0],
      tilt,
      0.004,
      profile ? 40 : 1,
    );
    blade.name = style + ' blade';
    if (profile) {
      shapeBlade(blade.geometry, profile, feet, width / 2, tilt);
      if (finishOverride?.map) mapWeave(blade.geometry);
    }
    return blade;
  }
  if (duck || whale || gurney) {
    const profile = new T.Shape();
    const length = chord / 2;
    profile.moveTo(-length, -0.022);
    profile.bezierCurveTo(
      -length,
      0.005,
      length * 0.55,
      height * 0.43,
      length * 0.88,
      height + 0.018,
    );
    profile.lineTo(length, height + 0.016);
    profile.lineTo(length * 0.75, -0.027);
    profile.closePath();
    const lip = panel(
      profile,
      span,
      finishOverride ?? (whale ? paint : trim),
      [0, 0, 0],
      pitch * 0.22,
      0.007,
      32,
    );
    lip.name = style + ' lip';
    // Taper the ends into the deck instead of a straight full-width box.
    const p = lip.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const taper = Math.abs(p.getZ(i) / half) ** 4;
      p.setX(i, p.getX(i) - 0.066 * taper);
      p.setY(i, p.getY(i) - Math.max(0, p.getY(i)) * 0.378 * taper);
    }
    lip.geometry.computeVertexNormals();
    if (finishOverride?.map) mapWeave(lip.geometry);
    if (whale) blade(0.054, height + 0.014, span * 0.962, 0.28, pitch, graphite, 0.052);
    if (gurney) {
      for (let i = -4; i <= 4; i++) {
        const taper = (i / 5) ** 4;
        hw.rod(
          steel,
          [0.058 - 0.066 * taper, height * (0.7 - taper * 0.28), i * span * 0.097],
          0.005,
          0.014,
          'x',
        );
      }
    }
    hw.flush();
    return;
  }
  const x = swan ? 0.061 : riser ? 0.085 : 0;
  function originalMount() {
    const strut = new T.Shape();
    if (swan) {
      strut.moveTo(-0.062, -0.012);
      strut.bezierCurveTo(-0.101, height * 0.52, -0.17, height + 0.057, -0.057, height + 0.072);
      strut.lineTo(x + 0.031, height + 0.064);
      strut.lineTo(x + 0.044, height + 0.01);
      strut.lineTo(x - 0.015, height + 0.012);
      strut.lineTo(x - 0.035, height + 0.038);
      strut.bezierCurveTo(-0.176, height + 0.061, -0.06, height * 0.489, 0.049, -0.012);
    } else if (club) {
      strut.moveTo(-0.08, -0.014);
      strut.lineTo(-0.14, height * 0.884);
      strut.lineTo(0.091, height);
      strut.lineTo(0.076, -0.014);
    } else {
      strut.moveTo(-0.053, -0.018);
      strut.lineTo(x - 0.064, height - 0.018);
      strut.lineTo(x + 0.041, height);
      strut.lineTo(0.05, -0.013);
      if (height > 0.136) {
        const hole = new T.Path();
        hole.moveTo(-0.023 + x * 0.24, height * 0.231);
        hole.lineTo(0.016 + x * 0.35, height * 0.349);
        hole.lineTo(-0.017 + x * 0.743, height * 0.71);
        hole.closePath();
        strut.holes.push(hole);
      }
    }
    strut.closePath();
    return strut;
  }
  blade(x, height, span, chord, pitch, club ? paint : trim, club ? 0.061 : 0.039);
  if (dual) blade(x + 0.106, height + 0.078, span - 0.008, 0.135, pitch + 0.144, trim, 0.027);
  for (const side of [-1, 1]) {
    const z = feet * side;
    const pad = mountContact(side, contact, height);
    hw.box(graphite, [0, pad.offset, z], [0.155, 0.036, 0.081], pad.turn);
    for (const dx of [-0.055, 0.055]) {
      const [bx, by, bz] = pad.bolt(dx);
      hw.rod(steel, [bx, by, z + bz], 0.007, 0.01, pad.turn);
    }
    const mount = customMount(c, x, height, pitch);
    const strut = mount?.shape ?? originalMount();
    const stand = panel(
      strut,
      mount?.depth ?? (club ? 0.081 : swan ? 0.028 : 0.022),
      mount
        ? c.wingOptions.mount === 'Pedestal'
          ? (finishOverride ?? paint)
          : graphite
        : club || style === 'Touring'
          ? paint
          : trim,
      [0, 0, z],
    );
    stand.name = c.wingOptions.mount + ' mount';
    pad.fit(stand.geometry);
    if (finishOverride?.map && stand.material === finishOverride) mapWeave(stand.geometry);
    if (style === 'GT' || swan || dual || riser) {
      const end = new T.Shape(),
        a = dual ? 0.218 : 0.171,
        top = dual ? 0.126 : riser ? 0.108 : 0.066;
      end.moveTo(-a, -0.055);
      end.lineTo(-a * 0.87, top * 0.72);
      end.lineTo(a * 0.858, top);
      end.lineTo(a, top * 0.72);
      end.lineTo(a * 0.836, -0.092);
      end.lineTo(-a * 0.16, -0.073);
      end.closePath();
      panel(end, 0.012, finishOverride ?? trim, [x, height, side * half], pitch * 0.435);
      for (const dx of [-0.067, 0.067])
        hw.rod(
          steel,
          [x + dx, height + dx * Math.sin(pitch), side * (half + 0.009)],
          0.006,
          0.013,
          'z',
        );
      if (riser)
        hw.box(
          paint,
          [x + 0.012, height - 0.048, side * (half + 0.011)],
          [0.229, 0.021, 0.006],
          [0, 0, pitch * 0.46],
        );
    }
  }
  hw.flush();
}
