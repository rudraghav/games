// The host opening maps a normalised rectangle into the bumper's actual
// return. Work in that space so changing the bumper or its flare also moves
// the grille. Units entered by the player are measured at mid-height.
import type { Car } from './model';

type XYZ = [number, number, number];
type Face = (u: number, v: number, depth: number) => XYZ;
type Patch = (across: number, around: number, at: (u: number, v: number) => XYZ) => void;
type Core = Car['intakes']['grille'];

export function coreMetal(c: Car): [string, number, number] {
  const core = c.intakes.grille;
  switch (core.finish) {
    case 'Chrome':
      return ['#e3e5e7', 0.96, 0.13];
    case 'Black chrome':
      return ['#262b32', 0.86, 0.21];
    case 'Brushed steel':
      return ['#a0a6ac', 0.81, 0.38];
    case 'Bronze':
      return ['#b18354', 0.82, 0.26];
    case 'Body colour':
      return [c.Bumpers || c.paint, 0.61, 0.24];
    case 'Painted':
      return [core.colour, 0.34, 0.26];
    default:
      return ['#697079', 0.8, 0.28];
  }
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
function distance(a: XYZ, b: XYZ) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function grilleCore(style: 'Honeycomb' | 'Mesh', face: Face, core: Core, patch: Patch) {
  const width = Math.max(0.08, distance(face(0, 0.5, 0), face(1, 0.5, 0)));
  const height = Math.max(0.04, distance(face(0.5, 0, 0), face(0.5, 1, 0)));
  const columns = Math.max(3, Math.min(40, Math.round((width * 1000) / core.pitch)));
  const pitch = width / columns;
  // Limit the count on trucks, and avoid closing the air passages on
  // very small apertures. The fitted edge columns meet the side wall.
  const gauge = Math.min(core.gauge / 1000, pitch * 0.22);
  if (style === 'Mesh') {
    // One complete run across both directions costs 192 triangles per
    // crossing. Preserve all eight bends per weave on broad truck faces.
    const rise = Math.max(1, Math.min(10, Math.floor(240 / columns), Math.round(height / pitch)));
    const radius = gauge / 2;
    // At crossing j the two centre lines have opposite signed heights.
    // Give the wire a round section, not a flat card facing the camera.
    for (const direction of [-1, 1]) {
      for (let i = 1 - rise; i < columns; i++) {
        const start = Math.max(0, -i / rise),
          end = Math.min(1, (columns - i) / rise);
        const steps = Math.max(4, Math.round((end - start) * rise * 8));
        patch(steps, 6, (u, v) => {
          const t = start + (end - start) * u;
          const angle = v * 2 * Math.PI;
          const y = direction > 0 ? t : 1 - t;
          const over = direction * (radius + 0.0004) * Math.cos(2 * Math.PI * rise * t);
          const lateral = (radius * Math.sin(angle)) / Math.SQRT2;
          return face(
            clamp((i + rise * t) / columns + lateral / width),
            clamp(y - (direction * lateral) / height),
            0.013 + over + radius * Math.cos(angle),
          );
        });
      }
    }
    return;
  }

  // Point-up hexagons tile at 1.5 radii between successive rows. Each cell
  // owns half of the common web. On the perimeter the outer half cell is
  // clipped along its centre, and the inset wall continues to the backing.
  const rows = Math.max(1, Math.min(10, Math.round(height / ((pitch * Math.sqrt(3)) / 2))));
  const inset = Math.min(0.26, gauge / pitch);
  const vertices = [
    [0, 2],
    [1, 1],
    [1, -1],
    [0, -2],
    [-1, -1],
    [-1, 1],
  ] as const;
  for (let row = 0; row <= rows; row++) {
    for (let col = row % 2; col <= columns * 2; col += 2) {
      for (let edge = 0; edge < 6; edge++) {
        const a = vertices[edge],
          b = vertices[(edge + 1) % 6];
        // These edges run entirely outside the aperture.
        if (
          (col === 0 && a[0] + b[0] < 0) ||
          (col === columns * 2 && a[0] + b[0] > 0) ||
          (row === 0 && a[1] + b[1] < 0) ||
          (row === rows && a[1] + b[1] > 0)
        )
          continue;
        const from = (row === 0 && a[1] < 0) || (row === rows && a[1] > 0) ? 0.5 : 0;
        const to = (row === 0 && b[1] < 0) || (row === rows && b[1] > 0) ? 0.5 : 1;
        patch(1, 3, (u, v) => {
          const t = from + u * (to - from);
          const scale = 1 - inset * Math.min(1, v * 1.5);
          const depth = v === 0 ? 0.019 : v < 0.6 ? 0.0188 : v < 1 ? 0.0175 : 0.0005;
          return face(
            (col + scale * (a[0] + (b[0] - a[0]) * t)) / (columns * 2),
            (row + (scale * (a[1] + (b[1] - a[1]) * t)) / 3) / rows,
            depth,
          );
        });
      }
    }
  }
}
