// Millimetres in local camera space. Bake the fasteners, grips and
// bevels once, then move only the bolt, magazine and support hand.
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  RepeatWrapping,
  LinearMipmapLinearFilter,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Gun } from './model';

const graphite = 0x353b42,
  black = 0x1a1e26,
  rail = 0x4d555d,
  bright = 0x89919b,
  pit = 0x10111a;
const brass = 0xc18a46,
  wood = 0x884126,
  glove = 0x493b34,
  pad = 0x2b282b;

// Fine surface pitting interspersed with longer diagonal scuffs. A single
// monochrome texture modulates the local pigment on every view model.
function patina() {
  const data = new Uint8Array(128 * 128 * 4);
  let state = 8792;
  function noise() {
    state = (Math.imul(1664525, state) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  }
  for (let i = 0; i < data.length; i += 4) {
    data.fill(116 + noise() * 106, i, i + 3);
    data[i + 3] = 255;
  }
  for (let i = 0; i < 98; i++) {
    const start = Math.floor(noise() * 128),
      y = Math.floor(noise() * 128);
    const step = noise() - 0.5,
      span = 2 + noise() * 24;
    const ink = noise() > 0.35 ? 245 : 56;
    for (let x = 0; x < span; x++) {
      const j = 4 * (((start + x) % 128) + 128 * ((y + Math.floor(step * x) + 128) % 128));
      data.fill(ink, j, j + 3);
    }
  }
  const map = new DataTexture(data, 128, 128);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function finishes() {
  const map = patina();
  return {
    steel: new MeshPhongMaterial({ map, vertexColors: true, shininess: 38, specular: 0x46454b }),
    cloth: new MeshPhongMaterial({ map, vertexColors: true, shininess: 9, specular: 0x15151b }),
    sight: new MeshBasicMaterial({ color: 0xffb654, toneMapped: false }),
    forged: new MeshBasicMaterial({ color: 0x66ffdc, toneMapped: false }),
  };
}

class Casting {
  private pieces: BufferGeometry[] = [];
  private add(shape: BufferGeometry, color: number, x: number, y: number, z: number) {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    const n = geo.getAttribute('normal');
    const paint = new Color(color);
    const rgb = new Float32Array(n.count * 3);
    // Expose a silver line along worn corners of the oxide coating.
    for (let i = 0; i < n.count; i++) {
      const edge = Math.max(
        0,
        1 - Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))),
      );
      const wear = color === pit ? 0 : edge * 0.087;
      rgb[3 * i] = paint.r + wear;
      rgb[3 * i + 1] = paint.g + wear;
      rgb[3 * i + 2] = paint.b + wear;
    }
    geo.setAttribute('color', new Float32BufferAttribute(rgb, 3));
    this.pieces.push(geo.translate(x, y, z));
  }
  box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 1,
    tilt = 0,
    roll = 0,
  ) {
    const shape = new RoundedBoxGeometry(w, h, d, r > 0 ? 1 : 0, r);
    shape.rotateX(tilt).rotateZ(roll);
    this.add(shape, color, x, y, z);
  }
  tube(color: number, x: number, y: number, z: number, r: number, d: number) {
    this.add(new CylinderGeometry(r, r, d, 16).rotateX(Math.PI / 2), color, x, y, z);
  }
  ring(color: number, x: number, y: number, z: number, r: number, t: number) {
    this.add(new TorusGeometry(r, t, 8, 36), color, x, y, z);
  }
  between(color: number, a: Vector3, b: Vector3, ra: number, rb: number) {
    const shape = new CylinderGeometry(rb, ra, a.distanceTo(b), 14);
    shape.applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()),
    );
    this.add(shape, color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }
  oval(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.add(new SphereGeometry(0.5, 12, 8).scale(w, h, d), color, x, y, z);
  }
  build(material: Material, parent: Group) {
    const mesh = new Mesh(mergeGeometries(this.pieces), material);
    parent.add(mesh);
    return mesh;
  }
}

function sleeve(cloth: Casting, elbow: Vector3, wrist: Vector3) {
  const at = (t: number) => elbow.clone().lerp(wrist, t);
  cloth.between(0x515044, elbow, at(0.9), 65, 45);
  for (const t of [0.29, 0.45, 0.53, 0.61]) {
    cloth.between(0x3d403a, at(t), at(t + 0.055), 61 - 13 * t, 57 - 13 * t);
  }
  cloth.between(0x292729, at(0.74), at(1.04), 49, 38);
  cloth.between(0x695748, at(0.78), at(0.89), 49, 49);
  cloth.between(0x211f20, at(0.88), at(0.92), 50, 49);
}

// Fingers wrap from underneath. Thumb, seams and wrist belong to a common
// support transform which follows the magazine or the pump during use.
function support(cloth: Casting, pistol: boolean) {
  const z = pistol ? -28 : -224;
  const y = pistol ? -91 : -38;
  const x = pistol ? -25 : -38;
  sleeve(cloth, new Vector3(-390, -246, 206), new Vector3(x - 46, y - 44, z + 58));
  cloth.oval(glove, x - 13, y - 14, z + 16, 101, 88, 127);
  cloth.box(pad, x - 38, y - 9, z + 13, 39, 66, 92, 13, 0.12, 0.29);
  for (let i = 0; i < 4; i++) {
    cloth.box(0x645345, x - 55, y - 12, z - 20 + 20 * i, 12, 39, 14, 4, 0.12, 0.25);
    cloth.box(glove, x + 28, y - 21, z - 32 + 21 * i, 88, 28, 22, 8, 0.07, 0.13);
    cloth.box(pad, x + 62, y - 4, z - 32 + 21 * i, 26, 46, 21, 8, 0.1, -0.11);
  }
  cloth.box(glove, x - 8, y + 18, z - 11, 39, 43, 100, 15, 0.48, 0.11);
  cloth.box(0x665648, x - 6, y + 31, z - 37, 35, 35, 53, 11, 0.43, 0.3);
  cloth.box(pad, x - 5, y + 37, z - 54, 31, 29, 31, 8, 0.43);
}
function trigger(cloth: Casting, pistol: boolean) {
  const z = pistol ? 21 : 47;
  sleeve(cloth, new Vector3(197, -217, 307), new Vector3(45, -109, z + 52));
  cloth.oval(glove, 32, -78, z + 12, 86, 117, 101);
  cloth.box(pad, 37, -97, z + 26, 76, 65, 73, 18, -0.28);
  for (let i = 0; i < 3; i++) {
    cloth.box(glove, 1, -69 - 21 * i, z - 31 + 4 * i, 79, 24, 32, 8, 0.1, -0.06);
    cloth.box(pad, -23, -67 - 21 * i, z - 10 + 4 * i, 26, 22, 48, 8, -0.16);
  }
  cloth.box(glove, 19, -47, z - 41, 23, 24, 72, 8, -0.05);
  cloth.box(pad, -21, -44, z + 11, 30, 32, 81, 11, 0.41);
}

function receiver(body: Casting, slide: Casting, sight: Casting, shotgun: boolean) {
  body.box(black, 0, -74, 46, 49, 116, 54, 9, -0.2);
  body.box(graphite, 0, -21, -17, 74, 66, 224, 6);
  body.box(rail, 0, 12, -12, 80, 63, 246, 9);
  body.box(black, 0, 38, -10, 62, 19, 244, 4);
  body.box(graphite, 0, 7, 183, 66, 65, 168, 8);
  body.box(black, 0, 29, 165, 72, 38, 112, 13);
  for (let i = 0; i < 5; i++) body.box(rail, 0, 38, 123 + 17 * i, 71, 21, 8, 3);
  // Serrated charging handle and ejection port.
  body.box(pit, -39, 17, -23, 6, 29, 122, 3);
  slide.box(bright, -43, 16, -42, 7, 21, 78, 2);
  slide.box(black, -52, 14, 2, 26, 14, 29, 3);
  for (let i = 0; i < 5; i++) slide.box(rail, -65, 14, -8 + 5 * i, 2, 13, 2, 0.4);
  body.box(black, 0, -7, 11, 83, 8, 184, 2);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -98 + i * 61;
      body.box(black, 40 * s, -20, z, 6, 12, 12, 2);
      body.box(bright, 44 * s, -20, z, 3, 8, 8, 2);
      body.box(pit, 46 * s, -20, z, 1, 2, 7, 0, 0.32);
    }
    body.box(black, 34 * s, 41, -25, 5, 8, 161);
    body.box(brass, 36 * s, 41, -25, 3, 3, 122);
    // Rear notch, wings and luminous alignment points.
    body.box(black, 16 * s, 73, 64, 13, 31, 21, 3, 0, s * 0.13);
    sight.box(brass, 16 * s, 83, 75, 6, 4, 2, 1);
    body.box(rail, 15 * s, 74, -329, 7, 31, 10, 2, 0, -s * 0.15);
  }
  body.box(black, 0, 57, 63, 54, 17, 43, 3);
  body.box(rail, 0, 65, 69, 46, 8, 27, 2);
  body.box(black, 0, 52, -329, 43, 22, 22, 4);
  body.box(black, 0, 72, -329, 6, 27, 9, 1);
  sight.box(brass, 0, 83, -323, 5, 7, 3, 0.5);
  // Silhouette of the Picatinny rail remains open between the sights.
  for (let i = 0; i < 17; i++)
    body.box(i % 2 ? graphite : rail, 0, 49, 28 - i * 19, 50, 9, 12, 1.8);
  if (shotgun) {
    body.tube(black, 0, 16, -302, 27, 403);
    body.tube(graphite, 0, -23, -289, 21, 348);
    body.tube(rail, 0, 16, -484, 31, 41);
    body.box(wood, 0, -13, -191, 69, 67, 157, 12);
    for (let i = 0; i < 5; i++) {
      const z = -71 + 31 * i;
      body.tube(brass, -55, 2, z + 9, 15, 10);
      body.tube(0x9d3427, -55, 2, z - 5, 13, 22);
    }
  } else {
    body.tube(black, 0, 4, -283, 17, 341);
    body.tube(graphite, 0, 4, -431, 22, 71);
    body.tube(rail, 0, 4, -390, 21, 13);
    body.box(graphite, 0, 2, -234, 77, 87, 222, 11);
    body.box(black, 0, -43, -226, 69, 25, 181, 8);
    for (let i = 0; i < 8; i++) {
      for (const s of [-1, 1]) {
        body.box(pit, 38 * s, 17, -141 - i * 25, 5, 13, 18, 2);
        body.box(rail, 39 * s, -6, -141 - i * 25, 6, 19, 11, 2);
      }
    }
    for (let i = 0; i < 3; i++) body.tube(pit, 0, 4, -411 - i * 16, 23, 8);
  }
}

function sidearm(body: Casting, slide: Casting, sight: Casting) {
  body.box(black, 0, -72, 17, 46, 121, 54, 6, -0.21);
  body.box(rail, 0, -18, -36, 49, 40, 185, 6);
  slide.box(graphite, 0, 14, -48, 55, 53, 217, 8);
  slide.tube(black, 0, 11, -158, 16, 16);
  slide.box(black, 0, 39, 38, 51, 11, 20, 2);
  slide.box(black, 0, 46, -131, 6, 15, 7, 1);
  sight.box(brass, 0, 51, -126, 5, 6, 4, 1);
  for (const s of [-1, 1]) {
    slide.box(rail, 15 * s, 48, 43, 13, 14, 12, 2);
    sight.box(brass, 15 * s, 51, 50, 6, 5, 3, 0.4);
    for (let i = 0; i < 6; i++) slide.box(rail, s * 27, 14, 43 - 10 * i, 4, 33, 5, 1, -0.19);
  }
}

export function model(gun: Gun, m: ReturnType<typeof finishes>) {
  const root = new Group(),
    pistol = gun === 'pistol',
    shotgun = gun === 'shotgun';
  const body = new Casting(),
    slide = new Casting(),
    sight = new Casting();
  const mag = new Casting(),
    hands = new Casting(),
    front = new Casting(),
    inlay = new Casting();
  if (pistol) sidearm(body, slide, sight);
  else receiver(body, slide, sight, shotgun);
  const barrel = pistol ? -166 : shotgun ? -505 : -466;
  if (!pistol) {
    for (const s of [-1, 1]) {
      inlay.box(brass, s * 40, 27, -218, 4, 5, 157);
      inlay.box(brass, s * 31, 47, 23, 4, 4, 153);
      inlay.box(brass, s * 17, 64, 84, 7, 2, 3);
    }
    for (let i = 0; i < 3; i++)
      inlay.ring(brass, 0, shotgun ? 16 : 4, barrel + 23 + 11 * i, shotgun ? 32 : 23, 2);
  }
  const mz = pistol ? 18 : -80;
  mag.box(black, 0, -110, mz, 50, 147, 67, 7, 0.087);
  for (let i = 0; i < 4; i++) mag.box(rail, 0, -101, mz - 20 + i * 14, 54, 99, 7, 1, 0.087);
  mag.box(graphite, 0, -182, mz - 6, 58, 18, 72, 4);
  support(front, pistol);
  trigger(hands, pistol);
  body.build(m.steel, root);
  sight.build(m.sight, root);
  hands.build(m.cloth, root);
  return {
    root,
    barrel,
    bolt: slide.build(m.steel, root),
    hand: front.build(m.cloth, root),
    magazine: mag.build(m.steel, root),
    forged: pistol ? null : inlay.build(m.forged, root),
  };
}
