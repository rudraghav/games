import { surveyedHardware } from './SurveyedHardware';
import * as T from 'three';
import { shoulderDepth } from './LampSeat';
import { carById, type Car } from './model';

type End = -1 | 1;
type Stop = { y: number; z: number; depth: number };
export type PlateSeat = Stop & {
  sign: End;
  angle: number;
  width: number;
  height: number;
  pads: Stop[];
};

// Factory plinths and recesses measured in the exported bodies (millimetres).
// The Patrol and Model SJ mount beside the spare. Some classics have unequal ends.
type Recess = [height: number, width?: number, depth?: number, offset?: number];
const recesses: Record<string, [front: Recess | null, rear: Recess | null]> = {
  raf2203: [null, [583, 300, 171]],
  dmifairmont: [null, [731, 320, 197]],
  dmiboxster: [
    [403, 482, 127, 8],
    [469, 533, 127, 8],
  ],
  dmixlr: [null, [791, 506, 139, -2]],
  ulster31: [[272, 482, 150], null],
  dmivectra: [
    [477, 518, 99],
    [484, 520, 98],
  ],
  dmi360: [[392, 306, 98], null],
  mercw123: [null, [666, 281, 136, 16]],
  dmiarnage: [
    [431, 446, 113, -1],
    [797, 446, 105, -14],
  ],
  dmi280: [
    [382, 532, 131],
    [521, 496, 121],
  ],
  dmifx45: [[510, 491, 137], null],
  dmils430: [
    [509, 351, 165],
    [781, 351, 163],
  ],
  dmi131: [
    [433, 216, 56],
    [625, 252, 173],
  ],
  dmiallroad: [
    [566, 484, 92, -2],
    [904, 482, 89, -2],
  ],
  c162vette: [[274, 375, 148], null],
  dmiv40: [
    [445, 482, 101, -1],
    [826, 481, 101, 3],
  ],
  dmiz360: [
    [223, 312, 170],
    [373, 312, 170],
  ],
  dmismart: [
    [387, 355, 104],
    [849, 355, 102],
  ],
  dmiizh: [
    [459, 522, 127, 2],
    [893, 276, 199, 275],
  ],
  dmioctavia: [
    [519, 498, 99],
    [857, 498, 99],
  ],
  esteem98: [null, [750, 292, 149]],
  dmis800: [
    [303, 313, 136, -2],
    [585, 313, 135, -2],
  ],
  dmit360: [
    [343, 198, 104],
    [391, 198, 104],
  ],
  dmismx: [
    [453, 374, 130],
    [565, 373, 130],
  ],
  fi500f: [null, [543, 294, 107]],
  dminevada: [
    [518, 468, 97],
    [689, 468, 93],
  ],
  dmia2: [
    [521, 494, 99],
    [941, 470, 92],
  ],
  maz6gg: [
    [416, 513, 135, 4],
    [767, 513, 136, 4],
  ],
  dmifx4: [
    [286, 584, 115],
    [814, 440, 121],
  ],
  dmim20: [
    [582, 357, 120],
    [912, 175, 147],
  ],
  dmif1: [null, [745, 301, 165, 788]],
  dmipack: [[429, 316, 170, -6], null],
  dmi2cv: [
    [286, 426, 103],
    [518, 538, 109],
  ],
  dmi206cc: [
    [299, 495, 100],
    [786, 497, 102],
  ],
  dmilebaron: [[431, 400, 100], null],
  dmi928: [
    [502, 359, 107],
    [427, 359, 108],
  ],
  dmimatador: [null, [512, 320, 142]],
  dkwmonza: [
    [226, 326, 87],
    [437, 326, 87],
  ],
  scjuniper: [
    [542, 514, 114],
    [536, 514, 114],
  ],
  bmwm6e63: [[419, 520, 110], null],
  duessj: [null, [660, 320, 155, -459]],
  xkss: [null, [570, 364, 101]],
  eld73: [
    [339, 297, 158],
    [626, 297, 158],
  ],
  must65: [
    [365, 309, 138],
    [420, 309, 138],
  ],
  patrol: [
    [707, 435, 190, -23],
    [922, 435, 190, 614],
  ],
  f800: [[680, 315, 149], null],
  scani8: [null, [545, 520, 110]],
  scane350: [
    [462, 510, 117],
    [709, 410, 128],
  ],
  fuelprius: [
    [519, 440, 119],
    [790, 436, 111],
  ],
  mustang: [null, [532, 260, 123]],
  honds2000standard: [null, [494, 290, 143]],
  dmi406: [
    [536, 520, 115],
    [559, 518, 139],
  ],
  mahroxx: [
    [596, 430, 119],
    [550, 430, 119],
  ],
  tatapunch: [
    [560, 423, 103],
    [632, 423, 105],
  ],
  hyucreta: [
    [580, 530, 129],
    [863, 530, 130],
  ],
  honcity6: [
    [421, 540, 115],
    [855, 540, 116],
  ],
  toyfortuner: [
    [593, 474, 124],
    [1045, 470, 124, 8],
  ],
  cmu000223: [
    [396, 305, 152],
    [441, 305, 152],
  ],
  scsmart16: [
    [486, 475, 106],
    [750, 460, 108],
  ],
  nisrogue20: [null, [994, 305, 152]],
  toyaris10: [null, [791, 305, 152]],
  toycamry12: [null, [754, 305, 152]],
  '458': [null, [531]],
};

export function plateSeat(body: T.Group, c: Car, sign: End): PlateSeat | undefined {
  const info = carById(c.model),
    r = c.registration;
  const rear = sign > 0;
  const recess = (surveyedHardware(c.model)?.plates?.seats ?? recesses[c.model])?.[rear ? 1 : 0];
  const [widthMM, heightMM] = {
    Fitted: [recess?.[1] ?? 456, recess?.[2] ?? 118],
    Long: [520, 110],
    Short: [305, 152],
    Compact: [330, 110],
    Tall: [330, 165],
  }[r.size];
  const width = widthMM / 1000,
    height = heightMM / 1000;
  const usual = rear
    ? T.MathUtils.clamp(info.waist * 0.56, 0.46, 0.87)
    : T.MathUtils.clamp(info.waist * 0.42, 0.325, 0.64);
  const request = Math.max(
    0.11 + height / 2,
    (recess ? recess[0] / 1000 : usual) + (rear ? r.rearLift : r.frontLift) / 1000,
  );
  const z = ((recess?.[3] ?? 0) + (rear ? 0 : r.frontOffset)) / 1000;
  const extras = new Set<T.Mesh>();
  body.traverseVisible((o) => {
    if (
      o instanceof T.Mesh &&
      (/^(aero_|badge|headlight|taillight|exhaust)/.test(o.name) ||
        o.userData.tab === 'Parts' ||
        o.parent?.name === c.guard.style)
    )
      extras.add(o);
  });

  // Solve against the *visible cut shell* plus the replacement bumper.
  // Test the face interior too: a curved grille crest can be proud of both bolts.
  function surface(y: number, offset: number, step: number, rows: number) {
    const cols = 2 * Math.ceil((width / 2 + 0.005) / step);
    const grid = shoulderDepth(body, sign, y, offset, info.length * 0.2, extras, step, cols, rows);
    const points: Stop[] = [];
    const byRow: Stop[][] = Array.from({ length: rows + 1 }, () => []);
    const peaks = new Float32Array(rows + 1);
    let peak = 0;
    for (let row = 0; row <= rows; row++)
      for (let col = 0; col <= cols; col++) {
        const depth = grid.data[grid.address(1, col, row)];
        if (!depth) continue;
        peak = Math.max(peak, depth);
        const p = { y: grid.floorY + row * step, z: grid.start + col * step, depth };
        points.push(p);
        byRow[row].push(p);
        peaks[row] = Math.max(peaks[row], depth);
      }
    return { points, peak, byRow, peaks, step, floorY: grid.floorY };
  }

  // Fit the plane to all sample rows. A row's maximum is sufficient for
  // testing every tilt, even when its tallest point sits between the bolts.
  const halfRows = Math.ceil(height / 0.008) + 2;
  const minDepth = info.length * 0.32;
  function fitAt(
    grid: ReturnType<typeof surface>,
    rowOffset: number,
    offset: number,
    last = false,
  ) {
    const centre = grid.floorY + rowOffset * grid.step;
    if (centre < 0.11 + height / 2 - 1e-6) return;
    const first = rowOffset - halfRows;
    const lastRow = rowOffset + halfRows;
    let peak = 0;
    for (let row = first; row <= lastRow; row++) peak = Math.max(peak, grid.peaks[row]);
    if (!peak) return;
    let slope = 0,
      depth = peak,
      best = peak;
    for (let i = -6; i <= 6; i++) {
      const m = i * 0.045;
      let intercept = 0;
      for (let row = first; row <= lastRow; row++) {
        if (!grid.peaks[row]) continue;
        intercept = Math.max(intercept, grid.peaks[row] - m * (row - rowOffset) * grid.step);
      }
      const loss = intercept + 0.012 * Math.abs(m);
      if (loss < best) {
        best = loss;
        depth = intercept;
        slope = m;
      }
    }
    // Prefer separate mounting patches. Two adjacent samples on a grille
    // rib cannot carry two 23 mm standoffs, even if both rays hit metal.
    const pads: Stop[] = [];
    let longest = 0;
    for (const s of [-1, 1]) {
      let pad: Stop | undefined,
        score = Infinity;
      for (let row = first; row <= lastRow; row++) {
        const dy = (row - rowOffset) * grid.step;
        if (Math.abs(dy) >= height * 0.36) continue;
        for (const p of grid.byRow[row]) {
          if (Math.abs(p.z - offset) >= width * 0.45) continue;
          if (pads.length && Math.abs(pads[0].z - p.z) < 0.026) continue;
          const gap = depth + slope * dy - p.depth;
          const cost = gap + 0.32 * Math.abs(p.z - offset - s * width * 0.29) + 0.28 * Math.abs(dy);
          if (cost < score) {
            score = cost;
            pad = p;
          }
        }
      }
      if (!pad) return;
      pads.push(pad);
      longest = Math.max(longest, depth + slope * (pad.y - centre) - pad.depth + 0.005);
    }
    if (!last && !pads.some((p) => p.depth >= Math.max(minDepth, peak - 0.15))) return;
    const seat: PlateSeat = {
      sign,
      y: centre,
      z: offset,
      width,
      height,
      depth: depth + 0.005,
      angle: Math.atan(slope),
      pads,
    };
    return { seat, longest };
  }

  // Honour deliberate height edits. At the default height, a plate may
  // straddle a deep air inlet or just catch a guard at one edge. Search
  // nearby rows on a single extended raster before installing long legs.
  const manual = (rear ? r.rearLift : r.frontLift) !== 0;
  function nearest(centre: number, offset: number, last: boolean) {
    const step = 0.004;
    const initial = fitAt(surface(centre, offset, step, 2 * halfRows), halfRows, offset, last);
    if (initial && (manual || initial.longest <= 0.06)) return initial.seat;
    const reach = recess ? 12 : 36;
    const mid = halfRows + reach;
    const grid = surface(centre, offset, step, 2 * mid);
    let winner = initial?.seat;
    let best = initial?.longest ?? Infinity;
    for (let shift = 2; shift <= reach; shift += 2) {
      // The minimum possible stand-off is 5 mm.
      const travel = shift * step * 0.38;
      if (travel + 0.005 >= best) break;
      for (const direction of [1, -1]) {
        const next = fitAt(grid, mid + direction * shift, offset, last);
        if (next && next.longest + travel < best) {
          best = next.longest + travel;
          winner = next.seat;
        }
      }
    }
    return winner;
  }

  let centre = request,
    offset = z;
  for (let attempt = 0; attempt < 3; attempt++) {
    const seat = nearest(centre, offset, attempt === 2);
    if (seat) return seat;
    if (attempt === 2) return;
    const scan = surface(
      info.height * 0.42,
      attempt === 0 ? offset : 0,
      0.01,
      Math.ceil(info.height * 90),
    );
    let cost = Infinity;
    for (const p of scan.points) {
      if (p.y < 0.1 + height / 2) continue;
      const loss =
        Math.abs(p.y - request) +
        Math.abs(p.z - z) * 0.4 +
        Math.max(0, scan.peak - p.depth - 0.12) * 1.4;
      if (loss < cost) {
        cost = loss;
        centre = p.y;
        offset = attempt === 0 ? z : p.z;
      }
    }
  }
}

export function plateSeats(body: T.Group, c: Car) {
  if (!c.plate.trim()) return [];
  const seats: PlateSeat[] = [];
  for (const end of [-1, 1] as const) {
    if (c.registration.mount === (end < 0 ? 'Rear' : 'Front')) continue;
    const seat = plateSeat(body, c, end);
    if (seat) seats.push(seat);
  }
  return seats;
}
