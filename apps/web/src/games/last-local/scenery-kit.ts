import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Scene,
} from 'three';

import { neutral, surfaces, surfaceAtlas, type Surface } from './scenery-surfaces';

export type Paint = string | number | { color: string | number; surface: Surface };
export function finish(color: string | number, surface: Surface): Paint {
  return { color, surface };
}
export type Lamp = { x: number; y: number; z: number; tint: Color; intensity: number };
type XYZ = [number, number, number];
const cube = new BoxGeometry();

// Straight sides meet a sloped shoulder and a recessed toe. Different
// normals on the top, shoulder, wall and toe catch the key from above.
function cabinetShell() {
  const p: number[] = [],
    triangles: number[] = [];
  const corners = [
    [-0.43, -0.5],
    [0.43, -0.5],
    [0.5, -0.43],
    [0.5, 0.43],
    [0.43, 0.5],
    [-0.43, 0.5],
    [-0.5, 0.43],
    [-0.5, -0.43],
  ];
  const bands = [
    [0.93, -0.5],
    [1, -0.4],
    [1, 0.35],
    [0.91, 0.5],
  ];
  for (let edge = 0; edge < 8; edge++) {
    const [ax, az] = corners[edge],
      [bx, bz] = corners[(edge + 1) % 8];
    for (let level = 1; level < bands.length; level++) {
      const [low, y0] = bands[level - 1],
        [high, y1] = bands[level];
      const n = p.length / 3;
      p.push(
        ax * low,
        y0,
        az * low,
        ax * high,
        y1,
        az * high,
        bx * high,
        y1,
        bz * high,
        bx * low,
        y0,
        bz * low,
      );
      triangles.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    for (const [f, y] of [bands[0], bands[3]]) {
      const n = p.length / 3;
      p.push(0, y, 0, ax * f, y, az * f, bx * f, y, bz * f);
      if (y > 0) triangles.push(n, n + 2, n + 1);
      else triangles.push(n, n + 1, n + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}
const cabinet = cabinetShell();
// Smoothing the 12 shared points makes the tiny lamps and flower clusters
// read as round. Retain all 20 faces without 60 duplicated corner vertices.
function blossom() {
  const shape = new IcosahedronGeometry(1, 0);
  const { position } = shape.attributes;
  const points: number[] = [],
    ids: number[] = [];
  const seen = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const key = [x, y, z].join(',');
    const index = seen.get(key);
    if (index === undefined) {
      seen.set(key, points.length / 3);
      ids.push(points.length / 3);
      points.push(x, y, z);
    } else ids.push(index);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setAttribute('normal', new Float32BufferAttribute(points, 3));
  g.setIndex(ids);
  return g;
}
const fruit = blossom();
// A pointed leaf, growing along +Z. Share the outside curve, but split the
// two halves along the vein so side light picks up the fold in the metal.
function foldedPetal() {
  const points: number[] = [],
    ids: number[] = [];
  const sections = [
    [0, 0, 0],
    [0.16, 0.32, 0.56],
    [0.39, 0.5, 1],
    [0.62, 0.45, 0.86],
    [0.84, 0.22, 0.47],
    [1, 0, 0],
  ];
  for (const side of [-1, 1]) {
    const face = (a: number, b: number, c: number) => {
      if (side > 0) ids.push(a, b, c);
      else ids.push(a, c, b);
    };
    let rim = points.length / 3,
      vein = rim;
    for (const [z, width, y] of sections) {
      const edge = points.length / 3;
      points.push(side * width, 0, z);
      if (width) points.push(0, y, z);
      const centre = width ? edge + 1 : edge;
      if (rim !== vein) face(vein, edge, rim);
      if (width) face(vein, centre, edge);
      vein = centre;
      rim = edge;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setIndex(ids);
  g.computeVertexNormals();
  return g;
}
const leafShape = foldedPetal();
const round = new SphereGeometry(1, 10, 6);
const jewel = new OctahedronGeometry();
const hoop = new TorusGeometry(1, 0.105, 5, 16);
const stems = new Map<string, CylinderGeometry>();

// Templates are CPU-only. A complete arena has just two streams of scenery
// geometry, one for lit set dressing, the other for bulbs and emissive details.
function stem(top: number, sides: number) {
  const key = top + ':' + sides;
  let result = stems.get(key);
  if (!result) {
    result = new CylinderGeometry(top, 1, 1, sides);
    stems.set(key, result);
  }
  return result;
}

class Batch {
  xyz: number[] = [];
  normal: number[] = [];
  tint: number[] = [];
  uv: number[] = [];
  index: number[] = [];

  submit(scene: Scene, glowing: boolean) {
    if (!this.xyz.length) return;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(this.xyz, 3));
    // Use byte UVs and linear RGB8 on lit geometry. This costs one byte
    // less per vertex than the old RGB16 stream, even with the texture.
    if (!glowing) {
      geo.setAttribute('uv', new BufferAttribute(Uint8Array.from(this.uv), 2, true));
      geo.setAttribute(
        'normal',
        new BufferAttribute(
          Int8Array.from(this.normal, (n) => Math.round(n * 127)),
          3,
          true,
        ),
      );
    }
    geo.setAttribute(
      'color',
      new BufferAttribute(
        glowing
          ? Uint16Array.from(this.tint, (t) => Math.round(Math.min(1, t) * 65535))
          : Uint8Array.from(this.tint, (t) => Math.round(Math.min(1, t) * 255)),
        3,
        true,
      ),
    );
    geo.setIndex(this.index);
    const atlas = this.uv.length ? surfaceAtlas() : null;
    const material = glowing
      ? new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
      : new MeshLambertMaterial({ vertexColors: true, map: atlas });
    if (atlas) material.addEventListener('dispose', () => atlas.dispose());
    const mesh = new Mesh(geo, material);
    mesh.name = glowing ? 'Scenery lights' : 'Scenery';
    mesh.castShadow = !glowing;
    mesh.receiveShadow = !glowing;
    scene.add(mesh);
  }
}

/** Model builders use local x, height, z. The full width is 4 and depth 2.4.
 * Objects are oriented and resized into the collision footprint only on export. */
export class Kit {
  private solid = new Batch();
  private lamps = new Map<number, Lamp>();
  private ambient = new Color();
  constructor(private night: number = 0.75) {}
  private glow = new Batch();
  private local = new Matrix4();
  private transform = new Matrix4();
  private normalTransform = new Matrix3();
  private paint = new Color();
  private pos = new Vector3();
  private size = new Vector3();
  private q = new Quaternion();
  private turn = new Euler();
  private vertex = new Vector3();
  private normal = new Vector3();

  place(x: number, z: number, w = 4, d = 2.4, height = 1, angle = 0, y = 0) {
    this.local
      .makeRotationY(angle)
      .scale(this.size.set(w / 4, height, d / 2.4))
      .setPosition(x, y, z);
  }

  /** Stretch the placed model along its own width, to fill a gap exactly. */
  widen(ratio: number) {
    this.local.multiply(this.transform.makeScale(ratio, 1, 1));
  }

  private paintMesh(g: BufferGeometry, paint: Paint, lit: boolean) {
    const { xyz, normal, tint, index } = lit ? this.glow : this.solid;
    const offset = xyz.length / 3;
    this.transform.compose(this.pos, this.q, this.size).premultiply(this.local);
    if (!lit) this.normalTransform.getNormalMatrix(this.transform);
    const tile = typeof paint === 'object' ? surfaces[paint.surface] : surfaces.plain;
    this.paint.set(typeof paint === 'object' ? paint.color : paint);
    const lum = this.paint.r * 0.2126 + this.paint.g * 0.7152 + this.paint.b * 0.0722;
    // Lift the blue channel a little on the unlit side. Lamps stay legible
    // without competing with health, loot and projectile effects.
    this.ambient.setRGB(lum * 0.83, lum * 0.92, lum * 1.18);
    this.paint.lerp(this.ambient, lit ? 0.07 : 0.18).multiplyScalar(lit ? 0.58 : this.night);
    // One light sample per cluster. A string of twenty bulbs should not
    // flatten a wall or generate twenty real-time point lights.
    if (lit && lum > 0.15) {
      const t = this.transform.elements,
        x = t[12],
        y = t[13],
        z = t[14];
      const cell = Math.floor(x / 3) + 64 * Math.floor(z / 3);
      if (y > 0.6 && (this.lamps.get(cell)?.intensity ?? 0) < lum)
        this.lamps.set(cell, { x, y, z, intensity: lum, tint: this.paint.clone() });
    }
    const { position: p, normal: n, uv } = g.attributes;
    // Keep UVs in local coordinates so finishes rotate with their model.
    // The custom bevel shell uses local planar projection on the dominant axis.
    const u0 = 4 + (tile % 4) * 64,
      v0 = 4 + Math.floor(tile / 4) * 64;
    for (let i = 0; i < p.count; i++) {
      const v = this.vertex.fromBufferAttribute(p, i).applyMatrix4(this.transform);
      xyz.push(v.x, v.y, v.z);
      let shade = 1;
      if (!lit) {
        const a = this.normal
          .fromBufferAttribute(n, i)
          .applyMatrix3(this.normalTransform)
          .normalize();
        normal.push(a.x, a.y, a.z);
        if (!tile) this.solid.uv.push(32, 32);
        else {
          const u = uv ? uv.getX(i) : 0.5 + (Math.abs(n.getX(i)) > 0.7 ? p.getZ(i) : p.getX(i));
          const v = uv ? uv.getY(i) : 0.5 + (Math.abs(n.getY(i)) > 0.7 ? -p.getZ(i) : p.getY(i));
          this.solid.uv.push(u0 + Math.round(55 * u), v0 + Math.round(55 * v));
        }
        shade =
          ((0.54 + Math.min(0.36, Math.max(0, v.y) * 0.23) + 0.13 * Math.max(0, a.y)) * 255) /
          neutral;
      }
      tint.push(this.paint.r * shade, this.paint.g * shade, this.paint.b * shade);
    }
    if (g.index) {
      for (const i of g.index.array) index.push(i + offset);
    } else {
      for (let i = 0; i < p.count; i++) index.push(i + offset);
    }
  }

  private shape(
    g: BufferGeometry,
    c: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx: number,
    ry: number,
    rz: number,
    lit: boolean,
  ) {
    this.pos.set(x, y, z);
    this.size.set(w, h, d);
    this.q.setFromEuler(this.turn.set(rx, ry, rz));
    this.paintMesh(g, c, lit);
  }
  box(
    c: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
    lit = false,
  ) {
    this.shape(cube, c, x, y, z, w, h, d, rx, ry, rz, lit);
  }
  petal(
    c: Paint,
    x: number,
    y: number,
    z: number,
    width: number,
    rise: number,
    length: number,
    angle: number,
  ) {
    this.shape(leafShape, c, x, y, z, width, rise, length, 0, angle, 0, false);
  }
  bevel(c: Paint, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) {
    this.shape(cabinet, c, x, y, z, w, h, d, 0, ry, 0, false);
  }
  orb(c: Paint, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, lit = false) {
    this.shape(round, c, x, y, z, rx, ry, rz, 0, 0, 0, lit);
  }
  gem(
    c: Paint,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry = rx,
    rz = rx,
    light = false,
    rzAngle = 0,
    rxAngle = 0,
  ) {
    this.shape(jewel, c, x, y, z, rx, ry, rz, rxAngle, 0, rzAngle, light);
  }
  bud(c: Paint, x: number, y: number, z: number, r: number, lit = false) {
    this.shape(fruit, c, x, y, z, r, r, r, 0, 0, 0, lit);
  }
  drum(
    c: Paint,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    ratio = 1,
    sides = 12,
    rx = 0,
    ry = 0,
    rz = 0,
    lit = false,
  ) {
    this.shape(stem(ratio, sides), c, x, y, z, r, h, r, rx, ry, rz, lit);
  }
  ring(
    c: Paint,
    x: number,
    y: number,
    z: number,
    r: number,
    rx = Math.PI / 2,
    ry = 0,
    lit = false,
  ) {
    this.shape(hoop, c, x, y, z, r, r, r, rx, ry, 0, lit);
  }
  beam(c: Paint, a: XYZ, b: XYZ, r: number, lit = false) {
    this.pos.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    this.vertex.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.size.set(r, this.vertex.length(), r);
    this.q.setFromUnitVectors(this.normal.set(0, 1, 0), this.vertex.normalize());
    this.paintMesh(stem(1, 6), c, lit);
  }
  flush(scene: Scene) {
    // Bake reflected light into the original vertex colours. The canvas and
    // 3D renderers share these samples and neither needs a per-frame pass.
    const { xyz, tint, normal } = this.solid;
    // Pre-bin adjacent lamps once. The 2.8 m falloff cannot cross
    // more than one 3 m cell boundary in either axis.

    const neighbours = new Map<number, Lamp[]>();
    for (const [key, lamp] of this.lamps) {
      for (let row = -1; row <= 1; row++)
        for (let col = -1; col <= 1; col++) {
          const cell = key + row * 64 + col;
          const group = neighbours.get(cell);
          if (group) group.push(lamp);
          else neighbours.set(cell, [lamp]);
        }
    }
    for (let i = 0; i < xyz.length; i += 3) {
      const group = neighbours.get(Math.floor(xyz[i] / 3) + 64 * Math.floor(xyz[i + 2] / 3));
      if (!group) continue;
      for (const lamp of group) {
        const x = lamp.x - xyz[i],
          y = lamp.y - xyz[i + 1],
          z = lamp.z - xyz[i + 2];
        const d = x * x + y * y + z * z;
        if (d >= 7.84) continue;
        const incidence =
          (x * normal[i] + y * normal[i + 1] + z * normal[i + 2]) / Math.sqrt(d + 0.04);
        if (incidence <= 0) continue;
        const exposure = (1 - d / 7.84) ** 2 * incidence;
        tint[i] += (0.023 + 0.54 * tint[i]) * exposure * lamp.tint.r;
        tint[i + 1] += (0.023 + 0.54 * tint[i + 1]) * exposure * lamp.tint.g;
        tint[i + 2] += (0.023 + 0.54 * tint[i + 2]) * exposure * lamp.tint.b;
      }
    }
    this.solid.submit(scene, false);
    this.glow.submit(scene, true);
    return this.lamps.values();
  }
}

export const gold = 0xf4af46,
  // Darker than any face, so a tablecloth never outshines whoever is standing beside it.
  cream = 0xd6c49f,
  brass = 0xaa632c,
  teak = 0x7b3b28,
  ink = 0x21263c,
  leaf = 0x247451,
  mint = 0x6fd889,
  coral = 0xe34744,
  pink = 0xff7199,
  sea = 0x25809d,
  pool = 0x65f7ec,
  moon = 0xfff4bb,
  steel = 0x55687b,
  slate = 0x344458,
  shade = 0x181b30;

export const sides = [-1, 1];
export const tau = Math.PI * 2;

// Standard stepped stage, 3.9 by 2.3. The inset base reads even at a high camera angle.
export function plinth(k: Kit, base: Paint, trim: Paint, top: Paint, height = 0.35) {
  k.bevel(base, 0, height * 0.43, 0, 3.98, height * 0.86, 2.38);
  k.box(trim, 0, height * 0.86, 0, 3.93, height * 0.2, 2.33);
  k.box(top, 0, height * 0.96, 0, 3.81, height * 0.08, 2.21);
}
export function plant(k: Kit, x: number, y: number, z: number, size = 1, flower = false) {
  k.drum(teak, x, y + 0.2 * size, z, 0.18 * size, 0.4 * size, 1.4, 8);
  k.drum(brass, x, y + 0.38 * size, z, 0.27 * size, 0.075 * size, 1, 8);
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8,
      u = Math.cos(a),
      v = Math.sin(a);
    k.gem(
      i % 2 ? leaf : mint,
      x + 0.16 * u * size,
      y + 0.57 * size,
      z + 0.16 * v * size,
      0.11 * size,
      0.31 * size,
      0.105 * size,
      false,
      -u * 0.78,
      v * 0.78,
    );
    if (flower)
      k.bud(
        i % 2 ? coral : gold,
        x + 0.19 * u * size,
        y + 0.77 * size,
        z + 0.19 * v * size,
        size * 0.09,
      );
  }
}
export function canopy(k: Kit, c: Paint, alt: Paint, h = 1.5) {
  for (const i of sides)
    for (const j of sides) k.box(teak, 1.72 * i, h * 0.5, 0.86 * j, 0.105, h, 0.105);
  for (let i = 0; i < 10; i++) {
    const paint = i % 2 ? c : alt,
      x = -1.8 + 0.4 * i;
    k.box(
      typeof paint === 'object' ? paint : finish(paint, 'canvas'),
      x,
      h,
      0,
      0.4,
      0.12,
      2.32,
      0.17,
    );
    k.orb(paint, x, h - 0.24, 1.12, 0.2, 0.18, 0.06);
  }
}
export function bulbs(
  k: Kit,
  x: number,
  z: number,
  w: number,
  h: number,
  paints: Paint[],
  depth = 0.4,
) {
  const n = Math.round(w * 3.2);
  let last: XYZ = [x - w / 2, h, z];
  for (let i = 1; i <= n; i++) {
    const a = i / n,
      next: XYZ = [x - w / 2 + w * a, h - depth * Math.sin(a * Math.PI), z];
    k.beam(ink, last, next, 0.016);
    k.bud(paints[i % paints.length], next[0], next[1] - 0.065, z, 0.079, true);
    last = next;
  }
}

export function palm(k: Kit, x = 0, z = 0, h = 1.6, planter = true) {
  if (planter) {
    k.drum(slate, x, 0.23, z, 0.92, 0.46, 1.15);
    k.ring(gold, x, 0.45, z, 0.98);
    k.drum(leaf, x, 0.465, z, 0.94, 0.04);
  }
  k.drum(teak, x, h / 2, z, 0.19, h, 0.6, 8);
  for (let j = 2; j <= 6; j++) k.drum(brass, x, (h * j) / 7, z, 0.19 - 0.01 * j, 0.05, 1, 8);
  // Drooping outer leaves and a second, upright crown. Folded surfaces
  // replace the old diamonds and stems without increasing the vertex count.
  for (let j = 0; j < 14; j++) {
    const angle = (j * tau) / 14 + 0.13 * Math.sin(j * 4.7);
    const inner = j % 2;
    k.petal(
      inner ? 0x89d681 : j % 4 ? 0x399860 : 0x22745f,
      x,
      h - 0.03,
      z,
      inner ? 0.41 : 0.55,
      inner ? 0.56 : 0.29,
      (inner ? 0.92 : 1.46) + 0.12 * Math.cos(j * 7),
      angle,
    );
  }
  for (let j = 0; j < 3; j++)
    k.bud(j % 2 ? gold : brass, x - 0.22 + j * 0.22, h - 0.12, z + 0.12, 0.17);
}

export function speaker(k: Kit, x: number, y: number, z: number, h = 1.7) {
  k.bevel(ink, x, y + h * 0.5, z, 0.8, h, 0.76);
  k.box(slate, x, y + h, z, 0.76, 0.055, 0.73);
  for (const f of [0.26, 0.73]) {
    k.drum(finish(shade, 'grille'), x, y + h * f, z + 0.382, 0.305, 0.055, 1, 12, Math.PI / 2);
    k.ring(steel, x, y + h * f, z + 0.404, 0.275, 0);
    k.orb(steel, x, y + h * f, z + 0.42, 0.13, 0.13, 0.065);
  }
}

export function market(k: Kit, c: Paint, light: Paint, produce: Paint = gold) {
  plinth(k, teak, brass, cream, 0.69);
  for (let i = 0; i < 4; i++) {
    const x = -1.44 + i * 0.96;
    k.box(teak, x, 0.76, 0.58, 0.85, 0.15, 0.97);
    for (let j = 0; j < 9; j++) {
      k.bud(
        [produce, coral, mint, gold][i],
        x + ((j % 3) - 1) * 0.245,
        0.85 + (j % 2) * 0.08,
        0.64 + (Math.floor(j / 3) - 1) * 0.23,
        0.14,
      );
    }
  }
  canopy(k, c, light, 1.53);
  for (let j = 0; j < 8; j++) k.bud(moon, -1.65 + j * 0.47, 1.18, 1.085, 0.062, true);
}

export function skiff(k: Kit, c: Paint, alt: Paint) {
  plinth(k, sea, 0x328ba2, finish(0x47bcc9, 'water'), 0.1);
  k.orb(c, 0, 0.33, 0, 2.01, 0.4, 0.85);
  k.orb(alt, 0, 0.41, 0, 1.95, 0.41, 0.83);
  k.orb(finish(teak, 'timber'), 0, 0.56, 0, 1.81, 0.32, 0.67);
  for (const x of [-1, -0.44, 0.12, 0.68]) {
    k.box(finish(0xd5ac77, 'timber'), x, 0.88, 0, 0.17, 0.07, 1.1);
    for (const side of sides) k.bud(brass, x, 0.915, 0.431 * side, 0.034);
  }
  for (let j = 0; j < 5; j++)
    k.box(pool, 1.35 - 0.73 * j, 0.161, (j % 2 ? 1 : -1) * 0.93, 0.36, 0.02, 0.043, 0, 0, 0, true);
}

export function smallSpire(k: Kit, x: number, y: number, z: number, body: Paint, r = 0.36) {
  k.drum(body, x, y + 0.15, z, r, 0.3, 1, 8);
  k.orb(body, x, y + 0.3, z, r, r, r);
  k.drum(gold, x, y + 0.4 + r, z, 0.08, 0.33, 0, 8);
  k.ring(gold, x, y + 0.22, z, r);
}

export function dais(k: Kit, farbe: Paint, trim: Paint) {
  plinth(k, shade, trim, ink, 0.32);
  for (const i of sides) speaker(k, 1.46 * i, 0.34, -0.07);
  k.bevel(farbe, 0, 0.55, 0.31, 2, 0.42, 1.31);
  k.box(finish(slate, 'steel'), 0, 0.79, 0.28, 1.92, 0.075, 1.23);
  for (const s of sides) {
    k.drum(slate, 0.54 * s, 0.84, 0.34, 0.34, 0.08);
    k.ring(trim, 0.54 * s, 0.89, 0.34, 0.28, Math.PI / 2, 0, true);
    k.drum(cream, 0.54 * s, 0.9, 0.34, 0.075, 0.02);
    k.box(trim, 0.61 * s, 0.55, 1.01, 0.66, 0.055, 0.04, 0, 0, 0, true);
  }
  for (let j = 0; j < 5; j++)
    k.box(j % 2 ? farbe : pool, 0, 0.85, 0.08 + j * 0.13, 0.17, 0.026, 0.06, 0, 0, 0, true);
}

export function garland(
  k: Kit,
  x: number,
  y: number,
  z: number,
  width: number,
  bright: Paint = gold,
) {
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    k.bud(
      [bright, coral, gold, bright, cream][i % 5],
      x + width * (t - 0.5),
      y - 0.28 * Math.sin(t * Math.PI),
      z,
      0.122,
    );
  }
}

export function table(k: Kit, x: number, z: number, c: Paint) {
  k.drum(teak, x, 0.34, z, 0.12, 0.65);
  k.drum(c, x, 0.68, z, 0.71, 0.11, 1, 16);
  k.drum(finish(cream, 'marble'), x, 0.75, z, 0.66, 0.03, 1, 16);
  for (const i of sides) {
    k.drum(gold, x + 0.35 * i, 0.785, z, 0.185, 0.034);
    k.drum(cream, x + 0.35 * i, 0.806, z, 0.151, 0.02);
    k.drum(slate, x + 0.22 * i, 0.85, z + 0.31 * i, 0.07, 0.2, 0.8);
  }
  plant(k, x, 0.76, z, 0.41, true);
}
