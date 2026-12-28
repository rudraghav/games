import type { Mob } from './sim-model';

type Finish = NonNullable<Mob['finish']>;

// Forward extent, lateral half-width and number of fragments in world units.
// Reuse the same profiles for body travel, debris and the brief airborne cut.
const profiles = {
  slug: { reach: 1.17, spread: 0.46, count: 4, push: 1, drops: 8 },
  light: { reach: 0.79, spread: 0.35, count: 3, push: 0.78, drops: 6 },
  scatter: { reach: 1.39, spread: 1.13, count: 7, push: 1.46, drops: 10 },
  heavy: { reach: 1.65, spread: 0.51, count: 5, push: 1.32, drops: 10 },
  blast: { reach: 1.48, spread: 1.32, count: 6, push: 1.56, drops: 9 },
  spark: { reach: 1.1, spread: 0.92, count: 4, push: 0.8, drops: 3 },
  frost: { reach: 1.13, spread: 0.96, count: 6, push: 0.69, drops: 2 },
  flame: { reach: 0.95, spread: 0.62, count: 5, push: 0.49, drops: 2 },
  ray: { reach: 0.94, spread: 0.73, count: 5, push: 0.87, drops: 3 },
  laser: { reach: 1.66, spread: 0.32, count: 4, push: 1.1, drops: 3 },
};

export function finishProfile({ family, effect }: Finish) {
  if (effect === 'frost') return profiles.frost;
  if (effect === 'splash') return profiles.blast;
  if (effect === 'chain') return profiles.spark;
  if (effect === 'burn') return profiles.flame;
  switch (family) {
    case 'Arc':
      return profiles.spark;
    case 'Frost':
      return profiles.frost;
    case 'Flame':
      return profiles.flame;
    case 'Ray':
    case 'Oddity':
      return profiles.ray;
    case 'Rail':
    case 'Laser':
      return profiles.laser;
    case 'Shotgun':
    case 'Scatter':
      return profiles.scatter;
    case 'Launcher':
      return profiles.blast;
    case 'Pistol':
    case 'SMG':
      return profiles.light;
    case 'LMG':
    case 'Revolver':
    case 'Marksman':
      return profiles.heavy;
    default:
      return profiles.slug;
  }
}

// Draw every fragment in one path. The body and floor debris persist below,
// so these bright edges can die away before a second wave obscures the loot.
export function drawFinish(
  c: CanvasRenderingContext2D,
  hit: Finish,
  id: number,
  heading: number,
  x: number,
  y: number,
  scale: number,
  squash: number,
  age: number,
) {
  const p = finishProfile(hit);
  const fire = p === profiles.flame;
  const radiant =
    fire ||
    p === profiles.frost ||
    p === profiles.ray ||
    p === profiles.spark ||
    p === profiles.laser;
  const travel = 1 - (1 - age) ** 3;
  const length = scale * (0.19 - 0.135 * age);
  c.save();
  c.translate(x, y);
  if (!fire) c.scale(1, squash);
  c.rotate(fire ? -Math.PI / 2 : heading);
  c.beginPath();
  for (let i = 0; i < p.count; i++) {
    // Variant derives from identity. Camera motion or a re-ordered pack
    // cannot reroll the angle, distance or size of an airborne fragment.
    const jitter = ((id * 13 + i * 7) % 17) / 17;
    const side = (2 * i) / (p.count - 1) - 1;
    const reach = (0.73 + 0.27 * jitter) * scale * (0.13 + 0.87 * travel);
    const dx = p.reach * reach * (1 - side * side * (p === profiles.laser ? 0.06 : 0.42));
    const dy = p.spread * reach * (side + 0.2 * jitter - 0.1);
    const w = length * (0.72 + jitter * 0.46);
    if (p === profiles.ray) {
      const r = w * (i % 2 ? 0.45 : 0.76);
      c.moveTo(dx + r, dy);
      c.arc(dx, dy, r, 0, Math.PI * 2);
    } else if (p === profiles.spark) {
      c.moveTo(dx - 2.5 * w, dy * 0.73);
      c.lineTo(dx - 1.2 * w, dy + w * 0.32);
      c.lineTo(dx - 0.72 * w, dy - w * 0.59);
      c.lineTo(dx + w, dy);
    } else if (p === profiles.laser || fire) {
      c.moveTo(dx - w * (fire ? 0.5 : 2.3), dy);
      c.lineTo(dx + w, dy);
    } else {
      // A clipped copper jacket tumbles, while ice retains a pointed facet.
      const ice = p === profiles.frost;
      const spin = ice ? side * 0.8 : side * (0.5 + 4.4 * age) + jitter;
      const a = w * Math.cos(spin),
        b = w * Math.sin(spin);
      c.moveTo(dx + a, dy + b);
      c.lineTo(dx - 0.42 * b, dy + 0.42 * a);
      c.lineTo(dx - a, dy - b);
      c.lineTo(dx + 0.46 * b + (ice ? 0 : a * 0.58), dy - 0.46 * a);
      c.closePath();
    }
  }
  if (!radiant || p === profiles.frost) {
    c.fillStyle = p === profiles.frost ? '#66ceea' : p === profiles.blast ? '#b75725' : '#3f3643';
    c.fill();
  }
  c.strokeStyle = radiant ? hit.color : '#ffcc82';
  c.lineWidth = radiant && p !== profiles.frost ? 3.1 - age : 1.35;
  c.stroke();
  if (radiant) {
    c.strokeStyle = '#fff9e7';
    c.lineWidth = 0.85;
    c.stroke();
  }
  c.restore();
}
