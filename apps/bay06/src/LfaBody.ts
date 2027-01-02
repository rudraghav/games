import * as T from 'three';
import { paintMat } from './Finish';
import type { Car, Panel, Tab } from './model';

type Point = [number, number, number];
type Pair = [number, number];
type Batch = { xyz: number[]; indices: number[] };
const batch = (): Batch => ({ xyz: [], indices: [] });

// Work in millimetres in the LFA shell's own coordinate frame. Project
// onto triangles still present after fitting the skirts, fascia and vents.
// Bucket by X to keep interactive paint previews cheap.
function projector(
  g: T.BufferGeometry,
  side: number,
  plane: 'side' | 'hood' | 'nose' | 'tail' = 'side',
) {
  const hood = plane === 'hood',
    end = plane === 'nose' ? -1 : plane === 'tail' ? 1 : 0;
  const p = g.attributes.localCar ?? g.attributes.position;
  const idx = g.index?.array;
  const buckets = new Map<number, number[][]>();
  const points = Array.from({ length: p.count }, (_, i) => {
    const y = 1000 * p.getY(i),
      z = side * 1000 * p.getZ(i);
    const x = 1000 * p.getX(i);
    return end ? [z, y, x * end] : [x, hood ? z : y, hood ? y : z];
  });
  const near = end ? (end < 0 ? 1900 : 1850) : hood ? 500 : 700;
  for (let i = 0; i < (idx?.length ?? p.count); i += 3) {
    const [ax, ay, az] = points[idx?.[i] ?? i],
      [bx, by, bz] = points[idx?.[i + 1] ?? i + 1],
      [cx, cy, cz] = points[idx?.[i + 2] ?? i + 2];
    if (Math.max(az, bz, cz) < near || (hood && Math.min(ax, bx, cx) > -700)) continue;
    const dx = bx - ax,
      dy = by - ay,
      ex = cx - ax,
      ey = cy - ay;
    const det = dx * ey - ex * dy;
    if (Math.abs(det) < 1e-6) continue;
    const tri = [ax, ay, az, dx, dy, bz - az, ex, ey, cz - az, det];
    for (
      let key = Math.floor(Math.min(ax, bx, cx) / 80);
      key <= Math.floor(Math.max(ax, bx, cx) / 80);
      key++
    ) {
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push(tri);
    }
  }
  return (x: number, v: number, lift: number): Point | undefined => {
    let hit = near;
    for (const [a, b, h, dx, dy, dz, ex, ey, ez, det] of buckets.get(Math.floor(x / 80)) ?? []) {
      const u = ((x - a) * ey - (v - b) * ex) / det;
      if (u < 0 || u > 1) continue;
      const t = ((v - b) * dx - (x - a) * dy) / det;
      if (t >= 0 && u + t <= 1) hit = Math.max(hit, h + dz * u + ez * t);
    }
    if (hit === near) return;
    if (end) return [end * (hit + lift), v, x * side];
    return hood ? [x, hit + lift, v * side] : [x, v, (hit + lift) * side];
  };
}

// Two sets of shallow diagonal blades follow the original stepped mesh,
// including its outer returns. Replacing the grille retires both layers.
function weave(
  grille: Batch,
  at: Project,
  start: number,
  end: number,
  bottom: number,
  top: number,
) {
  const height = top - bottom;
  for (const slope of [-0.68, 0.68]) {
    for (let x = start - height; x < end + height; x += 23) {
      sheet(grille, 1, Math.ceil(height / 12), (u, v) => {
        const z = x + slope * height * v + 3 * u;
        if (z < start || z > end) return;
        return at(z, bottom + v * height, slope > 0 ? 3 : 2);
      });
    }
  }
}
type Project = ReturnType<typeof projector>;

// Keep each hex on a single continuous face of the factory return.
// The rear grille shares its mesh with the floor and support brackets.
function honeycomb(
  out: Batch,
  at: Project,
  bottom: number,
  top: number,
  inside: number,
  outside: number,
) {
  const r = 15,
    pitch = Math.sqrt(3) * r;
  for (let row = 0; bottom + row * 1.5 * r < top; row++) {
    const y = bottom + row * 1.5 * r;
    for (let z = inside + ((row % 2) * pitch) / 2; z < outside; z += pitch) {
      const ring: Point[] = [];
      for (let i = 0; i < 6; i++) {
        const t = (i * Math.PI) / 3;
        for (const radius of [r, r - 2.6]) {
          const p = at(z + radius * Math.sin(t), y + radius * Math.cos(t), radius === r ? 2 : 3);
          if (p) ring.push(p);
        }
      }
      if (ring.length !== 12 || ring.some(([x], i) => Math.abs(x - ring[(i + 2) % 12][0]) > 30))
        continue;
      sheet(out, 6, 1, (u, v) => ring[(Math.round(6 * u) % 6) * 2 + v]);
    }
  }
}

// The central body panel is solid, sloping from X 2213 to 2235 mm.
// Fit a moulded triangular surround across that panel and carry its
// lower return under the car. Each rolled tip has a recessed black bore.
function tripleOutlet(surround: Batch, lips: Batch, bores: Batch) {
  const profile: Pair[] = [
    [178, 27],
    [181, 37],
    [188, 46],
    [202, 58],
    [224, 71],
    [246, 85],
    [268, 100],
    [290, 114],
    [312, 129],
    [334, 143],
    [352, 150],
    [368, 153],
    [389, 150],
    [408, 141],
    [422, 128],
    [432, 110],
    [437, 90],
  ];
  const face = (y: number) => 2222 + 0.14 * (y - 300);
  sheet(surround, 16, profile.length - 1, (u, v) => {
    const [y, r] = profile[Math.round(v * (profile.length - 1))];
    return [face(y), y, r * (2 * u - 1)];
  });
  for (const side of [-1, 1]) {
    sheet(surround, 19, profile.length - 1, (u, v) => {
      const [y, r] = profile[Math.round(v * (profile.length - 1))];
      return [face(y) - u * 430, y, side * r * (1 - 0.15 * u)];
    });
  }
  for (const [y, r] of [profile[0], profile.at(-1)!]) {
    sheet(surround, 19, 10, (u, v) => [face(y) - u * 430, y, r * (2 * v - 1) * (1 - 0.15 * u)]);
  }
  for (const [cy, cz] of [
    [361, -73],
    [361, 73],
    [254, 0],
  ]) {
    const end = cz === 0 ? 2255 : 2270;
    function lathe(out: Batch, rings: Pair[]) {
      sheet(out, 40, rings.length - 1, (u, v) => {
        const [radius, depth] = rings[Math.round(v * (rings.length - 1))];
        const y = cy + radius * Math.sin(2 * Math.PI * u);
        return [
          T.MathUtils.lerp(face(y) + 1, end, depth),
          y,
          cz + radius * Math.cos(2 * Math.PI * u),
        ];
      });
    }
    lathe(lips, [
      [50, -0.04],
      [50, 0.54],
      [49.5, 0.94],
      [48, 1],
      [45, 1],
      [43, 0.94],
      [43, 0.79],
    ]);
    lathe(bores, [
      [43, 0.8],
      [42, 0.35],
      [42, 0],
      [21, 0],
      [0, 0],
    ]);
  }
}

function sheet(
  out: Batch,
  cols: number,
  rows: number,
  point: (u: number, v: number) => Point | undefined,
) {
  const index: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const p = point(i / cols, j / rows);
      const k = index.length;
      index.push(p ? out.xyz.length / 3 : -1);
      if (!p) continue;
      out.xyz.push(...p);
      if (i && j) {
        const a = index[k - cols - 2],
          b = index[k - cols - 1],
          c = index[k - 1],
          d = index[k];
        if (a < 0 || b < 0 || c < 0) continue;
        out.indices.push(a, b, d, a, d, c);
      }
    }
}

// Fine shut lines follow the changing curvature of the retained skin.
function trace(batch: Batch, at: Project, width: number, path: Pair[]) {
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      dx = path[i][0] - x,
      dy = path[i][1] - y;
    const length = Math.hypot(dx, dy);
    sheet(batch, Math.ceil(length / 10), 1, (u, v) => {
      const d = (width * (v - 0.5)) / length;
      return at(x + dx * u - d * dy, y + dy * u + d * dx, 1.75);
    });
  }
}

function wingMirror(cap: Batch, seal: Batch, glass: Batch, side: number) {
  // Tapered pylon enters the top roll of the door, below the glazing.
  const foot = [
    [-290, 836, 843, 57, 25],
    [-294, 856, 856, 56, 23],
    [-272, 888, 887, 46, 18],
    [-256, 932, 921, 47, 22],
  ];
  sheet(seal, 24, foot.length - 1, (u, v) => {
    const [x, y, z, rx, rz] = foot[Math.round(v * (foot.length - 1))];
    return [x + rx * Math.sin(2 * Math.PI * u), y, side * (z + rz * Math.cos(2 * Math.PI * u))];
  });
  // Lofts in the direction of travel, curling back into a rubber gasket
  // and a slightly convex, inset silver backing facing the driver.
  function loft(out: Batch, rings: Pair[]) {
    sheet(out, 36, rings.length - 1, (u, v) => {
      const theta = u * 2 * Math.PI;
      const round = (a: number) => Math.sign(a) * Math.abs(a) ** 0.73;
      const h = round(Math.cos(theta)),
        w = round(Math.sin(theta));
      const [x, r] = rings[Math.round(v * (rings.length - 1))];
      return [
        x + 19 * w * r,
        954 + 56 * h * r - 12 * w * r,
        side * (963 + 107 * w * r - 5 * h * r),
      ];
    });
  }
  loft(cap, [
    [-350, 0],
    [-345, 0.37],
    [-328, 0.68],
    [-301, 0.87],
    [-266, 0.98],
    [-229, 1],
    [-211, 0.97],
    [-209, 0.926],
  ]);
  loft(seal, [
    [-211, 0.967],
    [-205, 0.909],
    [-205, 0.84],
    [-218, 0.82],
  ]);
  loft(glass, [
    [-213, 0.85],
    [-209, 0.62],
    [-206, 0.31],
    [-205, 0],
  ]);
}

export function dressLfaBody(body: T.Group, c: Car) {
  if (c.model !== 'lexulfastandard') return;
  const donor = body.getObjectByName('body_0');
  if (!(donor instanceof T.Mesh) || !donor.visible) return;
  const inserts = body.getObjectByName('trim_9');
  const gaps = batch(),
    duct = batch(),
    badge = batch(),
    vents = batch(),
    lips = batch(),
    bores = batch(),
    surround = batch(),
    marker = batch(),
    grille = batch(),
    caps = batch(),
    seals = batch(),
    glass = batch();
  const factoryRear = c.rearBumper === 'Stock' && c.exhaustStyle === 'Stock';
  if (factoryRear && !c.diffuser) tripleOutlet(surround, lips, bores);
  // Seat the oval and rolled chrome lip below the hood gap. The two
  // surfaces follow the rake of the nose, not a floating vertical plane.
  if (c.frontBumper === 'Stock') {
    const nose = projector(donor.geometry, 1, 'nose');
    function oval(out: Batch, inner: number, outer: number, depth: number) {
      sheet(out, 48, 5, (u, v) => {
        const angle = u * 2 * Math.PI,
          r = inner + v * (outer - inner);
        return nose(
          62 * r * Math.cos(angle),
          553 + 33 * r * Math.sin(angle),
          depth + 2 * Math.sin(v * Math.PI),
        );
      });
    }
    oval(gaps, 0, 1, 3);
    oval(badge, 0.86, 1, 7);
    sheet(badge, 14, 2, (u, v) => nose(-18 + 34 * u + 11 * v + 5 * u * u, 542 + 40 * u, 8));
    sheet(badge, 14, 2, (u, v) => nose(-18 + 65 * u, 542 + 6 * v, 8));
  }
  for (const side of [1, -1]) {
    if (inserts instanceof T.Mesh && inserts.visible) {
      const tail = projector(inserts.geometry, side, 'tail');
      honeycomb(vents, tail, 464, 778, 490, 824);
      if (factoryRear) honeycomb(vents, tail, 282, 408, 175, 770);
    }
    const at = projector(donor.geometry, side);
    const top = projector(donor.geometry, side, 'hood');
    wingMirror(caps, seals, glass, side);
    trace(gaps, at, 5, [
      [-602, 869],
      [-583, 814],
      [-571, 718],
      [-570, 500],
      [-579, 305],
      [-577, 250],
      [-562, 236],
      [-409, 234],
      [-94, 235],
      [110, 239],
      [223, 251],
    ]);
    trace(gaps, at, 5, [
      [667, 907],
      [693, 831],
      [707, 750],
      [706, 673],
      [688, 602],
      [671, 563],
    ]);
    trace(gaps, at, 6, [
      [-537, 877],
      [-315, 879],
      [-24, 884],
      [377, 902],
      [673, 921],
    ]);
    trace(gaps, top, 4, [
      [-2083, 400],
      [-1860, 530],
      [-1615, 620],
      [-1277, 667],
      [-960, 700],
      [-814, 691],
    ]);
    // The horizontal leading gap sits above the grille, below the lamp tips.
    if (c.frontBumper === 'Stock') {
      if (c.grilleStyle === 'Stock' && inserts instanceof T.Mesh && inserts.visible) {
        const nose = projector(inserts.geometry, side, 'nose');
        weave(grille, nose, 0, 472, 201, 361);
        weave(grille, nose, 607, 805, 198, 480);
      }
      sheet(gaps, 40, 3, (u, v) => top(-2144 + 59 * u * u + v * 16, 399 * u, 2));
      for (const [out, scale, lift] of [
        [gaps, 1, 2],
        [marker, 0.91, 4],
      ] as const) {
        sheet(out, 22, 5, (u, v) => {
          const width = Math.min(1, 0.22 + 9 * u, 0.14 + 5 * (1 - u));
          return at(
            -1830 + 155 * (u - 0.5) * scale,
            513 + 11 * u + width * (v - 0.5) * 40 * scale,
            lift + Math.sin(v * Math.PI),
          );
        });
      }
    }
    // Black return in the recessed brake duct. The forward lip sweeps
    // rearward by ~500 mm as it climbs. Stay inside the original cutout.
    sheet(duct, 14, 48, (u, t) => {
      // Concentrate stations at both rounded tips of the opening.
      const v = 0.5 - 0.5 * Math.cos(Math.PI * t);
      const y = 258 + 279 * v;
      const end = 302 + 398 * v;
      const breadth = 17 + (127 + 77 * v) * Math.sin(Math.PI * v) ** 0.68;
      return at(end - breadth * (1 - u), y, 2.2);
    });
    // Vertical radiator scoop just behind the side window. The stock
    // opening is a folded quad. Keep the crease along its two triangles.
    function scoop(u: number, v: number, lift: number): Point {
      const fold = Math.max(0, u + v - 1);
      return [
        820 + 131 * u + 64 * v + 77 * fold - lift,
        918 - 20 * u + 93 * v - 12 * fold,
        side * (703 + 115 * u - 52 * v - 33 * fold),
      ];
    }
    sheet(duct, 12, 12, (u, v) => scoop(u, v, 2));
    for (let i = 1; i < 6; i++)
      sheet(grille, 12, 1, (u, v) => scoop(u, (i - 0.11 * v) / 6, 4 + 2 * v));
    // Recess along the inner hood vents, with transverse slats.
    if (c.hoodScoop === 'Stock' && inserts instanceof T.Mesh && inserts.visible) {
      const recess = projector(inserts.geometry, side, 'hood');
      for (let i = 0; i < 10; i++)
        sheet(grille, 1, 8, (u, v) => recess(-1358 + 25 * i + 5 * u, 240 + 135 * v, 3 + u));
    }
  }
  function add(name: string, b: Batch, m: T.Material, tab: Tab, panel?: Panel) {
    if (!b.indices.length) {
      m.dispose();
      return;
    }
    m.side = T.DoubleSide;
    const g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        b.xyz.map((x) => x * 0.001),
        3,
      ),
    );
    g.setIndex(b.indices);
    g.computeVertexNormals();
    if (panel) g.setAttribute('localCar', g.attributes.position.clone());
    const mesh = new T.Mesh(g, m);
    mesh.name = 'lfa_' + name;
    mesh.userData = { tab, panel };
    if (b === lips || b === bores || b === surround) {
      g.setAttribute('localCar', g.attributes.position.clone());
      mesh.userData.partRanges = [{ part: 'exhaustStyle', first: 0, end: b.indices.length / 3 }];
    }
    body.add(mesh);
  }
  const trim = (color: string, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  add('shuts', gaps, trim('#10131a', 0.18, 0.64), 'Body');
  add('ducts', duct, trim('#06090c', 0.08, 0.86), 'Parts');
  add('nose_badge', badge, trim('#e4e8ec', 0.84, 0.16), 'Body');
  add('vent_fins', grille, trim('#42474b', 0.62, 0.42), 'Parts');
  add('marker', marker, trim('#f0640a', 0.19, 0.24), 'Lights');
  add('rear_grilles', vents, trim('#373c43', 0.54, 0.45), 'Parts');
  add('outlet_surround', surround, trim('#171a20', 0.38, 0.4), 'Parts');
  add('tailpipes', lips, trim(c.exhaust, 0.91, 0.18), 'Parts');
  add('bores', bores, trim('#040508', 0.1, 0.85), 'Parts');
  add('mirror_caps', caps, paintMat(c, c.Mirrors || c.paint, 'Mirrors'), 'Paint', 'Mirrors');
  add('mirror_seals', seals, trim(c.trim, 0.15, 0.42), 'Body');
  add('mirror_glass', glass, trim('#d6e2ec', 0.93, 0.077), 'Paint', 'Mirrors');
}
