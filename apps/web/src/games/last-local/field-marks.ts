import { Pixels } from './arcade-tiles';

// Things to steer by on the open grass: a cracked road, ploughed rows, graves, a flooded hollow.
// All of it is painted flat, because nothing on the field is ever in the way.

/** Pixels in one unit of ground, the same as the grass. */
const unit = 20;
const wide = 14 * unit,
  high = 11 * unit;
const tau = Math.PI * 2;

type Paint = (c: CanvasRenderingContext2D, pick: (n: number) => number) => void;

function stream(seed: number) {
  return (range: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * range);
  };
}

function blot(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  strength: string,
) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + strength);
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
/** A soft, uneven stain, wider than it is tall. */
function stain(
  c: CanvasRenderingContext2D,
  pick: (n: number) => number,
  rx: number,
  ry: number,
  color: string,
) {
  for (let i = 0; i < 26; i++) {
    const a = pick(628) / 100,
      d = pick(74) / 100;
    blot(c, Math.cos(a) * rx * d, Math.sin(a) * ry * d, 24 + pick(24), color, '48');
  }
}
function tuft(c: CanvasRenderingContext2D, pick: (n: number) => number, x: number, y: number) {
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = ['#2c4230', '#6f7c4a', '#a39a5e', '#3b5239'][i];
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + i - 2, y);
    c.quadraticCurveTo(x + i - 2, y - 4, x + 2 * i - 2 + pick(3), y - 6 - pick(4));
    c.stroke();
  }
}

type Spot = (n: number) => [x: number, y: number, along: number];

/** Short, curved, half-clear brush strokes: the same hand that painted the grass. */
function brush(
  c: CanvasRenderingContext2D,
  pick: (n: number) => number,
  count: number,
  spot: Spot,
  colors: string[],
  length = 9,
  width = 2.4,
  loose = 1,
) {
  c.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const [x, y, along] = spot(i);
    const a = along + (loose * (pick(100) - 50)) / 90,
      l = length * (0.5 + pick(100) / 100);
    c.strokeStyle = colors[pick(colors.length)];
    c.lineWidth = width * (0.4 + pick(90) / 100);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + Math.cos(a) * l * 0.5 + pick(4) - 2,
      y + Math.sin(a) * l * 0.5 + pick(4) - 2,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
    );
    c.stroke();
  }
}
/** Grass growing back over the edge of something `rx` by `ry`. */
function overgrow(
  c: CanvasRenderingContext2D,
  pick: (n: number) => number,
  count: number,
  x: number,
  y: number,
  rx: number,
  ry: number,
) {
  brush(
    c,
    pick,
    count,
    () => {
      const a = pick(628) / 100,
        d = 0.88 + pick(34) / 100;
      return [x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, -1.35];
    },
    ['#34492fb0', '#4a5c37a0', '#6d7a4688', '#26382890'],
    8,
    1.6,
  );
}

const rows: Paint = (c, pick) => {
  stain(c, pick, 105, 72, '#2c2419');
  for (let i = -6; i <= 6; i++) {
    const half = 100 - Math.abs(i) * 7;
    const line =
      (dy: number): Spot =>
      () => {
        const x = pick(2 * half) - half;
        return [x, i * 13 + dy + 3 * Math.sin(x / 40 + i) + pick(4) - 2, 0];
      };
    brush(c, pick, 34, line(3), ['#14150f60', '#1b1a1250'], 18, 4.2, 0.25);
    brush(c, pick, 30, line(-2), ['#5a492f60', '#6d583a48', '#4b3d2860'], 16, 3, 0.25);
    brush(c, pick, 12, line(-3), ['#a08f5a78', '#c0aa6660'], 6, 1.3);
  }
  overgrow(c, pick, 90, 0, 0, 104, 80);
};

const burnt: Paint = (c, pick) => {
  stain(c, pick, 82, 56, '#0d0c0c');
  stain(c, pick, 40, 26, '#0a0808');
  for (let i = 0; i < 70; i++) {
    const a = pick(628) / 100,
      d = 20 + pick(80);
    c.strokeStyle = pick(3) ? '#08070760' : '#6c635850';
    c.lineWidth = 1 + pick(2);
    c.beginPath();
    c.moveTo(Math.cos(a) * d, Math.sin(a) * d * 0.68);
    c.lineTo(Math.cos(a) * (d + 8 + pick(12)), Math.sin(a) * (d + 10) * 0.68);
    c.stroke();
  }
  blot(c, -6, 4, 40, '#6b230c', '90');
  for (let i = 0; i < 46; i++) {
    const a = pick(628) / 100,
      d = pick(44);
    c.fillStyle = ['#ff8a2f', '#ffce62', '#d3461c'][pick(3)];
    c.fillRect(Math.cos(a) * d - 6, Math.sin(a) * d * 0.62 + 4, 1 + pick(3), 1 + pick(2));
  }
  // Two charred beams, fallen across each other.
  for (const [angle, length] of [
    [0.35, 74],
    [-0.62, 58],
  ]) {
    c.save();
    c.rotate(angle);
    c.fillStyle = '#040404a0';
    c.fillRect(-length / 2 + 2, 0, length, 9);
    c.fillStyle = '#1d1917';
    c.fillRect(-length / 2, -4, length, 8);
    c.fillStyle = '#4a4039';
    c.fillRect(-length / 2, -4, length, 1.6);
    c.fillStyle = '#ff7b2b';
    for (let i = 0; i < 6; i++)
      c.fillRect(-length / 2 + pick(length), -1 + pick(4), 4 + pick(5), 1.2);
    c.restore();
  }
};

const hollow: Paint = (c, pick) => {
  stain(c, pick, 96, 62, '#1a1c15');
  const shape = (grow: number) => {
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * tau,
        r = 1 + 0.13 * Math.sin(3 * a + 1) + 0.08 * Math.sin(5 * a);
      c.lineTo(Math.cos(a) * (76 + grow) * r, Math.sin(a) * (45 + grow) * r);
    }
    c.closePath();
  };
  const bank: Spot = () => {
    const a = pick(628) / 100,
      r = 1 + 0.13 * Math.sin(3 * a + 1) + 0.08 * Math.sin(5 * a);
    return [Math.cos(a) * 80 * r, Math.sin(a) * 48 * r, a + tau / 4];
  };
  brush(c, pick, 190, bank, ['#2e2a1cb0', '#40372498', '#23251aa0'], 16, 7);
  shape(0);
  const water = c.createLinearGradient(-50, -50, 50, 55);
  water.addColorStop(0, '#12263a');
  water.addColorStop(0.5, '#274a60');
  water.addColorStop(1, '#0d1b29');
  c.fillStyle = water;
  c.fill();
  c.save();
  shape(-2);
  c.clip();
  // The moon, broken up by ripples.
  for (let i = 0; i < 9; i++) {
    const y = -15 + i * 3.4,
      half = 13 * Math.sqrt(Math.max(0, 1 - ((i - 4) / 5) ** 2)) + pick(4);
    c.fillStyle = i % 2 ? '#dce7d6c8' : '#a9c6c99a';
    c.fillRect(18 - half + pick(4), y, 2 * half, 1.8);
  }
  for (let i = 0; i < 22; i++) {
    c.strokeStyle = pick(2) ? '#6f9aa466' : '#0a151f88';
    c.lineWidth = 1;
    const x = pick(140) - 70,
      y = pick(80) - 40;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 9, y - 2, x + 20, y);
    c.stroke();
  }
  c.restore();
  for (let i = 0; i < 34; i++) {
    const a = pick(628) / 100;
    tuft(c, pick, Math.cos(a) * (82 + pick(12)), Math.sin(a) * (50 + pick(9)));
  }
};

const graves: Paint = (c, pick) => {
  stain(c, pick, 96, 62, '#1b2118');
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 4; i++) {
      if (row === 1 && i === 2) continue;
      c.save();
      c.translate(-72 + i * 47 + pick(10), -26 + row * 56 + pick(10));
      c.rotate((pick(30) - 15) / 90);
      const open = row === 0 && i === 2;
      const inside =
        (rx: number, ry: number): Spot =>
        () => {
          const a = pick(628) / 100,
            d = Math.sqrt(pick(100) / 100);
          return [Math.cos(a) * rx * d - 3, 6 + Math.sin(a) * ry * d, 0.25];
        };
      blot(c, 4, 9, 26, '#080a08', '70');
      if (open) {
        const hole = c.createRadialGradient(2, 10, 3, 0, 6, 24);
        hole.addColorStop(0, '#030304f5');
        hole.addColorStop(0.72, '#0b0908e8');
        hole.addColorStop(1, '#1a140e00');
        c.save();
        c.scale(0.72, 1);
        c.fillStyle = hole;
        c.fillRect(-26, -20, 52, 54);
        c.restore();
        // The soil thrown out beside it.
        brush(
          c,
          pick,
          70,
          () => [15 + pick(13), -8 + pick(34), 0.4],
          ['#4d3c28b0', '#6b543890', '#2d2419b0'],
          7,
          3.4,
        );
      } else {
        brush(c, pick, 60, inside(9, 17), ['#2f261ab8', '#43352390', '#38301f98'], 8, 4);
        brush(c, pick, 26, inside(7, 13), ['#6a563a70', '#7d694660'], 6, 1.8);
        overgrow(c, pick, 26, 0, 7, 11, 19);
      }
      // A small worn stone, leaning back, with the moon on its shoulder.
      blot(c, 5, -13, 15, '#060807', 'a0');
      const stone = c.createLinearGradient(-8, -24, 7, -8);
      stone.addColorStop(0, '#8f978c');
      stone.addColorStop(0.45, '#5c645d');
      stone.addColorStop(1, '#363d38');
      c.fillStyle = stone;
      c.beginPath();
      c.moveTo(-8, -9);
      c.lineTo(-8.5, -18);
      c.quadraticCurveTo(-7, -25, 0, -25.5);
      c.quadraticCurveTo(7, -25, 8, -17.5);
      c.lineTo(7.5, -9);
      c.closePath();
      c.fill();
      brush(
        c,
        pick,
        12,
        () => [pick(12) - 7, -22 + pick(12), 0.1],
        ['#2f3a2f70', '#a6ad9d48', '#4c5a3f78'],
        5,
        1.5,
      );
      brush(
        c,
        pick,
        9,
        () => [pick(18) - 9, -7, -1.4],
        ['#34492f', '#53653c', '#7b8650a0'],
        7,
        1.5,
      );
      c.restore();
    }
  overgrow(c, pick, 60, 0, 0, 100, 62);
};

const camp: Paint = (c, pick) => {
  blot(c, 14, -4, 108, '#8a5a22', '60');
  blot(c, 14, -4, 52, '#c98a35', '70');
  c.save();
  c.rotate(-0.24);
  blot(c, -28, 6, 52, '#060907', '80');
  // A checked blanket, creased and pulled out of square.
  const cloth = () => {
    c.beginPath();
    c.moveTo(-69, -25);
    c.quadraticCurveTo(-34, -31, 2, -27);
    c.quadraticCurveTo(7, -2, 1, 14);
    c.quadraticCurveTo(-5, 21, -14, 27);
    c.quadraticCurveTo(-42, 24, -71, 29);
    c.quadraticCurveTo(-66, 2, -69, -25);
    c.closePath();
  };
  cloth();
  c.fillStyle = '#6a2726';
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 6; i++) {
    c.strokeStyle = i % 2 ? '#c2ad864a' : '#33121660';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-64 + i * 12, -32);
    c.quadraticCurveTo(-67 + i * 12 + pick(5), 0, -64 + i * 12, 32);
    c.moveTo(-74, -22 + i * 10);
    c.quadraticCurveTo(-34, -26 + i * 10 + pick(5), 8, -22 + i * 10);
    c.stroke();
  }
  brush(
    c,
    pick,
    46,
    () => [pick(70) - 68, pick(52) - 26, 0.5],
    ['#1c0a0c58', '#e0b98a30', '#1c0a0c40'],
    15,
    3,
  );
  c.restore();
  c.restore();
  overgrow(c, pick, 40, -34, 8, 42, 32);
  // An upturned mug, a tin and one lantern still burning.
  c.fillStyle = '#0a0a0a90';
  c.fillRect(-32, 5, 10, 7);
  c.fillStyle = '#b9bdb0';
  c.fillRect(-34, 2, 10, 7);
  c.fillStyle = '#2f5b57';
  c.fillRect(-50, -14, 8, 11);
  c.fillStyle = '#14110d';
  c.beginPath();
  c.arc(16, -5, 9, 0, tau);
  c.fill();
  c.fillStyle = '#ffcf72';
  c.beginPath();
  c.arc(15, -6, 5.6, 0, tau);
  c.fill();
  c.fillStyle = '#fff6d2';
  c.beginPath();
  c.arc(14.4, -6.6, 2.6, 0, tau);
  c.fill();
  for (let i = 0; i < 12; i++) tuft(c, pick, pick(180) - 90, 40 + pick(26));
};

const pad: Paint = (c, pick) => {
  stain(c, pick, 98, 76, '#1b211b');
  // Four slabs of an old landing pad, shifted apart, with one worn letter across them.
  for (const [x, y, turn] of [
    [-41, -36, -0.03],
    [41, -37, 0.02],
    [-42, 37, 0.025],
    [42, 36, -0.035],
  ]) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    blot(c, 4, 5, 56, '#070908', '60');
    const slab = c.createLinearGradient(-38, -34, 38, 34);
    slab.addColorStop(0, '#525851');
    slab.addColorStop(1, '#343a35');
    c.fillStyle = slab;
    c.beginPath();
    c.moveTo(-36 - pick(4), -31);
    c.lineTo(-4, -34 + pick(3));
    c.lineTo(35, -32 - pick(3));
    c.lineTo(38, 2);
    c.lineTo(35, 31 + pick(3));
    c.lineTo(-2, 33);
    c.lineTo(-37, 30 + pick(4));
    c.lineTo(-38, -4);
    c.closePath();
    c.fill();
    brush(
      c,
      pick,
      70,
      () => [pick(68) - 36, pick(58) - 29, 0.3],
      ['#262b2748', '#6c736a38', '#3e463c58', '#1d211e40'],
      13,
      4,
    );
    c.restore();
  }
  c.save();
  c.lineCap = 'butt';
  const worn: Spot = (i) => {
    if (i % 5 < 2) {
      const a = pick(628) / 100;
      return [Math.cos(a) * 63, Math.sin(a) * 63, a + tau / 4];
    }
    return i % 5 < 4
      ? [(i % 2 ? 27 : -27) + pick(9) - 4, pick(76) - 40, tau / 4]
      : [pick(44) - 24, pick(9) - 4, 0];
  };
  brush(c, pick, 330, worn, ['#c0a05458', '#b2914a60', '#8d763e58'], 11, 3.6, 0.35);
  c.restore();
  c.strokeStyle = '#161a18a0';
  for (let i = 0; i < 7; i++) {
    let x = pick(130) - 65,
      y = pick(110) - 55;
    c.lineWidth = 0.8 + pick(8) / 10;
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 0; j < 5; j++) c.lineTo((x += pick(20) - 8), (y += pick(16) - 6));
    c.stroke();
  }
  // Grass has found every joint.
  brush(
    c,
    pick,
    46,
    () => [pick(8) - 4, pick(146) - 70, -1.4],
    ['#3f5535', '#64733f', '#8b9055b0'],
    9,
    1.6,
  );
  brush(
    c,
    pick,
    46,
    () => [pick(150) - 75, pick(8) - 1, -1.4],
    ['#3f5535', '#64733f', '#8b9055b0'],
    9,
    1.6,
  );
  overgrow(c, pick, 130, 0, 0, 80, 72);
};

const fence: Paint = (c, pick) => {
  stain(c, pick, 104, 26, '#202619');
  c.save();
  c.rotate(-0.09);
  for (let i = -3; i <= 3; i++) {
    const x = i * 34,
      down = i === 0 || i === 1;
    c.fillStyle = '#080a08a0';
    c.beginPath();
    c.ellipse(x + 5, 5, 14, 5, 0.3, 0, tau);
    c.fill();
    c.save();
    c.translate(x, 0);
    if (down) c.rotate(1.2 + i * 0.3);
    c.fillStyle = '#5b4a35';
    c.fillRect(-4, down ? -22 : -9, 8, down ? 38 : 14);
    c.fillStyle = '#98805a';
    c.fillRect(-4, down ? -22 : -9, 3, down ? 38 : 14);
    c.restore();
    if (i === 3 || i === 0) continue;
    for (const y of [-6, 2]) {
      const drop = i === -1 || i === 1 ? 20 + pick(10) : pick(3);
      c.strokeStyle = '#0a0c0a90';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x + 4, y + 4);
      c.lineTo(x + 36, y + drop + 4);
      c.stroke();
      c.strokeStyle = y < 0 ? '#8b7450' : '#6d5a3f';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x + 2, y);
      c.lineTo(x + 34, y + drop);
      c.stroke();
    }
  }
  c.restore();
  for (let i = 0; i < 22; i++) tuft(c, pick, pick(220) - 110, 6 + pick(18));
};

const rings: Paint = (c, pick) => {
  // Grass pressed flat in rings. Nobody on the field has explained them.
  for (const [r, width] of [
    [92, 15],
    [58, 11],
    [18, 34],
  ]) {
    for (let i = 0; i < 460; i++) {
      const a = (i / 460) * tau,
        d = r + pick(width) - width / 2;
      const x = Math.cos(a) * d,
        y = Math.sin(a) * d * 0.94;
      c.strokeStyle = ['#c0ad6c88', '#8f8a5277', '#23331f99', '#d8c88466'][pick(4)];
      c.lineWidth = 1 + pick(2);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - Math.sin(a) * 10, y + Math.cos(a) * 10);
      c.stroke();
    }
  }
};

const paints = [rows, graves, hollow, burnt, pad, camp, fence, rings];
/** Marks that give light, and how far it reaches in units. */
const lights: Record<number, [number, string]> = { 3: [3.8, '#ff7a2a'], 5: [5.6, '#ffb552'] };

/** Where the long road runs, in units. It bends, but never far from this line. */
const roadAt = (x: number, lane: number) =>
  lane * 74 + 23 + 4.6 * Math.sin(x / 21 + lane * 2.1) + 2.2 * Math.sin(x / 8.7 + lane);
const laneOf = (y: number) => Math.round((y - 23) / 74);

/** Each painting on its own sheet, centred, as seen from above. */
export function paintMarks() {
  return paints.map((paint, i) => {
    const p = new Pixels(wide, high, 2);
    p.c.save();
    p.c.translate(wide / 2, high / 2);
    paint(p.c, stream(4177 + i * 977));
    p.c.restore();
    return p;
  });
}

export function fieldMarks() {
  const sheets = paintMarks();
  // One tile of worn tarmac, repeated along the road.
  const tar = new Pixels(96, 96, 2);
  {
    const pick = stream(88123);
    tar.c.fillStyle = '#2f302e';
    tar.c.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 620; i++) {
      tar.c.fillStyle = ['#38393680', '#27282780', '#4a4a4450', '#1f211f70'][pick(4)];
      tar.c.fillRect(pick(96), pick(96), 1 + pick(3), 1 + pick(2));
    }
    tar.c.strokeStyle = '#191b1b90';
    tar.c.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) {
      let x = pick(96),
        y = pick(96);
      tar.c.beginPath();
      tar.c.moveTo(x, y);
      for (let j = 0; j < 4; j++) tar.c.lineTo((x += pick(22) - 11), (y += pick(16) - 6));
      tar.c.stroke();
    }
  }
  let tarmac: CanvasPattern | null = null;
  const lamps = Object.fromEntries(
    Object.entries(lights).map(([i, [, color]]) => {
      const p = new Pixels(64, 64, 1);
      const g = p.c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, color + '78');
      g.addColorStop(0.4, color + '30');
      g.addColorStop(1, color + '00');
      p.c.fillStyle = g;
      p.c.fillRect(0, 0, 64, 64);
      return [i, p];
    }),
  );

  function road(c: CanvasRenderingContext2D, left: number, right: number, lane: number) {
    const path = () => {
      c.beginPath();
      for (let x = Math.floor(left / 2) * 2 - 2; x <= right + 2; x += 2)
        c.lineTo(x * unit, roadAt(x, lane) * unit);
    };
    tarmac ??= c.createPattern(tar.canvas, 'repeat');
    c.save();
    c.lineJoin = 'round';
    for (const [width, color] of [
      [5.6, '#15191455'],
      [4.7, '#3f372788'],
      [3.95, '#5d503699'],
    ] as const) {
      path();
      c.lineWidth = width * unit;
      c.strokeStyle = color;
      c.stroke();
    }
    if (tarmac) {
      tarmac.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
      path();
      c.lineWidth = 3.5 * unit;
      c.strokeStyle = tarmac;
      c.stroke();
    }
    path();
    c.lineWidth = 2.6;
    c.strokeStyle = '#b8a4688c';
    c.setLineDash([26, 30]);
    // Keep the dashes on the ground, not on the edge of the screen.
    c.lineDashOffset = (Math.floor(left / 2) * 2 - 2) * unit * 1.02;
    c.stroke();
    c.restore();
  }

  return {
    /** `c` is scaled so that one unit of ground is 20 pixels. Bounds are in units. */
    draw(
      c: CanvasRenderingContext2D,
      left: number,
      top: number,
      right: number,
      bottom: number,
      seconds: number,
    ) {
      for (let lane = laneOf(top - 10); lane <= laneOf(bottom + 10); lane++)
        road(c, left, right, lane);
      const w = 21,
        h = 17;
      for (let iy = Math.floor((top - 8) / h); iy * h < bottom + 8; iy++)
        for (let ix = Math.floor((left - 8) / w); ix * w < right + 8; ix++) {
          let n = Math.imul(ix, 73856093) ^ Math.imul(iy, 83492791);
          n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
          n ^= n >>> 13;
          if ((n & 7) > 5) continue;
          // Neighbours are never the same kind.
          const kind = (ix + 3 * iy) & 7;
          const x = ix * w + 5 + ((n >>> 8) % 100) / 9,
            y = iy * h + 4 + ((n >>> 16) % 100) / 11;
          if (Math.abs(y - roadAt(x, laneOf(y))) < 7.4) continue;
          c.save();
          c.translate(x * unit, y * unit);
          c.rotate((((n >>> 22) % 100) / 100 - 0.5) * (kind === 1 || kind === 5 ? 0.3 : 0.9));
          c.drawImage(sheets[kind].canvas, -wide / 2, -high / 2, wide, high);
          c.restore();
          const light = lights[kind];
          if (!light) continue;
          const reach = light[0] * unit * (1 + 0.045 * Math.sin(seconds * 7 + ix * 3 + iy));
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.drawImage(lamps[kind].canvas, x * unit - reach, y * unit - reach, 2 * reach, 2 * reach);
          c.restore();
        }
    },
    dispose() {
      for (const p of [...sheets, ...Object.values(lamps), tar]) p.dispose();
      tarmac = null;
    },
  };
}
