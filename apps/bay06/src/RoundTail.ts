import * as T from 'three';
import type { Car } from './model';
import type { Socket } from './OpticsFit';
import { removeReviewedParts, type Cut } from './FactorySpoiler';

export type DrawLamp = (stage: T.Group, socket: Socket) => void;
type Station = readonly [
  x: number,
  y: number,
  z: number,
  diameter: number,
  yaw: number,
  pitch: number,
];

// Both pairs share a panel that leans forwards by fourteen degrees.
// On a replacement bumper the four lower reflectors have already left,
// so the compacted glass uses a different verified index stream.
const upper: Cut = ['taillight_15', 2682, 4800, 763818903, [0, 3192, 4796, 4800]];
const withoutReflectors: Cut = ['taillight_15', 1700, 3196, 2067593115, [0, 3196]];
const rings: Cut = ['trim_sv_rings', 1036, 1924, 3963206451, [0, 1924]];
export function replaceDiabloTail(body: T.Group, c: Car, draw: DrawLamp) {
  if (
    c.model !== 'lamdiablosv' ||
    c.tailStyle === 'Stock' ||
    !removeReviewedParts(body, [c.rearBumper === 'Stock' ? upper : withoutReflectors, rings])
  )
    return false;
  return roundTail(
    body,
    c,
    'Diablo',
    new T.Vector3(2.121, 0.756, 0.733),
    -0.0024,
    0.07,
    [
      [2.121, 0.756, 0.652, 0.138, 0, 0.248],
      [2.121, 0.756, 0.8135, 0.138, 0, 0.248],
    ],
    draw,
  );
}

export function roundTail(
  body: T.Group,
  c: Car,
  name: string,
  pivot: T.Vector3,
  centre: number,
  radius: number,
  bowls: readonly Station[],
  draw?: DrawLamp,
) {
  const fit = c.lampFit.rear;
  const recess = new T.MeshStandardMaterial({
    color: '#11161d',
    metalness: 0.12,
    roughness: 0.4,
    side: T.DoubleSide,
  });
  const turn = new T.Quaternion().setFromEuler(
    new T.Euler(0, -T.MathUtils.degToRad(fit.angle), T.MathUtils.degToRad(fit.tilt), 'YXZ'),
  );
  for (const sign of [1, -1]) {
    const group = new T.Group();
    group.name = 'rear ' + c.tailStyle;
    group.scale.z = sign;
    group.position.set(
      pivot.x + fit.depth / 1000,
      pivot.y + fit.lift / 1000,
      centre + sign * (pivot.z + fit.side / 1000),
    );
    if (sign > 0) group.userData.lamp = 'rear';
    group.userData.seat = 'socket';
    group.userData.bottom = pivot.y + fit.lift / 1000 - (radius * fit.height) / 100;
    if (draw) body.add(group);
    for (const [x, y, z, size, sweep, slope] of bowls) {
      // These fixed cups stay in the panel if the player moves a module.
      const bucket = new T.Mesh(
        new T.CylinderGeometry(size * 0.535, size * 0.5, 0.044, 64),
        recess,
      );
      bucket.name = name + ' tail recess';
      bucket.userData.tab = 'Lights';
      bucket.geometry.rotateZ(-Math.PI / 2);
      bucket.position.set(x - 0.034, y, centre + sign * z);
      bucket.rotation.set(0, -sign * sweep, slope, 'YXZ');
      body.add(bucket);
      // Continuous light guides have already been fitted across the two
      // recesses. Their surface measurement needs the complete factory glass.
      if (!draw) continue;
      const stage = new T.Group();
      draw(stage, [0, 0, 0, size, size, sweep, slope]);
      const face = stage.children[0].children[0];
      face.position.set(x, y, z).sub(pivot);
      face.position.y *= fit.height / 100;
      face.position.z *= fit.width / 100;
      face.position.applyQuaternion(turn);
      face.quaternion.premultiply(turn);
      face.scale.set(1, fit.height / 100, fit.width / 100);
      group.add(face);
    }
  }
  return true;
}
