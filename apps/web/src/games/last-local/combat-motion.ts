import type { Body, Gun } from './types';

// Use the simulation timestamp even when several fixed steps are drawn together.
// The impulse never changes the aim vector or the location of a projectile.
const impulse: Record<string, [number, number]> = {
  Pistol: [0.72, 0.112],
  Revolver: [1.19, 0.185],
  Shotgun: [1.42, 0.225],
  Scatter: [1.29, 0.185],
  Rifle: [0.89, 0.125],
  Marksman: [1.15, 0.175],
  SMG: [0.6, 0.085],
  LMG: [1, 0.105],
  Launcher: [1.5, 0.235],
  Rail: [1.23, 0.17],
  Arc: [0.5, 0.12],
  Flame: [0.32, 0.09],
  Ray: [0.67, 0.127],
  Laser: [0.29, 0.085],
  Frost: [0.61, 0.11],
  Oddity: [0.96, 0.148],
};
export function recoil(gun: Gun, age: number, still: boolean) {
  if (still || age < 0 || age > 0.24) return 0;
  const [force, period] = impulse[gun.family] ?? impulse.Rifle;
  const t = Math.min(1, age / period);
  // Give high-payload variants a heavier stock impulse without letting an
  // unusual pellet count throw the muzzle outside the player's aim marker.
  const load = Math.min(1.13, 0.88 + Math.sqrt(gun.damage * gun.pellets) * 0.022);
  return force * load * (1 - t) ** 2 * (1 + t);
}

// Drive feet from distance travelled, independent of aim, refresh rate and
// velocity changes. The same actor can survive a presentation-copy swap.
export function footwork() {
  const track = new Map<
    number,
    { x: number; y: number; phase: number; effort: number; at: number }
  >();
  function sample(
    body: Pick<Body, 'x' | 'y' | 'id'>,
    time: number,
    still: boolean,
    stride: number,
  ) {
    let step = track.get(body.id);
    if (!step || time < step.at || time - step.at > 0.2) {
      step = { x: body.x, y: body.y, phase: body.id * 2.37, effort: 0, at: time };
      track.set(body.id, step);
    }
    const dt = time - step.at;
    if (still) step.effort = 0;
    else if (dt > 0) {
      const travel = Math.min(7 * dt, Math.hypot(body.x - step.x, body.y - step.y));
      step.phase += Math.min(dt * 22, travel * ((2 * Math.PI) / stride));
      step.effort += (Math.min(1, travel / (dt * 1.1)) - step.effort) * (1 - Math.exp(-dt * 24));
    }
    step.at = time;
    step.x = body.x;
    step.y = body.y;
    return step;
  }
  function finish(time: number) {
    for (const [id, step] of track) if (step.at !== time) track.delete(id);
  }
  return { sample, finish };
}

// A shared clock for bolt, support hand, shell release and the two rack
// transients in the cached shot clip. The return stroke is the longer one.
export function actionDuration(gun: Gun) {
  return Math.min(0.22, 0.94 / gun.rate);
}
export function actionTravel(gun: Gun, age: number, still: boolean) {
  if (still || age < 0 || age > 0.22) return 0;
  const phase = age / actionDuration(gun);
  if (phase >= 1) return 0;
  return Math.sin(Math.PI * Math.sqrt(phase)) ** 2;
}

// The stock hits immediately, but shoulder compression peaks just after it.
// A much smaller settling overshoot dies before the next normal trigger.
export function shoulderTravel(gun: Gun, age: number, still: boolean) {
  if (still || age < 0 || age >= 0.24) return 0;
  const [force, period] = impulse[gun.family] ?? impulse.Rifle;
  const t = age / Math.min(period, 1 / gun.rate);
  if (t >= 1) return 0;
  return force * Math.sin(2 * Math.PI * t) * (1 - t) ** 2;
}

export function ejectsBrass(family: string) {
  return (
    family === 'Pistol' ||
    family === 'Rifle' ||
    family === 'Marksman' ||
    family === 'SMG' ||
    family === 'LMG' ||
    family === 'Shotgun' ||
    family === 'Scatter'
  );
}
