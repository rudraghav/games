import type { Matrix4 } from 'three';
import type { Rig } from '../arcade-kit/actors-rig';
import { elites } from './elites';
import type { EliteKind } from './types';

const sides = [-1, 1];
const ink = 0x1b1b2a;
const steel = 0x959eaf;
const brass = 0xb7782d;
const gold = 0xffd367;
const frost = 0xc6f3ff;

// A single reusable mount per cast. Cylinders point up their local Y axis.
// Set the shield from the facing frame, not the animated spine. A hit cannot
// visually expose a side that's still protected by the combat rules.
export function eliteGear(
  rig: Rig,
  mount: Matrix4,
  ground: Matrix4,
  back: Matrix4,
  hip: number,
  role: EliteKind,
  active: boolean,
  wind: number,
  champion: boolean,
  salvo: boolean,
) {
  const signal = elites[role].color;
  const trim = champion ? gold : steel;
  if (role === 'guard') {
    // Hinged side panels fold towards the handles, then flare outward on guard.
    const panel = rig.frame(
      mount,
      ground,
      0,
      hip + (active ? 0.29 : 0.04),
      active ? 0.78 : 0.66,
      0,
      active ? -0.07 : 0.53,
    );
    const rim = active ? signal : 0x4581a7;
    rig.part('plate', ink, panel, 0, 0, 0, 0.54, 0.8, 0.108);
    rig.part('plate', 0x1e4972, panel, 0, 0, 0.045, 0.47, 0.72, 0.056);
    rig.part('plate', trim, panel, 0, 0.374, 0, 0.54, 0.083, 0.166);
    rig.part('light', rim, panel, 0, 0.425, 0, 0.462, 0.035, 0.115);
    rig.part('plate', ink, panel, 0, 0.189, 0.087, 0.365, 0.101, 0.044);
    rig.part('light', active ? frost : 0x668db1, panel, 0, 0.187, 0.11, 0.312, 0.057, 0.03);
    const fold = active ? 0.54 : 1.34;
    for (const side of sides) {
      const x = side * (0.246 + Math.cos(fold) * 0.22),
        z = -Math.sin(fold) * 0.22;
      rig.part('plate', 0x20314a, panel, x, 0, z, 0.45, 0.729, 0.103, 0, 0, side * fold);
      rig.part('plate', rim, panel, x, 0.325, z, 0.459, 0.107, 0.146, 0, 0, side * fold);
      rig.part(
        'plate',
        rim,
        panel,
        side * 0.089,
        -0.083,
        0.081,
        0.071,
        0.273,
        0.035,
        0,
        -side * 0.66,
      );
    }
    return;
  }

  // The top-down camera sees the flared openings and the payload. The
  // attack marker stays on the floor even when the carrier is occluded.
  rig.part('plate', ink, back, 0, 0.31, -0.236, 0.57, 0.54, 0.3);
  rig.part('plate', trim, back, 0, 0.28, -0.394, 0.482, 0.085, 0.056);
  if (role === 'caller') {
    // Twin brass bells spread for a rally. The two concentric mouths read
    // from above at phone size, even without the gold HUD emblem.
    for (const side of sides) {
      const bell = rig.frame(
        mount,
        back,
        side * 0.221,
        0.325,
        -0.218,
        0,
        -0.9 + 0.39 * wind,
        -side * (0.647 + 0.25 * wind),
      );
      rig.part('shaft', brass, bell, 0, 0.17, 0, 0.125, 0.374, 0.125);
      rig.part('shaft', trim, bell, 0, 0.218, 0, 0.186, 0.078, 0.186);
      rig.part('fang', brass, bell, 0, 0.37, 0, 0.421, 0.36, 0.421, Math.PI);
      rig.part('shaft', gold, bell, 0, 0.552, 0, 0.459, 0.071, 0.459);
      rig.part('shaft', ink, bell, 0, 0.591, 0, 0.356, 0.025, 0.356);
      rig.part(
        'light',
        active ? signal : brass,
        bell,
        0,
        0.614,
        0,
        0.12 + wind * 0.17,
        0.044,
        0.12 + wind * 0.17,
      );
    }
    return;
  }

  // The tube elevates before launch. The reserve shells turn gold on
  // the champion’s follow-up volley.
  const tube = rig.frame(mount, back, -0.273, 0.179, -0.239, 0, -1.09 + wind * 0.871, 0.34);
  rig.part('shaft', 0x412934, tube, 0, 0.314, 0, 0.336, 0.693, 0.336);
  rig.part('shaft', 0xc33c34, tube, 0, 0.48, 0, 0.35, 0.24, 0.35);
  rig.part('shaft', trim, tube, 0, 0.69, 0, 0.42, 0.112, 0.42);
  rig.part('shaft', ink, tube, 0, 0.751, 0, 0.315, 0.045, 0.315);
  if (active) rig.part('light', signal, tube, 0, 0.775, 0, 0.231, 0.048 + 0.13 * wind, 0.231);
  const rack = rig.frame(mount, back, 0.222, 0.413, -0.31, 0, -0.76, -0.33);
  rig.part('plate', 0x542430, rack, 0, 0, 0, 0.321, 0.48, 0.184);
  for (const side of sides) {
    rig.part('shaft', steel, rack, side * 0.082, 0.227, 0, 0.135, 0.277, 0.135);
    rig.part('fang', salvo ? gold : signal, rack, side * 0.082, 0.4, 0, 0.121, 0.158, 0.121);
  }
}
