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
import { Kit } from '../arcade-kit/scenery-kit';
import type { SimState } from './sim-model';
import type { Side, Street } from './street-kit';
import { outward, warningLight } from './gates';
import { streetSets } from './street-sets';
import type { Arena, Point } from './types';

// The street around the square, seen only by the low 3D camera. It looks north and leans a
// little each way, so nothing is built on the south side where the camera stands.

const face = Math.PI / 2;

function streetOf(map: Arena) {
  const street = streetSets[map.id];
  if (!street) throw new Error('Missing street for ' + map.id);
  return street;
}

/** A row of buildings along one side, with a gap for the way in. */
function row(
  k: Kit,
  street: Street,
  side: Side,
  [from, to]: [number, number],
  gate: number,
  set: (at: number) => void,
  seed: number,
) {
  const [low, extra] = street.rise;
  let n = seed;
  for (const [a, b] of [
    [from, gate - 1.9],
    [gate + 1.9, to],
  ]) {
    const count = Math.max(1, Math.round((b - a) / 3.9)),
      width = (b - a) / count;
    for (let i = 0; i < count; i++) {
      set(a + width * (i + 0.5));
      k.widen(width / 4);
      street.house(k, n, low + extra * Math.abs(Math.sin(n * 5.3)), side);
      n++;
    }
  }
}

/**
 * Tall parts of the map's own props, each on its own so it can fade. One standing between the
 * camera and the player thins to a hint, and is solid again once the player is on the near side.
 */
function tallParts(scene: Scene, map: Arena) {
  const parts: { z: number; group: Scene }[] = [];
  const { tall } = streetOf(map);
  if (tall)
    for (const b of map.blocks)
      if (b.prop === tall.prop)
        for (const [x, z] of tall.at) {
          const k = new Kit(0.63),
            group = new Scene();
          k.place(b.x, b.y, b.w, b.h, 1);
          tall.build(k, x, z);
          k.flush(group);
          scene.add(group);
          parts.push({ z: b.y + (z * b.h) / 2.4, group });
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
  const street = streetOf(map),
    [north, east, , west] = map.portals;
  row(k, street, 'north', [-8, 48], north.x, (x) => k.place(x, -2.1, 4, 3, 1), 1);
  row(k, street, 'west', [-1, 34], west.y, (z) => k.place(-2.1, z, 4, 3, 1, face), 5);
  row(k, street, 'east', [-1, 34], east.y, (z) => k.place(42.1, z, 4, 3, 1, -face), 9);
  k.place(north.x, -1.2, 4.2, 2.4, 1);
  street.arch(k);
  k.place(-1.2, west.y, 4.2, 2.4, 1, face);
  street.arch(k);
  k.place(41.2, east.y, 4.2, 2.4, 1, -face);
  street.arch(k);
  for (let i = 0; i < 9; i++) {
    k.place(-14 + i * 8.4, -15 - ((i * 7) % 5) * 2);
    street.far(k, i);
  }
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
export function streetAir(scene: Scene, figures: Scene, map: Arena) {
  const fade = tallParts(scene, map),
    glow = gateGlow(scene, map);
  const { haze, sky: tones } = streetOf(map).air;
  scene.fog = figures.fog = new Fog(haze, 19, 58);
  const sky = document.createElement('canvas');
  sky.width = 4;
  sky.height = 128;
  const c = sky.getContext('2d')!;
  const dusk = c.createLinearGradient(0, 0, 0, 128);
  tones.forEach((tone, i) => dusk.addColorStop([0, 0.3, 0.5][i], tone));
  dusk.addColorStop(1, '#' + haze.toString(16).padStart(6, '0'));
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
