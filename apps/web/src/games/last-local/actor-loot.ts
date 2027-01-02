import { Matrix4 } from 'three';
import { carriedGun } from './actors-gun';
import type { Rig } from '../arcade-kit/actors-rig';
import { coverAlpha, pickupScale, supplyOffset } from './loot-layout';
import type { Gun, Pickup, Point, Slot, State } from './types';
import type { View } from './world';

type LootState = State & { gunBag?: Record<number, Slot> };

const dark = 0x1c2438,
  steel = 0xb0c5cf,
  ivory = 0xfffbdb;
const sides = [-1, 1] as const;

function caseModel(rig: Rig, f: Matrix4, medical: boolean) {
  const shell = medical ? 0x16a776 : 0xb9631a;
  const trim = medical ? 0x86ffc3 : 0xffcc58;
  rig.part('plate', dark, f, 0, -0.117, 0, 0.667, 0.104, 0.483);
  rig.part('plate', shell, f, 0, -0.018, 0, 0.691, 0.213, 0.509);
  for (const s of sides) {
    const x = 0.249 * s;
    rig.part('plate', dark, f, x, -0.016, 0.242, 0.083, 0.222, 0.073);
    rig.part('plate', steel, f, x, 0.007, 0.281, 0.063, 0.079, 0.022);
    rig.part('light', trim, f, x, -0.081, 0.284, 0.051, 0.045, 0.026);
  }
  if (medical) {
    rig.part('plate', trim, f, 0, 0.102, 0, 0.692, 0.083, 0.522);
    rig.part('plate', shell, f, 0, 0.143, 0, 0.622, 0.046, 0.467);
    rig.part('plate', ivory, f, 0, 0.179, 0, 0.11, 0.032, 0.347);
    rig.part('plate', ivory, f, 0, 0.183, 0, 0.35, 0.035, 0.111);
    for (const s of sides)
      rig.part('plate', steel, f, 0.11 * s, 0.055, -0.289, 0.048, 0.061, 0.147);
    rig.part('plate', dark, f, 0, 0.055, -0.355, 0.271, 0.077, 0.061);
  } else {
    // Hinged lid, dark foam and brass tips above the front of the case.
    rig.part('plate', dark, f, 0, 0.088, 0, 0.598, 0.04, 0.41);
    rig.part('plate', shell, f, 0, 0.174, -0.296, 0.696, 0.243, 0.078, -0.57);
    rig.part('plate', trim, f, 0, 0.268, -0.353, 0.701, 0.04, 0.087, -0.57);
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.187;
      rig.part('shaft', trim, f, x, 0.163, 0.065, 0.127, 0.26, 0.127, -1.4);
      rig.part('fang', ivory, f, x, 0.194, -0.129, 0.119, 0.155, 0.119, -1.4);
      rig.part('shaft', ivory, f, x, 0.141, 0.196, 0.129, 0.032, 0.129, -1.4);
    }
  }
}

function shield(rig: Rig, f: Matrix4) {
  rig.part('cloth', dark, f, 0, 0, 0, 0.59, 0.315, 0.663);
  rig.part('cloth', 0x1e68d1, f, 0, 0.044, 0, 0.581, 0.318, 0.637);
  for (const s of sides) {
    rig.part('plate', 0x4facfe, f, 0.224 * s, 0.034, -0.059, 0.119, 0.127, 0.448, 0, -0.46 * s);
    rig.part('plate', steel, f, 0.129 * s, 0.057, 0.248, 0.076, 0.096, 0.365, 0, 0, -0.739 * s);
    rig.part('light', 0xbaf8ff, f, 0.081 * s, 0.206, -0.044, 0.246, 0.072, 0.091, 0, 0, -0.48 * s);
  }
}

function scrap(rig: Rig, f: Matrix4) {
  // Worn gear on a coil of copper cable, with a bolt through the hub.
  for (let i = 0; i < 3; i++)
    rig.part('shaft', i % 2 ? dark : 0xbb5b1f, f, 0, -0.101 + i * 0.062, 0, 0.513, 0.062, 0.513);
  for (let i = 0; i < 4; i++)
    rig.part('plate', 0xffc056, f, 0, 0.047, 0, 0.624, 0.106, 0.097, 0, 0, (i * Math.PI) / 4);
  rig.part('shaft', 0xffdb74, f, 0, 0.099, 0, 0.471, 0.088, 0.471);
  rig.part('shaft', dark, f, 0, 0.146, 0, 0.286, 0.05, 0.286);
  rig.part('shaft', steel, f, 0, 0.181, 0, 0.143, 0.099, 0.143);
}

// Use only spare instance slots after all characters. When a batch fills,
// leave the complete original icon to the HUD instead of drawing half a gun.
export function lootCast(rig: Rig) {
  const ground = new Matrix4(),
    object = new Matrix4(),
    trigger = new Matrix4();
  const before = new Uint16Array(rig.meshes.length);
  let slot: Slot | undefined;

  function pose(
    s: LootState,
    v: View,
    still: boolean,
    p: Point,
    kind: Pickup['kind'],
    id: number,
    gun?: Gun,
  ) {
    const forge = id === 0;
    const screen = v.project(p);
    if (screen.x < -60 || screen.x > v.width + 60 || screen.y < -60 || screen.y > v.height + 140)
      return;
    const weapon = kind === 'gun';
    if (weapon ? !gun : supplyOffset(v, s, p)) return;
    const scale = pickupScale(v, kind, 0, false);
    if (coverAlpha(v, s, p, kind, scale, 0, forge) < 1) return;
    const ratio = (40 * scale) / v.scale;
    const bob = still ? 0 : Math.sin(3.7 * s.time + id * 1.91);
    const turn = still ? 0 : Math.sin(s.time * 1.7 + id * 2.71);
    for (let i = 0; i < rig.meshes.length; i++) before[i] = rig.meshes[i].count;
    rig.frame(ground, null, p.x, 0, p.y, 0);
    if (!forge)
      rig.part(
        'shadow',
        dark,
        ground,
        0,
        0.017,
        0,
        ratio * (weapon ? 1.68 : 1.04),
        1,
        ratio * 0.684,
      );
    if (weapon && gun) {
      const saved = s.gunBag?.[id];
      if (!slot) slot = { gun, upgraded: false, ammo: 0, reserve: 0 };
      slot.gun = gun;
      slot.upgraded = forge || !!saved?.upgraded;
      slot.ammo = forge ? gun.mag : (saved?.ammo ?? gun.mag);
      const short = gun.family === 'Pistol' || gun.family === 'Revolver' || gun.family === 'SMG';
      const size = short ? 1.67 : gun.family === 'Laser' ? 1.19 : 1.36;
      // Roll the receiver toward the lens. Its side profile and top sight
      // remain visible together, including the gold forged attachments.
      rig.frame(
        object,
        ground,
        0,
        (forge ? 1.069 : 0.726 * ratio) + 0.071 * bob,
        forge ? 0.244 : 0,
        1.788 + turn * 0.112,
        0,
        -0.799 + 0.123 * turn,
        ratio * size,
      );
      rig.frame(trigger, object, 0, 0, -(short ? 0.184 : 0.203), 0);
      carriedGun(rig, trigger, slot, 0, 0, 0);
    } else {
      rig.frame(
        object,
        ground,
        0,
        (0.474 + 0.072 * bob) * ratio,
        0,
        -0.233 + 0.185 * turn,
        0.149,
        0,
        ratio,
      );
      if (kind === 'health' || kind === 'ammo') caseModel(rig, object, kind === 'health');
      else if (kind === 'shield') shield(rig, object);
      else scrap(rig, object);
    }
    for (const mesh of rig.meshes) {
      // The marker batch is reserved for the operator and is always full.
      if (mesh.count < mesh.instanceMatrix.count || mesh.name.endsWith('player marker')) continue;
      for (let i = 0; i < rig.meshes.length; i++) rig.meshes[i].count = before[i];
      return;
    }
    v.modeledPickups.add(id);
  }

  return (s: State, v: View, still: boolean) => {
    v.modeledPickups.clear();
    if (s.map.overhead || v.squash === 1) return;
    rig.wash(0, 0);
    if (s.forging && s.forgeTime <= 0) pose(s, v, still, s.map.press, 'gun', 0, s.forging.gun);
    for (const p of s.pickups) pose(s, v, still, p, p.kind, p.id, p.gun);
  };
}
