import { CanvasTexture, Color, Mesh, MeshBasicMaterial, type Scene } from 'three';
import { asianScenes } from './scenery-asia';
import { europeScenes } from './scenery-europe';
import { buildFloor } from './scenery-floor';
import {
  Kit,
  brass,
  bulbs,
  cream,
  gold,
  ink,
  moon,
  palm,
  shade,
  sides,
  slate,
  steel,
  teak,
} from './scenery-kit';
import { nightScenes } from './scenery-night';
import { worldScenes } from './scenery-world';
import type { Arena } from './types';

const districts = { ...asianScenes, ...europeScenes, ...worldScenes, ...nightScenes };
const coastal = new Set([
  'bangkok',
  'bali',
  'moon',
  'venice',
  'miami',
  'rio',
  'santorini',
  'sydney',
  'reykjavik',
]);
const oldTown = new Set([
  'rome',
  'cairo',
  'jaipur',
  'mexico',
  'paris',
  'wedding',
  'kyoto',
  'charminar',
]);
const urban = new Set([
  'tokyo',
  'seoul',
  'manhattan',
  'dubai',
  'london',
  'depot',
  'vegas',
  'filmcity',
  'singapore',
  'berlin',
]);

// The sun is at (-6,12,5). Flatten its front faces into one small mask,
// then stamp the silhouette onto the painted ground once during setup.
// An opaque mask gives overlapped triangles exactly the same shadow density.
function castLight(scene: Scene, map: Arena) {
  const floor = scene.children.find(
    (o) => o instanceof Mesh && o.position.y === 0 && o.material.map instanceof CanvasTexture,
  );
  const props = scene.getObjectByName('Scenery');
  if (!(floor instanceof Mesh) || !(props instanceof Mesh)) return;
  const texture: CanvasTexture = floor.material.map;
  const image = texture.image as HTMLCanvasElement;
  const c = image.getContext('2d')!;
  const mask = document.createElement('canvas');
  mask.width = 640;
  mask.height = 480;
  const pen = mask.getContext('2d')!;
  pen.scale(16, 16);
  pen.fillStyle = '#05091a';
  const p = props.geometry.attributes.position;
  const indices = props.geometry.index.array;
  const x = new Float32Array(p.count),
    z = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    x[i] = p.getX(i) + p.getY(i) * 0.5;
    z[i] = p.getZ(i) - p.getY(i) * (5 / 12);
  }
  pen.beginPath();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      d = indices[i + 2];
    if ((x[b] - x[a]) * (z[d] - z[a]) >= (x[d] - x[a]) * (z[b] - z[a])) continue;
    if (Math.max(z[a], z[b], z[d]) < 0) continue;
    pen.moveTo(x[a], z[a]);
    pen.lineTo(x[b], z[b]);
    pen.lineTo(x[d], z[d]);
    pen.closePath();
  }
  pen.fill();
  c.save();
  c.setTransform(image.width / 40, 0, 0, image.height / 30, 0, 0);
  c.globalAlpha = 0.32;
  c.drawImage(mask, 0, 0, 40, 30);
  c.globalAlpha = 0.12;
  c.drawImage(mask, 0.09, -0.07, 40, 30);
  mask.width = mask.height = 0;
  const pool = (x: number, z: number, r: number, color: string, alpha: number) => {
    const glow = c.createRadialGradient(x, z, 0, x, z, r);
    glow.addColorStop(0, color);
    glow.addColorStop(1, color + '00');
    c.globalAlpha = alpha;
    c.fillStyle = glow;
    c.fillRect(x - r, z - r, 2 * r, 2 * r);
  };
  for (const b of map.blocks) {
    if (b.prop !== 0) continue;
    const edge = b.y + b.h * 0.5;
    pool(b.x, edge, Math.min(4.6, b.w * 0.84), map.accent, 0.13);
  }
  for (const [p, tint] of [
    [map.press, '#ffa452'],
    [map.shop, '#69dac8'],
  ] as const) {
    pool(p.x, p.y, 3.15, tint, 0.19);
    pool(p.x, p.y, 1.41, '#080813', 0.64);
  }
  c.restore();
  texture.needsUpdate = true;
}

/** Low kerbs, broken at the actual entrances. Front edge stays low so the
 * operator remains visible even while hugging the southern boundary. */
function perimeter(k: Kit, map: Arena) {
  const water = coastal.has(map.id);
  const rail = water ? teak : oldTown.has(map.id) ? 0x744946 : slate;
  for (let j = 0; j < 4; j++) {
    const length = j % 2 === 0 ? 40 : 30;
    const edge = j % 2 === 0 ? 30 : 40;
    const wall = j > 1 ? edge : 0;
    const opening = map.portals.find((p) => Math.abs((j % 2 === 0 ? p.y : p.x) - wall) < 1.45);
    const gate = opening && (j % 2 === 0 ? opening.x : opening.y);
    const z = j > 1 ? edge + 0.255 : -0.255;
    for (let i = 0; i < length; i++) {
      const t = i + 0.5;
      if (gate !== undefined && Math.abs(gate - t) < 1.21) continue;
      if (j % 2 === 0) k.place(t, z);
      else k.place(z, t, 4, 2.4, 1, Math.PI / 2);
      k.box(ink, 0, -0.05, 0, 1, 0.341, 0.47);
      k.box(rail, 0, 0.149, 0, 0.974, 0.088, 0.43);
      if (i % 4 === 0 || (gate !== undefined && Math.abs(gate - t) < 2.28)) {
        k.box(rail, 0, 0.276, 0, 0.37, 0.53, 0.39);
        k.box(i % 8 === 0 ? map.accent : cream, 0, 0.586, 0, 0.315, 0.093, 0.342, 0, 0, 0, true);
      } else if (i % 2 === 1) k.box(map.trim, 0, 0.201, 0, 0.897, 0.02, 0.131);
    }
  }
}

function skyline(k: Kit, map: Arena) {
  const { id, trim, accent } = map;
  if (id === 'antarctica') {
    for (let i = 0; i < 16; i++) {
      k.place(i * 2.74, -3.33 - (i % 3));
      const h = 1.354 + Math.sin(i * 7.83) ** 2 * 3;
      k.gem(steel, 0, 0, 0, 3.5, h, 2.5);
      k.gem(0xaccfe1, 0, h * 0.56, 0, 1.62, h * 0.47, 1.157);
    }
    return;
  }
  if (coastal.has(id)) {
    for (let i = 0; i < 12; i++) {
      const x = 1.24 + 3.35 * i,
        z = -2.17 - (i % 2);
      k.place(x, z, 3.76, 1.57, 0.684, i % 2 ? 0.23 : -0.19);
      if (['moon', 'bali', 'rio', 'miami', 'bangkok'].includes(id))
        palm(k, 0, 0, 3.3 - (i % 3) * 0.53, false);
      else if (id === 'reykjavik') districts[id][2](k);
      else districts[id][1](k);
    }
    return;
  }
  for (let i = 0; i < 10; i++) {
    const h = 1.9 + Math.pow(Math.sin(i * 11.2), 2) * 1.96,
      x = 2 + i * 4;
    k.place(x, -2.29);
    k.box(i % 2 ? ink : shade, 0, h * 0.5, 0, 3.99, h, 3.52);
    k.box(i % 3 === 0 ? trim : slate, 0, h, 0, 4.03, 0.104, 3.69);
    k.box(i % 2 ? steel : slate, 0.457, h + 0.226, -0.49, 1.334, 0.36, 1.628);
    for (let j = 0; j < 4; j++) {
      const on = (j * 3 + i) % 5 === 0;
      k.box(
        on ? accent : shade,
        0.883 * (j - 1.5),
        h * 0.621,
        1.789,
        0.588,
        0.721,
        0.073,
        0,
        0,
        0,
        on,
      );
    }
    if (urban.has(id)) {
      k.box(steel, 0, 0.712, 1.909, 3.864, 0.14, 0.36);
      k.box(i % 2 ? accent : trim, 0, 0.913, 1.921, 3.736, 0.198, 0.41, 0, 0, 0, i % 3 === 1);
    } else {
      bulbs(k, 0, 1.909, 3.9, 1.32, [moon, brass, gold], 0.343);
      for (const a of sides) k.drum(brass, 1.857 * a, h + 0.34, 1.62, 0.237, 0.753, 0.38, 6);
    }
  }
  if (id === 'paris') {
    k.place(20, -5.7, 8, 5.6, 1.78);
    districts[id][0](k);
    k.drum(brass, 0, 3.67, 0, 0.509, 2.483, 0.201, 4, 0, Math.PI * 0.25);
    k.drum(gold, 0, 4.994, 0, 0.359, 0.141, 1, 4, 0, Math.PI * 0.25);
    k.drum(brass, 0, 5.319, 0, 0.209, 0.691, 0, 4);
  }
}

export function buildScenery(scene: Scene, map: Arena): (timeSeconds: number) => void {
  const props = districts[map.id];
  if (!props) throw new Error('Missing scenery for ' + map.id);
  buildFloor(scene, map);
  const k = new Kit(oldTown.has(map.id) ? 0.63 : urban.has(map.id) ? 0.59 : 0.68);
  for (const { x, y, w, h, prop } of map.blocks) {
    // Landmarks face the player from the south except trains. A long market
    // stall, bus or boat can run either way. Never rotate the graphic footprint
    // independently of the collision rectangle.
    const vertical = (prop === 1 || (map.id === 'depot' && prop === 0)) && h > w;
    const rise = prop === 0 ? 1.065 : prop === 1 ? 0.87 : 0.823;
    k.place(
      x,
      y,
      vertical ? h : w,
      vertical ? w : h,
      rise,
      vertical ? (x > 20 ? Math.PI / 2 : -Math.PI / 2) : 0,
    );
    props[prop](k);
  }
  perimeter(k, map);
  skyline(k, map);
  k.flush(scene);
  castLight(scene, map);
  const lights = scene.getObjectByName('Scenery lights');
  const m =
    lights instanceof Mesh && lights.material instanceof MeshBasicMaterial ? lights.material : null;
  const flicker = urban.has(map.id) || map.id === 'moon';
  const cold = new Color(0xe7eaff),
    warm = new Color(0xfff6ed);
  return (timeSeconds) => {
    if (!m) return;
    const t = 0.5 + 0.5 * Math.sin(timeSeconds * (flicker ? 2.8 : 0.89));
    m.color.copy(flicker ? cold : warm).multiplyScalar(0.84 + t * 0.16);
  };
}
