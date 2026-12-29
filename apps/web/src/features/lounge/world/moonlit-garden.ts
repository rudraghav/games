import { BufferGeometry, CircleGeometry, Float32BufferAttribute } from 'three';
import type { Masonry } from './venue-architecture';
import { benchRect, trail } from './model/floor-plan';
import {
  bamboo,
  crossings,
  gardenPlan,
  moon,
  paths,
  ring,
  rocks,
  shore,
  stones,
  trees,
} from './model/garden';
import { salon } from './model/layout';
import { between, seeded } from './model/random';

/**
 * How the moonlit garden looks. Its shape is in `model/garden.ts`; nothing here decides where
 * anyone can walk. The ground is painted once, in metres. Standing things join the room's one
 * furniture batch.
 */
const tau = Math.PI * 2;
const { bounds } = salon;
type Brush = CanvasRenderingContext2D;

function blob(c: Brush, x: number, z: number, r: number, ink: string, ratio = 1, turn = 0) {
  c.fillStyle = ink;
  c.beginPath();
  c.ellipse(x, z, r, r * ratio, turn, 0, tau);
  c.fill();
}

/** A worn paving stone: a many-sided slab with a lit north-west edge and a dark joint. */
function slab(c: Brush, r: () => number, x: number, z: number, size: number, ink: string) {
  const turn = r() * tau;
  const sides = 6 + Math.floor(r() * 3);
  const outline = Array.from({ length: sides }, (_, i) => {
    const a = turn + (i * tau) / sides;
    const far = size * (0.86 + r() * 0.2);
    return [Math.cos(a) * far, Math.sin(a) * far * 0.9];
  });
  const draw = (dx: number, dz: number, fill: string) => {
    c.beginPath();
    for (const [px, pz] of outline) c.lineTo(x + px + dx, z + pz + dz);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  draw(0.035, -0.02, '#10231f8c');
  draw(-0.02, 0.018, '#c4d2c05e');
  draw(0, 0, ink);
}

export function paintGarden(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d');
  if (!c) return;
  const r = seeded(4107);
  const range = (min: number, max: number) => between(r, min, max);
  const anywhere = () =>
    [range(bounds.minX, bounds.maxX), range(bounds.minZ, bounds.maxZ)] as const;
  c.save();
  c.scale(canvas.width / (bounds.maxX - bounds.minX), canvas.height / (bounds.maxZ - bounds.minZ));
  c.translate(-bounds.minX, -bounds.minZ);

  // Moss and short grass in soft drifts, never a pattern.
  c.fillStyle = '#558762';
  c.fillRect(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  for (let i = 0; i < 260; i++) {
    const [x, z] = anywhere();
    const ink = ['#3c6a4f', '#5d8a5c', '#46755b', '#6b9362'][i % 4];
    blob(c, x, z, range(0.5, 1.9), ink + '4d', range(0.4, 0.9), r() * tau);
  }
  const trails = paths.map(({ line, width }) => ({ far: trail(line), width }));
  const gap = (x: number, z: number) =>
    Math.min(...trails.map(({ far, width }) => far(x, z) - width / 2));
  c.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const [x, z] = anywhere();
    const long = range(0.05, 0.15);
    c.strokeStyle = i % 3 ? '#87ab6f54' : '#26493f66';
    c.lineWidth = range(0.014, 0.03);
    c.beginPath();
    c.moveTo(x, z);
    c.lineTo(x + range(-0.05, 0.05), z - long);
    c.stroke();
  }

  // Clover and daisies in loose patches.
  for (let i = 0; i < 46; i++) {
    const [x, z] = anywhere();
    for (let k = 0; k < 14; k++)
      blob(
        c,
        x + range(-0.7, 0.7) * r(),
        z + range(-0.6, 0.6) * r(),
        range(0.022, 0.045),
        ['#f4f1dc', '#a8cf86', '#cfe3a4', '#f2d9a0'][(i + k) % 4] + 'cc',
      );
  }

  // Packed earth under the paving, feathered into the grass. One stroke for the whole network,
  // so that crossings do not darken.
  for (const [spread, ink] of [
    [0.5, '#45715330'],
    [0.26, '#4a6a5570'],
    [0.04, '#64705f'],
  ] as const)
    for (const width of new Set(paths.map((path) => path.width))) {
      c.strokeStyle = ink;
      c.lineWidth = width + spread;
      c.lineJoin = 'round';
      c.beginPath();
      for (const path of paths) {
        if (path.width !== width) continue;
        path.line.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
      }
      c.stroke();
    }
  // Stones laid by eye: large ones first, then small ones in the gaps.
  const laid: [number, number, number][] = [];
  for (let i = 0; i < 16000; i++) {
    const { line, width } = paths[Math.floor(r() * paths.length)];
    const [px, pz] = line[Math.floor(r() * line.length)];
    const x = px + range(-1, 1) * (width / 2 + 0.4);
    const z = pz + range(-1, 1) * (width / 2 + 0.4);
    const size = i < 5000 ? range(0.24, 0.4) : range(0.09, 0.2);
    if (gap(x, z) > -size * 0.5 || shore(x, z) < size) continue;
    if (laid.some(([a, b, s]) => Math.hypot(a - x, b - z) < (s + size) * 0.92)) continue;
    laid.push([x, z, size]);
  }
  laid.forEach(([x, z, size], i) =>
    slab(c, r, x, z, size, ['#9aa99d', '#87978f', '#a8b1a0', '#909d98'][i % 4]),
  );

  // Raked gravel round each table. The rings lead the eye in and mark where a table's group sits.
  for (const { x, z } of Object.values(gardenPlan.tables)) {
    blob(c, x, z, 2.78, '#2c4a40a6');
    blob(c, x, z, 2.7, '#b0b19b');
    for (let i = 0; i < 520; i++) {
      const a = r() * tau;
      const far = Math.sqrt(r()) * 2.66;
      blob(
        c,
        x + far * Math.cos(a),
        z + far * Math.sin(a),
        range(0.012, 0.03),
        i % 2 ? '#d6d3bb73' : '#6671677a',
      );
    }
    for (let far = 1.35; far < 2.66; far += 0.17) {
      c.lineWidth = 0.035;
      c.strokeStyle = '#6d776c8c';
      c.beginPath();
      c.arc(x, z, far, 0, tau);
      c.stroke();
      c.strokeStyle = '#e0dcc478';
      c.beginPath();
      c.arc(x - 0.02, z + 0.035, far, 0, tau);
      c.stroke();
    }
  }

  // Low timber floors in the two nooks and under the bench at the west end.
  for (const [x, z, w, d] of [
    [7.9, -9.8, 4.6, 3.9],
    [-6.5, 9.7, 6.2, 3.3],
    [-16.4, 1.4, 2.7, 5],
  ]) {
    c.fillStyle = '#1b302b8c';
    c.fillRect(x - w / 2 - 0.05, z - d / 2 - 0.1, w + 0.16, d + 0.16);
    const wide = w > d;
    const n = Math.round((wide ? d : w) / 0.3);
    for (let i = 0; i < n; i++) {
      c.fillStyle = ['#8b6a4d', '#7c5c45', '#967353'][Math.floor(r() * 3)];
      if (wide) c.fillRect(x - w / 2, z - d / 2 + (i * d) / n, w, d / n - 0.03);
      else c.fillRect(x - w / 2 + (i * w) / n, z - d / 2, w / n - 0.03, d);
    }
  }

  // Fallen petals and leaves.
  for (const [x, z, kind] of trees) {
    if (kind === 'pine') continue;
    const inks =
      kind === 'plum' ? ['#f4c3cf', '#e79db2', '#fbe1e4'] : ['#e8733a', '#c9432f', '#f0a04a'];
    for (let i = 0; i < 210; i++) {
      const a = r() * tau;
      const far = 0.4 + 2.5 * r() ** 0.8;
      blob(
        c,
        x + far * Math.cos(a),
        z + far * Math.sin(a),
        range(0.025, 0.06),
        inks[i % 3] + 'd9',
        0.6,
        r() * 3,
      );
    }
  }

  // The bed of the pond: silt, then pebbles that thin out towards the deep middle.
  for (let i = 0; i < 26000; i++) {
    const [x, z] = anywhere();
    const far = shore(x, z);
    if (far > 0.35) continue;
    if (i < 6000) blob(c, x, z, range(0.2, 0.5), i % 2 ? '#40605499' : '#4d6c5a99', 0.8, r() * tau);
    else if (r() < Math.exp(far * 0.75))
      blob(
        c,
        x,
        z,
        range(0.05, 0.16),
        ['#7f9384', '#5f7a6f', '#a09f86', '#50695f', '#8b8a78'][i % 5],
        range(0.62, 0.95),
        r() * tau,
      );
  }

  // Decking. Boards fan out around the pool and run across each bridge.
  c.save();
  c.translate(moon.x, moon.z);
  blob(c, 0, 0, ring.outer, '#38261f');
  const boards = 64;
  for (let i = 0; i < boards; i++) {
    const a = (i * tau) / boards;
    const half = tau / boards / 2 - 0.006;
    c.beginPath();
    c.arc(0, 0, ring.outer - 0.03, a - half, a + half);
    c.arc(0, 0, ring.inner + 0.03, a + half * 0.94, a - half * 0.94, true);
    c.closePath();
    c.fillStyle = ['#a07b58', '#91694b', '#a98461', '#9a7352'][Math.floor(r() * 4)];
    c.fill();
    c.strokeStyle = '#5f41304d';
    c.lineWidth = 0.018;
    for (let k = 0; k < 2; k++) {
      const b = a + range(-half, half) * 0.6;
      c.beginPath();
      c.moveTo(Math.cos(b) * range(1.5, 2), Math.sin(b) * range(1.5, 2));
      c.lineTo(Math.cos(b) * range(2.6, 3.2), Math.sin(b) * range(2.6, 3.2));
      c.stroke();
    }
  }
  for (const far of [ring.inner + 0.09, ring.outer - 0.1]) {
    c.lineWidth = 0.17;
    c.strokeStyle = '#6a4934';
    c.beginPath();
    c.arc(0, 0, far, 0, tau);
    c.stroke();
  }
  c.restore();
  for (const { line, width } of [crossings.east, crossings.north]) {
    const [[ax, az], [bx, bz]] = line;
    const long = Math.hypot(bx - ax, bz - az);
    c.save();
    c.translate(ax, az);
    c.rotate(Math.atan2(bz - az, bx - ax));
    c.fillStyle = '#38261f';
    c.fillRect(0, -width / 2, long, width);
    const n = Math.round(long / 0.27);
    for (let i = 0; i < n; i++) {
      c.fillStyle = ['#a07b58', '#8e674a', '#ab8763'][Math.floor(r() * 3)];
      c.fillRect((i * long) / n + 0.012, -width / 2, long / n - 0.03, width);
    }
    c.restore();
  }
  for (const [x, z, size] of stones) {
    slab(c, r, x, z, size, '#87958d');
    blob(c, x - size * 0.2, z + size * 0.15, size * 0.5, '#a9b3a54d', 0.6, r() * tau);
  }
  c.restore();
}

type At = [number, number, number];
const bark = '#5a4236';
const needles = ['#2f6a50', '#3b7c59', '#28594b'];

function pine(m: Masonry, r: () => number, x: number, z: number) {
  // A trained pine: a leaning trunk that turns back on itself, with flat clouds of needles.
  const lean = x < 0 ? 1 : -1;
  const joints: At[] = [
    [x, 0, z],
    [x + 0.5 * lean, 1.05, z + 0.12],
    [x + 0.12 * lean, 2.1, z - 0.08],
    [x + 0.42 * lean, 3.05, z],
  ];
  for (let i = 1; i < joints.length; i++)
    m.branch(bark, joints[i - 1], joints[i], 0.24 - 0.05 * i, 0.19 - 0.05 * i);
  const clouds: [number, number, number, number][] = [
    [1.15, 1.35, 0.3, 0.78],
    [-0.75, 1.95, 0.12, 0.72],
    [1.05, 2.5, -0.2, 0.7],
    [-0.35, 3, 0.1, 0.66],
    [0.45, 3.6, 0, 0.82],
  ];
  clouds.forEach(([dx, y, dz, size], i) => {
    const at: At = [x + dx * lean, y, z + dz];
    m.branch(bark, joints[Math.min(3, 1 + Math.floor(i / 2))], [at[0], y - 0.1, at[2]], 0.07, 0.04);
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 4 + i;
      m.oval(
        needles[(i + k) % 3],
        [
          at[0] + Math.cos(a) * size * 0.45,
          y + 0.07 * (k % 2) + r() * 0.05,
          at[2] + Math.sin(a) * size * 0.32,
        ],
        [size * 0.62, 0.2, size * 0.52],
        a,
        0,
        8,
      );
    }
  });
}

function plum(m: Masonry, r: () => number, x: number, z: number) {
  m.branch(bark, [x, 0, z], [x + 0.18, 1.25, z], 0.17, 0.12);
  const petals = ['#f0b6c4', '#dd8fa8', '#f6d2d6', '#c97893'];
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6 + r();
    const far = between(r, 0.5, 1.05);
    const tip: At = [x + 0.18 + Math.cos(a) * far, between(r, 2, 2.9), z + Math.sin(a) * far * 0.8];
    m.branch(bark, [x + 0.18, 1.2, z], tip, 0.075, 0.025);
    for (let k = 0; k < 5; k++)
      m.oval(
        petals[(i + k) % 4],
        [
          tip[0] + between(r, -0.4, 0.4),
          tip[1] + between(r, -0.22, 0.3),
          tip[2] + between(r, -0.35, 0.35),
        ],
        [between(r, 0.2, 0.36), between(r, 0.15, 0.25), between(r, 0.2, 0.34)],
        a,
        0,
        6,
      );
  }
}

function maple(m: Masonry, r: () => number, x: number, z: number) {
  // Low and wide, with leaves in flat layers.
  m.branch(bark, [x, 0, z], [x + 0.3, 1.2, z - 0.1], 0.2, 0.15);
  const inks = ['#d9542f', '#e98238', '#b93a30', '#f2a84c'];
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9 + r() * 0.5;
    const far = i % 3 ? between(r, 0.8, 1.35) : 0.3;
    const y = i % 3 ? between(r, 1.7, 2.3) : between(r, 2.4, 2.75);
    const tip: At = [x + 0.3 + Math.cos(a) * far, y, z - 0.1 + Math.sin(a) * far * 0.8];
    m.branch(bark, [x + 0.3, 1.15, z - 0.1], tip, 0.07, 0.025);
    for (let k = 0; k < 5; k++)
      m.oval(
        inks[(i + k) % 4],
        [
          tip[0] + between(r, -0.42, 0.42),
          y + between(r, -0.06, 0.16),
          tip[2] + between(r, -0.36, 0.36),
        ],
        [between(r, 0.24, 0.42), 0.1, between(r, 0.22, 0.36)],
        a,
        between(r, -0.2, 0.2),
        6,
      );
  }
}

function rock(m: Masonry, r: () => number, x: number, z: number, size: number) {
  const tones = ['#6f807b', '#5d6e6c', '#82918a'];
  for (let i = 0; i < 2; i++)
    m.oval(
      tones[(i + Math.round(size * 10)) % 3],
      [x + i * size * 0.5, size * 0.22, z - i * size * 0.3],
      [size * (1 - 0.35 * i), size * (0.62 - 0.2 * i), size * (0.8 - 0.25 * i)],
      r() * 3,
      0.12,
      7,
    );
  m.oval(
    '#5f8a57',
    [x - size * 0.12, size * 0.66, z - size * 0.08],
    [size * 0.6, size * 0.2, size * 0.45],
    r() * 3,
    0,
    7,
  );
}

/** A wall panel with a round opening. The hole is real, so the painted wood shows through it. */
function opening(w: number, h: number, cy: number, radius: number) {
  const n = 48;
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i * tau) / n;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const reach = Math.min(
      w / 2 / Math.max(Math.abs(dx), 1e-6),
      (dy > 0 ? h - cy : cy) / Math.max(Math.abs(dy), 1e-6),
    );
    at.push(dx * radius, cy + dy * radius, 0, dx * reach, cy + dy * reach, 0);
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function moonGate(m: Masonry) {
  // The stream comes in under a round gate in a lime-washed wall.
  const x = -4.5;
  const z = -11.62;
  m.add(opening(6.6, 4.15, 2.02, 1.72), '#fff6e2', [x, 0, z]);
  for (const [far, tube, ink] of [
    [1.72, 0.12, '#76867f'],
    [1.9, 0.05, '#93a197'],
  ] as const) {
    m.rim(ink, far, tube, 2.02, Math.PI / 2, x, z + 0.03);
  }
  for (const s of [-1, 1]) {
    m.box('#76867f', x + s * 3.3, 2.05, z, 0.22, 4.1, 0.3);
    for (let k = 0; k < 3; k++)
      m.box('#8f9a8c', x + s * 2.62, 0.18 + k * 0.03, z + 0.05, 1.2, 0.36, 0.16);
  }
  // Tiled coping.
  m.box('#2d4742', x, 4.2, z, 7, 0.16, 0.56);
  for (let i = -11; i <= 11; i++)
    m.box(i % 2 ? '#3d5c54' : '#35524b', x + i * 0.3, 4.32, z + 0.02, 0.24, 0.15, 0.62);
  m.box('#4c6b61', x, 4.45, z, 7, 0.12, 0.18);
  // The fall behind the gate: water over a dark ledge, with rocks at its lip.
  m.box('#24403f', x, 0.62, z - 0.3, 3.3, 1.24, 0.12);
  for (let i = -6; i <= 6; i++)
    m.box(
      ['#8fc9c8', '#74b3b8', '#a8dad4'][(i + 6) % 3],
      x + i * 0.17,
      0.56,
      z - 0.2 + 0.02 * (i % 2),
      0.175,
      1.12 - 0.035 * Math.abs(i),
      0.03,
    );
  for (const [dx, r] of [
    [-1.3, 0.34],
    [-0.75, 0.2],
    [0.05, 0.15],
    [0.7, 0.22],
    [1.25, 0.36],
  ])
    m.oval('#6f807b', [x + dx, 1.14, z - 0.22], [r * 1.2, r * 0.72, 0.14], 0, 0, 7);
}

function stoneLantern(m: Masonry, x: number, z: number, lamp: string) {
  m.pot('#5c6d68', x, 0.07, z, 0.24, 0.31, 0.14, 6);
  m.pot('#71827b', x, 0.36, z, 0.09, 0.13, 0.46, 6);
  m.pot('#8b9a90', x, 0.63, z, 0.27, 0.17, 0.11, 6);
  m.box(lamp, x, 0.83, z, 0.29, 0.31, 0.29);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) m.box('#5c6d68', x + a * 0.15, 0.83, z + b * 0.15, 0.06, 0.31, 0.06);
  m.pot('#71827b', x, 1.07, z, 0.12, 0.39, 0.19, 6);
  m.oval('#8b9a90', [x, 1.22, z], [0.075, 0.09, 0.075], 0, 0, 6);
}

function bench(m: Masonry, r: () => number, i: number) {
  const b = gardenPlan.benches[i];
  const { minX, maxX, minZ, maxZ } = benchRect(b);
  const w = maxX - minX;
  const d = maxZ - minZ;
  m.box('#33261f', b.x, 0.14, b.z, w - 0.26, 0.28, d - 0.26);
  m.box('#6b4c37', b.x, 0.31, b.z, w, 0.08, d);
  const along = w > d;
  const n = along ? Math.round(w / 1.25) : Math.round(d / 1.1);
  const pitch = (along ? w : d) / n;
  for (let k = 0; k < n; k++) {
    const at = (k - (n - 1) / 2) * pitch;
    const [ink, light] = [
      ['#2f5a62', '#437680'],
      ['#74404f', '#915764'],
      ['#4a6b4b', '#618458'],
    ][(k + i) % 3];
    const x = b.x + (along ? at : 0.07);
    const z = b.z + (along ? 0.05 : at);
    const cw = along ? pitch - 0.1 : 1.22;
    const cd = along ? 1.22 : pitch - 0.1;
    // A plump square cushion: a wide base, a softer top and one stitched button.
    m.box(ink, x, 0.4, z, cw, 0.1, cd);
    m.box(light, x, 0.452, z, cw - 0.13, 0.016, cd - 0.13);
    m.oval(ink, [x, 0.462, z], [0.05, 0.012, 0.05], 0, 0, 6);
  }
  // Backs only where they stay clear of both camera sides.
  if (b.facing === 'south' || b.facing === 'east') {
    const back = b.facing === 'south';
    for (let k = 0; k < (back ? 13 : Math.round(d / 0.3)); k++) {
      const count = back ? 13 : Math.round(d / 0.3);
      const at = (k - (count - 1) / 2) * ((back ? w : d) / count);
      const high = back ? 1.15 : 0.82;
      m.pot(
        k % 2 ? '#7d9a5c' : '#97ae68',
        back ? b.x + at : minX + 0.08,
        high / 2 + 0.1 + r() * 0.05,
        back ? minZ + 0.08 : b.z + at,
        0.055,
        0.06,
        high,
        5,
      );
    }
  }
}

function screen(m: Masonry, r: () => number, at: (typeof bamboo)[number]) {
  const along = at.w > at.d;
  const length = along ? at.w : at.d;
  // The southern screen is nearest the camera. Keep it low enough to see over.
  const high = along ? 0.85 : 2.15;
  const n = Math.round(length / 0.19);
  for (let i = 0; i < n; i++) {
    const t = (i - (n - 1) / 2) * (length / n);
    const x = at.x + (along ? t : between(r, -0.12, 0.12));
    const z = at.z + (along ? between(r, -0.08, 0.08) : t);
    const top = high * between(r, 0.82, 1.12);
    m.pot(i % 3 ? '#7f9f5d' : '#a3b96f', x, top / 2, z, 0.045, 0.055, top, 5);
    if (!along && i % 2 === 0)
      for (let k = 0; k < 2; k++)
        m.oval(
          '#5f9460',
          [x + between(r, -0.2, 0.2), top - 0.12 * k, z + between(r, -0.2, 0.2)],
          [0.3, 0.08, 0.13],
          r() * 3,
          0.3,
          6,
        );
  }
}

/** Shrubs along the walls, deeper in the corners, with azaleas among them. */
function border(m: Masonry, r: () => number) {
  const greens = ['#3f7355', '#2f6350', '#558561', '#39695a'];
  const shrub = (x: number, z: number, size: number, i: number) => {
    // A clipped mound with two smaller ones leaning on it, never a row of equal balls.
    const parts = [
      [0, 0, 1],
      [0.62, 0.18, 0.62],
      [-0.5, 0.26, 0.54],
    ].slice(0, 1 + Math.floor(r() * 3));
    parts.forEach(([dx, dz, k], j) =>
      m.oval(
        greens[(i + j) % 4],
        [x + dx * size, size * k * 0.36, z + dz * size],
        [size * k * between(r, 0.95, 1.2), size * k * 0.72, size * k * 0.88],
        r() * 3,
        0,
        9,
      ),
    );
    if (i % 5 === 1)
      for (let k = 0; k < 9; k++) {
        const a = r() * tau;
        const far = 0.25 + 0.5 * r();
        m.oval(
          k % 2 ? '#e58ea6' : '#f3bfcb',
          [
            x + Math.cos(a) * size * far,
            size * (1.08 - 0.62 * far * far),
            z + Math.sin(a) * size * far * 0.8,
          ],
          [0.085, 0.05, 0.085],
          0,
          0,
          5,
        );
      }
  };
  let i = 0;
  const clear = (x: number, z: number) =>
    shore(x, z) > 0.75 &&
    Math.abs(x + 4.5) > 3.4 + (z > -10 ? -9 : 0) &&
    !gardenPlan.benches.some((b) => {
      const rect = benchRect(b);
      return (
        x > rect.minX - 0.6 && x < rect.maxX + 0.6 && z > rect.minZ - 0.6 && z < rect.maxZ + 0.6
      );
    }) &&
    !bamboo.some((b) => Math.abs(b.x - x) < b.w / 2 + 0.5 && Math.abs(b.z - z) < b.d / 2 + 0.5);
  for (let x = -17.2; x <= 17.3; x += 0.95) {
    if (clear(x, -11.5))
      shrub(x + between(r, -0.3, 0.3), -11.5 + between(r, -0.1, 0.35), between(r, 0.42, 0.86), i++);
    // Low along the near edge: these must never hide a seat.
    if (clear(x, 11.72)) shrub(x + between(r, -0.3, 0.3), 11.68, between(r, 0.2, 0.42), i++);
  }
  for (let z = -10.6; z <= 11; z += 0.95) {
    if (clear(-17.55, z)) shrub(-17.5, z + between(r, -0.3, 0.3), between(r, 0.28, 0.56), i++);
    if (z < -6.2 || (z > 7.6 && z < 11.2))
      shrub(17.4, z + between(r, -0.3, 0.3), between(r, 0.34, 0.68), i++);
  }
}

/** Reeds, irises and lily pads: what makes the edge of the water look planted. */
function waterside(m: Masonry, r: () => number) {
  const beds: [number, number, number][] = [
    [-8.9, 3.9, 9],
    [-7.4, 4.9, 8],
    [-3.6, 6, 8],
    [3.3, 5.55, 9],
    [4.2, 3.4, 7],
    [3.9, -2.1, 8],
    [-5.4, -2.3, 8],
    [-6.1, -4.3, 7],
    [-2.1, -3.9, 6],
    [-9.2, 0.1, 6],
  ];
  for (const [x, z, n] of beds)
    for (let i = 0; i < n; i++) {
      const px = x + between(r, -0.55, 0.55);
      const pz = z + between(r, -0.35, 0.35);
      const high = between(r, 0.5, 1.05);
      m.branch(
        i % 2 ? '#6d9c63' : '#8bb06b',
        [px, 0, pz],
        [px + between(r, -0.16, 0.16), high, pz + between(r, -0.1, 0.1)],
        0.035,
        0.012,
      );
      if (i % 4 === 0) m.oval('#8a63a8', [px, high + 0.02, pz], [0.09, 0.075, 0.09], 0, 0, 5);
      else if (i % 4 === 2) m.pot('#6b4632', px, high, pz, 0.035, 0.035, 0.2, 5);
    }
  const pads: [number, number, number][] = [
    [-7.9, 3.25, 0.34],
    [-7.25, 3.75, 0.27],
    [-8.35, 2.75, 0.22],
    [-6.5, 3.95, 0.3],
    [-3.3, 4.75, 0.33],
    [-2.5, 5.1, 0.25],
    [-3.95, 4.2, 0.22],
    [2.75, 4.6, 0.33],
    [2.1, 4.95, 0.24],
    [3.3, 4.05, 0.22],
    [-3.55, -3.4, 0.27],
    [-2.9, -3.05, 0.2],
    [-7.1, 0.3, 0.26],
  ];
  pads.forEach(([x, z, size], i) => {
    // A pad with the notch every lily leaf has.
    m.add(
      new CircleGeometry(size, 14, 0.25, tau - 0.5).rotateX(-Math.PI / 2).rotateY(i * 1.7),
      i % 3 ? '#5f9a5e' : '#7bb069',
      [x, 0.014 + 0.002 * (i % 2), z],
    );
    if (i % 4) return;
    for (let k = 0; k < 7; k++) {
      const a = (k * tau) / 7;
      m.oval(
        k % 2 ? '#f9d9df' : '#ef9fb5',
        [x + 0.1 * Math.cos(a), 0.09, z + 0.1 * Math.sin(a)],
        [0.055, 0.04, 0.12],
        Math.PI / 2 - a,
        -0.6,
        6,
      );
    }
    m.oval('#f4ce6b', [x, 0.12, z], [0.05, 0.035, 0.05], 0, 0, 6);
  });
}

function rails(m: Masonry) {
  // Vermilion on the one bridge people have to find. Dark kerbs on the way in from the door.
  const [[ax, az], [bx, bz]] = crossings.north.line;
  const long = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / long;
  const uz = (bz - az) / long;
  const turn = -Math.atan2(uz, ux);
  for (const s of [-1, 1]) {
    const side = (s * crossings.north.width) / 2;
    const at = (t: number): [number, number] => [ax + ux * t - uz * side, az + uz * t + ux * side];
    for (let i = 0; i <= 4; i++) {
      const [x, z] = at(0.15 + ((long - 0.3) * i) / 4);
      m.pot('#a63d2c', x, 0.28, z, 0.075, 0.085, 0.58, 6);
      m.pot('#e0b368', x, 0.6, z, 0.04, 0.09, 0.09, 6);
    }
    const [mx, mz] = at(long / 2);
    m.box('#bf4a35', mx, 0.46, mz, long - 0.2, 0.085, 0.1, turn);
    m.box('#8d3427', mx, 0.2, mz, long - 0.2, 0.06, 0.07, turn);
  }
  const [[cx, cz], [dx, dz]] = crossings.east.line;
  const run = Math.hypot(dx - cx, dz - cz);
  for (const s of [-1, 1])
    m.box(
      '#59402f',
      (cx + dx) / 2 + 0.2,
      0.06,
      (cz + dz) / 2 + (s * crossings.east.width) / 2,
      run - 0.7,
      0.13,
      0.13,
      -Math.atan2(dz - cz, dx - cx),
    );
  // Posts and a bamboo handrail at the pool, with a gap where the food bowls hang.
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12 + 0.13;
    m.pot(
      '#59402f',
      moon.x + 1.4 * Math.cos(a),
      0.14,
      moon.z + 1.4 * Math.sin(a),
      0.05,
      0.06,
      0.3,
      6,
    );
  }
  m.rim('#a9b873', 1.4, 0.038, 0.27, 0, moon.x, moon.z);
  // Fish food, on opposite sides of the pool so one bowl faces each camera.
  for (const a of [0.62, 0.62 + Math.PI]) {
    const x = moon.x + 1.46 * Math.cos(a);
    const z = moon.z + 1.46 * Math.sin(a);
    m.pot('#59402f', x, 0.2, z, 0.07, 0.09, 0.42, 6);
    m.pot('#c9743f', x, 0.45, z, 0.2, 0.11, 0.13, 10);
    m.pot('#f0c878', x, 0.52, z, 0.165, 0.165, 0.02, 10);
    m.branch('#e6cf9c', [x, 0.52, z], [x + 0.24, 0.72, z - 0.1], 0.022, 0.022);
  }
}

export function gardenScenery(m: Masonry, lamp: string) {
  const r = seeded(918);
  moonGate(m);
  border(m, r);
  for (const [x, z, size] of rocks) rock(m, r, x, z, size);
  for (const [x, z, kind] of trees)
    if (kind === 'pine') pine(m, r, x, z);
    else if (kind === 'plum') plum(m, r, x, z);
    else maple(m, r, x, z);
  for (const at of bamboo) screen(m, r, at);
  gardenPlan.benches.forEach((_, i) => bench(m, r, i));
  waterside(m, r);
  rails(m);
  for (const { x, z } of gardenPlan.lamps) stoneLantern(m, x, z, lamp);
}
