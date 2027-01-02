import * as T from 'three';
import type { Car } from './model';
import { roadster } from './Miata';
import { stockCoordinates } from './Replace';

type Point = { x: number; y: number; z: number };
type Lens = { faces: Point[][]; start: number; end: number };

// The NA has no separately named lenses. Its two front parking lamps and
// two tail lamps are islands in the same dark trim as the side mouldings.
function lens(mesh: T.Mesh, pose: T.Matrix4, front: boolean, side: number): Lens | undefined {
  const p = stockCoordinates(mesh, pose);
  const index = mesh.geometry.index?.array;
  const faces: Point[][] = [];
  let start = Infinity,
    end = -Infinity;
  for (let i = 0; i + 2 < (index?.length ?? p.count); i += 3) {
    const face: Point[] = [];
    for (let j = 0; j < 3; j++) {
      const k = index?.[i + j] ?? i + j;
      const x = p.getX(k),
        y = p.getY(k),
        z = p.getZ(k) * side;
      if (
        z < 0.33 ||
        z > 0.706 ||
        (front ? x > -1.78 || y < 0.518 || y > 0.594 : x < 1.66 || y < 0.595 || y > 0.744)
      )
        break;
      face.push({ x, y, z });
    }
    if (face.length !== 3) continue;
    faces.push(face);
    for (const q of face) {
      start = Math.min(start, q.z);
      end = Math.max(end, q.z);
    }
  }
  if (end - start < 0.2) return;
  // The original exposed margin doubles as the black perimeter gasket.
  return { faces, start: start + 0.008, end: end - 0.008 };
}

// Cut through the actual triangles at a particular lateral station. Both
// the outline and the depth under each prism are measured independently.
function section(lens: Lens, u: number, front: boolean) {
  const z = T.MathUtils.lerp(lens.start, lens.end, u);
  const segments: Point[][] = [];
  let high = -Infinity,
    low = Infinity;
  for (const tri of lens.faces) {
    const line: Point[] = [];
    for (let j = 0; j < 3; j++) {
      const a = tri[j],
        b = tri[(j + 1) % 3];
      if (a.z <= z === b.z <= z) continue;
      const t = (z - a.z) / (b.z - a.z);
      const y = T.MathUtils.lerp(a.y, b.y, t);
      low = Math.min(low, y);
      high = Math.max(high, y);
      line.push({ x: T.MathUtils.lerp(a.x, b.x, t), y, z });
    }
    if (line.length === 2) segments.push(line);
  }
  if (high - low < 0.005) return;
  const margin = Math.min((high - low) * 0.2, front ? 0.0035 : 0.006);
  return (v: number) => {
    const y = T.MathUtils.lerp(low + margin, high - margin, v);
    let depth = -Infinity;
    for (const [a, b] of segments) {
      if (a.y === b.y) continue;
      const t = (y - a.y) / (b.y - a.y);
      if (t >= -1e-6 && t <= 1.000001)
        depth = Math.max(depth, (front ? -1 : 1) * T.MathUtils.lerp(a.x, b.x, t));
    }
    if (!Number.isFinite(depth)) return;
    return { x: depth, y, z };
  };
}

type Zone = {
  name: string;
  start: number;
  end: number;
  low: number;
  high: number;
  color: string;
  running: boolean;
};
const frontZones: Zone[] = [
  { name: 'Parking lens', start: 0, end: 0.671, low: 0, high: 1, color: '#e3e6dc', running: true },
  {
    name: 'Front indicator',
    start: 0.683,
    end: 1,
    low: 0,
    high: 1,
    color: '#fc8314',
    running: false,
  },
];
const rearZones: Zone[] = [
  { name: 'Tail lens', start: 0, end: 0.637, low: 0, high: 1, color: '#cc0715', running: true },
  {
    name: 'Rear indicator',
    start: 0.652,
    end: 1,
    low: 0.437,
    high: 1,
    color: '#f7740b',
    running: false,
  },
  {
    name: 'Reverse lens',
    start: 0.652,
    end: 1,
    low: 0,
    high: 0.398,
    color: '#e2e4dd',
    running: false,
  },
];

function mould(lens: Lens, front: boolean, side: number, zone: Zone) {
  const columns = zone.running ? 48 : 26,
    rows = front ? 10 : 16;
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= columns; i++) {
    const u = i / columns;
    const sample = section(lens, T.MathUtils.lerp(zone.start, zone.end, u), front);
    if (!sample) return;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const q = sample(T.MathUtils.lerp(zone.low, zone.high, v));
      if (!q) return;
      // Clear raised ribs and the shallow reflector bowl taper into the
      // seal. At its highest point the glass stands under 6 mm proud.
      const rim = Math.min(1, i, j, columns - i, rows - j);
      const dome = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      const rib = i % 2;
      // Turn the perimeter half a millimetre into the original gasket
      // so that grazing views cannot see behind the moulded lens.
      const lift = rim ? 0.00235 + 0.0026 * dome + 0.0007 * rib : -0.0005;
      positions.push((front ? -1 : 1) * (q.x + lift), q.y, q.z * side);
      const reflector = Math.exp(-((u - 0.47) ** 2 * 21 + (v - 0.52) ** 2 * 14));
      const gain = 0.46 + rim * (0.16 + 0.11 * rib + 0.12 * (j % 2) + 0.46 * reflector);
      colors.push(gain, gain, gain);
      if (i === columns || j === rows) continue;
      const a = i * (rows + 1) + j,
        b = a + rows + 1;
      if (front ? side > 0 : side < 0) indices.push(a, b, a + 1, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function dressRoadster(body: T.Group, c: Car) {
  if (c.model !== roadster) return;
  const trim = body.getObjectByName('trim_2');
  if (!(trim instanceof T.Mesh) || !trim.visible) return;
  body.updateWorldMatrix(true, true);
  const pose = body.matrixWorld.clone().invert();
  for (const front of [true, false]) {
    if (
      front
        ? c.frontBumper !== 'Stock' || c.headlightStyle !== 'Stock'
        : c.rearBumper !== 'Stock' || c.tailStyle !== 'Stock'
    )
      continue;
    const pair = [-1, 1].map((side) => lens(trim, pose, front, side));
    if (!pair[0] || !pair[1]) continue;
    for (const zone of front ? frontZones : rearZones) {
      const left = mould(pair[0], front, -1, zone),
        right = mould(pair[1], front, 1, zone);
      if (!left || !right) {
        left?.dispose();
        right?.dispose();
        continue;
      }
      const color = new T.Color(zone.color);
      if (c.lensTint === 'Smoke') color.multiplyScalar(0.32);
      const lit = c.lamps && zone.running;
      const material = new T.MeshPhysicalMaterial({
        color,
        vertexColors: true,
        metalness: 0.19,
        roughness: 0.21,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        emissive: lit && front ? new T.Color(c.light) : color,
        emissiveIntensity: lit ? (front ? 0.72 : 1.9) : 0.055,
      });
      for (const g of [left, right]) {
        const mesh = new T.Mesh(g, material);
        mesh.name = zone.name;
        mesh.userData.tab = 'Lights';
        body.add(mesh);
      }
    }
  }
}
