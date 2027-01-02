import { CanvasTexture, Color, Mesh, MeshBasicMaterial, type Scene } from 'three';
import { districtLight } from './district-light';
import { grade, type Treatment } from './direction';
import { stations } from './scenery-stations';
import { buildEventStages } from './event-stages';
import { shadeGeometry, shadowWidth, shadowHeight } from './scenery-shadow';
import { asianScenes } from './scenery-asia';
import { europeScenes } from './scenery-europe';
import { buildFloor } from './scenery-floor';
import {
  Kit,
  type Lamp,
  brass,
  bulbs,
  gold,
  ink,
  moon,
  palm,
  shade,
  sides,
  slate,
  steel,
  teak,
} from '../arcade-kit/scenery-kit';
import { nightScenes } from './scenery-night';
import { streetSet } from './scenery-street';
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

function castLight(scene: Scene, map: Arena, look: Treatment, fixtures: Iterable<Lamp>) {
  const floor = scene.children.find(
    (o) => o instanceof Mesh && o.position.y === 0 && o.material.map instanceof CanvasTexture,
  );
  const props = scene.getObjectByName('Scenery');
  if (!(floor instanceof Mesh) || !(props instanceof Mesh)) return;
  const texture: CanvasTexture = floor.material.map;
  const image = texture.image as HTMLCanvasElement;
  const c = image.getContext('2d')!;
  const mask = document.createElement('canvas');
  mask.width = shadowWidth;
  mask.height = shadowHeight;
  const pen = mask.getContext('2d')!;
  const stamp = pen.createImageData(mask.width, mask.height);
  const light = districtLight(map, look);
  const heights = shadeGeometry(props.geometry, light.direction);
  for (let i = 0; i < heights.length; i++) {
    if (heights[i] <= 0.14) continue;
    stamp.data[4 * i] = 5;
    stamp.data[4 * i + 1] = 9;
    stamp.data[4 * i + 2] = 26;
    // Keep contact shadows dense. A high canopy admits more skylight,
    // so give its cast shadow a softer penumbra than a low kerb.
    stamp.data[4 * i + 3] = 255 - Math.min(70, 24 * heights[i]);
  }
  pen.putImageData(stamp, 0, 0);
  c.save();
  c.setTransform(image.width / 40, 0, 0, image.height / 30, 0, 0);
  c.globalAlpha = 0.35;
  c.drawImage(mask, 0, 0, 40, 30);
  c.globalAlpha = 0.055;
  for (const offset of [-0.14, 0.14]) {
    c.drawImage(mask, offset, 0, 40, 30);
    c.drawImage(mask, 0, offset, 40, 30);
  }
  mask.width = mask.height = 0;
  const pool = (x: number, z: number, r: number, color: string, alpha: number) => {
    const glow = c.createRadialGradient(x, z, 0, x, z, r);
    glow.addColorStop(0, color);
    glow.addColorStop(1, color + '00');
    c.globalAlpha = alpha;
    c.fillStyle = glow;
    c.fillRect(x - r, z - r, 2 * r, 2 * r);
  };
  // Bake the practical lights after the directional shadow. A canopy blocks
  // the key but its lanterns still light up the pavement directly below.
  // The same practicals that tint nearby faces leave an elliptical
  // reflection on the floor. Keep the bespoke lantern streaks separate.
  if (map.id !== 'tokyo' && map.id !== 'wedding') {
    const polished = urban.has(map.id) || map.id === 'venice';
    c.save();
    c.globalCompositeOperation = 'screen';
    for (const { x, y, z, intensity, tint } of fixtures) {
      if (x < 0 || x > 40 || z < 0 || z > 30) continue;
      const radius = Math.min(2.18, 0.91 + y * 0.46);
      const color = '#' + tint.getHexString();
      pool(x, z, radius, color, 0.12 + 0.22 * intensity);
      if (!polished) continue;
      c.save();
      c.translate(x, z + 0.45 * y);
      c.scale(0.24, 1);
      pool(0, 0, radius * 0.72, color, 0.26 * intensity);
      c.restore();
    }
    c.restore();
  }
  for (const b of map.blocks) {
    const edge = b.y + b.h * 0.5;
    if (map.id === 'tokyo' || map.id === 'wedding') {
      const shop = b.prop === 1;
      const wet = map.id === 'tokyo';
      const sideways = shop && b.h > b.w;
      c.save();
      c.translate(b.x, b.y);
      if (sideways) c.rotate(b.x > 20 ? -Math.PI / 2 : Math.PI / 2);
      c.translate(0, (sideways ? b.w : b.h) * 0.5);
      c.globalCompositeOperation = 'screen';
      for (const sign of sides) {
        const x = sign * (sideways ? b.h : b.w) * (shop ? 0.325 : 0.37);
        const color = wet
          ? shop
            ? sign > 0
              ? '#ffb05b'
              : '#fe384a'
            : sign > 0
              ? '#fd288d'
              : '#1dd2ff'
          : sign > 0
            ? '#f86446'
            : '#ffae46';
        const radius = b.prop === 0 ? 2.23 : shop ? 1.63 : 1.12;
        pool(x, 0.14, radius, color, wet ? 0.37 : 0.26);
        pool(x, 0.11, 0.53, color, 0.28);
        if (!wet) continue;
        // Broken elongated highlights. Keep these under the moving combat cues.
        c.fillStyle = color;
        const phase = b.x * 1.87 + b.y * 2.53 + sign;
        for (let line = 0; line < 24; line++) {
          const t = line / 24;
          const offset = 0.21 * Math.sin(line * 9.37 + phase) * (0.42 + t);
          const w = (0.19 + 0.33 * Math.sin(line * 0.96 + phase) ** 2) * (1 - t * 0.67);
          c.globalAlpha = (1 - t) ** 2 * 0.44;
          c.fillRect(x + offset - w / 2, 0.09 + t * radius * 1.77, w, 0.07);
        }
      }
      c.restore();
    } else if (b.prop === 0) {
      pool(b.x, edge, Math.min(4.6, b.w * 0.84), map.accent, 0.13);
    }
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
        // Every other post is lit. A row of bright caps would pull the eye off the fight.
        const lit = i % 8 === 0;
        k.box(lit ? map.accent : 0x6f6258, 0, 0.586, 0, 0.315, 0.093, 0.342, 0, 0, 0, lit);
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

/** `street` adds the houses and arches that only the low 3D camera can see. */
export function buildSet(scene: Scene, map: Arena, street = false) {
  const props = districts[map.id];
  if (!props) throw new Error('Missing scenery for ' + map.id);

  const k = new Kit(oldTown.has(map.id) ? 0.63 : urban.has(map.id) ? 0.59 : 0.68);
  buildEventStages(k, map);
  stations(k, map);
  const variants = [0, 0, 0];
  for (const { x, y, w, h, prop } of map.blocks) {
    // Landmarks face the player from the south except trains. A long market
    // stall, bus or boat can run either way. Never rotate the graphic footprint
    // independently of the collision rectangle.
    const vertical = (prop === 1 || (map.id === 'depot' && prop === 0)) && h > w;
    const rise = prop === 0 ? 1.15 : prop === 1 ? 1.08 : 0.96;
    k.place(
      x,
      y,
      vertical ? h : w,
      vertical ? w : h,
      rise,
      vertical ? (x > 20 ? Math.PI / 2 : -Math.PI / 2) : 0,
    );
    props[prop](k, variants[prop]++);
  }
  perimeter(k, map);
  if (street) streetSet(k, map);
  else skyline(k, map);
  return k.flush(scene);
}

export function buildScenery(
  scene: Scene,
  map: Arena,
  look: Treatment = grade(map.id, 'auto'),
  street = false,
): (timeSeconds: number) => void {
  buildFloor(scene, map);
  const fixtures = buildSet(scene, map, street);
  castLight(scene, map, look, fixtures);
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
