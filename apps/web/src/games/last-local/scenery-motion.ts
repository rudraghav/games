import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
  type Scene,
} from 'three';
import { muzzleLight, muzzleTint } from './district-light';
import { lightEvent } from './event-light';
import { crossing } from './sim-geometry';
import { phase } from './sim-horde';
import type { State } from './types';
import type { SimState } from './sim-model';

type Stage = State & { special?: Pick<SimState['special'], 'usedAt'> };
type Mark = (
  x: number,
  z: number,
  height: number,
  length: number,
  width: number,
  angle: number,
  ink: string,
  opacity: number,
  soft?: boolean,
) => void;

const tau = Math.PI * 2;
const pair = [-1, 1];
const ice = '#a2e3ff',
  rose = '#ff7286',
  sun = '#ffb344',
  mint = '#68eecb',
  gold = '#ffda90',
  white = '#fff5db';
const petals = [sun, rose, gold, '#f83885'];
const parade = ['#fff476', '#fb6eb2', '#4cfbae', '#91d9ff'];
const spray = [mint, ice, white];

// The visual clock is independent of the simulation. The power's origin
// stays fixed in the simulation, while landmarks answer the same activation.
// A shared stream of marks can be projected by WebGL or the light renderer.
function stage(s: Stage, still: boolean, paint: Mark, flash = muzzleLight(s, still)) {
  const { map, player } = s;
  const { id, accent, press } = map;
  const t = still ? 0 : s.time;
  const wave = still ? 0 : Math.max(0, 1 - (t - (s.special?.usedAt ?? -100)) * 0.66);
  let energy = wave;
  for (const h of map.hazards) {
    const mode = phase(h, s.time);
    if (mode !== 'off') lightEvent(id, h, mode === 'active', s.time, still, paint);
    if (still) continue;
    if (mode === 'active') energy = Math.max(energy, 0.6);
    else if (mode === 'warn') energy = Math.max(energy, 0.25);
  }
  const beat = 0.5 + 0.5 * Math.cos(t * 4.8);
  const light = 0.14 + energy * 0.11;
  const flare = (x: number, z: number, y: number, r: number, c: string, opacity: number) =>
    paint(x, z, y, r, r, 0, c, opacity, true);
  // Keep the sight line clear of emissive art. A low lamp grazes the
  // floor along the barrel and a warm reflection stays under the operator.
  const ax = Math.cos(player.angle),
    az = Math.sin(player.angle);
  if (player.hp > 0) {
    paint(
      player.x + ax * 1.69,
      player.y + az * 1.69,
      0.024,
      4.1,
      1.46,
      player.angle,
      white,
      0.084,
      true,
    );
    // A short wedge of bounce under the muzzle. Catch the same tint
    // on a nearby facade when firing directly into cover.
    if (flash) {
      const ink = muzzleTint(player);
      const limit = 2.25,
        dx = ax * limit,
        dz = az * limit;
      let reach = limit;
      for (const b of map.blocks)
        reach = Math.min(reach, Math.abs(crossing(player, dx, dz, b)) * limit);
      if (!s.gateOpen)
        reach = Math.min(reach, Math.abs(crossing(player, dx, dz, map.gate)) * limit);
      paint(
        player.x + ax * reach * 0.62,
        player.y + az * reach * 0.62,
        0.24,
        reach * 1.5,
        1.16,
        player.angle,
        ink,
        0.36 * flash,
        true,
      );
      if (reach < limit)
        flare(
          player.x + ax * (reach - 0.13),
          player.y + az * (reach - 0.13),
          0.53,
          1.42,
          ink,
          0.49 * flash,
        );
    }
    flare(player.x, player.y, 0.019, 3.42, player.invulnerable > 0 ? ice : gold, 0.122);
  }
  if (s.forging) {
    flare(press.x, press.y, 0.96, 3.3, sun, 0.23 + beat * 0.16);
    if (!still)
      for (let i = 0; i < 14; i++) {
        const f = (i * 0.618 + t * 1.19) % 1;
        paint(
          press.x + Math.sin(i * 4) * f * 0.93,
          press.y + 0.24 + f * 0.36,
          0.85 + 2.1 * f - f * f,
          0.21,
          0.051,
          i * 0.41,
          sun,
          0.83 * (1 - f),
        );
      }
  }
  for (const b of map.blocks) {
    const { x, y: z, w, h, prop } = b;
    const face = z + h * 0.5;
    // Reflections beneath the silhouettes are deliberately weaker than shots.
    if (prop === 0) paint(x, face, 0.023, w * 1.32, 3.73, 0, accent, light, true);
    if (prop === 2) {
      if (id === 'wedding' || id === 'mexico') {
        const n = id === 'wedding' ? 1.55 : 1;
        flare(x, z, n, 3.2, sun, light + 0.08 * Math.sin(t * 3 + x));
        for (let i = 0; i < 10; i++) {
          const f = (t * 0.32 + i * 0.317) % 1,
            a = i * 2.4 + t * 0.83 + x;
          const r = 0.48 + 0.9 * f + energy * 0.37;
          paint(
            x + Math.cos(a) * r,
            z + Math.sin(a) * r,
            n + 1.9 * (id === 'wedding' ? 1 - f : f),
            0.187,
            0.083,
            a,
            petals[i % 4],
            0.71 * Math.sin(f * Math.PI),
          );
        }
      } else if (id === 'kyoto' || id === 'charminar' || id === 'singapore') {
        const r = 2.7 + 0.3 * Math.sin(t * 2.62 + x);
        flare(x, z, 1.4, r, id === 'singapore' ? mint : sun, light + 0.11);
        flare(x, z, 0.021, r * 1.35, id === 'singapore' ? mint : gold, light + 0.065);
      } else if (id === 'filmcity') {
        const a = 1.57 + 0.32 * Math.cos(1.5 * t + z);
        paint(
          x + Math.cos(a) * 1.86,
          z + Math.sin(a) * 1.86,
          0.026,
          4.95,
          2.08,
          a,
          gold,
          light + 0.06,
          true,
        );
        flare(x, z + 0.34, 1.7, 2, white, light + 0.04);
      } else if (id === 'manhattan') {
        for (let i = 0; i < 6; i++) {
          const f = (t * 0.41 + i / 6 + x) % 1;
          flare(
            x + f * (0.54 + Math.sin(t * 1.7 + i) * 0.31),
            z,
            0.48 + f * (2.22 + energy * 2),
            0.83 + f * 1.6,
            ice,
            (1 - f) * (0.14 + energy * 0.11),
          );
        }
      } else if (id === 'bali' || id === 'moon' || id === 'sydney') {
        flare(x, z, 1.33, 2.52, id === 'bali' ? mint : gold, light + beat * 0.08);
      }
    }
    if (prop !== 0) continue;
    switch (id) {
      case 'charminar': {
        for (const s of pair)
          for (const j of pair) {
            flare(x + s * w * 0.373, z + j * h * 0.34, 3.54, 1.74, gold, light + 0.12 * beat);
          }
        for (let i = 0; i < 11; i++) {
          const u = i / 10;
          flare(
            x + w * (u - 0.5) * 0.72,
            face,
            1.55 - 0.32 * Math.sin(Math.PI * u),
            0.84,
            sun,
            light + 0.16 * Math.cos(i - t * 3),
          );
        }
        break;
      }
      case 'bangkok': {
        for (const b of map.blocks)
          if (b.prop === 1) {
            const vertical = b.h > b.w;
            for (const side of pair)
              for (let i = 0; i < 3; i++) {
                const f = (t * 0.59 + i / 3 + b.x * 0.23) % 1;
                const offset = side * (0.98 + 0.62 * f);
                paint(
                  b.x + (vertical ? offset : 0),
                  b.y + (vertical ? 0 : offset),
                  0.18,
                  Math.max(b.w, b.h) * 0.63,
                  0.097,
                  vertical ? 1.57 : 0,
                  ice,
                  0.39 * Math.sin(f * Math.PI),
                );
              }
          }
        flare(x, face, 1.52, 2.67, gold, light + 0.095 * beat);
        break;
      }
      case 'vegas': {
        for (let i = 0; i < 6; i++) {
          const a = t * 1.85 - i * 0.079;
          const bx = x + 0.232 * w * Math.cos(a),
            bz = z + 0.387 * h * Math.sin(a);
          flare(bx, bz, 1.23, 0.92, white, 0.48 - i * 0.079);
          if (!i) paint(bx, bz, 1.24, 0.22, 0.212, a, white, 0.97);
        }
        for (const b of map.blocks)
          if (b.prop === 1) {
            const j = Math.sin(t * 2.54 + b.x) * 0.33;
            flare(b.x + b.w * j, b.y + b.h * j, 1.63, 1.83, rose, light + 0.09);
          }
        break;
      }
      case 'antarctica': {
        flare(x, z, 2.86, 1.4, ice, light + 0.26 * beat);
        for (let j = 0; j < 7; j++) {
          const a = t * 0.82 - j * 0.048;
          paint(
            x + 4.43 * Math.cos(a),
            z + 4.43 * Math.sin(a),
            0.021,
            4.93,
            0.25,
            a,
            ice,
            (7 - j) * 0.022,
          );
        }
        for (let j = 0; j < 34; j++) {
          const f = (j * 0.618 + t * 0.255) % 1;
          paint(
            (x + 16.44 * j + f * 4) % 40,
            (z + 4.947 * j + f * 2) % 30,
            4 * (1 - f),
            0.167,
            0.052,
            0.55,
            white,
            0.55 * Math.sin(f * Math.PI),
          );
        }
        break;
      }
      case 'filmcity': {
        const flick = 0.5 + 0.5 * Math.sin(t * 21) * Math.cos(t * 16);
        for (const side of pair) {
          flare(x + side * 1.14, z - 0.15, 1.98, 1.85, white, light + 0.14 * flick);
          const a = 1.57 + side * (0.68 + 0.42 * Math.sin(t * 1.27));
          paint(
            x + 2.85 * Math.cos(a),
            face + 2.85 * Math.sin(a),
            0.022,
            7,
            1.68,
            a,
            gold,
            light + 0.07 * flick,
            true,
          );
        }
        break;
      }
      case 'singapore': {
        for (let j = 0; j < 28; j++) {
          const f = (j * 0.618 + t * 0.22) % 1,
            a = j * 2.8 + t * 0.79;
          const r = 2 + 1.26 * f;
          flare(
            x + r * Math.cos(a),
            z + r * Math.sin(a),
            0.79 + 3 * f,
            0.44 + 0.55 * f,
            j % 3 ? mint : '#e490fb',
            (0.44 + energy * 0.27) * Math.sin(f * Math.PI),
          );
        }
        break;
      }
      case 'berlin': {
        for (let j = -2; j <= 2; j++) {
          const a = 1.57 + 0.52 * Math.sin(t * 1.97 + j * 0.49);
          flare(x + 1.414 * j, z - 0.65, 2.62, 1.61, rose, light + 0.22 * beat);
          paint(
            x + 1.414 * j + 3.2 * Math.cos(a),
            face + 3.2 * Math.sin(a),
            0.024,
            7.62,
            0.65,
            a,
            accent,
            light + 0.09 * beat,
            true,
          );
        }
        for (const b of map.blocks)
          if (b.prop === 1) {
            flare(b.x, b.y, 1.74, 2.86, rose, 0.064 + 0.23 * beat);
          }
        break;
      }
      case 'kyoto': {
        for (const s of pair)
          flare(x + s * w * 0.283, z + 0.234, 1.841, 2.062, sun, light + 0.12 * beat);
        for (let i = 0; i < 24; i++) {
          const f = (i * 0.618 + t * 0.19) % 1,
            a = i * 2.135 + t * 1.63;
          paint(
            x + Math.sin(i * 2.6) * 4 + Math.sin(a) * 0.82,
            z + f * 5.2,
            3.87 * (1 - f),
            0.214,
            0.103,
            a,
            i % 2 ? sun : rose,
            0.67 * Math.sin(f * Math.PI),
          );
        }
        break;
      }
      case 'wedding':
      case 'rio':
      case 'tokyo':
      case 'mexico': {
        const colours = id === 'rio' ? parade : petals;
        const count = id === 'tokyo' ? 18 : 28;
        for (let i = 0; i < count; i++) {
          const f = (t * (0.2 + 0.033 * (i % 3)) + 0.618 * i) % 1;
          const a = i * 2.35 + t * 1.39,
            inward = id === 'tokyo' ? -3 : 0;
          const cx = x + w * (((i * 7.21) % 1) - 0.5) + Math.cos(a) * 0.42 + inward * f;
          const cz = face + Math.sin(a * 0.62) * 0.98 + (id === 'wedding' ? 4.3 : 1.86) * f;
          const y = id === 'mexico' ? 0.42 + 3 * f : 3.89 * (1 - f);
          const col = id === 'tokyo' ? (i % 3 ? rose : white) : colours[i % 4];
          paint(cx, cz, y, 0.186 + energy * 0.12, 0.086, a, col, 0.8 * Math.sin(f * Math.PI));
        }
        if (id === 'tokyo')
          for (const side of pair)
            flare(x + side * 0.479, z + 1.29, 2.83, 0.56, rose, 0.28 + 0.32 * beat);
        if (id === 'wedding')
          for (const side of pair)
            flare(x + side * 0.39 * w, face, 2.14, 2.36, gold, 0.28 + beat * 0.14);
        if (id === 'mexico') flare(x, z, 1.65, 4.3, sun, light + beat * 0.14);
        if (id === 'rio')
          for (const side of pair)
            paint(
              x + side * w * 0.31,
              face,
              0.05,
              3.8,
              1.41,
              side * (0.4 + beat),
              side > 0 ? mint : rose,
              light,
              true,
            );
        break;
      }
      case 'dubai': {
        // A small school crosses the shark's wake. Tails flick independently.
        for (let i = 0; i < 9; i++) {
          const a = t * (0.61 + i * 0.019) + i * 3.81,
            dir = Math.cos(a) > 0 ? 1 : -1;
          const cx = x + w * (0.272 + 0.02 * (i % 4)) * Math.sin(a),
            cz = z + h * 0.297 * Math.cos(a);
          paint(cx, cz, 1.73, 0.394, 0.146, -dir * 0.42 * Math.sin(a), i % 2 ? gold : ice, 0.86);
          paint(
            cx - dir * 0.193,
            cz + 0.069 * Math.sin(t * 8 + i),
            1.73,
            0.17,
            0.18,
            0.73,
            rose,
            0.73,
          );
        }
        for (let i = 0; i < 14; i++) {
          const f = (t * 0.44 + i * 0.271) % 1,
            cx = x + w * (0.42 * Math.sin(3.31 * i)) + 0.13 * Math.sin(8 * f);
          flare(cx, face - 0.13, 0.62 + 2 * f, 0.23 + f * 0.19, ice, 0.83 * (1 - f));
        }
        paint(x, face - 0.1, 0.026, w * 0.82, 4.6, 0, ice, 0.22 + energy * 0.19, true);
        break;
      }
      case 'bali':
      case 'cairo': {
        const sand = id === 'cairo';
        for (let i = 0; i < 25; i++) {
          const a = t * (sand ? 0.71 : 0.39) + i * 2.4;
          const r = 0.35 + 0.26 * ((i * 0.623) % 1);
          const cx = x + w * r * Math.sin(a),
            cz = z + h * r * Math.cos(a);
          const y = 0.61 + 1.48 * ((i * 0.236 + t * 0.121) % 1);
          const pulse = 0.51 + 0.48 * Math.sin(i + t * 2.1);
          if (!sand) flare(cx, cz, y, 0.56, mint, pulse * 0.48);
          paint(
            cx,
            cz,
            y,
            sand ? 0.48 : 0.088,
            sand ? 0.054 : 0.086,
            -a,
            sand ? gold : mint,
            pulse * 0.69,
          );
        }
        if (sand) flare(x, z, 3.3, 1.7, gold, light + beat * 0.19);
        break;
      }
      case 'moon':
      case 'seoul': {
        for (const side of pair) {
          const lampX = x + side * w * 0.361;
          const angle = Math.PI * 0.5 + side * (0.64 * Math.sin(t * 0.94) + 0.27);
          const col = side > 0 ? rose : mint;
          flare(lampX, z + 0.42, 2.25, 2.5, col, 0.38 + beat * 0.22);
          const range = 6.9 + energy * 2;
          for (let i = 1; i <= 7; i++) {
            const f = i / 7;
            paint(
              lampX + Math.cos(angle) * range * f,
              z + 0.42 + Math.sin(angle) * range * f,
              2.25 - 2.21 * f,
              3.54,
              0.5 + f * 1.53,
              angle,
              col,
              0.122 + beat * 0.044,
              true,
            );
          }
        }
        if (id === 'seoul')
          for (let i = -8; i <= 8; i++) {
            const bar = 0.11 + 0.49 * (0.5 + 0.5 * Math.cos(5 * t + i)) + 0.11 * energy;
            paint(
              x + i * 0.052 * w,
              face - 0.12,
              0.386,
              bar,
              0.126,
              Math.PI / 2,
              i % 2 ? rose : ice,
              0.77,
            );
          }
        break;
      }
      case 'paris':
      case 'miami': {
        const tower = id === 'paris';
        const a = t * 0.78 + x * 0.12;
        const cx = x + (tower ? 0 : -1.569),
          cz = z - (tower ? 0 : 0.961);
        const hue = tower ? gold : rose;
        flare(cx, cz, tower ? 3.5 : 2.64, 1.74, hue, 0.46 + 0.18 * beat);
        for (const side of pair) {
          paint(
            cx + side * 2.9 * Math.cos(a),
            cz + side * 2.9 * Math.sin(a),
            0.04,
            6.1,
            1.52,
            a,
            hue,
            light,
            true,
          );
          if (tower)
            for (let i = 0; i < 6; i++) {
              const f = (i / 6 + t * 0.33) % 1;
              flare(
                x + side * (1 - f) * w * 0.393,
                z + 0.893 * (1 - f),
                0.56 + f * 2.96,
                0.34,
                gold,
                0.76 * Math.sin(f * Math.PI),
              );
            }
        }
        break;
      }
      case 'rome': {
        for (const side of pair) {
          const cx = x + side * 0.4 * w;
          flare(cx, face - 0.35, 1.24, 3.32, sun, 0.32 + 0.08 * Math.sin(t * 5 + side));
          for (let i = 0; i < 12; i++) {
            const f = (i * 0.382 + t * 0.82) % 1;
            paint(
              cx + 0.31 * f * Math.sin(t * 2 + i),
              face - 0.38,
              1.16 + 1.56 * f,
              0.36 * (1 - f),
              0.102,
              1.39,
              sun,
              0.82 * (1 - f),
            );
          }
        }
        break;
      }
      case 'london': {
        // Accelerated second hand on the illuminated south clock face.
        const a = (t * Math.PI) / 6;
        paint(
          x + 0.31 * Math.sin(a),
          z + 2.185,
          1.462 + 0.25 * Math.cos(a),
          0.61,
          0.059,
          a - Math.PI / 2,
          rose,
          0.9,
        );
        for (let i = 0; i < 5; i++)
          paint(
            x + 4 * Math.sin(i + t * 0.24),
            face + 0.55 * i,
            0.48,
            7.2,
            2.28,
            0,
            ice,
            0.078 + energy * 0.06,
            true,
          );
        break;
      }
      case 'depot': {
        for (const side of pair) {
          flare(x + 1.23 * side, face, 0.68, 2.32, gold, 0.38);
          paint(x + 1.23 * side, face + 2.17, 0.04, 5.72, 1.13, Math.PI / 2, gold, light, true);
          for (let i = 0; i < 6; i++) {
            const a = t * 2.3 + (i * Math.PI) / 3;
            paint(
              x + 0.36 * Math.sin(a),
              z + side * 2.59 + 0.41 * Math.cos(a),
              2.234,
              0.53,
              0.113,
              -a,
              ice,
              0.37,
            );
          }
        }
        break;
      }
      case 'venice':
      case 'jaipur': {
        const palace = id === 'jaipur';
        // Ballistic streams arc outward and fall towards the basin.
        for (let j = 0; j < 7; j++) {
          const a = (j * tau) / 7 + t * 0.14;
          for (let i = 0; i < 7; i++) {
            const f = (t * 0.67 + i / 7 + j * 0.61) % 1;
            const r = f * (palace ? 1.43 : 1.13),
              height = palace ? 0.11 : 2.18;
            paint(
              x + Math.sin(a) * r,
              (palace ? face + 0.2 : z) + Math.cos(a) * r,
              height + (palace ? 0 : -1.5) * f + (4.23 + 2 * energy) * f * (1 - f),
              0.172,
              0.063,
              Math.atan2(5 * f - 2.1, Math.sin(a)),
              j % 2 ? ice : mint,
              0.73,
            );
          }
        }
        flare(x, palace ? face : z, palace ? 0.11 : 2.17, 3.2, ice, light);
        break;
      }
      case 'manhattan': {
        const stop = Math.floor(t * 1.55) % 4;
        flare(x - 0.974 + 0.634 * stop, z - 1.88, 1.58, 1.68, parade[stop], 0.47);
        for (const side of pair)
          flare(x + 1.427 * side, face - 0.57, 2.08, 2.06, mint, light + 0.18);
        break;
      }
      case 'sydney':
      case 'santorini': {
        for (let j = 0; j < 3; j++) {
          const a = t * 0.34 + z * 2 + j * 0.26;
          const cx = x + 4.37 * Math.cos(a),
            cz = z + 3.21 * Math.sin(a);
          const wing = Math.cos(4.8 * t + j) * 0.51;
          for (const side of pair) {
            paint(
              cx + side * 0.177,
              cz,
              3.83 + Math.sin(a) * 0.48,
              0.438,
              0.095,
              side * wing,
              white,
              0.73,
            );
            paint(
              cx + side * 0.431,
              cz + 0.116,
              3.83 + Math.sin(a) * 0.48,
              0.218,
              0.062,
              side * (wing + 0.74),
              ice,
              0.72,
            );
          }
        }
        if (id === 'sydney')
          for (let j = 0; j < 5; j++)
            paint(
              x + w * 0.18 * (j - 2),
              face - 0.12,
              0.063,
              3.78,
              1.49,
              1.54,
              spray[j % 3],
              0.103 + 0.091 * Math.sin(t * 2 + j),
              true,
            );
        break;
      }
      case 'reykjavik': {
        for (let i = 0; i < 27; i++) {
          const u = i / 26;
          const y = 2 + 1.16 * Math.sin(t * 0.71 + u * 5.22);
          paint(
            x - 5 + u * 10,
            z - h * 0.28 + 0.57 * Math.sin(u * 9 + t * 0.53),
            y,
            4.34,
            0.96,
            1.15 + u * 0.52,
            u > 0.66 ? '#b98cff' : mint,
            0.152 + 0.091 * beat,
            true,
          );
        }
        break;
      }
    }
  }
}

// Two marks share one small texture. The second is a soft lens for reflected
// light and fog. The first has hard tapered edges for fins and falling petals.
function stamp(ctx: CanvasRenderingContext2D, soft: boolean, ink: string) {
  if (soft) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, ink);
    g.addColorStop(0.45, ink + '66');
    g.addColorStop(1, ink + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  } else {
    ctx.beginPath();
    ctx.moveTo(2, 31);
    ctx.lineTo(26, 6);
    ctx.lineTo(62, 32);
    ctx.lineTo(29, 58);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  }
}

export function movingLights(scene: Scene) {
  const sheet = document.createElement('canvas');
  sheet.width = 128;
  sheet.height = 64;
  const ctx = sheet.getContext('2d')!;
  stamp(ctx, false, '#ffffff');
  ctx.translate(64, 0);
  stamp(ctx, true, '#ffffff');
  const cap = 160;
  const points = new BufferAttribute(new Float32Array(cap * 12), 3).setUsage(DynamicDrawUsage);
  const colors = new BufferAttribute(new Uint8Array(cap * 16), 4, true).setUsage(DynamicDrawUsage);
  const uv = new BufferAttribute(new Uint16Array(cap * 8), 2, true).setUsage(DynamicDrawUsage);
  const indices = [];
  for (let j = 0; j < cap * 4; j += 4) indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
  const geo = new BufferGeometry();
  geo.setAttribute('position', points);
  geo.setAttribute('color', colors);
  geo.setAttribute('uv', uv);
  geo.setIndex(indices);
  geo.setDrawRange(0, 0);
  const material = new MeshBasicMaterial({
    map: new CanvasTexture(sheet),
    vertexColors: true,
    depthWrite: false,
    blending: AdditiveBlending,
    transparent: true,
  });
  const mesh = new Mesh(geo, material);
  mesh.name = 'Moving light';
  mesh.frustumCulled = false;
  scene.add(mesh);
  let n = 0;
  const color = new Color();
  const draw: Mark = (x, z, y, w, h, a, ink, opacity, soft) => {
    if (n >= cap * 4 || opacity <= 0.002) return;
    color.set(ink);
    const dx = Math.cos(a) * 0.5,
      dz = Math.sin(a) * 0.5;
    for (let j = 0; j < 4; j++) {
      // Viewed from +Y, clockwise in X/Z gives the upward-facing normal.
      const u = j === 1 || j === 2 ? 1 : 0,
        v = j < 2 ? 1 : 0;
      const along = (u * 2 - 1) * w,
        across = (v * 2 - 1) * h;
      points.setXYZ(n, x + dx * along - dz * across, y, z + dz * along + dx * across);
      colors.setXYZW(n, color.r, color.g, color.b, Math.min(1, opacity));
      uv.setXY(n, (soft ? 0.5 : 0) + 0.012 + u * 0.476, 0.02 + v * 0.96);
      n++;
    }
  };
  return (s: State, still: boolean, flash?: number) => {
    n = 0;
    stage(s, still, draw, flash);
    geo.setDrawRange(0, n * 1.5);
    for (const b of [points, colors, uv]) {
      b.clearUpdateRanges();
      b.addUpdateRange(0, n * b.itemSize);
      b.needsUpdate = true;
    }
  };
}

export function reflectedLights(c: CanvasRenderingContext2D, elevation: number) {
  const cache = new Map<string, HTMLCanvasElement>();
  const draw: Mark = (x, z, y, w, h, a, ink, opacity, soft) => {
    if (opacity <= 0.002) return;
    const key = (soft ? 's' : 'p') + ink;
    let bitmap = cache.get(key);
    if (!bitmap) {
      bitmap = document.createElement('canvas');
      bitmap.width = bitmap.height = 64;
      stamp(bitmap.getContext('2d')!, !!soft, ink);
      cache.set(key, bitmap);
    }
    c.save();
    c.globalAlpha = opacity;
    c.translate(x, z - y * elevation);
    c.rotate(a);
    c.drawImage(bitmap, -w / 2, -h / 2, w, h);
    c.restore();
  };
  return (s: State, still: boolean) => {
    c.save();
    c.globalCompositeOperation = 'lighter';
    stage(s, still, draw);
    c.restore();
  };
}
