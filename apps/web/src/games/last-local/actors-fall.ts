import { Matrix4 } from 'three';
import type { Rig } from '../arcade-kit/actors-rig';
import { appearanceCode, jacket, pallor } from './actors-wardrobe';
import { falls, type splatter } from './splatter';
import type { Arena } from './types';
import type { View } from './world';

// Use spare slots in the seven existing batches only after the living
// horde has been posed. A mass kill never displaces a living character.
export function fallenCast(cast: Rig, stains?: ReturnType<typeof splatter>) {
  const pelvis = new Matrix4(),
    back = new Matrix4(),
    head = new Matrix4();
  return (time: number, map: Arena, view: View | undefined, dense: boolean) => {
    falls(stains, time, dense ? 6 : 14, (a, x, y, turn, drop, t) => {
      if (view) {
        const p = view.project({ x, y }),
          m = 3 * view.scale;
        if (p.x < -m || p.y < -m || p.x > view.width + m || p.y > view.height + m) return;
      }
      const size = Math.min(1.62, 2.21 * a.radius) * (1 - 0.44 * drop);
      const code = appearanceCode(a.id);
      const coat =
        a.kind === 'walker'
          ? jacket(map.id, code)
          : a.kind === 'spitter'
            ? '#285858'
            : a.kind === 'runner'
              ? '#7c3449'
              : '#52445a';
      const angle = a.impactAngle ?? a.angle + Math.PI;
      // Start from the hip. Knees fold and elbows splay before the
      // upper body lands. Shadow never lifts with the chest.
      cast.wash(0x191828, 0.7 * drop);
      cast.frame(pelvis, null, x, 0, y, Math.PI / 2 - angle, 0, 0, size);
      cast.part('shadow', 0x170d25, pelvis, 0, 0.015, 0, 1.25, 1, 1.32 + drop);
      cast.frame(
        back,
        pelvis,
        0,
        0.69 - 0.51 * drop,
        0,
        turn * 0.46,
        -0.26 + drop * 1.77,
        turn * 0.33,
      );
      cast.part('cloth', coat, back, 0, 0.28, 0, 0.71, 0.82, 0.49);
      cast.part('plate', 0x383247, back, 0, 0.09, 0, 0.59, 0.15, 0.42);
      cast.frame(head, back, 0, 0.8, 0, turn * 0.35, 0.41 - 0.65 * drop);
      cast.part('cloth', pallor(code), head, 0, 0, 0, 0.53, 0.5, 0.54);
      cast.part('plate', 0x37333d, head, 0, 0.075, 0.2, 0.44, 0.087, 0.086);
      const reach = Math.sin(t * Math.PI);
      for (const side of [-1, 1]) {
        cast.part(
          'shaft',
          0x3a3041,
          pelvis,
          0.17 * side,
          0.41 - 0.26 * drop + 0.12 * reach,
          -0.16 * drop,
          0.21,
          0.65,
          0.21,
          1.29 * drop,
          side * 0.18,
        );
        cast.part(
          'plate',
          0x29232c,
          pelvis,
          0.21 * side,
          0.11,
          -0.44 * drop,
          0.24,
          0.21,
          0.4,
          reach * 0.6,
        );
        cast.part(
          'shaft',
          coat,
          back,
          side * (0.39 + 0.17 * reach),
          0.38,
          -0.13 * reach,
          0.22,
          0.6,
          0.22,
          reach * 0.64,
          side * (0.35 + 0.89 * reach),
        );
        cast.part(
          'cloth',
          0x85896c,
          back,
          side * (0.47 + 0.42 * reach),
          0.1 + 0.21 * reach,
          -0.28 * reach,
          0.18,
          0.25,
          0.19,
        );
      }
    });
  };
}
