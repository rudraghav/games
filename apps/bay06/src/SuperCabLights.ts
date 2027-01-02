import * as T from 'three';
import type { Contour } from './LensSurface';
import type { Socket } from './OpticsFit';

// The bumper-side indicator and side marker share the transparent cover
// with the main beam. The nine measured strips run from the grille to the
// outer return. Coordinates are in mm in the decoded truck frame.
const rows = [
  [2789, 801, 569, 2741, 1240, 578],
  [2766, 802, 619, 2716, 1227, 614],
  [2742, 802, 673, 2694, 1178, 644],
  [2713, 802, 733, 2668, 1173, 704],
  [2679, 802, 797, 2636, 1170, 766],
  [2642, 802, 858, 2605, 1167, 829],
  [2601, 821, 914, 2575, 1164, 882],
  [2552, 841, 943, 2543, 1142, 931],
  [2488, 851, 954, 2511, 1074, 941],
];
const { lerp, clamp } = T.MathUtils;

function beamSeat(side: number): { socket: Socket; surface: Contour } {
  const shift = side < 0;
  const x = 2.69 + (shift ? 0.005 : 0),
    y = 1.04,
    z = 0.728 + (shift ? 0.002 : 0);
  const socket: Socket = [x, y, z, 0.276, 0.206, 0.503, 0.106];
  return {
    socket,
    surface: {
      x,
      y,
      z,
      width: 0.342,
      height: 0.263,
      bottom: 0.894,
      point(u, v, relief) {
        // Limit the guide to the stock reflector behind the common lens.
        const t = lerp(0.025, 0.762, clamp(u, 0, 1)),
          f = lerp(0.256, 0.977, clamp(v, 0, 1));
        const k = Math.min(7, Math.floor(t * 8));
        const at = (i: number) => lerp(rows[k][i], rows[k + 1][i], t * 8 - k) * 0.001;
        const strip = (i: number) => lerp(at(i), at(i + 3), f);
        const d = 0.046 * f * (1 - f) + relief - 0.011;
        return [strip(0) - 2.69 + d * (1 - t ** 4), strip(1) - y, strip(2) - 0.728 + d * t ** 3];
      },
      // The named lamp modules are removed whole. No neighbouring triangle
      // should be cut when the player moves the optics off their factory seat.
      inside: () => false,
    },
  };
}

export function swapSuperCabBeams(
  body: T.Group,
  draw: (side: number, socket: Socket, surface: Contour) => void,
) {
  const needed = [
    ['cover', 2048],
    ['liner', 1024],
    ['marker', 4096],
    ['reflector', 2688],
    ['beam', 640],
  ] as const;
  const parts = needed.map(([role]) => body.getObjectByName('headlight_' + role + '_f250'));
  if (
    !parts.every(
      (node, i) =>
        node instanceof T.Mesh && node.visible && node.geometry.index?.count === needed[i][1] * 3,
    )
  )
    return false;
  const [, , , reflector, bulb] = parts;
  reflector!.visible = bulb!.visible = false;
  for (const side of [-1, 1]) {
    const { socket, surface } = beamSeat(side);
    draw(side, socket, surface);
  }
  return true;
}
