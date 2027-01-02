import * as T from 'three';
import { splitReviewedParts } from './FactorySpoiler';

// The Monte Carlo artist rig is pitched up at the rear. Correct the source
// once, before local paint coordinates or replacement volumes are captured.
// The two main tyres are equal in diameter. Other small "tire" fragments
// belong to the inner arches and must not follow the steering pivots.
export function levelMonteCarlo(root: T.Group, id: string) {
  if (id !== 'chemontecarloss') return false;
  const shell = root.getObjectByName('body_12');
  if (!(shell instanceof T.Mesh) || shell.geometry.attributes.position.count !== 72570)
    return false;
  root.updateMatrixWorld(true);
  const hubs = [];
  for (const [i, name] of ['fl', 'fr', 'rl', 'rr'].entries()) {
    const hub = root.getObjectByName('wheel_' + name);
    if (!hub || hub.parent !== root) return false;
    const main = hub.children.find(
      (o) =>
        o instanceof T.Mesh &&
        o.name.startsWith('tire_') &&
        o.geometry.attributes.position.count > 10000,
    );
    if (!(main instanceof T.Mesh)) return false;
    const box = new T.Box3().setFromObject(main);
    if (
      Math.abs(box.min.y - (i < 2 ? 0 : 0.1503)) > 0.001 ||
      Math.abs(box.max.y - box.min.y - 0.664) > 0.002
    )
      return false;
    hubs.push({ hub, centre: box.getCenter(new T.Vector3()) });
  }
  const front = hubs[0].centre,
    rear = hubs[2].centre;
  const tilt = -Math.atan2(rear.y - front.y, rear.x - front.x);
  const level = new T.Matrix4().makeRotationZ(tilt);
  const move = front.clone().sub(front.clone().applyMatrix4(level));
  level.setPosition(move.x, move.y, 0);
  for (const { hub, centre } of hubs) {
    for (const piece of [...hub.children]) {
      if (piece instanceof T.Mesh && /^(rim|tire)_2[0-7]$/.test(piece.name)) {
        root.attach(piece);
        piece.name = 'trim_inner_arch_' + piece.name;
      }
    }
    const shift = centre.clone().sub(hub.position);
    hub.position.copy(centre);
    for (const child of hub.children) child.position.sub(shift);
  }
  for (const child of root.children) {
    if (child instanceof T.Mesh) child.applyMatrix4(level);
    else if (child.name.startsWith('wheel_')) {
      child.position.applyMatrix4(level);
      for (const piece of child.children) piece.applyMatrix4(new T.Matrix4().makeRotationZ(tilt));
    }
  }
  root.updateMatrixWorld(true);
  return true;
}

// The F-550's inner spring hardware enters the rear tyre cylinders.
// Keep those brackets on the chassis when changing wheels or stance.
// Validate both banks before moving anything. Vehicle coordinates stay fixed.
export function freeTankerAxles(root: T.Group, id: string) {
  if (id !== 'cmu000246') return false;
  const parts = [];
  for (const [hub, name, count] of [
    ['wheel_rl', 'rim_24', 24],
    ['wheel_rr', 'tire_25', 66],
    ['wheel_rr', 'rim_26', 232],
  ] as const) {
    const part = root.getObjectByName(name);
    if (
      !(part instanceof T.Mesh) ||
      part.parent?.name !== hub ||
      part.geometry.attributes.position.count !== count
    )
      return false;
    parts.push(part);
  }
  for (const part of parts) {
    root.attach(part);
    part.name = 'trim_suspension_' + part.name;
  }
  return true;
}

// The Canter export puts four hub assemblies into the painted body and
// labels two copies of the left chassis rail as part of the left rear tyre.
// Separate them before the renderer, body cutter or tyre sampler sees them.
export function freeCanterAxles(root: T.Group, id: string) {
  if (id !== 'mitsfusocanter') return false;
  root.updateMatrixWorld(true);
  const ends = ['fl', 'fr', 'rl', 'rr'];
  const seats = [];
  for (const [i, end] of ends.entries()) {
    const hub = root.getObjectByName('wheel_' + end);
    const tire = hub?.getObjectByName('tire_' + (7 + 2 * i));
    if (!hub || hub.parent !== root || !(tire instanceof T.Mesh)) return false;
    const centre = new T.Box3().setFromObject(tire, true).getCenter(new T.Vector3());
    seats.push({ hub, end, centre });
  }
  const stays = [];
  for (const [key, count] of [
    ['tire_0', 99],
    ['rim_1', 99],
    ['tire_3', 99],
    ['rim_4', 99],
    ['trim_2', 611],
    ['trim_5', 611],
  ] as const) {
    const m = root.getObjectByName(key);
    if (
      !(m instanceof T.Mesh) ||
      m.geometry.attributes.position.count !== count ||
      m.parent !== (count === 99 ? seats[2].hub : root)
    )
      return false;
    stays.push(m);
  }
  if (
    !splitReviewedParts(root, [
      [
        'body_6',
        141711,
        118447,
        3455062836,
        {
          rim_hub_fr: [26564, 37593, 118356, 118357],
          rim_hub_fl: [37593, 48622, 118355, 118356],
          rim_hub_rr: [48622, 65020, 118353, 118355],
          rim_hub_rl: [65020, 81418, 118351, 118353],
          // Both reflector housings and all four front lens caps.
          headlight_pair: [81472, 81834, 81888, 82250, 115888, 115972],
        },
      ],
    ])
  )
    return false;
  for (const [i, m] of stays.entries()) {
    root.attach(m);
    m.name = 'trim_suspension_' + m.name;
    // The coincident pair is the missing inboard rail on the other side.
    // Mirror across the measured axle centre in vehicle coordinates.
    if (i === 2 || i === 3 || i === 5) {
      m.position.z = seats[2].centre.z + seats[3].centre.z - m.position.z;
      m.scale.z *= -1;
    }
  }
  for (const { hub, end, centre } of seats) {
    for (const part of hub.children) part.position.add(hub.position).sub(centre);
    hub.position.copy(centre);
    hub.attach(root.getObjectByName('rim_hub_' + end)!);
  }
  return true;
}
