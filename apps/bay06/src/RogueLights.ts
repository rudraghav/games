import * as T from 'three';
import { sedanLens, turnedReflector } from './YarisLights';
import { fitRogueTail } from './RogueTail';
import type { Car } from './model';

// Decoded CCSA Rogue v3. The left and right headlamps each occupy a
// separate island, while the rear lamps have separate hatch and wing panes.
type Stamp = [vertices: number, triangles: number, indexHash: number, positionHash: number];
const channels: Record<string, Stamp> = {
  headlight_cover: [7026, 13646, 2272788059, 2754085476],
  headlight_reflector: [10248, 19152, 4018136435, 3569920388],
  taillight_rear: [4800, 9098, 650863480, 740236307],
  trim_taillight_housings: [2484, 4548, 2765199330, 3670933354],
  taillight_reflectors: [1355, 2291, 1662500424, 1125385563],
};
function original(body: T.Group, name: string) {
  const m = body.getObjectByName(name);
  if (!(m instanceof T.Mesh) || !m.visible) return;
  for (let node: T.Object3D | null = m; node && node !== body; node = node.parent) {
    if (
      node.position.lengthSq() ||
      Math.abs(node.quaternion.w) !== 1 ||
      node.scale.x !== 1 ||
      node.scale.y !== 1 ||
      node.scale.z !== 1
    )
      return;
  }
  const [points, faces, hash, shape] = channels[name];
  const g = m.geometry as T.BufferGeometry;
  const ix = g.index;
  if (!ix || ix.count !== 3 * faces || g.attributes.position?.count !== points) return;
  let code = 0x811c9dc5;
  for (const i of ix.array) code = Math.imul(code ^ i, 16777619);
  if (code >>> 0 !== hash) return;
  // Reject re-positioned surfaces even when triangle order is unchanged.
  // The stock lamps use baked body coordinates, to a tenth of a millimetre.
  const p = g.attributes.position;
  code = 0x811c9dc5;
  for (let i = 0; i < p.count; i++)
    for (let k = 0; k < 3; k++)
      code = Math.imul(code ^ Math.round(p.getComponent(i, k) * 10000), 16777619);
  if (code >>> 0 === shape) return m;
}

function put(group: T.Group, name: string, g: T.BufferGeometry, mat: T.Material) {
  const m = new T.Mesh(g, mat);
  m.name = name;
  m.userData.tab = 'Lights';
  group.add(m);
  return m;
}
function liner(color: string, metalness = 0.45, roughness = 0.32) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
}
function emitter(color: T.ColorRepresentation, glow: number) {
  return new T.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: glow,
    metalness: 0.25,
    roughness: 0.15,
    clearcoat: 1,
    side: T.DoubleSide,
  });
}

type Pole = [number, number, number];
function pipe(
  group: T.Group,
  name: string,
  points: Pole[],
  sign: number,
  radius: number,
  mat: T.Material,
) {
  const path = new T.CatmullRomCurve3(
    points.map(([x, y, z]) => new T.Vector3(x * 0.001, y * 0.001, sign * z * 0.001)),
  );
  put(group, name, new T.TubeGeometry(path, points.length * 4, radius * 0.001, 8, false), mat);
}

function headlights(body: T.Group, c: Car) {
  const cover = original(body, 'headlight_cover'),
    back = original(body, 'headlight_reflector');
  if (!cover || !back) return;
  const { glass, tint } = sedanLens(cover, c);
  cover.material = glass;
  back.material = liner('#242931', 0.62, 0.32);
  back.userData.tab = cover.userData.tab = 'Lights';
  const group = new T.Group();
  group.name = 'Rogue headlights';
  body.add(group);
  const reflector = liner('#d5dfe8', 0.91, 0.18);
  reflector.vertexColors = true;
  const shroud = liner('#10151c', 0.46, 0.34);
  const bright = emitter(tint, c.lamps ? 2.92 : 0.064);
  const guide = emitter(tint, c.lamps ? 1.57 : 0.21);
  const indicator = emitter('#ed8b29', c.lamps ? 0.57 : 0.088);
  const rim = liner('#939eaf', 0.76, 0.21);
  // Each turned section follows the two local gradients of the original
  // sloping lens. The deeper outboard bowl clears the lower moulding crease.
  for (const side of [-1, 1]) {
    function cup(
      mount: Parameters<typeof turnedReflector>[0],
      radius: number,
      kind: 'high' | 'low' | 'turn',
    ) {
      function lathe(name: string, mat: T.Material, rows: Parameters<typeof turnedReflector>[2]) {
        put(group, name, turnedReflector(mount, side, rows), mat);
      }
      const r = radius,
        d = r * 0.78;
      lathe('Reflector cup', shroud, [
        [r, d, 1],
        [r, 1, 1],
        [r - 2, 0, 1],
        [r - 5, 0, 1],
        [r - 6, 5, 1],
        [r - 6, d - 2, 1],
        [0, d - 2, 1],
      ]);
      lathe('Silver facets', reflector, [
        [r - 1, 1, 0.43],
        [r - 3, -1.5, 1],
        [r - 5, 0, 0.89],
        [r - 7, 5, 0.55],
        [r * 0.63, d * 0.46, 1],
        [r * 0.39, d * 0.66, 0.48],
        [r * 0.24, d * 0.73, 0.91],
        [0, d * 0.77, 0.4],
      ]);
      if (kind === 'low') {
        lathe('Projector mask', shroud, [
          [36, 21, 1],
          [36, 3, 1],
          [34, 1, 1],
          [26, 1, 1],
          [25, 12, 1],
        ]);
        lathe('Projector ring', reflector, [
          [34, 3, 0.52],
          [33, -1, 1],
          [29, -2, 1],
          [26, 1, 0.48],
          [25, 7, 0.87],
        ]);
        lathe('Rogue dipped beam', bright, [
          [0, -11, 1],
          [9, -9, 1],
          [17, -6, 1],
          [23, -1, 1],
          [26, 4, 1],
        ]);
      } else if (kind === 'turn') {
        lathe('Amber repeater', indicator, [
          [0, -2, 1],
          [10, -1, 1],
          [16, 1, 1],
          [18, 5, 1],
        ]);
      } else {
        lathe('Main beam', bright, [
          [0, 4, 1],
          [7, 5, 1],
          [11, 8, 1],
          [12, 18, 1],
        ]);
      }
    }
    cup([-2167, 812, 487, 0.547, 0.485], 45, 'high');
    cup([-2036, 839, 637, 0.349, 0.774], 54, 'low');
    cup([-1966, 863, 746, 0.662, 0.855], 27, 'turn');
    // Nested return and light pipe come forward beneath the swept visor.
    const line: Pole[] = [
      [-2195, 775, 411],
      [-2195, 798, 425],
      [-2165, 835, 453],
      [-2130, 864, 486],
      [-2090, 873, 550],
      [-2036, 880, 625],
      [-1984, 891, 688],
      [-1932, 901, 740],
      [-1894, 905, 777],
    ];
    pipe(group, 'Visor moulding', line, side, 7.5, rim);
    pipe(
      group,
      'Daytime light guide',
      line.map(([x, y, z]) => [x - 10, y + 2, z]),
      side,
      4.1,
      guide,
    );
  }
}

// Use distance around the body (not just lateral position) so that the
// prismatic ribs continue out around the quarter rather than collapsing
// at the lateral tangent. Dimensions below are in millimetres.
function prismPixels(w: number, h: number) {
  const pixels = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const s = 420 + (i * 680) / w,
        y = 1100 + j;
      const top = 1224 + 0.243 * (Math.min(s, 831) - 455) - Math.max(0, s - 873) * 0.714;
      const base = 1175 - 0.068 * (s - 520) + Math.max(0, 527 - s) * 0.83;
      const prism = (i % 9 < 2 ? 1.24 : 0.81) * (j % 7 < 2 ? 0.73 : 1);
      const gap = top - y;
      const red = (gap > 0 && gap < 19) || Math.abs(y - base) < 8;
      const reverse = s > 518 && s < 678 && y > base + 13 && y < base + 39;
      const amber = s > 736 && s < 898 && y > base + 17 && y < base + 38;
      const rgb = reverse
        ? [212, 225, 237]
        : amber
          ? [238, 117, 23]
          : red
            ? [255, 44, 27]
            : [135, 5, 9];
      const rib = y > base + 49 && y < top - 27 ? 0.78 + 0.22 * Math.sin((i - j * 0.21) * 0.49) : 1;
      const k = (j * w + i) * 4;
      for (let c = 0; c < 3; c++) pixels[k + c] = Math.min(255, rgb[c] * prism * rib);
      pixels[k + 3] = 255;
    }
  return pixels;
}

// Reuse the bitmap across colour changes. Each build still owns its GPU texture.
const patterns = new WeakMap<T.BufferGeometry, ReturnType<typeof prismPixels>>();
function prisms(source: T.BufferGeometry) {
  const w = 640,
    h = 228;
  let pixels = patterns.get(source);
  if (!pixels) {
    pixels = prismPixels(w, h);
    patterns.set(source, pixels);
  }
  const texture = new T.DataTexture(pixels, w, h);
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function taillights(body: T.Group, c: Car) {
  const pane = original(body, 'taillight_rear'),
    tub = original(body, 'trim_taillight_housings');
  if (!pane || !tub) return;
  const smoke = c.lensTint === 'Smoke';
  const group = new T.Group();
  group.name = 'Rogue taillights';
  body.add(group);
  const back = liner('#310e10', 0.43, 0.29);
  tub.material = back;
  pane.userData.tab = tub.userData.tab = 'Lights';
  const glass = new T.MeshPhysicalMaterial({
    color: smoke ? '#1b2027' : '#f8d1ce',
    transparent: true,
    opacity: smoke ? 0.45 : 0.18,
    depthWrite: false,
    metalness: 0.08,
    roughness: 0.094,
    clearcoat: 1,
    ior: 1.5,
    side: T.DoubleSide,
  });
  glass.forceSinglePass = true;
  pane.material = glass;
  const map = prisms(pane.geometry);
  const lens = new T.MeshPhysicalMaterial({
    map,
    emissiveMap: map,
    emissive: c.lamps ? '#ff685c' : '#fff1ec',
    emissiveIntensity: c.lamps ? (smoke ? 0.84 : 1.58) : 0.089,
    metalness: 0.25,
    roughness: 0.26,
    clearcoat: 0.85,
    clearcoatRoughness: 0.11,
    side: T.DoubleSide,
  });
  // Leave the source glass intact. Recess a private, textured pressing
  // along the wraparound normal and retain all four real panel boundaries.
  const g = pane.geometry.clone();
  g.userData = { ...g.userData, shared: false };
  const p = g.attributes.position;
  const uv = new T.BufferAttribute(new Float32Array(2 * p.count), 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const s = Math.abs(z) + 0.55 * (2.2 - x);
    uv.setXY(i, (s - 0.42) / 0.68, (y - 1.1) / 0.228);
    const turn = T.MathUtils.smoothstep(s, 0.714, 1.04) * 1.39;
    p.setXYZ(i, x - 0.006 * Math.cos(turn), y, z - Math.sign(z) * 0.006 * Math.sin(turn));
  }
  g.setAttribute('uv', uv);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  put(group, 'Faceted brake reflectors', g, lens);
  const lower = original(body, 'taillight_reflectors');
  if (lower) {
    lower.material = emitter(smoke ? '#56151b' : '#bc111b', 0.055);
    lower.userData.tab = 'Lights';
  }
}

export function dressRogueLights(body: T.Group, c: Car) {
  if (c.model !== 'nisrogue20') return;
  if (c.headlightStyle === 'Stock' && !body.getObjectByName('Rogue headlights'))
    headlights(body, c);
  if (c.tailStyle === 'Stock' && !body.getObjectByName('Rogue taillights')) taillights(body, c);
}

export function replaceRogueTail(body: T.Group, c: Car) {
  if (c.model !== 'nisrogue20' || c.tailStyle === 'Stock') return false;
  const pane = original(body, 'taillight_rear'),
    tub = original(body, 'trim_taillight_housings');
  if (!pane || !tub) return false;
  // Retain each pane as the flush carrier behind the new equipment, including
  // the gap between the moving hatch and the separate quarter return.
  pane.material = liner('#2b090e', 0.4, 0.24);
  tub.material = liner('#19070a', 0.31, 0.35);
  // Keep the source picker role assigned during vehicle preparation.
  tub.userData.tab = pane.userData.tab;
  fitRogueTail(body, c);
  return true;
}
