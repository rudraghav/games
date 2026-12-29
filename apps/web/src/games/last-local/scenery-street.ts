import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Mesh,
  MeshBasicMaterial,
  Scene,
  SRGBColorSpace,
  type Material,
} from 'three';
import {
  Kit,
  brass,
  cream,
  finish,
  gold,
  ink,
  moon,
  pink,
  shade,
  sides,
  teak,
} from './scenery-kit';
import type { Treatment } from './direction';
import type { SimState } from './sim-model';
import { outward, warningLight } from './street-push';
import type { Arena, Point } from './types';

// The street around the square, seen only by the low 3D camera. It looks north and leans a
// little each way, so nothing is built on the south side where the camera stands.

const lacquer = 0x8a2635,
  jade = 0x146765,
  stone = 0xc79462,
  amber = 0xff8a2e;
const plaster = [0x9c6f57, 0x7d6272, 0xa98a5c, 0x5f7573, 0x8c5a52, 0x77705e];
const cloth = [lacquer, jade, 0xb3702c, 0x6d3f7a];
const face = Math.PI / 2;

/** An old-city house over a lit shop. Local x runs along the street and +z faces it. */
function house(k: Kit, n: number, high: number) {
  const wall = plaster[(n * 5) % plaster.length];
  const front = 1.2;
  k.box(finish(wall, 'limestone'), 0, high / 2, 0, 3.98, high, 2.4);
  // The shop: a deep, warm opening with a counter, shelves and hanging goods.
  k.box(shade, 0, 0.84, front + 0.01, 3.3, 1.52, 0.05);
  k.box(amber, 0, 1.28, front + 0.045, 3.02, 0.22, 0.02, 0, 0, 0, true);
  for (let i = 0; i < 5; i++)
    k.box(
      [cream, gold, 0xc8583c, 0x4f9a86, pink][(i + n) % 5],
      -1.24 + i * 0.62,
      0.82,
      front + 0.06,
      0.46,
      0.36 + 0.16 * ((i * 7 + n) % 3),
      0.1,
    );
  k.box(finish(teak, 'timber'), 0, 0.3, front + 0.2, 3.2, 0.58, 0.42);
  for (let i = 0; i < 7; i++)
    k.bud([gold, 0xc8583c, 0x4f9a86][(i + n) % 3], -1.35 + i * 0.45, 0.66, front + 0.24, 0.13);
  for (const s of sides)
    k.box(finish(stone, 'limestone'), s * 1.82, 0.9, front + 0.06, 0.3, 1.8, 0.2);
  // A striped awning on two poles.
  for (let i = 0; i < 6; i++)
    k.box(
      finish(i % 2 ? cream : cloth[n % cloth.length], 'brocade'),
      -1.5 + i * 0.6,
      1.86,
      front + 0.5,
      0.6,
      0.07,
      1.02,
      0.34,
    );
  for (const s of sides)
    k.beam(brass, [s * 1.74, 0, front + 0.94], [s * 1.74, 1.7, front + 0.94], 0.045);
  // Upstairs: a cornice, arched windows and, on every other house, a carved balcony.
  k.box(cream, 0, 2.16, front + 0.06, 4.02, 0.12, 0.26);
  const balcony = n % 2 === 0;
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.18,
      lit = (n * 3 + i + 1) % 4 < 2;
    k.box(cream, x, 2.86, front + 0.02, 0.74, 1.02, 0.1);
    k.drum(cream, x, 3.36, front + 0.02, 0.37, 0.1, 1, 10, face);
    k.box(lit ? 0xffb766 : ink, x, 2.84, front + 0.08, 0.52, 0.9, 0.03, 0, 0, 0, lit);
    k.drum(lit ? 0xffb766 : ink, x, 3.29, front + 0.08, 0.26, 0.03, 1, 10, face, 0, 0, lit);
    k.box(teak, x, 2.84, front + 0.11, 0.045, 1.1, 0.03);
    k.box(teak, x, 2.92, front + 0.11, 0.52, 0.045, 0.03);
  }
  if (balcony) {
    k.box(finish(teak, 'timber'), 0, 2.3, front + 0.36, 1.5, 0.13, 0.72);
    for (let i = -3; i <= 3; i++) k.drum(brass, i * 0.22, 2.55, front + 0.68, 0.045, 0.42, 1, 6);
    k.box(brass, 0, 2.77, front + 0.68, 1.5, 0.07, 0.1);
    for (const s of sides)
      k.beam(teak, [s * 0.72, 2.34, front + 0.68], [s * 0.72, 3.5, front + 0.68], 0.05);
    k.box(finish(cloth[(n + 1) % 4], 'brocade'), 0, 3.56, front + 0.4, 1.72, 0.09, 0.86, 0.16);
  }
  // Parapet, finials and a water tank against the sky.
  k.box(cream, 0, high, 0, 4.06, 0.11, 2.5);
  for (let i = -4; i <= 4; i++)
    k.box(finish(wall, 'limestone'), i * 0.46, high + 0.17, front - 0.02, 0.26, 0.3, 0.16);
  for (const s of sides) {
    k.drum(stone, s * 1.86, high + 0.32, front - 0.06, 0.17, 0.56, 0.8, 8);
    k.orb(cream, s * 1.86, high + 0.68, front - 0.06, 0.2, 0.22, 0.2);
    k.gem(gold, s * 1.86, high + 0.95, front - 0.06, 0.045, 0.16, 0.045, true);
  }
  if (n % 3 === 1) k.drum(0x3d4452, 0.7, high + 0.5, -0.3, 0.42, 0.8, 1, 10);
  // A shop sign that sticks out over the pavement, and a lantern beside it.
  const sign = [0xff5a3c, 0x3fd6b4, 0xffb03a, 0xff6fa0][n % 4];
  k.box(ink, 1.78, 2.72, front + 0.42, 0.12, 0.98, 0.6);
  for (const s of sides)
    k.box(sign, 1.78 + s * 0.07, 2.72, front + 0.42, 0.02, 0.8, 0.44, 0, 0, 0, true);
  k.drum(gold, -1.78, 2.02, front + 0.62, 0.13, 0.26, 1.15, 6, 0, 0, 0, true);
}

/** A great pointed arch over each way in. Everything that hunts you comes through one. */
function kaman(k: Kit) {
  for (const s of sides) {
    k.box(finish(stone, 'limestone'), s * 1.62, 1.75, 0, 0.72, 3.5, 1.3);
    k.box(cream, s * 1.62, 0.22, 0, 0.86, 0.44, 1.46);
    k.box(cream, s * 1.62, 2.42, 0, 0.84, 0.12, 1.44);
    k.drum(stone, s * 1.62, 4.05, 0, 0.32, 1.1, 0.8, 8);
    k.orb(cream, s * 1.62, 4.7, 0, 0.36, 0.42, 0.36);
    k.gem(gold, s * 1.62, 5.24, 0, 0.07, 0.26, 0.07, true);
    // The shoulders of the arch lean in to a point.
    k.beam(stone, [s * 1.34, 2.3, 0], [s * 0.52, 3.24, 0], 0.4);
    k.beam(stone, [s * 0.66, 3.1, 0], [0, 3.62, 0], 0.36);
    k.beam(cream, [s * 1.22, 2.3, 0.55], [0, 3.42, 0.55], 0.07);
    k.drum(gold, s * 1.16, 2.02, 0.6, 0.15, 0.3, 1.18, 6, 0, 0, 0, true);
    k.drum(teak, s * 1.16, 2.24, 0.6, 0.23, 0.16, 0.12, 6);
  }
  k.box(finish(stone, 'limestone'), 0, 3.72, 0, 3.96, 0.62, 1.16);
  k.box(cream, 0, 4.06, 0, 4.06, 0.12, 1.3);
  for (let i = -4; i <= 4; i++) k.box(stone, i * 0.4, 4.25, 0.4, 0.22, 0.28, 0.2);
  k.drum(lacquer, 0, 3.72, 0.6, 0.24, 0.06, 1, 12, face);
  k.drum(moon, 0, 3.72, 0.64, 0.17, 0.03, 1, 12, face, 0, 0, true);
}

/** A row of houses with a gap for the arch. */
function row(
  k: Kit,
  from: number,
  to: number,
  gate: number,
  set: (at: number) => void,
  seed: number,
) {
  const spans = [
    [from, gate - 1.9],
    [gate + 1.9, to],
  ];
  let n = seed;
  for (const [a, b] of spans) {
    const count = Math.max(1, Math.round((b - a) / 3.9)),
      width = (b - a) / count;
    for (let i = 0; i < count; i++) {
      set(a + width * (i + 0.5));
      k.widen(width / 4);
      house(k, n, 3.75 + 0.62 * Math.abs(Math.sin(n * 5.3)));
      n++;
    }
  }
}

/** Domes and towers past the rooftops, dark enough to be sky-line and nothing else. */
function distance(k: Kit) {
  for (let i = 0; i < 9; i++) {
    const x = -14 + i * 8.4,
      z = -15 - ((i * 7) % 5) * 2,
      h = 4.4 + ((i * 5) % 4) * 1.1;
    k.place(x, z);
    k.box(0x4a4263, 0, h * 0.4, 0, 4.2, h * 0.8, 2.6);
    if (i % 3 === 1) {
      k.orb(0x584d70, 0, h * 0.82, 0, 1.5, 1.6, 1.4);
      k.gem(0xe9b070, 0, h * 0.82 + 1.9, 0, 0.08, 0.4, 0.08, true);
    }
    for (const s of sides) {
      k.drum(0x584d70, s * 2.4, h * 0.62, 0.8, 0.34, h * 1.25, 0.75, 8);
      k.orb(0x6a5c80, s * 2.4, h * 1.28, 0.8, 0.4, 0.48, 0.4);
    }
  }
}

/**
 * The landmark's tall towers, each on its own so it can fade. One standing between the camera and
 * the player thins to a hint, and is solid again once the player is on the near side of it.
 */
function towers(scene: Scene, map: Arena) {
  const parts: { z: number; group: Scene }[] = [];
  for (const b of map.blocks) {
    if (b.prop !== 0) continue;
    for (const s of sides)
      for (const end of sides) {
        const k = new Kit(0.63),
          x = 1.49 * s,
          z = 0.81 * end;
        k.place(b.x, b.y, b.w, b.h, 1);
        k.drum(finish(stone, 'limestone'), x, 4.1, z, 0.2, 1.7, 0.85, 8);
        k.drum(cream, x, 4.92, z, 0.29, 0.1, 1, 8);
        k.drum(finish(stone, 'limestone'), x, 5.35, z, 0.16, 0.8, 0.85, 8);
        k.orb(cream, x, 5.86, z, 0.21, 0.27, 0.17);
        k.gem(gold, x, 6.25, z, 0.05, 0.22, 0.05, true);
        const group = new Scene();
        k.flush(group);
        scene.add(group);
        parts.push({ z: b.y + (z * b.h) / 2.4, group });
      }
  }
  return (p: Point) => {
    for (const { z, group } of parts) {
      const solid = 1 - 0.94 * Math.max(0, Math.min(1, (z - p.y + 0.4) / 2));
      group.visible = solid > 0.07;
      group.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const m = o.material as Material;
        if (m.transparent !== solid < 1) {
          m.transparent = solid < 1;
          m.needsUpdate = true;
        }
        m.opacity = solid;
        m.depthWrite = solid > 0.6;
      });
    }
  };
}

export function streetSet(k: Kit, map: Arena) {
  const [north, east, , west] = map.portals;
  row(k, -8, 48, north.x, (x) => k.place(x, -2.1, 4, 3, 1), 1);
  row(k, -1, 34, west.y, (z) => k.place(-2.1, z, 4, 3, 1, face), 5);
  row(k, -1, 34, east.y, (z) => k.place(42.1, z, 4, 3, 1, -face), 9);
  k.place(north.x, -1.2, 4.2, 2.4, 1);
  kaman(k);
  k.place(-1.2, west.y, 4.2, 2.4, 1, face);
  kaman(k);
  k.place(41.2, east.y, 4.2, 2.4, 1, -face);
  kaman(k);
  distance(k);
}

/** Red light thrown across the paving from each gate the next push will use. */
function gateGlow(scene: Scene, map: Arena) {
  const lamps = map.portals.map((gate) => {
    const out = outward(gate);
    // A fan from the arch, bright at the mouth and black, which adds nothing, at the far edge.
    const at = (deep: number, side: number) => [
      gate.x - out.x * deep - out.y * side,
      0.05,
      gate.y - out.y * deep + out.x * side,
    ];
    const geometry = new BufferGeometry();
    // Five points across, dark at both sides, so the light has no hard edge.
    const across = [0, 0.7, 1, 0.7, 0];
    const rows = [
      [-1.6, 1.4, 1],
      [0.6, 2, 0.75],
      [3.4, 3.1, 0.34],
      [7.4, 4.6, 0],
    ];
    const corners: number[] = [],
      tint: number[] = [],
      faces: number[] = [];
    rows.forEach(([deep, half, light], row) =>
      across.forEach((share, i) => {
        corners.push(...at(deep, half * (i / 2 - 1)));
        const l = light * share;
        tint.push(l, l * 0.24, l * 0.13);
        const n = row * 5 + i;
        if (row < 3 && i < 4) faces.push(n, n + 5, n + 1, n + 1, n + 5, n + 6);
      }),
    );
    geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(tint, 3));
    geometry.setIndex(faces);
    const mesh = new Mesh(
      geometry,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    mesh.name = 'Gate glow';
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  return (s: Pick<SimState, 'streets' | 'time'>, still: boolean) => {
    const strength = s.streets ? warningLight(s.streets, s.time, still) : 0;
    lamps.forEach((lamp, i) => {
      lamp.visible = strength > 0 && s.streets!.gates.includes(i);
      lamp.material.opacity = strength;
    });
  };
}

/** Night haze between the houses, and a sky with the last of the light in it. */
export function streetAir(scene: Scene, figures: Scene, map: Arena, look: Treatment) {
  const fade = towers(scene, map),
    glow = gateGlow(scene, map);
  const warm = look === 'ember';
  const haze = warm ? 0x3a2738 : 0x232b45;
  scene.fog = figures.fog = new Fog(haze, 19, 58);
  const sky = document.createElement('canvas');
  sky.width = 4;
  sky.height = 128;
  const c = sky.getContext('2d')!;
  const dusk = c.createLinearGradient(0, 0, 0, 128);
  dusk.addColorStop(0, warm ? '#1b1730' : '#10182e');
  dusk.addColorStop(0.3, warm ? '#4a2c42' : '#25335a');
  dusk.addColorStop(0.5, warm ? '#7a4742' : '#33456d');
  dusk.addColorStop(1, warm ? '#3a2738' : '#232b45');
  c.fillStyle = dusk;
  c.fillRect(0, 0, 4, 128);
  const texture = new CanvasTexture(sky);
  texture.colorSpace = SRGBColorSpace;
  scene.background = texture;
  return {
    update(s: Pick<SimState, 'streets' | 'time' | 'player'>, still: boolean) {
      fade(s.player);
      glow(s, still);
    },
    dispose() {
      scene.background = scene.fog = figures.fog = null;
      texture.dispose();
    },
  };
}
