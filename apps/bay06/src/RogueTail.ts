import * as T from 'three';
import { guides, lightGuides } from './LightGuides';
import type { Car } from './model';
import type { Contour } from './LensSurface';

// Section plane (mm), low and high Y, then nine X intersections through the
// original glass. The hatch uses Z planes. The wing banks around the corner
// so its sections run obliquely at Z + 2200 - X to avoid a folded projection.
type Station = [number, number, number, ...number[]];
const wing: Station[] = [
  [749, 1163, 1263, 2118.8, 2119.7, 2119.3, 2117.4, 2117.6, 2114.1, 2109.7, 2104.4, 2098.1],
  [784, 1132, 1297, 2103.7, 2106.2, 2107.5, 2104.4, 2106.1, 2099.8, 2091.5, 2081.2, 2068.6],
  [854, 1129, 1309, 2074.7, 2080.3, 2081.6, 2076.5, 2082.1, 2075.2, 2065.6, 2053.5, 2038.9],
  [924, 1127, 1312, 2037.6, 2046.0, 2047.1, 2040.7, 2039.8, 2029.7, 2016.6, 2000.7, 1982.8],
  [994, 1126, 1311, 1990.2, 1991.9, 1991.7, 1988.3, 1980.7, 1969.4, 1955.2, 1938.6, 1921.0],
  [1064, 1122, 1294, 1935.2, 1935.3, 1933.9, 1930.3, 1923.6, 1913.0, 1899.7, 1884.3, 1868.2],
  [1134, 1117, 1257, 1877.5, 1876.9, 1875.0, 1872.3, 1867.9, 1861.0, 1851.4, 1840.0, 1827.4],
  [1204, 1121, 1223, 1816.0, 1815.2, 1813.2, 1810.8, 1807.6, 1803.6, 1798.1, 1790.8, 1782.1],
  [1250, 1151, 1200, 1768.5, 1768.0, 1766.8, 1765.1, 1763.1, 1760.9, 1758.3, 1755.3, 1751.6],
];
const hatch: Station[] = [
  [443, 1225, 1241, 2192.7, 2192.4, 2192.1, 2191.7, 2191.2, 2190.7, 2190.1, 2189.3, 2188.4],
  [470, 1201, 1247, 2192.6, 2192.0, 2191.3, 2190.6, 2189.4, 2188.0, 2186.3, 2184.3, 2182.0],
  [497, 1175, 1259, 2189.8, 2191.3, 2191.1, 2188.9, 2187.1, 2184.0, 2179.4, 2174.0, 2167.6],
  [524, 1153, 1269, 2183.9, 2185.7, 2187.1, 2186.0, 2182.5, 2176.9, 2169.8, 2161.5, 2151.3],
  [551, 1143, 1279, 2174.4, 2176.6, 2178.0, 2178.7, 2173.1, 2166.2, 2157.2, 2146.4, 2133.0],
  [578, 1141, 1288, 2163.5, 2165.9, 2167.3, 2165.1, 2161.3, 2153.1, 2142.6, 2129.8, 2113.2],
  [605, 1140, 1296, 2151.4, 2154.0, 2155.5, 2150.8, 2148.4, 2139.0, 2127.0, 2112.5, 2094.2],
  [630, 1139, 1302, 2139.0, 2141.9, 2143.5, 2138.7, 2135.9, 2125.6, 2112.4, 2096.4, 2076.4],
];

const { lerp, clamp } = T.MathUtils;
function row<T>(list: T[], value: number) {
  const t = clamp(value, 0, 1) * (list.length - 1),
    i = Math.min(list.length - 2, Math.floor(t));
  return [list[i], list[i + 1], t - i] as const;
}
function facePoint(sections: Station[]): Contour['point'] {
  const bent = sections === wing;
  return (u, v, d) => {
    const [a, b, t] = row(sections, u);
    const where = lerp(a[0], b[0], t);
    const y = lerp(lerp(a[1], b[1], t), lerp(a[2], b[2], t), v);
    const r = clamp(v, 0, 1) * 8,
      i = Math.min(7, Math.floor(r));
    const depth = (p: Station) => lerp(p[i + 3], p[i + 4], r - i);
    const x = lerp(depth(a), depth(b), t);
    const z = bent ? where + x - 2200 : where;
    // A diagonal relief follows the wing across its return to the side.
    const relief = bent ? d * Math.SQRT1_2 : d;
    return [
      (x - 2100) * 0.001 + relief,
      (y - 1210) * 0.001,
      (z - 640) * 0.001 + (bent ? relief : 0),
    ];
  };
}
type Finish = T.MeshStandardMaterial;
function formed(face: T.Group, c: Car, point: Contour['point'], beam: Finish, outer: boolean) {
  const housing = new T.MeshStandardMaterial({
    color: '#17141e',
    roughness: 0.31,
    metalness: 0.48,
  });
  const alloy = new T.MeshStandardMaterial({ color: '#a2a8ad', roughness: 0.21, metalness: 0.86 });
  const smoke = c.lensTint === 'Smoke';
  const glass = new T.MeshPhysicalMaterial({
    color: smoke ? '#1a2435' : '#c00913',
    transparent: true,
    depthWrite: false,
    opacity: smoke ? 0.4 : 0.14,
    clearcoat: 0.99,
    roughness: 0.11,
  });
  const amber = new T.MeshStandardMaterial({
    color: '#ff9927',
    emissive: '#ff750c',
    emissiveIntensity: c.lamps ? 1.9 : 0.08,
  });
  // Batch the rails and ring sections by material. The sequential LEDs
  // deliberately use individual materials so their phase can differ.
  type Batch = { positions: number[]; indices: number[]; name: string };
  const batches = new Map<Finish, Batch>();
  function patch(
    mat: Finish,
    name: string,
    n: number,
    m: number,
    fn: (u: number, v: number) => [number, number, number],
  ) {
    const batch: Batch = batches.get(mat) ?? { positions: [], indices: [], name };
    batches.set(mat, batch);
    const first = batch.positions.length / 3;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        batch.positions.push(...fn(i / n, j / m));
        if (i === n || j === m) continue;
        const p = first + j * (n + 1) + i;
        batch.indices.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2);
      }
  }
  patch(housing, 'Tail housing', 40, 12, (u, v) => point(u, v, 0.008));
  for (const edge of [0, 1]) {
    patch(housing, 'Tail housing', 40, 1, (u, t) => point(u, edge, 0.008 - 0.021 * t));
    patch(housing, 'Tail housing', 1, 12, (t, v) => point(edge, v, 0.008 - 0.021 * t));
  }
  function rail(
    mat: Finish,
    l: number,
    r: number,
    y: number,
    h: number,
    slope = 0,
    shift = 0,
    name = 'Tail signal',
  ) {
    patch(
      mat,
      name,
      Math.max(5, Math.ceil(38 * (r - l))),
      Math.max(4, Math.round(h * 12)),
      (i, j) =>
        point(
          lerp(l, r, i) + (j - 0.5) * shift,
          y + (j - 0.5) * h + slope * (i - 0.5),
          0.012 + 0.003 * Math.sin(j * Math.PI),
        ),
    );
  }
  function ring(mat: Finish, u: number, w: number, h: number, inner: number, d = 0.013) {
    patch(mat, 'Tail signal', 64, 4, (i, j) => {
      const a = i * Math.PI * 2,
        t = lerp(inner, 1, j);
      return point(
        u + w * Math.cos(a) * t,
        0.5 + h * Math.sin(a) * t,
        d + 0.002 * Math.sin(j * Math.PI),
      );
    });
  }
  switch (c.tailStyle) {
    case 'Twin rings':
      for (const x of [0.29, 0.723]) {
        ring(alloy, x, 0.207, 0.402, 0.88, 0.009);
        ring(beam, x, 0.189, 0.359, 0.68);
        ring(beam, x, 0.074, 0.138, 0);
      }
      break;
    case 'Heritage':
      for (const x of [0.28, 0.712]) {
        ring(alloy, x, 0.212, 0.398, 0.88, 0.009);
        ring(x === 0.28 ? amber : beam, x, 0.192, 0.36, 0);
        ring(alloy, x, 0.08, 0.156, 0.64, 0.016);
      }
      break;
    case 'Blackout':
      if (!c.lamps) beam.color.multiplyScalar(0.13);
      rail(beam, 0.09, 0.91, 0.35, 0.084);
      break;
    case 'Triple fin':
      for (let i = 0; i < 3; i++)
        rail(beam, 0.09 + 0.29 * i, 0.303 + 0.29 * i, 0.5, i === 1 ? 0.73 : 0.56, 0, 0.064);
      break;
    case 'Chevron':
      for (let i = 0; i < 3; i++)
        for (const s of [-1, 1])
          rail(
            i === 2 ? amber : beam,
            0.069 + 0.29 * i,
            0.31 + 0.29 * i,
            0.5 + s * 0.12,
            0.102,
            -0.241 * s,
          );
      break;
    case 'Circuit':
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 3; j++)
          rail(beam, 0.065 + 0.128 * i, 0.158 + 0.128 * i, 0.26 + j * 0.24, 0.158);
      break;
    case 'Infinity':
      for (const size of [1, 0.68, 0.365])
        ring(beam, 0.5, 0.451 * size, 0.402 * size, 1 - 0.12 / size);
      break;
    case 'Louvres':
      for (const y of [0.22, 0.48, 0.74]) {
        rail(beam, 0.068, 0.932, y, 0.152);
        rail(alloy, 0.062, 0.938, y + 0.115, 0.072);
      }
      break;
    case 'Sequential LED':
      rail(beam, 0.063, 0.936, 0.224, 0.09);
      for (let i = 0; i < 7; i++)
        rail(
          beam.clone(),
          0.067 + i * 0.126,
          0.161 + i * 0.126,
          0.578,
          0.39,
          0,
          0.04,
          'Indicator segment',
        );
      break;
  }
  for (const edge of [0, 1]) {
    patch(glass, 'Tail glass', 40, 1, (u, t) => point(u, edge, 0.008 + 0.011 * t));
    patch(glass, 'Tail glass', 1, 12, (t, v) => point(edge, v, 0.008 + 0.011 * t));
  }
  patch(glass, 'Tail glass', 40, 12, (u, v) =>
    point(u, v, 0.019 + 0.003 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)),
  );
  let step = outer ? 7 : 0;
  for (const [mat, { positions, indices, name }] of batches) {
    mat.side = T.DoubleSide;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const obj = new T.Mesh(g, mat);
    obj.userData.tab = 'Lights';
    obj.name = name;
    face.add(obj);
    if (
      name === 'Indicator segment' &&
      c.lamps &&
      !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      const index = step++;
      obj.onBeforeRender = () => {
        const phase = performance.now() % 1480;
        const active = phase > (index * 675) / 14 && phase < 945;
        mat.emissive.copy(active ? amber.emissive : beam.emissive);
        mat.emissiveIntensity = active ? 3.9 : 0.18;
      };
    }
  }
}

export function fitRogueTail(body: T.Group, c: Car) {
  fitTailSections(body, c, [2.1, 1.21, 0.64], 1.117, [
    { point: facePoint(hatch), width: 0.194, height: 0.153 },
    { point: facePoint(wing), width: 0.382, height: 0.153 },
  ]);
}

type Section = { point: Contour['point']; width: number; height: number };
// Both T32 and XW50 have separate faces for the forward and returning
// branches. One edit transforms the complete pair around a shared pivot.
export function fitTailSections(
  body: T.Group,
  c: Car,
  [x, y, z]: [number, number, number],
  bottom: number,
  sections: [Section, Section],
) {
  const adjust = c.lampFit.rear;
  const guide = guides.find((g) => g === c.tailStyle);
  const smoke = c.lensTint === 'Smoke';
  const tint = smoke ? '#7f0e19' : '#fa1525';
  for (const side of [-1, 1]) {
    const holder = new T.Group(),
      face = new T.Group();
    holder.name = 'rear ' + c.tailStyle;
    if (side > 0) holder.userData.lamp = 'rear';
    holder.userData.seat = 'measured';
    holder.userData.bottom = y + adjust.lift / 1000 - ((y - bottom) * adjust.height) / 100;
    holder.position.set(
      x + adjust.depth / 1000,
      y + adjust.lift / 1000,
      side * (z + adjust.side / 1000),
    );
    holder.scale.z = side;
    face.scale.set(1, adjust.height / 100, adjust.width / 100);
    face.rotation.set(
      0,
      -T.MathUtils.degToRad(adjust.angle),
      T.MathUtils.degToRad(adjust.tilt),
      'YXZ',
    );
    holder.add(face);
    body.add(holder);
    for (const section of sections) {
      const beam = new T.MeshStandardMaterial({
        color: tint,
        emissive: tint,
        emissiveIntensity: c.lamps ? (smoke ? 1.25 : 2.95) : 0.055,
        metalness: 0.24,
        roughness: 0.124,
      });
      const { point, width, height } = section;
      if (guide)
        lightGuides(
          face,
          guide,
          true,
          c.lamps,
          smoke,
          width,
          height,
          false,
          beam,
          { point },
          c.rearBezel,
          c.paint,
        );
      else formed(face, c, point, beam, section === sections[1]);
    }
  }
}
