import * as T from 'three';
import type { Car } from './model';
import { splitReviewedParts, type Partition } from './FactorySpoiler';
import { sedanLens, turnedReflector } from './YarisLights';

// The clear mouldings and the pressed reflectors are distinct islands
// in one engineering part. Preserve every triangle of both assemblies.
const housings: Partition[] = [
  [
    'headlight_cover',
    8909,
    16261,
    3707317578,
    {
      headlight_reflector_camry: [0, 4236, 8130, 8756, 12980, 16254, 16255, 16261],
    },
  ],
];

function front(body: T.Group, c: Car) {
  const cover = body.getObjectByName('headlight_cover');
  if (!(cover instanceof T.Mesh) || !cover.visible || !splitReviewedParts(body, housings)) return;
  const { glass, tint } = sedanLens(cover, c);
  cover.material = glass;
  const back = body.getObjectByName('headlight_reflector_camry') as T.Mesh;
  back.material = new T.MeshStandardMaterial({
    color: '#454b55',
    metalness: 0.65,
    roughness: 0.32,
    side: T.DoubleSide,
  });
  const group = new T.Group();
  group.name = 'Camry headlights';
  body.add(group);
  const metal = new T.MeshStandardMaterial({
    color: '#e1e4e8',
    metalness: 0.89,
    roughness: 0.18,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const liner = new T.MeshStandardMaterial({
    color: '#18191e',
    metalness: 0.43,
    roughness: 0.4,
    side: T.DoubleSide,
  });
  const beam = new T.MeshPhysicalMaterial({
    color: tint,
    emissive: tint,
    emissiveIntensity: c.lamps ? 3.05 : 0.055,
    metalness: 0.43,
    roughness: 0.12,
    clearcoat: 1,
    side: T.DoubleSide,
  });
  const amber = new T.MeshPhysicalMaterial({
    color: '#f78818',
    emissive: '#ff7208',
    emissiveIntensity: c.lamps ? 0.62 : 0.062,
    roughness: 0.23,
    clearcoat: 1,
    side: T.DoubleSide,
  });
  for (const s of [-1, 1]) {
    // (x,y,z) in millimetres followed by dx/dy and dx/dz of the adjoining cover.
    function unit(
      mount: [number, number, number, number, number],
      r: number,
      depth: number,
      kind: 'main' | 'dip' | 'turn',
    ) {
      function ring(name: string, mat: T.Material, rows: [number, number, number][]) {
        const piece = new T.Mesh(turnedReflector(mount, s, rows), mat);
        piece.name = name;
        piece.userData.tab = 'Lights';
        group.add(piece);
      }
      ring('Reflector tub', liner, [
        [r, depth, 1],
        [r, 1, 1],
        [r - 3, -1, 1],
        [r - 6, 0, 1],
        [r - 6, depth - 2, 1],
        [0, depth - 2, 1],
      ]);
      ring('Headlamp facets', metal, [
        [r - 2, 2, 0.4],
        [r - 3, -1, 1],
        [r - 5, -1, 0.8],
        [r - 6, 2, 0.38],
        [r - 9, 5, 1],
        [r * 0.49, depth * 0.55, 0.57],
        [r * 0.22, depth * 0.72, 0.97],
        [0, depth * 0.76, 0.43],
      ]);
      if (kind === 'dip') {
        ring('Cutoff shroud', liner, [
          [34, 21, 1],
          [34, 3, 1],
          [31, 0, 1],
          [26, 0, 1],
          [24, 22, 1],
        ]);
        ring('Chrome projector ring', metal, [
          [33, 3, 0.6],
          [32, 0, 1],
          [31, -2, 0.78],
          [27, -2, 1],
          [25, 1, 0.42],
          [25, 8, 0.6],
        ]);
        ring('Camry low beam', beam, [
          [0, -9, 1],
          [9, -8, 1],
          [17, -5, 1],
          [23, 0, 1],
          [26, 5, 1],
        ]);
      } else if (kind === 'main') {
        ring('Camry high beam', beam, [
          [0, 8, 1],
          [8, 10, 1],
          [12, 17, 1],
          [12, 22, 1],
        ]);
      } else {
        ring('Indicator', amber, [
          [0, 1, 1],
          [13, 1, 1],
          [20, 2, 1],
          [23, 7, 1],
        ]);
      }
    }
    unit([-2181, 706, 548, 0.54, 0.35], 50, 34, 'main');
    unit([-2122, 706, 670, 0.68, 0.51], 60, 57, 'dip');
    unit([-2010, 739, 781, 0.6, 1.5], 35, 35, 'turn');
  }
}

// The trunk lid has a separate stepped recess around each open bulb port.
// Each station records height, inboard and outboard edges and outer depths.
const lid = [
  [843, 413, 580, 2280, 2260],
  [848, 389, 583, 2289, 2261],
  [859, 379, 586, 2293, 2264],
  [890, 375, 596, 2296, 2261],
  [906, 379, 601, 2297, 2259],
  [919, 392, 604, 2293, 2257],
  [932, 413, 607, 2289, 2254],
  [942, 489, 610, 2276, 2251],
  [949, 540, 613, 2260, 2249],
  [953, 580, 614, 2251, 2246],
];
function boot(s: number) {
  const p: number[] = [],
    idx: number[] = [];
  const n = 25;
  for (const [i, [y, a, b, x1, x2]] of lid.entries()) {
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const x = T.MathUtils.lerp(x1, x2, u) + 11 * u * (1 - u);
      const z = T.MathUtils.lerp(a, b, u);
      p.push(x / 1000, y / 1000, (s * z) / 1000);
      const k = p.length / 3 - 1;
      if (i && j) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  }
  // Turn all four edges into the body instead of leaving a floating sheet.
  const rim = [
    ...Array.from({ length: n }, (_, i) => i),
    ...lid.map((_, i) => i * (n + 1) + n),
    ...Array.from({ length: n }, (_, i) => lid.length * (n + 1) - 2 - i),
    ...lid.slice(1, -1).map((_, i) => (lid.length - 2 - i) * (n + 1)),
  ];
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i] * 3,
      b = rim[(i + 1) % rim.length] * 3;
    const k = p.length / 3;
    for (const depth of [0, 0.068])
      for (const v of [a, b]) p.push(p[v] - depth, p[v + 1], p[v + 2]);
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A common moulded optic spans the native rear lenses and the new lid
// returns. Project in vehicle space so the clear band meets across the gap.
const w = 384,
  h = 192;
function prisms(style: Car['tailStyle']) {
  const pixels = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const z = 350 + (480 * (i + 0.5)) / w,
        y = 720 + (260 * (j + 0.5)) / h;
      const inner = z < 606;
      const mid = 888 + Math.max(0, z - 590) * 0.064;
      const d = Math.abs(y - mid);
      const band = inner ? 19 : 25;
      const ruby = d > band;
      const seam = Math.abs(d - band) < 2 || Math.abs(d - band - 6) < 1.2;
      const bulb = Math.hypot((z - 674) * 0.89, y - 830);
      const stripe = ruby ? Math.cos(y * 1.12) : Math.cos(z * 1.15);
      const gain = seam
        ? 0.13
        : 0.84 +
          0.135 * stripe +
          0.078 * Math.cos(y * 0.47) +
          (ruby && bulb < 34 ? 0.17 * Math.cos(bulb * 0.57) : 0);
      // The boot has its own pair of open reversing-light pockets.
      // Keep the white strip and echo the outer lamp inside the new bezel.
      const pattern = style === 'Pixel array' || style === 'Sequential LED';
      const sweep = style === 'Double sweep' || style === 'Blade stack';
      const led = Math.abs(d - 27) < 4 || (sweep && Math.abs(d - 39) < 3);
      const lit = led && (!pattern || z % 17 > 3);
      const rgb =
        style !== 'Stock'
          ? lit
            ? [255, 38, 34]
            : d < 10
              ? [189, 201, 212]
              : style === 'Blackout'
                ? [22, 21, 28]
                : [74, 9, 18]
          : ruby
            ? [202, 14, 24]
            : z > 705
              ? [246, 142, 31]
              : [192, 206, 215];
      const offset = (j * w + i) * 4;
      for (let c = 0; c < 3; c++) pixels[offset + c] = Math.min(255, gain * rgb[c]);
      pixels[offset + 3] = 255;
    }
  const texture = new T.DataTexture(pixels, w, h);
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function finish(mesh: T.Mesh, mat: T.Material) {
  const g = mesh.geometry;
  const p = g.attributes.position;
  const uv = new Float32Array(2 * p.count);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (Math.abs(p.getZ(i)) - 0.35) / 0.48;
    uv[i * 2 + 1] = (p.getY(i) - 0.72) / 0.26;
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  mesh.material = mat;
  mesh.userData.tab = 'Lights';
}

export function dressCamryLights(body: T.Group, c: Car) {
  if (c.model !== 'toycamry12') return;
  if (c.headlightStyle === 'Stock' && !body.getObjectByName('Camry headlights')) front(body, c);
  const tail = body.getObjectByName('taillight_rear');
  const stock = c.tailStyle === 'Stock';
  if (
    body.getObjectByName('Camry boot lenses') ||
    body.getObjectByName('Camry auxiliary lenses') ||
    !body.getObjectByName('body_boot') ||
    !(tail instanceof T.Mesh) ||
    (stock &&
      (!tail.visible ||
        tail.geometry.attributes.position.count !== 5682 ||
        tail.geometry.index?.count !== 29880))
  )
    return;
  const map = prisms(c.tailStyle);
  const lens = new T.MeshPhysicalMaterial({
    map,
    emissiveMap: map,
    emissive: c.lamps ? '#ff3629' : '#fff0ee',
    emissiveIntensity: c.lamps ? 1.98 : 0.085,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
    metalness: 0.21,
    roughness: 0.26,
    side: T.DoubleSide,
  });
  if (stock) {
    tail.geometry = tail.geometry.clone();
    tail.geometry.userData = { ...tail.geometry.userData, shared: false };
    finish(tail, lens);
  }
  const group = new T.Group();
  group.name = stock ? 'Camry boot lenses' : 'Camry auxiliary lenses';
  for (const s of [-1, 1]) {
    const pane = new T.Mesh(boot(s), lens);
    pane.name = stock ? 'Inner lens' : 'Reversing lens';
    finish(pane, lens);
    group.add(pane);
  }
  body.add(group);
}
