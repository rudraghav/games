import { Color, Vector3 } from 'three';
import { treatments, type Treatment } from './direction';
import { phase } from './sim-horde';
import type { Arena, Hazard, State } from './types';

// Keep the key on the same side as the painted shadows. Lower angles carve
// out facades at dusk, while night districts get more sky and reflected light.
const angles = {
  ember: [-9, 10, 5],
  ink: [-8, 13, 3],
  rain: [-5, 12, 7],
  vhs: [-8, 10, 6],
  jade: [-4, 14, 5],
} as const;

export function districtLight(a: Arena, look: Treatment) {
  const style = treatments[look];
  const neon = look === 'vhs';
  const muted = look === 'ink';
  return {
    direction: new Vector3(...angles[look]).normalize(),
    key: new Color(style.key),
    sky: new Color(style.sky).lerp(new Color(a.accent), muted ? 0.035 : 0.085),
    bounce: new Color(style.ground).lerp(new Color(a.trim), neon ? 0.28 : 0.16),
    rim: new Color(style.sky).lerp(new Color(a.accent), muted ? 0.18 : neon ? 0.72 : 0.51),
    daylight: look === 'ember' ? 2.27 : neon ? 2.04 : 2.15,
    fill: neon ? 1.81 : 1.7,
  };
}

export const spillColor: Record<Hazard['kind'], string> = {
  burn: '#ff852f',
  blast: '#ff9a4c',
  shock: '#92c7ff',
  frost: '#74daff',
  heal: '#71f3b7',
  haste: '#a3ebae',
  fog: '#c2e6df',
  push: '#e1af72',
  lure: '#eb87df',
  slow: '#b9a3f1',
};

// Only the nearest strong source colours the operator. Reuse the existing
// character lamp to avoid a shader variant or a pass per active strip.
export function spillStrength(h: Hazard, s: State) {
  const dx = Math.max(0, Math.abs(s.player.x - h.x) - h.w / 2);
  const dy = Math.max(0, Math.abs(s.player.y - h.y) - h.h / 2);
  const fade = Math.max(0, 1 - (dx * dx + dy * dy) / 9);
  if (!fade) return 0;
  const state = phase(h, s.time);
  return fade * fade * (state === 'active' ? 0.54 : state === 'warn' ? 0.16 : 0);
}

export function tintLamp(color: Color, s: State, still: boolean, scratch: Color) {
  color.setHex(0xffebcf);
  if (still) return;
  let mix = 0,
    tint = '';
  for (const h of s.map.hazards) {
    const strength = spillStrength(h, s);
    if (strength > mix) {
      mix = strength;
      tint = spillColor[h.kind];
    }
  }
  if (tint) color.lerp(scratch.set(tint), mix);
}

// The warm pool changes direction briefly with a shot. Reusing the
// character lamp keeps the light count and shader program constant.
export function muzzleLight(s: State, still: boolean) {
  const p = s.player;
  const slot = p.sidearm || !p.primary ? p.backup : p.primary;
  const age = s.time - (p.lastShotAt ?? -1);
  if (still || p.hp <= 0 || p.lastShotGun !== slot.gun.id || age < 0 || age >= 0.09) return 0;
  const strength = Math.min(1, 0.32 + 0.015 * slot.gun.damage * slot.gun.pellets);
  return strength * (1 - age / 0.09) ** 2;
}

export function muzzleTint(p: State['player']) {
  const slot = p.sidearm || !p.primary ? p.backup : p.primary;
  if (slot.upgraded) return '#7ff6ff';
  return ['Ray', 'Arc', 'Laser', 'Frost', 'Oddity'].includes(slot.gun.family)
    ? slot.gun.color
    : '#ff953d';
}
