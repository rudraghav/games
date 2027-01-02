import * as T from 'three';
import { searchShoulder } from './ShoulderSearch';
import { findSeat } from './LampSeat';

// Metres in vehicle space. The right and left modules share a socket, reflected
// across Z. Angles describe how the outer edge and top of a lens sweep back.
export type Socket = [
  depth: number,
  y: number,
  z: number,
  width: number,
  height: number,
  yaw?: number,
  pitch?: number,
];
export type Mount = [x: number, y: number, z: number];
type Fit = { front: Socket; rear: Socket; fog: Socket; mirror: Mount };
// Position the centres of the replacement feet just inside the door
// skins. The stock pod bounds include stalks, repeaters and glass.
const doorMounts = new Map<string, Mount>([
  ['nisssilvias13', [-0.494, 0.861, 0.746]],
  ['merc560secclassic', [-0.61, 0.972, 0.793]],
  ['cmu000680', [-0.724, 0.92, 0.86]],
  ['cmu000759', [-0.592, 0.91, 0.799]],
  ['fiapanda', [-0.505, 0.887, 0.638]],
  ['neon', [-0.656, 0.833, 0.743]],
  ['caravan', [-1.047, 1.0215, 0.879]],
  ['taurus', [-0.805, 0.89, 0.835]],
  ['venza', [-0.825, 0.973, 0.896]],
  ['rangerxp', [-0.703, 1.327, 0.76]],
  ['rangerev', [-0.676, 1.243, 0.61]],
  ['f250', [-1.135, 1.34, 0.917]],
  ['cmu000307', [-0.94, 1.62, 1.055]],
  ['hmmwv', [-0.859, 1.225, 1.076]],
  ['explorer', [-0.777, 1.15, 0.845]],
]);
const landings = new WeakMap<Socket, number>();
export function seatDeviation(socket: Socket) {
  return landings.get(socket);
}
export const authoredLights = (id: string) => Object.hasOwn(measured, id);
const measured: Record<string, Fit> = {
  f800: {
    front: [4.182, 1.13, 0.922, 0.194, 0.144],
    rear: [4.321, 0.823, 0.813, 0.16, 0.132],
    mirror: [-2.75, 1.708, 0.965],
    fog: [4.285, 0.661, 0.944, 0.138, 0.084],
  },
  // The open-wheel 312 has no factory road lenses. An accessory pair
  // sits on the sloped nose above the cooling duct and the exposed flat
  // over the gearbox. Keep the side mirrors beside the screen, not out
  // at the tyre track, and the low beams inside the radiator opening.
  ferr312f1: {
    front: [1.818, 0.38, 0.087, 0.098, 0.067, 0.102, 1.18],
    rear: [1.504, 0.409, 0.062, 0.091, 0.051, 0, -0.075],
    fog: [1.974, 0.249, 0.114, 0.092, 0.068, -0.042, -0.21],
    mirror: [-0.235, 0.514, 0.245],
  },
  // Mirrored sockets at the front pods and square lamps on the rear wings.
  lotusseven: {
    front: [1.539, 0.736, 0.427, 0.154, 0.154],
    rear: [1.6, 0.587, 0.642, 0.14, 0.078],
    fog: [1.643, 0.388, 0.19, 0.084, 0.084],
    mirror: [0.112, 0.884, 0.476],
  },
  miatamx5na: {
    front: [1.704, 0.777, 0.499, 0.162, 0.162, 0, 0.026],
    rear: [1.826, 0.671, 0.52, 0.352, 0.132, 0.455, 0.08],
    fog: [1.91, 0.341, 0.42, 0.115, 0.09, 0.15],
    mirror: [-0.4, 0.83, 0.785],
  },
  niss240sxclassic: {
    front: [2.01, 0.713, 0.583, 0.247, 0.11, 0.035, 0.012],
    rear: [2.054, 0.744, 0.483, 0.405, 0.118, 0.114, 0.063],
    fog: [2.15, 0.321, 0.594, 0.165, 0.062, 0.14, 0.04],
    mirror: [-0.569, 0.866, 0.788],
  },
  checamarozl1: {
    front: [2.149, 0.699, 0.569, 0.389, 0.083, 0.402, 0.125],
    rear: [2.245, 0.871, 0.537, 0.38, 0.098, 0.34, 0.448],
    fog: [2.084, 0.367, 0.747, 0.145, 0.081, 0.42, 0.06],
    mirror: [-0.442, 0.953, 0.854],
  },
  bmwm3e46: {
    front: [2.047, 0.634, 0.535, 0.48, 0.148, 0.43, 0.2],
    rear: [2.121, 0.789, 0.541, 0.391, 0.183, 0.315, 0.086],
    fog: [2.105, 0.337, 0.632, 0.126, 0.096, 0.43],
    mirror: [-0.482, 0.932, 0.81],
  },
  // Front coordinates in the raised lamp frame, before the cam lift.
  lamdiablosv: {
    front: [2.021, 0.549, 0.546, 0.235, 0.1, 0.017, 0.208],
    rear: [2.131, 0.756, 0.733, 0.309, 0.14],
    fog: [2.161, 0.237, 0.553, 0.133, 0.062, 0.16, 0.015],
    mirror: [-0.88, 0.71, 0.858],
  },
  r34: {
    front: [2.105, 0.625, 0.588, 0.424, 0.156, 0.49, 0.57],
    rear: [2.208, 0.824, 0.541, 0.392, 0.176, 0.14, 0.08],
    fog: [2.134, 0.454, 0.638, 0.14, 0.08, 0.44],
    mirror: [-0.56, 0.905, 0.747],
  },
  mustang: {
    front: [2.067, 0.66, 0.837, 0.142, 0.142],
    rear: [2.258, 0.766, 0.437, 0.62, 0.131],
    fog: [2.21, 0.415, 0.32, 0.166, 0.166],
    mirror: [-0.285, 0.916, 0.858],
  },
  cobra: {
    front: [1.918, 0.621, 0.582, 0.196, 0.196, 0, -0.12],
    rear: [1.915, 0.588, 0.58, 0.092, 0.092],
    fog: [1.982, 0.392, 0.365, 0.134, 0.124, 0.16],
    mirror: [-0.404, 0.771, 0.685],
  },
  '280z': {
    front: [1.555, 0.616, 0.642, 0.199, 0.199],
    rear: [2.194, 0.658, 0.516, 0.259, 0.081, 0.07],
    fog: [1.954, 0.36, 0.526, 0.143, 0.112, 0.51],
    mirror: [-0.465, 0.794, 0.754],
  },
  '458': {
    front: [1.925, 0.607, 0.677, 0.172, 0.117, 0.47, 0.59],
    rear: [2.052, 0.872, 0.776, 0.168, 0.168, 0, 0.02],
    fog: [2.116, 0.342, 0.611, 0.15, 0.092, 0.34],
    mirror: [-0.605, 0.755, 0.867],
  },
  defender: {
    front: [2.265, 0.986, 0.603, 0.156, 0.156],
    rear: [2.157, 0.822, 0.728, 0.26, 0.14, 0.12],
    fog: [2.34, 0.598, 0.785, 0.151, 0.088],
    mirror: [-1.102, 1.337, 0.835],
  },
  quattro: {
    front: [1.976, 0.677, 0.621, 0.175, 0.132],
    rear: [2.246, 0.665, 0.697, 0.235, 0.17, 0.43, 0.09],
    fog: [2.265, 0.455, 0.47, 0.192, 0.172],
    mirror: [-0.54, 0.912, 0.747],
  },
  swift: {
    front: [1.73, 0.75, 0.615, 0.35, 0.157, 0.56, 0.65],
    rear: [1.797, 0.865, 0.621, 0.285, 0.194, 0.17, 0.32],
    fog: [1.7, 0.425, 0.662, 0.098, 0.098],
    mirror: [-0.54, 1.023, 0.758],
  },
  supra: {
    front: [2.018, 0.567, 0.584, 0.376, 0.126, 0.466, 0.476],
    rear: [2.174, 0.745, 0.448, 0.403, 0.115, 0.27],
    fog: [2.132, 0.365, 0.598, 0.155, 0.093, 0.36],
    mirror: [-0.392, 0.853, 0.73],
  },
};
export function lensType(name: string) {
  if (/^(taillight|rear_lamp|glass_tail_cover)/i.test(name)) return 'rear';
  if (/^(headlight|lamp|led)/i.test(name))
    return /fog|rally|spot|glass_38/i.test(name) ? 'fog' : 'front';
  if (/^(mirror|body_mirror|trim_wingmirror)/i.test(name)) return 'mirror';
}

// Replacement lamp centres measured against the decoded panel. Some imports
// use a headlight material for exhaust tips, running lights or even the floor.
// The formula cars get accessory lights on the nose or tail only on request.
type Sockets = Record<string, Partial<Pick<Fit, 'front' | 'rear'>>>;
const formed: Sockets = {
  // The Maranello has an extra centre brake strip far above the two
  // main lenses. The F-600's driving lights sit ahead of the fixed grille.
  fer550: { rear: [2.144, 0.79, 0.56, 0.276, 0.117, 0.235, 0.06] },
  cmu000959: { front: [2.911, 1.41, 0.515, 0.162, 0.152, 0, 0] },
  cmu000490: { front: [1.993, 0.601, 0.588, 0.351, 0.089, 0.536, 0.137] },
  // Centre on the upper taxi headlights rather than its projecting guard.
  cmu000136: { front: [2.403, 0.754, 0.575, 0.25, 0.101, 0.353, 0.145] },
  // Lamps behind grilles or hidden inside the cab. These paired seats
  // were measured from the outer shells, including the full truck widths.
  // F30 reflectors sit behind a continuous clear cover. Mount to the
  // outside skin across the full pair instead of one projector ring.
  cmu000802: { front: [2.121, 0.655, 0.632, 0.34, 0.106, 0.466, 0.16] },
  // The lorry's separate light boxes sit forward of the drop-side bed.
  bulldog80: { front: [1.669, 0.56, 0.287, 0.338, 0.085] },
  dmirx8: { front: [1.851, 0.654, 0.64, 0.076, 0.057, 0, 0] },
  dmiv40: { front: [1.995, 0.644, 0.535, 0.246, 0.094, 0.31, 0] },
  dmivito: { front: [2.286, 0.793, 0.67, 0.33, 0.166, 0.47, 0.24] },
  senna18: { rear: [2.203, 0.632, 0.6, 0.313, 0.044, 0.297, 0.37] },
  porcaygt4: { rear: [1.969, 0.73, 0.61, 0.212, 0.074, 0.616, 0.4] },
  aub851: { rear: [2.037, 0.602, 0.502, 0.059, 0.032, 0, 0.1] },
  dmifalcon: { rear: [2.252, 0.758, 0.716, 0.075, 0.085, 0, 0] },
  dmir129: { front: [1.984, 0.655, 0.617, 0.151, 0.065, 0.18, 0.09] },
  dmind: { front: [1.609, 0.58, 0.54, 0.105, 0.037, 0.38, 0] },
  ulster31: { rear: [1.303, 0.441, 0.495, 0.061, 0.06, 0, 0.51] },
  fer296gtb: { rear: [2.139, 0.772, 0.65, 0.201, 0.058, 0.316, 0.025] },
  zil130: { rear: [3.186, 0.836, 0.458, 0.304, 0.144] },
  fiapanda: { front: [1.616, 0.667, 0.478, 0.214, 0.162, 0.31, 0.23] },
  cheblazerk5: {
    front: [2.242, 1.012, 0.7656, 0.166, 0.166, 0, 0],
    rear: [2.249, 0.9405, 0.9235, 0.132, 0.206, 0, 0],
  },
  cmu000928: { front: [2.542, 0.651, 0.688, 0.298, 0.12, 0.257, 0.377] },
  cmu000930: { front: [2.416, 0.964, 0.656, 0.299, 0.181, 0.277, 0.906] },
  cmu001077: { rear: [2.725, 0.94, 0.688, 0.289, 0.112, 0.085, 0.067] },
  plybarracuda: { rear: [2.327, 0.797, 0.528, 0.32, 0.203, -0.012, 0.329] },
  cadeldoradobiarritz: { front: [2.799, 0.65, 0.79, 0.379, 0.156, 0, 0] },
  // The endurance tail panels lie below the rear wing. A projection
  // through the spoiler would put the lamps over an open cooling channel.
  p919: { rear: [1.945, 0.649, 0.673, 0.221, 0.146, -0.26, 1.23] },
  audr18: { rear: [2.143, 0.487, 0.777, 0.06, 0.14, 0.01, 0.01] },
  // Accessory pairs on the sloped centre casting of the racing cars.
  // Optional lights on the nose cone. The forward normal tilts upwards
  // along the sloping panel. Keep clear of the adjustable outer vanes.
  rbrb19: { front: [2.12, 0.442, 0.05, 0.075, 0.085, 0.01, 1.347] },
  merw14study: { front: [2.122, 0.388, 0.05, 0.075, 0.085, 0.01, 1.243] },
  // Keep the two rain-light elements on the narrow centre casting below
  // the wing. Outboard road-car lamp positions are empty space here.
  fersf23: {
    front: [2.12, 0.409, 0.05, 0.075, 0.085, 0.01, 1.276],
    rear: [2.591, 0.3, 0.032, 0.058, 0.051, 0, 0],
  },
  mclmcl60: {
    front: [2.12, 0.407, 0.05, 0.075, 0.085, 0.01, 1.192],
    rear: [2.663, 0.418, 0.032, 0.058, 0.051, 0, 0],
  },
  lotus97t: { front: [1.65, 0.382, 0.055, 0.075, 0.108, 0.078, 1.084] },
  sauberc34: { front: [2.12, 0.384, 0.06, 0.084, 0.112, 0.012, 1.19] },
  // Brawn's casting is asymmetric. Use the crossmember below the stay roots.
  brawnbgp001: {
    front: [2.045, 0.501, 0.036, 0.05, 0.085, 0.01, 1.118],
    rear: [2.121, 0.362, 0.268, 0.124, 0.051, 0, 0],
  },
  alpa522: {
    front: [1.89, 0.395, 0.055, 0.084, 0.109, 0.01, 1.096],
    rear: [2.392, 0.39, 0.032, 0.058, 0.072, 0, 0],
  },
  mclm23: { front: [1.792, 0.33, 0.094, 0.124, 0.123, 0, 1.135] },
  mclmp44: { front: [1.726, 0.278, 0.06, 0.086, 0.105, 0.12, 1.198] },
  lot72: { front: [1.733, 0.27, 0.105, 0.143, 0.134, 0, 1.315] },
  renr28: { front: [1.924, 0.41, 0.049, 0.08, 0.112, 0, 1.268] },
  ferf2001f1: { front: [2.025, 0.41, 0.063, 0.091, 0.116, 0, 1.069] },
  honra300f1: {
    front: [1.742, 0.41, 0.084, 0.132, 0.134, 0.15, 1.238],
    rear: [1.65, 0.481, 0.061, 0.082, 0.067, 0, 0.478],
  },
  renar26f1: { front: [2.274, 0.48, 0.038, 0.062, 0.098, 0.04, 1.245] },
  // AMR23 accessory pair on the surviving monocoque, inboard of
  // the end plates and independent of the chosen front wing.
  astonamr23: { front: [2.13, 0.512, 0.055, 0.091, 0.147, 0.04, 1.267] },
  astoamr22f1: { front: [2.277, 0.41, 0.061, 0.081, 0.129, 0, 1.27] },
  mclamcl36gulf: { front: [2.209, 0.36, 0.05, 0.083, 0.123, 0.155, 1.3] },
  renars19f1: { front: [1.799, 0.5, 0.056, 0.086, 0.129, 0, 1.212] },
  willfw13bf1: { front: [1.708, 0.41, 0.096, 0.133, 0.114, 0.04, 1.113] },
  lotu102f1: { front: [1.479, 0.36, 0.103, 0.115, 0.127, 0, 1.276] },
  mclamp45bf1: { front: [1.493, 0.36, 0.103, 0.115, 0.127, 0, 1.276] },
  nissim01formulae: { rear: [2.58, 0.39, 0.037, 0.058, 0.122, 0, 0.002] },
  // The D50's outboard forms are tyres. Place optional lights on the tail cone.
  land50f1: { rear: [1.846, 0.63, 0.119, 0.144, 0.093, 0.356, 0.526] },
  fer375f1: { rear: [1.762, 0.684, 0.145, 0.151, 0.137, 0.614, 0.721] },
  willfw14bf1: { front: [1.551, 0.403, 0.062, 0.074, 0.117, 0.443, 1.125] },
  willfw16f1: { front: [1.827, 0.404, 0.052, 0.084, 0.092, 0.84, 0.808] },
  subcrosstrekbaja: { rear: [2.004, 1.1, 0.461, 0.071, 0.242, 0, 0.072] },
};
export function conformFixedLamp(id: string, end: 'front' | 'rear') {
  return (
    !!formed[id]?.[end] ||
    id === 'quattro' ||
    id === 'supra' ||
    id === 'checamarozl1' ||
    (end === 'front' ? id === 'swift' : id === 'miatamx5na')
  );
}
const accessory: Sockets = {
  // The round Munga sealed beams sit beneath the grille guard.
  cmu001173: { front: [2.088, 0.697, 0.747, 0.154, 0.153, 0.035, 0.004] },
  cmu000905: { front: [1.546, 0.757, 0.522, 0.177, 0.177] },
  ...formed,
  mitsfusocanter: { front: [2.473, 0.579, 0.501, 0.283, 0.121, 0.107, 0] },
  cmu000207: { front: [2.483, 0.861, 0.696, 0.35, 0.131, 0.783, 0.009] },
  cmu000529: { front: [2.135, 0.789, 0.592, 0.142, 0.103, -0.003, -0.001] },
  cmu000492: { front: [1.949, 0.527, 0.497, 0.282, 0.099, 0.349, 0.314] },
  cmu000780: { rear: [2.04, 0.795, 0.574, 0.289, 0.091, 0.517, 0.605] },
  cmu000580: { front: [2.484, 0.825, 0.649, 0.39, 0.135, 0.455, 0.224] },
  lambegoistastandard: { front: [1.673, 0.626, 0.458, 0.064, 0.06] },
  mercsskclassic: { rear: [1.615, 0.85, 0.413, 0.14, 0.084, 0, 0.325] },
  cmu000989: { rear: [1.992, 1.023, 0.321, 0.228, 0.119, 0, 0.014] },
  hyuix35: { front: [1.914, 0.969, 0.666, 0.295, 0.132, 0.656, 0.689] },
};
export function accessoryMount(
  id: string,
  kind: 'front' | 'rear',
  originalBumper: boolean,
): Socket | undefined {
  // The original El Camino carries the light in the bumper. Move it to
  // the fixed rear quarter when the bumper itself leaves the car.
  if (id === 'chevelcaminostandard' && kind === 'rear')
    return originalBumper
      ? [2.485, 0.405, 0.565, 0.338, 0.067, 0.016]
      : [2.412, 0.691, 0.68, 0.152, 0.186, 0.019, 0.001];
  return Object.hasOwn(accessory, id) ? accessory[id][kind] : undefined;
}

// Reuse measurements while the loaded asset is alive. Per-build body groups
// are cloned, while the immutable source position buffers remain shared.
// Landings for broad, merged lens bounds are only needed when neither
// a matching lens outline nor a smooth socket can be formed. Keep the
// alternate seat independent of stock and fog lamp placement.
const alternate = new WeakMap<Socket, Socket | null>();
export function seatForGuide(body: T.Group, sign: 1 | -1, socket: Socket, lenses: T.Mesh[]) {
  if (alternate.has(socket)) return alternate.get(socket) ?? undefined;
  const seat = searchShoulder(body, sign, socket, socket[0], new Set(lenses));
  alternate.set(socket, seat?.socket ?? null);
  if (seat) landings.set(seat.socket, seat.residual);
  return seat?.socket;
}
const fits = new WeakMap<T.BufferGeometry, { id: string; fit: Fit; lenses: string }>();

// For new imports prefer lens bounds, then project onto the actual body.
// Sample each mesh at a bounded cost, independent of render resolution.
export function fittings(body: T.Group, id: string): Fit {
  if (Object.hasOwn(measured, id)) return measured[id];
  let key: T.BufferGeometry | undefined;
  // A bumper swap can detach lower indicators without changing any body
  // positions. Include the actual lens buffers in the cached fit identity.
  const lensKeys: string[] = [];
  body.traverseVisible((node) => {
    if (node instanceof T.Mesh && lensType(node.name)) lensKeys.push(node.geometry.uuid);
    if (
      !key &&
      node instanceof T.Mesh &&
      node.name.startsWith('body') &&
      node.geometry.userData.shared
    )
      key = node.geometry;
  });
  const previous = key && fits.get(key);
  const lensKey = lensKeys.join('/');
  if (previous?.id === id && previous.lenses === lensKey) return previous.fit;
  const bounds = new T.Box3();
  const lenses = {
    front: new T.Box3(),
    rear: new T.Box3(),
    fog: new T.Box3(),
    mirror: new T.Box3(),
  };
  const visible = { front: new Set<T.Mesh>(), rear: new Set<T.Mesh>() };
  const skin: T.Vector3[] = [];
  body.updateWorldMatrix(true, true);
  const local = body.matrixWorld.clone().invert();
  body.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const kind = lensType(node.name);
    if (kind === 'front' || kind === 'rear') visible[kind].add(node);
    if (!kind && !/^body/i.test(node.name)) return;
    const attr = node.geometry.attributes.localCar ?? node.geometry.attributes.position;
    if (!attr) return;
    const mat = local.clone().multiply(node.matrixWorld);
    // Clone-local marker cuts retain the original vertex pool. Only indexed
    // faces still on the car may contribute to the bounds of a socket.
    const active = kind && !node.geometry.userData.shared ? node.geometry.index : null;
    const count = active?.count ?? attr.count;
    const stride = Math.max(1, Math.ceil(count / 4096));
    for (let i = 0; i < count; i += stride) {
      const p = new T.Vector3().fromBufferAttribute(attr, active ? active.getX(i) : i);
      if (!node.geometry.attributes.localCar) p.applyMatrix4(mat);
      p.z = Math.abs(p.z);
      if (!Number.isFinite(p.x + p.y + p.z)) continue;
      if (kind) {
        lenses[kind].expandByPoint(p);
        continue;
      }
      bounds.expandByPoint(p);
      skin.push(p);
    }
  });
  const halfWidth = T.MathUtils.clamp(bounds.max.z, 0.72, 1.23);
  const belt = T.MathUtils.clamp(bounds.max.y * 0.66, 0.83, 1.4);
  const mirror = lenses.mirror;
  const mount: Mount = mirror.isEmpty()
    ? [-0.5, belt * 0.97, halfWidth * 0.87]
    : [mirror.min.x, mirror.min.y, mirror.min.z];
  if (mirror.isEmpty()) {
    // Imports can bake the existing mirror into the shell. Use the door
    // skin just below the belt line, excluding the outlying mirror tip.
    const doorSkin = skin.filter(
      (p) =>
        Math.abs(p.x - mount[0]) < 0.14 &&
        p.y <= mount[1] &&
        p.y > mount[1] - 0.14 &&
        p.z <= halfWidth * 0.94,
    );
    if (doorSkin.length)
      mount[2] = doorSkin.reduce((z, p) => Math.max(z, p.z), halfWidth * 0.72) - 0.025;
  }
  function socket(kind: 'front' | 'rear' | 'fog'): Socket {
    const sign = kind === 'rear' ? 1 : -1;
    const box = lenses[kind];
    const size = box.getSize(new T.Vector3()),
      center = box.getCenter(new T.Vector3());
    const fog = kind === 'fog';
    if (
      size.z > 0.05 &&
      size.z < 0.69 &&
      size.y > 0.036 &&
      size.y < 0.39 &&
      center.x * sign > 1 &&
      center.z > 0.2
    ) {
      const face = sign > 0 ? box.max.x : -box.min.x;
      const yaw = Math.min(0.56, Math.atan2(size.x * 0.58, size.z));
      return [face - size.z * Math.sin(yaw) * 0.34, center.y, center.z, size.z, size.y, yaw];
    }
    const y = belt * (fog ? 0.42 : sign < 0 ? 0.7 : 0.83),
      z = halfWidth * (fog ? 0.63 : 0.72);
    const reach = sign > 0 ? bounds.max.x : -bounds.min.x;
    if (box.isEmpty() || !fog) {
      const hit = findSeat(
        body,
        sign,
        y,
        z,
        fog ? 0.146 : 0.293,
        fog ? 0.094 : 0.117,
        reach,
        fog ? undefined : visible[kind],
      );
      if (hit) {
        landings.set(hit.socket, hit.residual);
        return hit.socket;
      }
    }
    let face = 0;
    for (const p of skin)
      if (Math.abs(p.y - y) < 0.089 && Math.abs(p.z - z) < 0.087) face = Math.max(face, p.x * sign);
    const depth = sign > 0 ? bounds.max.x : -bounds.min.x;
    const fallback: Socket =
      face < 1
        ? [depth > 1 ? depth : 2, y, z, fog ? 0.146 : 0.293, fog ? 0.094 : 0.117]
        : [face, y, z, fog ? 0.146 : 0.293, fog ? 0.094 : 0.117, 0.21, 0.1];
    if (!fog) {
      const alternative = searchShoulder(body, sign, fallback, reach, visible[kind]);
      if (alternative) {
        landings.set(alternative.socket, alternative.residual);
        return alternative.socket;
      }
    }
    return fallback;
  }
  const fit = {
    front: socket('front'),
    rear: socket('rear'),
    fog: socket('fog'),
    mirror: doorMounts.get(id) ?? mount,
  };
  if (key) fits.set(key, { id, fit, lenses: lensKey });
  return fit;
}

// The Swift and Supra exports pack their mirrors outside of the labelled
// mirror nodes. Only the Supra combines them with a shared door shell.
export function hidePackedMirror(node: T.Mesh, id: string, body: T.Group) {
  if (id === 'swift' && /^(body_mesh72|trim_mesh(?:14|32|56|58))$/.test(node.name)) {
    node.visible = false;
    return;
  }
  if (id !== 'supra' || !['body_carpaint', 'trim_body'].includes(node.name)) return;
  const original = node.geometry;
  const attr = original.attributes.localCar ?? original.attributes.position;
  const index = original.index;
  if (!attr || !index) return;
  node.updateWorldMatrix(true, false);
  const local = body.matrixWorld.clone().invert().multiply(node.matrixWorld);
  const p = new T.Vector3();
  const inside = new Uint8Array(attr.count);
  for (let i = 0; i < attr.count; i++) {
    p.fromBufferAttribute(attr, i);
    if (!original.attributes.localCar) p.applyMatrix4(local);
    if (p.x > -0.46 && p.x < -0.24 && p.y > 0.838 && p.y < 1.01 && Math.abs(p.z) > 0.744)
      inside[i] = 1;
  }
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (!inside[a] && !inside[b] && !inside[c]) keep.push(a, b, c);
  }
  if (keep.length === index.count || !keep.length) return;
  // Never mutate the source mesh or share the replacement with a second build.
  node.geometry = original.clone();
  node.geometry.userData = { ...original.userData, shared: false };
  node.geometry.setIndex(keep);
}
