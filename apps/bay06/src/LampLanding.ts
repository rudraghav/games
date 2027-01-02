import * as T from 'three';
import { shoulderDepth } from './LampSeat';
import { lensSize } from './OpticsReplace';
import type { Socket } from './OpticsFit';
import type { Contour } from './LensSurface';
import { domedGlass } from './LightGuides';

type Surface = Pick<Contour, 'point'>;
type End = 'front' | 'rear';
const { lerp, clamp } = T.MathUtils;
// The mirrored aperture gives the two lamps the same silhouette, but the
// retained sheet metal is not centred on every scan. Re-form only the pairs
// with confirmed clearance problems. Never trace through the Munga's grille.
const ends: Record<End, ReadonlySet<string>> = {
  front: new Set([
    'tatapunch',
    'cmu000802',
    'cmu000580',
    'lamsestoelemento',
    'mer300slr',
    'alfspider',
    'cmu000561',
    'plybarracuda',
    'cmu000792',
    'cmu000788',
    'cmu000806',
    'cmu000849',
    'chrnewyorker',
    'cmu000435',
    'chemalibu',
    'cmu000676',
  ]),
  rear: new Set([
    'mahroxx',
    'toyzenix',
    'fer375f1',
    'audr8lmsgt3',
    'cmu000750',
    'forthunderbird',
    'land50f1',
    'ren5',
    'cmu000609',
    'cmu001075',
    'nisaltima',
  ]),
};

export function pairSeat(
  body: T.Group,
  id: string,
  kind: End,
  socket: Socket,
  lenses: T.Mesh[],
  contour?: Contour,
  profile?: Surface,
) {
  if (!ends[kind].has(id)) return;
  const [x, y, z, , , yaw = 0, pitch = 0] = contour ? [contour.x, contour.y, contour.z] : socket;
  const { w, h, vertical } = contour
    ? { w: contour.width, h: contour.height, vertical: false }
    : lensSize(socket);
  const point = contour?.point ?? profile?.point ?? domedGlass(w, h, w / h < 1.2);
  const rotation = new T.Quaternion().setFromEuler(new T.Euler(0, -yaw, pitch, 'YXZ'));
  if (vertical)
    rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2));
  const axis = new T.Vector3(1, 0, 0).applyQuaternion(rotation.clone().invert());
  const step = 0.0025;
  const cols = 2 * Math.ceil(((vertical ? h : w) * 0.56 + 0.03) / step),
    rows = 2 * Math.ceil(((vertical ? w : h) * 0.56 + 0.03) / step);
  const { data, address, start, floorY } = shoulderDepth(
    body,
    kind === 'front' ? -1 : 1,
    y,
    z,
    x - 0.3,
    new Set(lenses),
    step,
    cols,
    rows,
  );
  const nx = clamp(Math.ceil(w / 0.009), 10, 60),
    ny = clamp(Math.ceil(h / 0.009), 8, 28);
  const at = (i: number, j: number) => j * (nx + 1) + i;
  const recess = contour ? 0.008 : 0.006;
  const p = new T.Vector3();
  function form(side: number): Surface | undefined {
    const raw = new Float32Array((nx + 1) * (ny + 1)).fill(NaN);
    let count = 0;
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        p.fromArray(point(i / nx, j / ny, recess)).applyQuaternion(rotation);
        const a = Math.round((z + p.z - start) / step),
          b = Math.round((y + p.y - floorY) / step);
        if (a < 0 || b < 0 || a > cols || b > rows) continue;
        const hit = data[address(side < 0 ? 0 : 1, a, b)];
        const delta = hit - (x + p.x);
        if (!hit || delta < -0.145 || delta > 0.064) continue;
        raw[at(i, j)] = delta + 0.006;
        count++;
      }
    if (count < raw.length * 0.57) return;
    // Close shallow seams but bridge steps and vent holes. A bounded slope
    // keeps specular bands continuous around the housing and the clear lens.
    const result = raw.slice();
    for (let pass = 0; pass < 2; pass++) {
      const before = result.slice();
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          const k = at(i, j);
          let sum = 0,
            total = 0;
          for (let b = Math.max(0, j - 1); b <= Math.min(ny, j + 1); b++)
            for (let a = Math.max(0, i - 1); a <= Math.min(nx, i + 1); a++) {
              const value = before[at(a, b)];
              if (!Number.isFinite(value)) continue;
              const weight = (a === i ? 2 : 1) * (b === j ? 2 : 1);
              sum += value * weight;
              total += weight;
            }
          if (!total) continue;
          const mean = sum / total;
          result[k] = Number.isFinite(raw[k]) ? clamp(raw[k], mean - 0.006, mean + 0.008) : mean;
        }
    }
    const read = (i: number, j: number) => result[at(i, j)] || 0;
    return {
      ...contour,
      point(u, v, d) {
        const a = clamp(u, 0, 1) * nx,
          b = clamp(v, 0, 1) * ny;
        const i = Math.min(nx - 1, Math.floor(a)),
          j = Math.min(ny - 1, Math.floor(b));
        const offset = lerp(
          lerp(read(i, j), read(i + 1, j), a - i),
          lerp(read(i, j + 1), read(i + 1, j + 1), a - i),
          b - j,
        );
        const [x, y, z] = point(u, v, d);
        return [x + axis.x * offset, y + axis.y * offset, z + axis.z * offset];
      },
    };
  }
  const negative = form(-1),
    positive = form(1);
  if (!negative || !positive) return;
  return (side: number) => (side < 0 ? negative : positive);
}
