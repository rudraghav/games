import { dressRecovered, recoveredSurface, retireRecovered } from './RecoveredLamps';
import { sectionBank } from './LampSections';
import { retireCHRFront } from './CHRLamps';
import { sportageLamps } from './SportageLamps';
import { sectionSources } from './LampSectionSources';
import { rearCastings, r32Banks, r33Banks } from './StockRear';
import { stockCorner, stockPair } from './StockLights';
import { headlampTint } from './LampTint';
import { seatSilviaMirrors } from './SilviaPanels';
import { inserts } from './Projector';
import { reflectorGlass } from './SealedLens';
export { headlampTint } from './LampTint';
import { replaceDiabloTail } from './RoundTail';
import * as T from 'three';
import { replaceCluster } from './LampCluster';
import { pairSeat } from './LampLanding';
import { replaceSkylineTail, skylineLights } from './SkylineLights';
import { machLamp } from './MachLights';
import { replacePriusTail } from './PriusTail';
import { replaceRogueTail } from './RogueLights';
import { onCarrier } from './LampCarrier';
import { openingLens } from './OpeningLights';
import { formGuide } from './GuideProfile';
import { swapSuperCabBeams } from './SuperCabLights';
import { beamStyles, formedBeam, rearStyles } from './ContourBeams';
import { bezels, guides, lightGuides } from './LightGuides';
import { measureLens, type Contour } from './LensSurface';
import { roadster } from './Miata';
import {
  diablo,
  dropPanel,
  retractablePair,
  fastback,
  hasPopups,
  type LampMotion,
} from './Retractable';
import {
  aperture,
  replaceLens,
  replacePackedMirror,
  lensSize,
  type Aperture,
} from './OpticsReplace';
import { z } from 'zod';
import type { Car } from './model';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { recessLights } from './Replace';
import {
  accessoryMount,
  authoredLights,
  conformFixedLamp,
  fittings,
  seatDeviation,
  seatForGuide,
  lensType,
  hidePackedMirror,
  type Mount,
  type Socket,
} from './OpticsFit';

export const lampCages = ['Automatic', 'Body colour', 'Satin black', 'Polished', 'None'] as const;
export const headlights = ['Stock', ...beamStyles, ...guides] as const;
export const taillights = ['Stock', ...rearStyles, ...guides] as const;
export const tints = [
  'Clear',
  'Smoke',
  'Amber',
  'Ice blue',
  'Lemon',
  'Copper',
  'Emerald',
  'Amethyst',
  'Ruby',
] as const;
export const fogs = [
  'Off',
  'Round',
  'Rally yellow',
  'Blade LED',
  'Endurance',
  'Classic fluted',
  'Cross tape',
  'Ice cubes',
  'Twin spot',
  'Halo pod',
] as const;
export const mirrors = [
  'Stock',
  'Aero',
  'Bullet',
  'Race',
  'Camera',
  'Torpedo',
  'Chrome round',
  'Clubman',
  'Formula',
  'Touring',
] as const;

const adjustment = (limit: number) => z.number().min(-limit).max(limit).catch(0);
export const stockMount = {
  depth: 0,
  lift: 0,
  side: 0,
  angle: 0,
  tilt: 0,
  width: 100,
  height: 100,
};
const mount = z
  .object({
    depth: adjustment(200),
    lift: adjustment(200),
    side: adjustment(180),
    angle: adjustment(45),
    tilt: adjustment(45),
    width: z.number().min(55).max(160).catch(100),
    height: z.number().min(55).max(160).catch(100),
  })
  .catch(stockMount);
export const opticsFields = {
  lampFit: z
    .object({
      front: mount,
      rear: mount,
      fog: mount,
      insert: z.enum(inserts).optional().catch(undefined),
      count: z.number().int().min(1).max(4).optional().catch(undefined),
    })
    .catch({ front: stockMount, rear: stockMount, fog: stockMount }),
  frontBezel: z.enum(bezels).catch('Graphite'),
  rearBezel: z.enum(bezels).catch('Graphite'),
  headlightStyle: z.enum(headlights).catch('Stock'),
  tailStyle: z.enum(taillights).catch('Stock'),
  lampCages: z.enum(lampCages).catch('Automatic'),
  lensTint: z.enum(tints).catch('Clear'),
  fogStyle: z.enum(fogs).catch('Off'),
  mirrorStyle: z.enum(mirrors).catch('Stock'),
};

const material = (color: T.ColorRepresentation, metalness = 0.5, roughness = 0.23, glow = 0) =>
  new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive: color,
    emissiveIntensity: glow,
  });
type Finish = T.MeshStandardMaterial;
function part(
  parent: T.Group,
  geometry: T.BufferGeometry,
  finish: Finish,
  x: number,
  y: number,
  z: number,
) {
  const obj = new T.Mesh(geometry, finish);
  obj.userData.tab = 'Lights';
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function bar(
  parent: T.Group,
  finish: Finish,
  x: number,
  y: number,
  z: number,
  depth: number,
  height: number,
  width: number,
  radius = 0.004,
) {
  return part(parent, new RoundedBoxGeometry(depth, height, width, 1, radius), finish, x, y, z);
}
function dome(
  parent: T.Group,
  finish: Finish,
  x: number,
  y: number,
  z: number,
  depth: number,
  height: number,
  width: number,
) {
  const obj = part(parent, new T.SphereGeometry(1, 24, 14), finish, x, y, z);
  obj.scale.set(depth / 2, height / 2, width / 2);
  return obj;
}
function ring(
  parent: T.Group,
  finish: Finish,
  x: number,
  z: number,
  radius: number,
  gauge: number,
) {
  const obj = part(parent, new T.TorusGeometry(radius, gauge, 8, 40), finish, x, 0, z);
  obj.rotation.y = Math.PI / 2;
}

// Lens modules use local +X for the outward normal. Recess the socket into
// the original shell, then layer a trim ring, reflector and convex optic.
function housing(parent: T.Group, finish: Finish, width: number, height: number, round: boolean) {
  if (round) {
    const radius = Math.min(width, height) * 0.505;
    const can = part(
      parent,
      new T.CylinderGeometry(radius, radius * 0.94, 0.074, 40),
      finish,
      -0.026,
      0,
      0,
    );
    can.rotation.z = -Math.PI / 2;
  } else {
    bar(parent, finish, -0.025, 0, 0, 0.078, height, width, Math.min(0.021, height * 0.21));
  }
}
function lens(
  parent: T.Group,
  base: Finish,
  edge: Finish,
  light: Finish,
  z: number,
  r: number,
  halo: boolean,
) {
  dome(parent, base, 0.012, 0, z, 0.025, 2 * r, 2 * r);
  ring(parent, edge, 0.018, z, r * 0.94, r * 0.055);
  ring(parent, halo ? light : edge, 0.024, z, r * 0.758, r * (halo ? 0.113 : 0.07));
  const optic = halo ? material('#263746', 0.7, 0.078) : light;
  dome(parent, optic, 0.024, 0, z, 0.032, 1.09 * r, 1.09 * r);
  if (!halo) ring(parent, base, 0.027, z, r * 0.59, r * 0.051);
}

function matrix(parent: T.Group, light: Finish, w: number, h: number) {
  const cols = Math.max(3, Math.min(9, Math.floor(w / 0.042)));
  const span = w * 0.74;
  const grid = new T.InstancedMesh(
    new RoundedBoxGeometry(0.014, h * 0.19, (span / cols) * 0.79, 1, 0.004),
    light,
    cols * 2,
  );
  grid.userData.tab = 'Lights';
  const matrix = new T.Matrix4();
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < cols; i++) {
      matrix.makeRotationX(-0.16);
      matrix.setPosition(0.018, (j - 0.5) * h * 0.27, span * ((i + 0.5) / cols - 0.5));
      grid.setMatrixAt(j * cols + i, matrix);
    }
  parent.add(grid);
  bar(parent, light, 0.02, h * 0.35, 0, 0.013, h * 0.061, w * 0.64);
}

function indicators(parent: T.Group, w: number, h: number, red: Finish, on: boolean) {
  const count = Math.max(4, Math.min(12, Math.round(w / 0.042)));
  const span = w * 0.77;
  const animate = on && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  bar(parent, red, 0.019, -h * 0.249, 0, 0.015, h * 0.094, span * 0.92);
  const amber = new T.Color('#ff8d16');
  for (let i = 0; i < count; i++) {
    const segment = animate ? red.clone() : red;
    const light = bar(
      parent,
      segment,
      0.019,
      h * 0.061,
      span * ((i + 0.5) / count - 0.5),
      0.015,
      h * 0.37,
      (span * 0.77) / count,
    );
    light.name = 'Indicator segment';
    light.rotation.x = -0.26;
    if (animate)
      light.onBeforeRender = () => {
        // The stage owns frame scheduling. Sweep inboard to outboard, hold, rest.
        const phase = performance.now() % 1480;
        const active = phase > (i / count) * 675 && phase < 945;
        segment.emissive.copy(active ? amber : red.emissive);
        segment.emissiveIntensity = active ? 3.9 : 0.18;
      };
  }
}

// Spacer thickness in millimetres for projecting surrounds on these bodies.
const guideShim: Record<string, Partial<Record<'front' | 'rear', number>>> = {
  'mazrx-7fc': { rear: 4 },

  dodgesupercharger: { front: 5 },
};

function lamps(
  body: T.Group,
  c: Car,
  kind: 'front' | 'rear' | 'fog',
  socket: Socket,
  side: number,
  tint: T.Color,
  openings: Partial<Record<'front' | 'rear' | 'fog', Aperture>>,
  contour?: Contour,
  profile?: Pick<Contour, 'point'>,
  landing?: Pick<Contour, 'point'>,
) {
  const tail = kind === 'rear',
    fog = kind === 'fog';
  const style = tail ? c.tailStyle : fog ? c.fogStyle : c.headlightStyle;
  const [x, y, z, , , yaw = 0, pitch = 0] = contour ? [contour.x, contour.y, contour.z] : socket;
  const { w, h, vertical } = contour
    ? { w: contour.width, h: contour.height, vertical: false }
    : lensSize(socket);
  const holder = new T.Group();
  holder.name = kind + ' ' + style;
  if (kind === 'front') holder.userData.emitter = true;
  if (side === 1) holder.userData.lamp = kind;
  const offset = c.lampFit[kind];
  // The Baja frame has no stock emitters. Its optional lights hang
  // directly over the top tube, including the basic replacement pair.
  if (c.model === 'subcrosstrekbaja' && kind === 'front')
    holder.userData.bottom =
      y + offset.lift / 1000 - ((vertical ? w : h) * 0.5 * offset.height) / 100;
  const shim = !contour && !fog ? guideShim[c.model]?.[tail ? 'rear' : 'front'] : undefined;
  const depth = x + (offset.depth + (shim ?? 0)) / 1000;
  holder.position.set(
    tail ? depth : -depth,
    y + offset.lift / 1000,
    (z + offset.side / 1000) * side,
  );
  holder.scale.set(tail ? 1 : -1, 1, side);
  const face = new T.Group();
  face.rotation.set(
    0,
    -yaw - (offset.angle * Math.PI) / 180,
    pitch + (offset.tilt * Math.PI) / 180,
    'YXZ',
  );
  if (vertical) face.rotateX(-Math.PI / 2);
  face.scale.set(
    1,
    (vertical ? offset.width : offset.height) / 100,
    (vertical ? offset.height : offset.width) / 100,
  );
  holder.add(face);
  body.add(holder);
  const dark = material('#0a0e14', 0.33, 0.16);
  const trim = material('#383f4b', 0.82, 0.22);
  const alloy = material('#a5aebb', 0.92, 0.15);
  const round = w / h < 1.2;
  const smoke = c.lensTint === 'Smoke';
  const tinted = tail ? new T.Color(smoke ? '#7f0e19' : '#fa1525') : tint;
  const beam = material(tinted, 0.24, 0.124, c.lamps ? (smoke ? 1.25 : 2.95) : 0.055);

  if (!fog && side === 1) {
    openings[kind] = aperture(face, w, h, round);
    if (contour) {
      openings[kind]!.contour = contour;
    }
  }
  const guide =
    guides.find((g) => g === style) ??
    (tail && (contour || c.model === 'nisskyliner33gt-r')
      ? rearStyles.find((g) => g === style)
      : undefined) ??
    (kind === 'front' && (contour || c.frontBezel !== 'Graphite') ? formedBeam(style) : undefined);
  if (guide && !fog) {
    holder.userData.formed = !!profile;
    holder.userData.onPanel = seatDeviation(socket) !== undefined;
    holder.userData.seat = contour ? 'measured' : 'socket';
    // Include the player's adjustments when setting bumper height.
    holder.userData.bottom =
      y + offset.lift / 1000 - ((vertical ? w : h) * 0.5 * offset.height) / 100;
    lightGuides(
      face,
      guide,
      tail,
      c.lamps,
      smoke,
      w,
      h,
      round,
      beam,
      landing ?? contour ?? profile,
      tail ? c.rearBezel : c.frontBezel,
      c.paint,
    );
    return;
  }
  if (fog) {
    if (customFog(face, c, w, h, dark, trim, alloy, beam, openings, side)) return;
    if (style === 'Blade LED') {
      const width = Math.max(w, h * 1.38);
      if (side === 1) openings.fog = aperture(face, width, h * 0.52, false);
      housing(face, dark, width, h * 0.52, false);
      bar(face, beam, 0.017, 0, 0, 0.018, h * 0.16, width * 0.83);
      for (const s of [-1, 1])
        bar(face, alloy, 0.016, 0, s * width * 0.442, 0.013, h * 0.31, width * 0.04);
      return;
    }
    const rally = style === 'Rally yellow';
    const d = rally ? Math.max(0.145, w) : Math.min(w, h * 1.23);
    if (side === 1) openings.fog = aperture(face, d, d, true);
    housing(face, trim, d, d, true);
    const colour = rally ? material('#ffc218', 0.17, 0.145, c.lamps ? 2.85 : 0.235) : beam;
    dome(face, colour, 0.012, 0, 0, 0.041, d * 0.83, d * 0.83);
    ring(face, rally ? dark : alloy, 0.023, 0, d * 0.42, d * 0.043);
    if (rally) {
      for (let i = -2; i <= 2; i++)
        bar(face, trim, 0.037, 0, d * i * 0.153, 0.008, d * (0.86 - 0.115 * Math.abs(i)), 0.006);
      bar(face, dark, 0.039, 0, 0, 0.01, d * 0.066, d * 0.9);
    }
    return;
  }

  const black = style === 'Blackout';
  housing(face, black ? dark : trim, w, h, round);
  if (round) ring(face, black ? dark : alloy, 0.011, 0, h * 0.456, h * 0.027);
  else bar(face, dark, 0.01, 0, 0, 0.012, h * 0.873, w * 0.954, 0.006);
  if (kind === 'front' && style === 'Stock' && c.model === roadster) {
    // Circular sealed beam in the original NA bucket.
    ring(face, alloy, 0.015, 0, h * 0.443, h * 0.021);
    dome(
      face,
      material(tinted, 0.17, 0.22, c.lamps ? 1.52 : 0.042),
      0.015,
      0,
      0,
      0.043,
      h * 0.824,
      h * 0.824,
    );
    for (let i = -6; i <= 6; i++) {
      const z = i * 0.06 * h;
      const span = Math.sqrt((0.402 * h) ** 2 - z * z) * 2;
      bar(face, alloy, 0.032 - i * i * 0.00022, 0, z, 0.002, span, 0.0016, 0.0006);
    }
    return;
  }
  if (kind === 'front' && style === 'Stock' && (c.model === fastback || c.model === diablo)) {
    // Fluted rectangular reflector with a double horizontal prism.
    bar(face, alloy, 0.019, 0, 0, 0.016, h * 0.773, w * 0.873, 0.012);
    if (c.model === diablo) {
      // Use the reflector in lid-local coordinates so its highlight and
      // hotspot rotate with the cover and respect the live beam colour.
      const beam = reflectorGlass(c, [[0, 0, w * 0.416, h * 0.363]], true);
      bar(face, beam, 0.027, 0, 0, 0.01, h * 0.726, w * 0.832, 0.007);
      return;
    }
    const pane = material(tinted, 0.16, 0.16, c.lamps ? 1.34 : 0.07);
    bar(face, pane, 0.027, 0, 0, 0.009, h * 0.7, w * 0.82, 0.007);
    for (let j = -7; j <= 7; j++)
      bar(face, alloy, 0.032, 0, j * w * 0.05, 0.002, h * 0.665, 0.0014, 0.0006);
    for (const dy of [-0.016, 0.016]) bar(face, beam, 0.033, dy, 0, 0.002, 0.005, w * 0.8, 0.001);
    return;
  }
  if (black) {
    const strip = material(tinted, 0.46, 0.106, c.lamps ? 1.68 : 0);
    if (!c.lamps) strip.color.multiplyScalar(0.13);
    bar(face, strip, 0.019, -h * 0.15, 0, 0.009, h * 0.061, w * 0.67);
    return;
  }
  if (style === 'Louvres') {
    for (let i = -1; i <= 1; i++) {
      const span = w * (round ? 0.74 : 0.91) - Math.abs(i) * w * 0.052;
      bar(face, beam, 0.019, i * h * 0.244 - h * 0.041, 0, 0.014, h * 0.134, span);
      bar(
        face,
        trim,
        0.027,
        i * h * 0.244 + h * 0.061,
        0,
        0.03,
        h * 0.104,
        span,
        0.002,
      ).rotation.z = -0.29;
    }
    return;
  }
  // A shallow, clear-coated lens extends to the metal bezel. The emission
  // colour and the physical lens tint remain visible with the switch off.
  const glass = new T.MeshPhysicalMaterial({
    color: smoke ? '#273247' : tinted,
    metalness: 0.21,
    roughness: 0.085,
    clearcoat: 1,
    clearcoatRoughness: 0.049,
    transparent: true,
    opacity: smoke ? 0.4 : 0.145,
    depthWrite: false,
  });
  if (round) dome(face, glass, 0.011, 0, 0, 0.078, h * 0.955, h * 0.955);
  else bar(face, glass, 0.022, 0, 0, 0.051, h * 0.939, w * 0.97, 0.024);
  if (style === 'Sequential LED') return indicators(face, w, h, beam, c.lamps);
  if (style === 'Matrix LED') return matrix(face, beam, w, h);
  if (signature(face, c, style, w, h, round, dark, trim, alloy, beam)) return;
  if (style === 'Projector') {
    const wide = w / h > 1.67;
    lens(face, dark, alloy, beam, wide ? w * 0.22 : 0, h * 0.382, false);
    if (wide) {
      for (let i = -1; i <= 1; i++)
        bar(face, beam, 0.018, i * h * 0.138, -w * 0.216, 0.013, h * 0.066, w * 0.312);
    }
    bar(face, beam, 0.023, h * 0.37, 0, 0.015, h * 0.055, w * (round ? 0.52 : 0.78));
    return;
  }
  const twin = w / h > 1.67;
  if (twin) {
    lens(face, dark, alloy, beam, -w * 0.222, Math.min(w * 0.202, h * 0.366), true);
    lens(face, dark, alloy, beam, w * 0.206, Math.min(w * 0.209, h * 0.419), true);
  } else {
    lens(face, dark, alloy, beam, 0, h * 0.435, true);
    if (tail) ring(face, beam, 0.038, 0, h * 0.166, h * 0.038);
  }
}

function wingMirror(body: T.Group, c: Car, side: number, [x, y, z]: Mount) {
  const camera = c.mirrorStyle === 'Camera';
  const formula = c.mirrorStyle === 'Formula';
  const vintage = c.mirrorStyle === 'Chrome round' || c.mirrorStyle === 'Torpedo';
  const race = c.mirrorStyle === 'Race' || formula;
  const bullet = c.mirrorStyle === 'Bullet';
  const base = new T.Group();
  base.name = c.mirrorStyle + ' mirror';
  base.position.set(x, y, z * side);
  base.scale.z = side;
  body.add(base);
  const dark = material('#141921', 0.49, 0.235);
  const chrome = material('#c7d3dc', 0.94, 0.137);
  const paint = material(c.Mirrors || c.paint, 0.54, 0.192);
  const glass = material('#98bdd8', 0.92, 0.065);
  const rise =
    c.model === 'defender' ? 0.19 : formula ? 0.142 : race ? 0.104 : vintage ? 0.09 : 0.068;
  const extension =
    c.model === 'defender'
      ? 0.273
      : bullet || vintage
        ? 0.155
        : camera
          ? 0.17
          : formula
            ? 0.213
            : 0.197;
  const mount = bar(base, dark, 0, 0, 0, 0.111, 0.057, 0.073, 0.019);
  mount.castShadow = true;
  const anchor = new T.Vector3(0.069, rise, extension);
  for (const offset of race ? [-0.033, 0.033] : [0]) {
    const start = new T.Vector3(offset, 0.004, 0);
    const end = anchor.clone().add(new T.Vector3(offset * 0.67, 0, -0.013));
    const dir = end.clone().sub(start);
    const center = start.lerp(end, 0.5);
    const r = race ? 0.009 : camera || vintage ? 0.012 : 0.018;
    const arm = part(
      base,
      new T.CylinderGeometry(r, r * 1.16, dir.length(), 12),
      bullet || vintage ? chrome : dark,
      center.x,
      center.y,
      center.z,
    );
    arm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    arm.castShadow = true;
  }
  const pod = new T.Group();
  pod.position.copy(anchor);
  pod.rotation.y = 0.24;
  base.add(pod);
  if (vintage) {
    const torpedo = c.mirrorStyle === 'Torpedo';
    const radius = torpedo ? 0.057 : 0.069;
    if (torpedo) {
      const profile = [
        [0.001, -0.162],
        [0.014, -0.149],
        [0.028, -0.116],
        [0.045, -0.076],
        [0.058, -0.033],
        [0.06, 0.021],
        [0.053, 0.036],
      ];
      const shell = new T.LatheGeometry(
        profile.map(([r, d]) => new T.Vector2(r, d)),
        36,
      );
      part(pod, shell.rotateZ(-Math.PI / 2), paint, 0, 0, 0).castShadow = true;
      ring(pod, chrome, -0.062, 0, 0.05, 0.002);
    } else {
      dome(pod, chrome, 0.002, 0, 0, 0.071, 2 * radius, 2 * radius).castShadow = true;
      bar(pod, chrome, -0.027, 0, 0, 0.021, 0.018, 0.08, 0.007);
    }
    ring(pod, chrome, 0.027, 0, radius * 0.924, 0.006);
    ring(pod, dark, 0.032, 0, radius * 0.87, 0.003);
    dome(pod, glass, 0.033, 0, 0, 0.014, radius * 1.7, radius * 1.7);
  } else if (formula) {
    const shell = dome(pod, paint, -0.01, 0, 0, 0.116, 0.071, 0.185);
    shell.castShadow = true;
    pod.rotation.x = 0.124;
    bar(pod, dark, 0.03, 0, 0, 0.031, 0.059, 0.163, 0.014);
    bar(pod, glass, 0.046, 0, 0, 0.008, 0.043, 0.142);
    bar(pod, dark, -0.018, -0.023, 0, 0.097, 0.009, 0.187);
    for (const s of [-1, 1]) bar(pod, dark, -0.006, 0.002, s * 0.086, 0.076, 0.068, 0.008);
  } else if (c.mirrorStyle === 'Touring') {
    bar(pod, dark, -0.014, 0, 0, 0.114, 0.189, 0.151, 0.033).castShadow = true;
    bar(pod, paint, -0.041, 0.033, 0, 0.076, 0.119, 0.16, 0.026);
    bar(pod, glass, 0.045, 0.032, 0, 0.011, 0.099, 0.119, 0.005);
    bar(pod, glass, 0.044, -0.057, 0, 0.011, 0.052, 0.117, 0.005).rotation.z = -0.146;
    bar(
      pod,
      material('#ffab26', 0.23, 0.157, c.lamps ? 1.17 : 0.03),
      -0.071,
      -0.028,
      0,
      0.009,
      0.017,
      0.121,
    );
  } else if (c.mirrorStyle === 'Clubman') {
    const shape = new T.Shape();
    shape.moveTo(-0.084, -0.054);
    shape.lineTo(0.073, -0.055);
    shape.quadraticCurveTo(0.107, -0.049, 0.099, 0.014);
    shape.lineTo(0.085, 0.054);
    shape.lineTo(-0.064, 0.051);
    shape.lineTo(-0.091, 0.012);
    shape.closePath();
    const shell = new T.ExtrudeGeometry(shape, {
      depth: 0.077,
      bevelSize: 0.009,
      bevelThickness: 0.009,
      bevelSegments: 3,
    });
    shell.rotateY(-Math.PI / 2);
    part(pod, shell, paint, 0.038, 0, 0).castShadow = true;
    bar(pod, dark, 0.046, 0, 0, 0.011, 0.093, 0.15, 0.005);
    bar(pod, glass, 0.053, 0, 0, 0.007, 0.079, 0.133);
    for (const n of [-1, 0, 1]) bar(pod, dark, -0.05, n * 0.017, 0, 0.009, 0.007, 0.104);
  } else if (camera) {
    bar(pod, paint, 0, 0, 0, 0.138, 0.058, 0.069, 0.024).castShadow = true;
    ring(pod, dark, 0.069, 0, 0.019, 0.006);
    dome(pod, glass, 0.069, 0, 0, 0.013, 0.031, 0.031);
    bar(pod, material('#fa4333', 0.13, 0.174, 0.8), -0.069, 0, 0, 0.006, 0.008, 0.031);
  } else if (bullet) {
    dome(pod, paint, -0.037, 0, 0, 0.188, 0.126, 0.126).castShadow = true;
    ring(pod, chrome, 0.019, 0, 0.052, 0.006);
    dome(pod, glass, 0.02, 0, 0, 0.023, 0.101, 0.101);
  } else {
    const w = race ? 0.156 : 0.206,
      h = race ? 0.079 : 0.116;
    const casing = bar(pod, race ? dark : paint, -0.012, 0, 0, 0.106, h, w, 0.034);
    casing.castShadow = true;
    casing.rotation.x = race ? -0.124 : 0.077;
    bar(pod, dark, 0.038, 0, 0, 0.023, h * 0.82, w * 0.88, 0.011).rotation.x = casing.rotation.x;
    bar(pod, glass, 0.048, 0, 0, 0.01, h * 0.688, w * 0.805, 0.005).rotation.x = casing.rotation.x;
    bar(
      pod,
      race ? paint : material('#ffc970', 0.4, 0.17, c.lamps ? 1.27 : 0.02),
      -0.065,
      -0.004,
      0.004,
      0.009,
      0.008,
      w * 0.63,
    ).rotation.x = casing.rotation.x;
  }
  // Maintain the vehicle-space calibration even on transformed door pivots.
  body.getObjectByName(side > 0 ? 'door_l' : 'door_r')?.attach(base);
}

export function buildOptics(body: T.Group, c: Car): LampMotion | undefined {
  const popup =
    hasPopups(c.model) && (c.model !== diablo || !!body.getObjectByName('body_headlamp_doors'));
  const head = c.headlightStyle !== 'Stock',
    tail = c.tailStyle !== 'Stock',
    fog = c.fogStyle !== 'Off',
    mirror = c.mirrorStyle !== 'Stock';
  dressRecovered(body, c);
  const sportage = sportageLamps(body, c);
  if (!head) stockCorner(body, c);
  const rearCast = rearCastings(body, c);
  if (c.model === 'km420') {
    const cages = body.getObjectByName('trim_lamp_cages');
    if (cages) cages.visible = c.lampCages === 'Automatic' ? !head : c.lampCages !== 'None';
  }
  const restored = c.model === 'checamarozl1';
  const missingMirrors = c.model === fastback || c.model === 'merc560secclassic';
  if (restored)
    c = {
      ...c,
      headlightStyle: head ? c.headlightStyle : 'Projector',
      tailStyle: tail ? c.tailStyle : 'Circuit',
      lampFit: {
        ...c.lampFit,
        front: head ? c.lampFit.front : stockMount,
        rear: tail ? c.lampFit.rear : stockMount,
      },
    };
  if (popup && !head) c = { ...c, lampFit: { ...c.lampFit, front: stockMount } };
  if (
    c.model !== 'bulldog80' &&
    c.model !== 'r34' &&
    !popup &&
    !missingMirrors &&
    !restored &&
    !head &&
    !tail &&
    !fog &&
    !mirror &&
    !c.lamps &&
    c.lensTint === 'Clear'
  )
    return;
  const mach = head && c.model === 'mach1' ? machLamp(body) : undefined;
  const frontMount =
    mach?.socket(1) ?? (head && accessoryMount(c.model, 'front', c.frontBumper === 'Stock'));
  const rearMount = tail && accessoryMount(c.model, 'rear', c.rearBumper === 'Stock');
  const fit = { ...fittings(body, c.model) };
  if (frontMount) fit.front = frontMount;
  if (rearMount) fit.rear = rearMount;
  const mirrorAnchor: Mount = [...fit.mirror];
  const tint = headlampTint(c);
  const backing = material('#14171d', 0.46, 0.154);
  const filter = material(tint, 0.47, 0.124, c.lamps ? 2.44 : 0.03);
  const openings: Partial<Record<'front' | 'rear' | 'fog', Aperture>> = {};
  const originals: { node: T.Mesh; kind: 'front' | 'rear' | 'fog' }[] = [];
  const pair = stockPair(body, c.model);
  const clearLens = head ? pair?.lens : undefined;
  let namedFront = !!pair;
  body.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    if (mirror) {
      hidePackedMirror(node, c.model, body);
      replacePackedMirror(node, c.model, body, mirrorAnchor);
    }
    const kind = node === clearLens ? 'front' : node === rearCast ? 'rear' : lensType(node.name);
    if (!kind) return;
    if (kind === 'mirror') {
      if (mirror) node.visible = false;
      return;
    }
    if (kind === 'front') namedFront = true;
    // The separately wired indicators and lower driving lights do not
    // rotate with the pair of pop-up lamps above them.
    if (popup && c.model === diablo && node.name === 'headlight_14') return;
    if (popup && node.name === 'headlight_13') {
      node.visible = false;
      return;
    }
    if (kind === 'front' ? head : kind === 'rear' ? tail : fog) originals.push({ node, kind });
    else if (
      kind !== 'rear' &&
      c.lensTint !== 'Clear' &&
      node.material.name !== 'Fluted sealed beam' &&
      node.name !== 'headlight_cover_gt' &&
      node.name !== 'headlight_cover_599' &&
      node.name !== 'headlight_corner'
    )
      node.material = filter;
  });
  const measured = (kind: 'front' | 'rear') => {
    const style = kind === 'front' ? c.headlightStyle : c.tailStyle;
    if (style !== 'Stock') {
      const recovered = recoveredSurface(body, kind);
      if (recovered) return recovered;
    }
    if (
      (kind === 'front' ? frontMount : rearMount) &&
      !['hyuix35', 'cmu000207', 'cmu000492', 'cmu000780', 'cmu000580'].includes(c.model)
    )
      return;
    if (popup && kind === 'front') return;
    const formed = kind === 'front' && formedBeam(style);
    if (!formed && !(kind === 'rear' && rearCast) && !guides.some((g) => g === style)) return;
    const lenses = originals.filter((o) => o.kind === kind).map((o) => o.node);
    const opening = openingLens(body, c.model, kind, lenses);
    if (formed && c.model === 'r34') return opening;
    return (
      opening ?? onCarrier(body, c.model, kind, measureLens(body, c.model, kind, lenses), lenses)
    );
  };
  const cluster = (end: 'front' | 'rear') =>
    replaceCluster(body, c, end, (stage, socket) => {
      lamps(
        stage,
        { ...c, lampFit: { ...c.lampFit, [end]: stockMount } },
        end,
        socket,
        1,
        tint,
        {},
      );
    });
  const superCab =
    head &&
    c.model === 'f250' &&
    swapSuperCabBeams(body, (side, socket, surface) => {
      const guide = guides.some((g) => g === c.headlightStyle);
      lamps(body, c, 'front', socket, side, tint, {}, guide ? surface : undefined);
    });
  // A wraparound can have multiple independent lenses, such as one on
  // the boot and another around the wing. Keep separate seats and never
  // bridge the painted gap or draw a second strip on a rejected fit.
  const sections = (end: 'front' | 'rear') => {
    const splitCover = end === 'rear' && c.model === 'kiasportagesl';
    if (!splitCover && !sectionSources[c.model]?.[end]) return false;
    const bank = splitCover ? sportage : sectionBank(body, c.model, end);
    if (!bank) return true;
    if (c.model === 'toyc-hr' && end === 'front' && !retireCHRFront(body, bank.lens)) return true;
    bank.lens.visible = false;
    if (bank.backing) bank.backing.visible = false;
    for (const { contour, opposite } of bank.pairs)
      for (const side of [-1, 1])
        lamps(body, c, end, fit[end], side, tint, {}, side < 0 ? opposite : contour);
    return true;
  };
  const crossedFront = head && sections('front');
  const crossedRear = tail && sections('rear');
  const splitFront = crossedFront || superCab || (head && cluster('front'));
  const drawRear = (stage: T.Group, socket: Socket) =>
    lamps(
      stage,
      { ...c, lampFit: { ...c.lampFit, rear: stockMount } },
      'rear',
      socket,
      1,
      tint,
      {},
    );
  const roundRear =
    tail &&
    ((c.model === 'nissskyliner32gt-r' && rearCast && r32Banks(body, c, rearCast, drawRear)) ||
      r33Banks(body, c, rearCast, drawRear) ||
      (c.model === diablo && replaceDiabloTail(body, c, drawRear)) ||
      (c.model === 'r34' &&
        !guides.some((g) => g === c.tailStyle) &&
        replaceSkylineTail(body, c, drawRear)));
  const emira = tail && c.model === 'lotemira';
  const emiraSeat = emira
    ? openingLens(
        body,
        c.model,
        'rear',
        originals.filter((o) => o.kind === 'rear').map((o) => o.node),
      )
    : undefined;
  const splitTail =
    tail &&
    (crossedRear ||
      (emira && !emiraSeat) ||
      roundRear ||
      cluster('rear') ||
      replaceRogueTail(body, c) ||
      replacePriusTail(body, c));
  const nose = splitFront ? undefined : measured('front'),
    deck = splitTail ? undefined : (emiraSeat ?? measured('rear'));
  const profile = (kind: 'front' | 'rear') => {
    const front = kind === 'front';
    if (front ? nose : deck) return;
    const fixed = authoredLights(c.model) || (front ? frontMount : rearMount);
    if (fixed && !conformFixedLamp(c.model, kind)) return;
    if (!guides.some((g) => g === (front ? c.headlightStyle : c.tailStyle))) return;
    const lenses = originals.filter((o) => o.kind === kind).map((o) => o.node);
    const sign = front ? -1 : 1;
    const formed = formGuide(body, sign, fit[kind], lenses);
    if (fixed) return formed;
    if (
      (formed && formed.coverage >= 0.875) ||
      !lenses.length ||
      seatDeviation(fit[kind]) !== undefined
    )
      return formed;
    const replacement = seatForGuide(body, sign, fit[kind], lenses);
    if (!replacement) return formed;
    const surface = formGuide(body, sign, replacement, lenses);
    if (!surface || (formed && surface.coverage <= formed.coverage)) return formed;
    fit[kind] = replacement;
    return surface;
  };
  const headlightsProfile = splitFront ? undefined : profile('front'),
    tailProfile = splitTail ? undefined : profile('rear');
  const landing = (kind: 'front' | 'rear', contour?: Contour, base?: Pick<Contour, 'point'>) => {
    if (!contour && !guides.some((g) => g === (kind === 'front' ? c.headlightStyle : c.tailStyle)))
      return;
    return pairSeat(
      body,
      c.model,
      kind,
      fit[kind],
      originals.filter((o) => o.kind === kind).map((o) => o.node),
      contour,
      base,
    );
  };
  const frontSeat = splitFront ? undefined : landing('front', nose, headlightsProfile),
    rearSeat = splitTail ? undefined : landing('rear', deck, tailProfile);
  for (const s of [-1, 1]) {
    if (
      !splitFront &&
      (popup || restored || head || (!namedFront && (c.lamps || c.lensTint !== 'Clear')))
    )
      lamps(
        body,
        c,
        'front',
        mach?.socket(s) ?? fit.front,
        s,
        tint,
        openings,
        nose,
        headlightsProfile,
        frontSeat?.(s),
      );
    if (!splitTail && (restored || tail))
      lamps(body, c, 'rear', fit.rear, s, tint, openings, deck, tailProfile, rearSeat?.(s));
    if (fog) lamps(body, c, 'fog', fit.fog, s, tint, openings);
    if (missingMirrors || mirror) wingMirror(body, c, s, mirrorAnchor);
  }
  if (c.model === 'nisssilvias13' && mirror) seatSilviaMirrors(body);
  for (const kind of ['front', 'rear'] as const) {
    const opening = openings[kind];
    if (
      !opening ||
      opening.contour ||
      (seatDeviation(fit[kind]) === undefined && c.model !== 'checamarozl1')
    )
      continue;
    // A manual offset can take the lens off the measured surface. Only
    // cut when the housing is still on the seat that passed both sides.
    const chosen = c.lampFit[kind];
    if (
      (Object.keys(stockMount) as Array<keyof typeof stockMount>).some(
        (k) => chosen[k] !== stockMount[k],
      )
    )
      continue;
    const { width, height, round } = opening;
    // A rectangular cut within the rounded housing leaves the outer gasket
    // seated on the original surface. Never cut for tint or fog-light edits.
    if (!restored && (kind === 'front' ? !head : !tail)) continue;
    const inset = round ? Math.min(height, width) * 0.315 : 0;
    recessLights(body, opening.inverse, inset || height * 0.4, inset || width * 0.418);
  }
  const rearRetired =
    roundRear || (tail && c.model === 'r34' && !!openings.rear && replaceSkylineTail(body, c));
  const retired = c.model === 'r34' ? skylineLights(body, c) : undefined;
  for (const { node, kind } of originals) {
    if ((kind === 'front' && crossedFront) || (kind === 'rear' && crossedRear)) continue;
    if (emira && kind === 'rear') {
      if (emiraSeat && node.name === 'taillight_emira') node.visible = false;
      continue;
    }
    if (
      (node.name === 'headlight_recovered' && nose) ||
      (node.name === 'taillight_recovered' && deck)
    ) {
      retireRecovered(body, c.model, node);
      continue;
    }
    if ((node === clearLens && nose) || (node === rearCast && deck)) {
      node.visible = false;
      continue;
    }
    if (retired?.has(node) || (rearRetired && kind === 'rear')) continue;
    const opening = openings[kind];
    // The Blazer has three standalone glass nodes. A generic aperture
    // cut leaves most of the sphere and every face of the rear lenses.
    if (
      c.model === 'cheblazerk5' &&
      /^(headlight_lenses|taillight_left|taillight_right)$/.test(node.name)
    ) {
      node.visible = false;
      continue;
    }
    // A complete polycarbonate cover lifts off as one component.
    // The Panda's wraparound glass reaches the side marker. Retain only a
    // dark inner bucket outside the new aperture, with no lit stock edges.
    if (c.model === 'fiapanda' && node.name === 'headlight_lenses') node.material = backing;
    if ((node.name === 'headlight_cover_gt' || node.name === 'headlight_cover_599') && opening)
      node.visible = false;
    else if (mach && kind === 'front' && opening) mach.replace(node, opening);
    else if (opening) replaceLens(node, body, opening, backing);
  }
  if (c.model === 'bulldog80') return dropPanel(body, c);
  if (popup) return retractablePair(body, c);
}

// Continuous light pipes use a round section so that the highlight follows
// the bend when the car is viewed from the side.
function pipe(
  parent: T.Group,
  mat: Finish,
  r: number,
  path: [number, number][],
  closed = false,
  x = 0.03,
) {
  const curve = new T.CatmullRomCurve3(
    path.map(([z, y]) => new T.Vector3(x, y, z)),
    closed,
    'centripetal',
  );
  return part(
    parent,
    new T.TubeGeometry(curve, Math.max(12, path.length * 4), r, 6, closed),
    mat,
    0,
    0,
    0,
  );
}
function globe(
  parent: T.Group,
  beam: Finish,
  metal: Finish,
  d: number,
  z: number,
  y = 0,
  fluted = false,
) {
  const socket = new T.Group();
  socket.position.set(0.008, y, z);
  parent.add(socket);
  dome(socket, metal, 0.006, 0, 0, 0.028, d, d);
  dome(socket, beam, 0.015, 0, 0, 0.031, d * 0.855, d * 0.855);
  ring(socket, metal, 0.018, 0, d * 0.448, d * 0.048);
  if (fluted) {
    const prism = material('#e6dbc0', 0.51, 0.16);
    for (const x of [-2, -1, 0, 1, 2]) {
      const ridge = bar(
        socket,
        prism,
        0.031 - Math.abs(x) * 0.001,
        0,
        d * x * 0.128,
        0.002,
        d * (0.65 - 0.04 * x * x),
        d * 0.017,
      );
      ridge.rotation.y = x * 0.12;
    }
  }
}
function customFog(
  face: T.Group,
  c: Car,
  w: number,
  h: number,
  dark: Finish,
  trim: Finish,
  alloy: Finish,
  beam: Finish,
  openings: Partial<Record<'fog', Aperture>>,
  side: number,
) {
  const style = c.fogStyle;
  if (style === 'Endurance' || style === 'Ice cubes' || style === 'Twin spot') {
    const width = Math.max(w, h * 1.6);
    const height = Math.min(h, width * 0.54);
    if (side === 1) openings.fog = aperture(face, width, height, false);
    housing(face, trim, width, height, false);
    bar(face, dark, 0.014, 0, 0, 0.01, height * 0.83, width * 0.92);
    if (style === 'Ice cubes') {
      for (let i = -1; i <= 1; i++)
        for (const y of [-1, 1]) {
          bar(
            face,
            alloy,
            0.019,
            height * y * 0.18,
            width * i * 0.271,
            0.015,
            height * 0.28,
            width * 0.242,
          );
          bar(
            face,
            beam,
            0.027,
            height * y * 0.18,
            width * i * 0.271,
            0.014,
            height * 0.188,
            width * 0.172,
          );
        }
    } else if (style === 'Twin spot') {
      for (const s of [-1, 1]) globe(face, beam, alloy, height * 0.768, width * s * 0.224);
    } else {
      const amber = material('#ffb931', 0.26, 0.142, c.lamps ? 2.1 : 0.06);
      for (const n of [-1, 0, 1])
        globe(
          face,
          n === 0 ? beam : amber,
          alloy,
          Math.min(height * 0.8, width * 0.249),
          width * n * 0.283,
        );
      bar(face, dark, 0.032, height * 0.445, 0, 0.043, 0.008, width * 0.93);
    }
    return true;
  }
  if (style !== 'Classic fluted' && style !== 'Cross tape' && style !== 'Halo pod') return false;
  const d = Math.min(0.195, Math.max(0.111, w, h));
  if (side === 1) openings.fog = aperture(face, d, d, true);
  housing(face, dark, d, d, true);
  if (style === 'Halo pod') {
    ring(face, trim, 0.016, 0, d * 0.45, d * 0.024);
    lens(face, dark, alloy, beam, 0, d * 0.421, true);
  } else {
    const colour =
      style === 'Classic fluted' ? material('#ffe29b', 0.34, 0.168, c.lamps ? 1.95 : 0.025) : beam;
    globe(face, colour, alloy, d * 0.961, 0, 0, style === 'Classic fluted');
    if (style === 'Cross tape')
      for (const tilt of [-1, 1])
        bar(face, dark, 0.042, 0, 0, 0.004, d * 0.085, d * 0.863).rotation.x = tilt * 0.765;
  }
  return true;
}
function signature(
  face: T.Group,
  c: Car,
  style: string,
  w: number,
  h: number,
  round: boolean,
  dark: Finish,
  trim: Finish,
  alloy: Finish,
  beam: Finish,
) {
  const amber = material('#ff8e18', 0.24, 0.15, c.lamps ? 1.92 : 0.085);
  const pearl = material('#fff0d2', 0.39, 0.134, c.lamps ? 1.73 : 0.026);
  const wide = w / h > 1.72;
  const span = round ? w * 0.76 : w * 0.876;
  const d = Math.min(h * 0.82, span * 0.94);
  if (style === 'Sealed beam' || style === 'Heritage') {
    const classic = style === 'Sealed beam';
    const r = wide ? Math.min(h * 0.39, w * 0.185) : d * 0.5;
    const center = wide ? w * 0.218 : 0;
    globe(face, classic ? pearl : beam, alloy, 2 * r, center, 0, classic);
    if (wide) globe(face, classic ? beam : amber, alloy, r * 1.65, -center, 0, classic);
    if (!classic) {
      const pod = new T.Group();
      pod.position.set(0.023, 0, center);
      face.add(pod);
      ring(pod, alloy, 0.017, 0, r * 0.434, r * 0.047);
      dome(pod, pearl, 0.019, 0, 0, 0.008, r * 0.76, r * 0.76);
    }
    return true;
  }
  if (style === 'Le Mans') {
    const count = wide ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const z = count === 1 ? 0 : w * (i - 0.5) * 0.413;
      const r = Math.min(h * 0.413, span / (count * 2.27));
      globe(face, amber, alloy, r * 2, z);
      for (const angle of [-1, 1])
        bar(face, dark, 0.041, 0, z, 0.005, r * 0.148, r * 1.67).rotation.x = angle * 0.774;
    }
    return true;
  }
  if (style === 'Prism') {
    const count = wide ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const sz = (span / count) * 0.855;
      const gem = part(
        face,
        new T.OctahedronGeometry(1),
        i === count - 1 ? amber : beam,
        0.014,
        0,
        ((i - (count - 1) / 2) * span) / count,
      );
      gem.scale.set(0.024, h * (i % 2 ? 0.204 : 0.317), sz / 2);
    }
    for (const s of [-1, 1]) bar(face, alloy, 0.023, s * h * 0.346, 0, 0.009, 0.005, span * 0.68);
    return true;
  }
  if (style === 'C signature') {
    lens(face, dark, alloy, beam, -span * 0.078, h * 0.25, false);
    pipe(face, beam, h * 0.047, [
      [-span * 0.42, h * 0.314],
      [0, h * 0.34],
      [span * 0.351, h * 0.31],
      [span * 0.434, 0],
      [span * 0.35, -h * 0.31],
      [0, -h * 0.341],
      [-span * 0.42, -h * 0.31],
    ]);
    bar(face, amber, 0.021, 0, -span * 0.395, 0.01, h * 0.303, 0.008);
    return true;
  }
  if (style === 'Quad sport') {
    for (let i = 0; i < 4; i++) {
      const line = w / h > 2.45;
      const column = line ? i - 1.5 : (i % 2) - 0.5;
      const z = (column * span) / (line ? 4 : 2);
      const y = line ? 0 : (i < 2 ? 1 : -1) * h * 0.181;
      globe(
        face,
        beam,
        alloy,
        line ? Math.min(span * 0.224, h * 0.677) : Math.min(span * 0.4, h * 0.33),
        z,
        y,
      );
    }
    return true;
  }
  if (style === 'Triple fin') {
    for (let i = -1; i <= 1; i++) {
      const height = h * (0.693 - Math.abs(i) * 0.127);
      bar(face, alloy, 0.02, 0, i * span * 0.297, 0.017, height, span * 0.223, 0.007).rotation.x =
        -0.14;
      bar(
        face,
        beam,
        0.03,
        0,
        i * span * 0.297,
        0.018,
        height * 0.87,
        span * 0.168,
        0.007,
      ).rotation.x = -0.14;
    }
    return true;
  }
  if (style === 'Circuit') {
    const rows = 3,
      cols = wide ? 9 : 5;
    const leds = new T.InstancedMesh(
      new T.SphereGeometry(1, 10, 7).scale(0.012, h * 0.084, ((span * 0.918) / cols) * 0.35),
      beam,
      rows * cols,
    );
    leds.userData.tab = 'Lights';
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const step = (span * 0.918) / cols;
        const m = new T.Matrix4();
        m.setPosition(0.021, (j - 1) * h * 0.207, (i - (cols - 1) / 2) * step);
        leds.setMatrixAt(j * cols + i, m);
      }
    face.add(leds);
    for (const s of [-1, 1]) bar(face, trim, 0.028, s * h * 0.351, 0, 0.012, 0.009, span * 0.67);
    return true;
  }
  if (style === 'Infinity') {
    for (const scale of [1, 0.657, 0.34]) {
      const a = span * scale * 0.455,
        b = h * scale * 0.348;
      pipe(
        face,
        beam,
        h * 0.029,
        [
          [-a, 0],
          [-a * 0.918, b * 0.85],
          [0, b],
          [a * 0.918, b * 0.85],
          [a, 0],
          [a * 0.918, -b * 0.85],
          [0, -b],
          [-a * 0.918, -b * 0.85],
        ],
        true,
        0.018 + 0.012 * scale,
      );
    }
    return true;
  }
  if (style === 'Chevron') {
    for (let i = -1; i <= 1; i++) {
      const z = i * span * 0.294;
      for (const s of [-1, 1]) {
        const dy = h * 0.251,
          dz = span * 0.184;
        const arm = bar(
          face,
          i === 1 ? amber : beam,
          0.024,
          dy * s * 0.48,
          z,
          0.016,
          Math.min(h * 0.097, span * 0.085),
          Math.hypot(dy, dz),
        );
        arm.rotation.x = s * Math.atan2(dy, dz);
      }
    }
    return true;
  }
  return false;
}
