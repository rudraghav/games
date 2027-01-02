import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { removeReviewedParts, type Cut } from './FactorySpoiler';
import type { Socket } from './OpticsFit';
import type { Car } from './model';

// These are complete factory lenses, or isolated emitter islands packed into
// a larger trim mesh. The chrome cups and wiring stay on the vehicle.
type Cluster = {
  kind: 'front' | 'rear';
  cuts: Cut[];
  // Positive-Z centres in mm. Opposite castings can be laterally offset.
  stations: [number, number, number][];
  width: number;
  height: number;
  other: [number, number];
  depth: number;
  yaw?: number;
};
// The 3500 uses separate upper and lower modules. Their original covers,
// two reflector bowls per side and bulbs share one swept grille frame.
const rescueBeams: Cluster = {
  kind: 'front',
  cuts: [
    ['headlight_cover_8', 72, 116, 4265620301, [0, 116]],
    ['headlight_cover_36', 130, 218, 2535956456, [0, 218]],
    ['headlight_reflector_121', 2244, 4096, 13526969, [0, 4096]],
    ['headlight_reflector_123', 2244, 4096, 13526969, [0, 4096]],
    ['headlight_122', 1152, 2048, 3323003597, [0, 2048]],
    ['headlight_124', 1152, 2048, 3323003597, [0, 2048]],
  ],
  stations: [
    [2857, 989, 757],
    [2860, 1201, 757],
  ],
  width: 371,
  height: 107,
  depth: 52,
  other: [0, 0],
  yaw: 0.26,
};
const assemblies: Record<string, Cluster> = {
  cmu000307: {
    kind: 'rear',
    cuts: [['taillight_14', 96, 88, 902280557, [0, 88]]],
    stations: [
      [3093, 749, 857],
      [3091, 981, 858],
    ],
    width: 176,
    height: 176,
    depth: 14,
    other: [-9, -156],
  },
  mach1: {
    // Six upright inserts share a material with the outer markers.
    // Preserve the 40 marker triangles and the stamped divider ribs.
    kind: 'rear',
    cuts: [['taillight_16', 564, 1096, 4202614769, [0, 1050, 1090, 1096]]],
    stations: [
      [2234, 686, 514.5],
      [2234, 686, 629],
      [2234, 686, 747.5],
    ],
    width: 82,
    height: 184,
    other: [0, 0],
    depth: 26,
  },
  cmu000527: {
    kind: 'front',
    cuts: [['trim_42', 162, 280, 69457419, [0, 280]]],
    stations: [[2801, 763, 724]],
    width: 172,
    height: 172,
    other: [4, -55],
    depth: 34,
  },
  cmu000551: {
    kind: 'rear',
    cuts: [['taillight_50', 672, 1288, 3561320285, [0, 1288]]],
    stations: [
      [2354, 802.5, 908.5],
      [2353, 864.5, 908.5],
    ],
    width: 56,
    height: 56,
    other: [-1, 3],
    depth: 35,
  },
  subcrosstrekbaja: {
    kind: 'rear',
    cuts: [['trim_6', 28482, 48044, 320273204, [17793, 18689, 18904, 19800]]],
    stations: [
      [1997, 943.5, 474.5],
      [1992, 1047.5, 459.5],
      [1986, 1147, 448.5],
      [1987, 1248.5, 431],
    ],
    width: 76,
    height: 68,
    other: [5, 40],
    depth: 17,
  },
};

type Draw = (stage: T.Group, socket: Socket) => void;
export function replaceCluster(body: T.Group, c: Car, kind: 'front' | 'rear', draw: Draw) {
  const part = c.model === 'cmu000307' && kind === 'front' ? rescueBeams : assemblies[c.model];
  if (!part || part.kind !== kind || !removeReviewedParts(body, part.cuts)) return false;
  const { width, height, stations, other, depth } = part;
  const front = kind === 'front';
  const style = front ? c.headlightStyle : c.tailStyle;
  const liner = new T.MeshStandardMaterial({ color: '#171a20', metalness: 0.5, roughness: 0.28 });
  const band = new T.MeshStandardMaterial({ color: '#8f979e', metalness: 0.87, roughness: 0.17 });
  // The player adjusts the complete assembly about its own centre. Use the
  // ordinary style builder in a neutral frame for each reflector.
  const centre = stations
    .reduce((sum, r) => sum.add(new T.Vector3(...r)), new T.Vector3())
    .multiplyScalar(1 / (stations.length * 1000));
  const fit = c.lampFit[kind];
  for (const s of [-1, 1]) {
    const holder = new T.Group();
    holder.name = kind + ' ' + style;
    if (kind === 'front') holder.userData.emitter = true;
    holder.position.set(
      (front ? -1 : 1) * (centre.x + fit.depth / 1000),
      centre.y + (fit.lift + (s < 0 ? other[0] : 0)) / 1000,
      (centre.z + (fit.side + (s < 0 ? other[1] : 0)) / 1000) * s,
    );
    holder.scale.set(front ? -1 : 1, 1, s);
    holder.userData.seat = 'socket';
    if (s > 0) holder.userData.lamp = kind;
    holder.userData.bottom = (stations[0][1] - height / 2 + fit.lift) / 1000;
    body.add(holder);
    const rotate = new T.Quaternion().setFromEuler(
      new T.Euler(0, -T.MathUtils.degToRad(fit.angle), T.MathUtils.degToRad(fit.tilt), 'YXZ'),
    );
    for (const station of stations) {
      const stage = new T.Group();
      draw(stage, [0, 0, 0, width / 1000, height / 1000, part.yaw]);
      const face = stage.children[0].children[0];
      face.position
        .set(...station)
        .multiplyScalar(0.001)
        .sub(centre);
      face.position.y *= fit.height / 100;
      face.position.z *= fit.width / 100;
      face.position.applyQuaternion(rotate);
      face.quaternion.premultiply(rotate);
      if (part.yaw) {
        face.scale.set(1, fit.height / 100, fit.width / 100);
        const sleeve = new T.Mesh(
          new RoundedBoxGeometry(depth / 1000, height / 1000, width / 1000, 3, 0.012),
          liner,
        );
        sleeve.position.x = -depth / 2000;
        sleeve.name = 'Lamp sleeve';
        sleeve.userData.tab = 'Lights';
        face.add(sleeve);
        holder.add(face);
        continue;
      }
      if (height > width) {
        face.scale.set(1, fit.width / 100, fit.height / 100);
        const sleeve = new T.Mesh(
          new RoundedBoxGeometry(depth / 1000 + 0.004, 0.103, 0.203, 2, 0.008),
          liner,
        );
        sleeve.position.x = 0.002 - depth / 2000;
        sleeve.name = 'Lamp sleeve';
        sleeve.userData.tab = 'Lights';
        face.add(sleeve);
        holder.add(face);
        continue;
      }
      face.scale.set(1, fit.height / 100, fit.width / 100);
      holder.add(face);
      const radius = height * 0.00051;
      const sleeve = new T.Mesh(
        new T.CylinderGeometry(
          c.model === 'cmu000551' ? 0.03 : radius,
          c.model === 'cmu000551' ? 0.024 : radius,
          depth / 1000 + 0.004,
          40,
        ),
        liner,
      );
      sleeve.rotation.z = -Math.PI / 2;
      sleeve.position.x = 0.002 - depth / 2000;
      const rim = new T.Mesh(new T.TorusGeometry(radius, 0.0019, 8, 40), band);
      rim.rotation.y = Math.PI / 2;
      rim.position.x = 0.005;
      for (const node of [sleeve, rim]) {
        node.name = node === sleeve ? 'Lamp sleeve' : 'Lamp collar';
        node.userData.tab = 'Lights';
        face.add(node);
      }
    }
  }
  return true;
}
