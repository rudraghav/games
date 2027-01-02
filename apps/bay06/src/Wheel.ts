import * as T from 'three';
import { fitGrandPrix } from './GP312';
import { fitGTOne } from './GTOneWheel';
import { fitGClass } from './GClass';
import { fitPandaDisc } from './PandaWheel';
import { fitSecWheel, secAssembly } from './SecWheel';
import { factorySection, roadPattern, rolledLip, shoulder, skylineAssembly } from './FactoryWheel';
import { sidewallFace, treadGeometry } from './Tread';
import { alloys, alloySpoke } from './Alloy';
import { customWheel } from './hardware';
import { fitDiabloWheel } from './DiabloWheel';
import { shadeBrakes } from './WheelShade';
import { sportAxle, supraSpoke } from './SportCast';
import type { Car } from './model';
import { faces, discFaces, type Face } from './WheelStyles';

const tau = Math.PI * 2;
type Mount = ReturnType<typeof customWheel>;

// All outlines are fixed data shared with the picker. Commands are absolute
// moves, lines and quadratic curves. Each face is bevelled before instancing.
function trace(path: T.Path, outline: string, angle = 0) {
  const data = outline.match(/[MLQZ]|-?\d+/g)!;
  let i = 0;
  function point(): [number, number] {
    const x = Number(data[i++]),
      y = Number(data[i++]);
    return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
  }
  while (i < data.length) {
    const op = data[i++];
    if (op === 'M') path.moveTo(...point());
    if (op === 'L') path.lineTo(...point());
    if (op === 'Q') path.quadraticCurveTo(...point(), ...point());
    if (op === 'Z') path.closePath();
  }
  return path;
}

function ringOfParts(
  group: T.Group,
  geometry: T.BufferGeometry,
  material: T.Material,
  count: number,
  name: string,
) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.userData.tab = 'Wheels';
  mesh.name = name;
  for (let i = 0; i < count; i++)
    mesh.setMatrixAt(i, new T.Matrix4().makeRotationZ((tau * i) / count));
  group.add(mesh);
}

function cast({ g, r, rim, lip }: Mount, style: Face) {
  const design = alloys.find((name) => name === style);
  if (design) {
    ringOfParts(g, alloySpoke(design, r), rim, faces[design].count, design + ' face');
    return;
  }
  const spec = faces[style],
    shape = new T.Shape();
  const disc = discFaces.has(style);
  if (disc) {
    shape.absarc(0, 0, 92, 0, tau, false);
    for (let i = 0; i < spec.count; i++)
      shape.holes.push(trace(new T.Path(), spec.path, (tau * i) / spec.count));
  } else {
    trace(shape, spec.path);
    if (spec.cut) shape.holes.push(trace(new T.Path(), spec.cut));
  }
  const geom = new T.ExtrudeGeometry(shape, {
    depth: 6,
    bevelEnabled: true,
    bevelSize: 1.32,
    bevelThickness: 1.55,
    bevelSegments: 2,
    curveSegments: disc ? 8 : 6,
  });
  // Machine a recessed spoke centre with a raised shoulder at the barrel.
  const positions = geom.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const d = Math.hypot(positions.getX(i), positions.getY(i)) / 100;
    const profile =
      style === 'Fan' || style === 'Sickle'
        ? positions.getX(i) * 0.135
        : style === 'Scallop' || style === 'Recurve' || style === 'Cathedral'
          ? Math.sin(d * Math.PI) * 4
          : 0;
    // A pierced disc has long cap triangles spanning the centre bore.
    // Curving those triangles can drive a shard through the hub and nuts.
    // Machine the plate flat and reserve the camber for individual spokes.
    const dish =
      style === 'Hurricane' || style === 'Vortex' || style === 'Delta' || style === 'Thunder'
        ? positions.getX(i) * 0.081
        : style === 'Wire'
          ? -2
          : 0;
    const lift = disc ? 0 : profile + dish + 4 * (1 - d) ** 2;
    positions.setZ(i, positions.getZ(i) - 1 + lift);
  }
  geom.scale(r / 100, r / 100, r / 100);
  geom.computeVertexNormals();
  ringOfParts(g, geom, rim, disc ? 1 : spec.count, style + ' face');
  if (style === 'Wire') {
    const crossing = geom.clone().rotateY(Math.PI).translate(0, 0, 0.012);
    ringOfParts(g, crossing, rim, spec.count, 'Crossed wire');
  }
  if (
    style === 'Steelie' ||
    style === 'Wire' ||
    style === 'Aero disc' ||
    style === 'Orbit' ||
    style === 'Interceptor' ||
    style === 'Teardrop'
  ) {
    const cap = new T.Mesh(new T.SphereGeometry(1, 28, 14), lip);
    cap.name = 'Centre dome';
    cap.userData.tab = 'Wheels';
    cap.position.z = 0.017;
    const width = r * (style === 'Steelie' ? 0.42 : style === 'Wire' ? 0.348 : 0.299);
    cap.scale.set(width, width, 0.026);
    g.add(cap);
  }
  if (
    style === 'Web' ||
    style === 'Scallop' ||
    style === 'Wire' ||
    style === 'Cross lock' ||
    style === 'Halo' ||
    style === 'Dogleg' ||
    style === 'Marquise' ||
    style === 'Rally vent' ||
    style === 'Monoblock'
  ) {
    const bolt = new T.CylinderGeometry(r * 0.018, r * 0.018, r * 0.019, 6);
    bolt.rotateX(Math.PI / 2);
    bolt.translate(0, r * 0.938, r * 0.054);
    ringOfParts(g, bolt, lip, style === 'Web' ? 36 : 24, 'Lip fasteners');
  }
  if (style === 'Fan' || disc) {
    const accent = new T.TorusGeometry(r * (disc ? 0.495 : 0.338), r * 0.012, 6, 60);
    accent.translate(0, 0, r * 0.073);
    const mesh = new T.Mesh(accent, lip);
    mesh.name = 'Centre trim';
    mesh.userData.tab = 'Wheels';
    g.add(mesh);
  }
}

type Profile = { face: number; radius: number; needsRubber: boolean; missingFace: boolean };
const sectors = 20;
function longestGap(hits: Uint8Array) {
  // A hole that spans the angle seam is one gap.
  let longest = 0,
    run = 0;
  for (let i = 0; i < hits.length * 2; i++) {
    run = hits[i % hits.length] ? 0 : run + 1;
    longest = Math.max(longest, run);
  }
  return Math.min(longest, hits.length);
}
function sector(p: T.Vector3) {
  return Math.floor((Math.atan2(p.y, p.x) / tau + 0.5) * sectors) % sectors;
}

// Some imports use separate geometry for lettering and tread, so their
// first tyre mesh can have zero thickness. Sample all outward-facing sectors.
function tyreProfile(wheel: T.Object3D, side: number, nominal: number, width: number): Profile {
  const outer = new Float32Array(sectors),
    height = new Float32Array(sectors);
  const tread = new Uint8Array(sectors),
    shoulder = new Uint8Array(sectors);
  // Use each axle’s ground clearance for cars with staggered tyre sizes.
  const axle = wheel.position.y + (wheel.parent?.position.y ?? 0);
  const fitted = axle > nominal * 0.7 && axle < nominal * 1.3 ? axle : nominal;
  const p = new T.Vector3();
  let hasTyre = false;
  for (const child of wheel.children) {
    if (!(child instanceof T.Mesh) || !/^tire/i.test(child.name)) continue;
    hasTyre = true;
    const attr = child.geometry.attributes.position;
    if (!attr) continue;
    child.updateMatrix();
    const step = Math.max(1, Math.ceil(attr.count / 3000));
    for (let i = 0; i < attr.count; i += step) {
      p.fromBufferAttribute(attr, i).applyMatrix4(child.matrix);
      const d = Math.hypot(p.x, p.y),
        z = p.z * side;
      if (d < fitted * 0.68 || d > fitted * 1.18 || Math.abs(z) > 0.25) continue;
      const k = sector(p);
      if (d >= fitted * 0.82) tread[k] = 1;
      if (z < 0.018 || d > fitted * 1.16) continue;
      shoulder[k] = 1;
      if (d < nominal * 0.76 || d > nominal * 1.15) continue;
      outer[k] = Math.max(outer[k], z);
      height[k] = Math.max(height[k], d);
    }
  }
  const safeWidth = Number.isFinite(width) ? T.MathUtils.clamp(width, 0.19, 0.42) : 0.29;
  const depth = outer.sort()[11];
  const radius = height.sort()[10];
  const shoulderGap = longestGap(shoulder);
  const pivot = hasTyre || /^wheel_[fr][lr]$/.test(wheel.name);
  // Require a contiguous quarter of missing tread or nearly half a sidewall.
  // Sparse but complete low-poly tyres have only isolated empty bins.
  const needsRubber = pivot && (longestGap(tread) >= 5 || shoulderGap >= 8);
  const backupDepth = T.MathUtils.clamp(safeWidth / 2, fitted * 0.28, fitted * 0.43);
  return {
    face: depth > (needsRubber ? 0.025 : 0.055) ? depth : needsRubber ? backupDepth : safeWidth / 2,
    radius: !needsRubber && radius > fitted * 0.94 ? Math.min(radius, fitted * 1.01) : fitted,
    needsRubber,
    missingFace: shoulderGap >= 16,
  };
}

// Find a complete, outward-facing rim on this axle. An inboard spindle or
// isolated brake fragment is not enough to qualify as the opposite rim.
function rimFace(wheel: T.Object3D, sign: number, radius: number) {
  let best: { node: T.Mesh; depth: number; coverage: number } | undefined;
  const p = new T.Vector3();
  for (const child of wheel.children) {
    if (!(child instanceof T.Mesh) || !child.visible || !/^rim/i.test(child.name)) continue;
    const attr = child.geometry.attributes.position;
    if (!attr) continue;
    const bins = new Uint8Array(sectors);
    let depth = 0;
    child.updateMatrix();
    const step = Math.max(1, Math.ceil(attr.count / 2200));
    for (let i = 0; i < attr.count; i += step) {
      p.fromBufferAttribute(attr, i).applyMatrix4(child.matrix);
      const r = Math.hypot(p.x, p.y);
      if (r < radius * 0.45 || r > radius * 0.92 || p.z * sign <= 0.012) continue;
      bins[sector(p)] = 1;
      depth = Math.max(depth, p.z * sign);
    }
    const coverage = bins.reduce((n, b) => n + b, 0);
    if (coverage >= 12 && longestGap(bins) <= 4 && coverage > (best?.coverage ?? 0))
      best = { node: child, coverage, depth };
  }
  return best;
}

function supportTyre(wheel: T.Object3D, sign: number, tyre: Profile, stock: boolean) {
  const { radius: r, face: w } = tyre;
  // One inset lathed shell fills gaps from every camera angle. Keep its
  // shoulders and grooved tread inside the original contact surface.
  const profile = [
    [0.61, -0.77],
    [0.69, -0.9],
    [0.84, -0.96],
    [0.93, -0.88],
    [0.98, -0.72],
    [0.989, -0.46],
    [0.977, -0.42],
    [0.989, -0.38],
    [0.989, 0.38],
    [0.977, 0.42],
    [0.989, 0.46],
    [0.98, 0.72],
    [0.93, 0.88],
    [0.84, 0.96],
    [0.69, 0.9],
    [0.61, 0.77],
    [0.61, -0.77],
  ].map(([radial, axial]) => new T.Vector2(radial * r, axial * w));
  const rubber = new T.MeshStandardMaterial({ color: '#1c1d20', roughness: 0.79 });
  const tyreMesh = new T.Mesh(new T.LatheGeometry(profile, 64).rotateX(Math.PI / 2), rubber);
  tyreMesh.name = 'Tyre support';
  tyreMesh.castShadow = true;
  tyreMesh.userData.tab = 'Wheels';
  wheel.add(tyreMesh);
  if (stock) repairRim(wheel, sign, tyre, rubber);
}

function repairRim(wheel: T.Object3D, sign: number, tyre: Profile, rubber: T.Material) {
  const { radius: r, face: w } = tyre;
  if (!tyre.missingFace || rimFace(wheel, sign, r)) return;
  const other = wheel.parent?.getObjectByName(wheel.name.slice(0, -1) + (sign > 0 ? 'r' : 'l'));
  const source = other && rimFace(other, -sign, r);
  if (source) {
    // Reflect only the complete face. The source materials and geometry are
    // immutable, and the original wheel keeps its own steering and camber.
    const mirror = new T.Group();
    mirror.name = 'Reflected stock rim';
    mirror.scale.z = -1;
    mirror.position.z = sign * (w - source.depth);
    const face = source.node.clone(false);
    face.userData.tab = 'Wheels';
    mirror.add(face);
    wheel.add(mirror);
  } else {
    const barrel = new T.Mesh(
      new T.CylinderGeometry(r * 0.635, r * 0.635, w * 1.36, 48).rotateX(Math.PI / 2),
      rubber,
    );
    barrel.name = 'Recessed barrel';
    barrel.userData.tab = 'Wheels';
    wheel.add(barrel);
  }
}

// Hand-drawn raised tyre lettering. Render all strokes as one instanced
// mesh. No downloaded fonts, canvas, textures or per-frame work.
const glyphs: Record<string, string[]> = {
  D: ['00 04 14 23 21 10 00'],
  E: ['24 04 00 20', '02 12'],
  F: ['24 04 00', '02 12'],
  H: ['04 00', '24 20', '02 22'],
  J: ['04 24 21 10 00 01'],
  K: ['04 00', '24 02 20'],
  L: ['04 00 20'],
  M: ['00 04 12 24 20'],
  O: ['01 03 14 23 21 10 01'],
  P: ['00 04 24 22 02'],
  Q: ['04 24 21 10 00 04', '12 20'],
  S: ['24 04 02 22 20 00'],
  T: ['04 24', '14 10'],
  U: ['04 01 10 21 24'],
  V: ['04 10 24'],
  W: ['04 00 12 20 24'],
  X: ['04 20', '00 24'],
  Z: ['04 24 00 20'],
  '-': ['02 22'],
  '1': ['03 14 10', '00 20'],
  '2': ['04 24 22 02 00 20'],
  '3': ['04 24 20 00', '22 12'],
  '4': ['04 02 22', '24 20'],
  '5': ['24 04 02 22 20 00'],
  '7': ['04 24 10'],
  '8': ['04 24 20 00 04', '02 22'],
  '9': ['22 02 04 24 20 00'],
  B: ['00 04 14 23 12 02', '12 21 10 00'],
  A: ['00 14 20', '01 21'],
  Y: ['04 12 24', '12 10'],
  '0': ['00 04 24 20 00'],
  '6': ['24 04 00 20 22 02'],
  R: ['00 04 24 22 02', '12 20'],
  C: ['24 04 00 20'],
  I: ['04 24', '14 10', '00 20'],
  N: ['00 04 20 24'],
  G: ['24 04 00 20 22 12'],
};
type MarkProfile = (ratio: number) => [number, number];
function lettering(
  root: T.Group,
  material: T.Material,
  r: number,
  texts: string[],
  profile: MarkProfile,
) {
  const matrices: T.Matrix4[] = [];
  for (const [index, text] of texts.entries()) {
    const sign = index === 0 ? 1 : -1;
    for (let i = 0; i < text.length; i++) {
      const angle = (i - (text.length - 1) / 2) * 0.132;
      const point = (pair: string) => {
        const dy = (Number(pair[1]) - 2) * 0.021;
        const dx = (Number(pair[0]) - 1) * 0.033 + dy * 0.17;
        const a = angle + dx;
        const [radius, offset] = profile(0.908 + sign * dy);
        return new T.Vector3(r * radius * Math.sin(a), sign * r * radius * Math.cos(a), offset);
      };
      for (const chain of glyphs[text[i]] ?? []) {
        const points = chain.split(' ').map(point);
        for (let j = 1; j < points.length; j++) {
          const start = points[j - 1],
            end = points[j];
          const delta = end.clone().sub(start);
          matrices.push(
            new T.Matrix4().compose(
              start.clone().lerp(end, 0.5),
              new T.Quaternion().setFromUnitVectors(
                new T.Vector3(1, 0, 0),
                delta.clone().normalize(),
              ),
              new T.Vector3(delta.length() + r * 0.011, r * 0.016, 0.002),
            ),
          );
        }
      }
    }
  }
  if (!matrices.length) return;
  const letters = new T.InstancedMesh(new T.BoxGeometry(), material, matrices.length);
  matrices.forEach((m, i) => letters.setMatrixAt(i, m));
  letters.name = 'Race lettering';
  letters.userData.tab = 'Wheels';
  root.add(letters);
}

// Bridge the original tyre opening to the chosen rim diameter. A stepped
// barrel behind the spokes keeps the wheel closed even at minimum diameter.
function seatRim({ g, r, lip, recess }: Mount, radius: number, originalTyre: boolean) {
  if (originalTyre) {
    const rubber = new T.MeshStandardMaterial({
      color: '#1c1d20',
      roughness: 0.735,
      metalness: 0.04,
    });
    const sidewall = new T.LatheGeometry(
      [
        new T.Vector2(radius * 0.967, -0.011),
        new T.Vector2(radius * 0.933, 0.004),
        new T.Vector2(radius * 0.888, 0.006),
        new T.Vector2(r + 0.008, 0.004),
        new T.Vector2(r, -0.012),
      ],
      80,
    );
    const bead = new T.Mesh(sidewall.rotateX(Math.PI / 2), rubber);
    bead.position.z = recess;
    bead.name = 'Tyre bead';
    bead.userData.tab = 'Wheels';
    g.add(bead);
  }
  const barrel = new T.LatheGeometry(
    [
      new T.Vector2(r + 0.005, recess + 0.002),
      new T.Vector2(r - 0.008, recess + 0.003),
      // Roll the seat back into the spoke flange. The ledge catches the
      // studio lights even viewed straight on. The tyre never moves.
      ...(recess > 0
        ? [
            new T.Vector2(r - 0.011, recess * 0.93),
            new T.Vector2(r - 0.012, recess * 0.82),
            new T.Vector2(r - 0.0125, recess * 0.29),
            new T.Vector2(r - 0.014, recess * 0.24),
            new T.Vector2(r - 0.016, recess * 0.22),
          ]
        : []),
      new T.Vector2(r * 0.92, -0.008),
      new T.Vector2(r * 0.89, -0.018),
      new T.Vector2(r * 0.89, -0.068),
    ],
    80,
  );
  const surface = new T.Mesh(barrel.rotateX(Math.PI / 2), lip);
  surface.name = 'Barrel';
  surface.userData.tab = 'Wheels';
  g.add(surface);
}

// Half the measured span in metres across each two-tyre rear assembly.
const twins = new Map<string, [number, number?]>([
  ['oxx6000', [0.317]],
  ['oxtitan92', [0.189]],
  ['fordv3000s', [0.218]],
  ['cmu000246', [0.274]],
  ['cmu000307', [0.27234, 0.161305]],
  ['porterbox', [0.152, 0.086]],
  ['mitsfusocanter', [0.152565]],
  ['multim25', [0.179353, 0.092]],
  ['zil130', [0.289744, 0.153427]],
  ['f800', [0.2849, 0.16571]],
  ['cmu000598', [0.23625, 0.119875]],
  ['cmu000970', [0.231935, 0.137375]],
  ['cmu000959', [0.28115, 0.14653]],
]);

export function buildWheel(wheel: T.Object3D, c: Car, sign: number, radius: number, width: number) {
  const axle = sportAxle(wheel, c);
  if (axle) {
    const stock = c.wheel === 'Stock';
    const supra = stock && c.model === 'toyogrsupraa90';
    const replacement: Car = {
      ...c,
      wheel: stock ? axle.style : c.wheel,
      rimSize: stock ? (100 * axle.bead) / 0.765 : c.rimSize,
      tyreTread: c.tyreTread === 'Stock' ? roadPattern(c.model) : c.tyreTread,
    };
    for (const node of wheel.children) node.visible = false;
    fittedRubber(
      wheel,
      replacement,
      sign,
      axle.radius,
      axle.half,
      0,
      stock ? axle.bead : beadRatio(c),
    );
    const mount = customWheel(
      wheel,
      supra ? { ...replacement, wheel: 'Stock' } : replacement,
      sign,
      axle.radius,
      axle.half * 2,
    );
    seatRim(mount, axle.radius, false);
    if (supra) {
      ringOfParts(mount.g, supraSpoke(mount.r, false), mount.rim, 5, 'A90 face');
      ringOfParts(mount.g, supraSpoke(mount.r, true), mount.lip, 5, 'A90 cut');
    } else if (Object.hasOwn(faces, replacement.wheel)) cast(mount, replacement.wheel as Face);
    shadeBrakes(mount.g, mount.r, supra ? 'Stock' : replacement.wheel);
    return;
  }
  const refined =
    (c.model === 'r34' && !skylineAssembly(wheel)) ||
    (c.model === 'merc560secclassic' && !secAssembly(wheel))
      ? undefined
      : factorySection(c, wheel.name.startsWith('wheel_r'));
  if (refined && fitGrandPrix(wheel, c, sign, radius, width, fittedRubber)) return;
  const tyre = tyreProfile(wheel, sign, radius, width);
  // These rigs join both rear tyres into one mesh. Preserve the axle
  // width while leaving a gap between the replacement pairs.
  const pair = wheel.name.startsWith('wheel_r') && twins.get(c.model);
  if (pair) tyre.face = pair[0];
  if (refined) {
    const [r, half, shift, seat] = refined;
    tyre.face = (half + shift) / 1000;
    tyre.radius = r / 1000;
    const car = c.tyreTread === 'Stock' ? { ...c, tyreTread: roadPattern(c.model) } : c;
    const bead = c.wheel === 'Stock' ? seat / r : beadRatio(c);
    fittedRubber(wheel, car, sign, tyre.radius, half / 1000, shift / 1000, bead);
    if (c.wheel === 'Stock') {
      // Keep the original rim, bolts, hub, brake and caliper together.
      // The four source barrels run to 306–311 mm and stand 170–173 mm
      // proud of the hub. Seat them just inside the new rolled flange.
      if (c.model === 'r34') {
        for (const part of wheel.children)
          if (/^(rim|brake|caliper)_/.test(part.name)) part.scale.set(0.824, 0.824, 0.737);
      }
      if (c.model === 'lamdiablosv') {
        if (fitDiabloWheel(wheel, c, sign)) rolledLip(wheel, c, refined, sign);
      } else if (c.model === 'cmu000690') fitGClass(wheel, c, sign, tyre.radius, tyre.face);
      else if (c.model === 'fiapanda') fitPandaDisc(wheel, c, sign);
      else if (c.model === 'merc560secclassic') fitSecWheel(wheel, c, sign);
      else if (c.model === 'toyogt-onets020') fitGTOne(wheel, c, sign);
      else rolledLip(wheel, c, refined, sign);
    }
  } else {
    // Preserve measured centre offsets where the original bank is split.
    const shift = pair && pair[1];
    const half = pair ? (shift ? tyre.face - shift : (tyre.face - 0.007) / 2) : tyre.face;
    if (c.tyreTread !== 'Stock')
      replaceTyre(wheel, c, tyre, sign, half, tyre.face - half, beadRatio(c), !!pair);
    else if (tyre.needsRubber) supportTyre(wheel, sign, tyre, c.wheel === 'Stock');
    markSidewall(wheel, c, tyre, sign, half, beadRatio(c));
  }
  if (c.wheel !== 'Stock') {
    // A complete cast includes its own disc, caliper, hub and fasteners.
    for (const node of wheel.children)
      if (
        node instanceof T.Mesh &&
        /^(rim|wheel$|barrel|centre|lugs|rotor|brake|caliper)/i.test(node.name)
      )
        node.visible = c.model === 'ferr312f1' && /^(rim_1[1-4]|brake_[78])$/.test(node.name);
    const mount = customWheel(wheel, c, sign, tyre.radius, tyre.face * 2);
    seatRim(mount, tyre.radius, !refined && c.tyreTread === 'Stock');
    if (Object.hasOwn(faces, c.wheel)) cast(mount, c.wheel as Face);
    shadeBrakes(mount.g, mount.r, c.wheel);
    if (pair) {
      // Close both openings with one shared steel barrel. Keep the brake,
      // studs and the visible face on the outer wheel only.
      const inner = new T.Mesh(
        new T.CylinderGeometry(mount.r, mount.r, tyre.face * 2 - 0.062, 64).rotateX(Math.PI / 2),
        mount.rim,
      );
      inner.name = 'Twin barrel';
      inner.userData.tab = 'Wheels';
      inner.position.z = -sign * 0.02;
      wheel.add(inner);
    }
  }
}

export function fittedRubber(
  wheel: T.Object3D,
  c: Car,
  sign: number,
  radius: number,
  half: number,
  offset: number,
  bead: number,
) {
  const tyre = { face: half + offset, radius, missingFace: false, needsRubber: false };
  if (c.tyreTread !== 'Stock') {
    replaceTyre(wheel, c, tyre, sign, half, offset, bead, false);
    shoulder(wheel, c.tyreTread, radius, half, offset, bead, sign);
  }
  markSidewall(wheel, c, tyre, sign, half, bead);
}

function markSidewall(
  wheel: T.Object3D,
  c: Car,
  tyre: Profile,
  sign: number,
  half: number,
  bead: number,
) {
  if (c.sidewall === 'Plain') return;
  const group = new T.Group();
  group.position.z = sign * (tyre.face + 0.002);
  group.rotation.y = sign < 0 ? Math.PI : 0;
  if (c.sidewall === 'Race lettering' || c.sidewall === 'Endurance')
    group.rotateZ(-T.MathUtils.degToRad(c.tyreLabel.rotation));
  group.name = 'Sidewall';
  wheel.add(group);
  const mark = new T.MeshStandardMaterial({
    color: c.sidewallColor,
    metalness: 0.03,
    roughness: 0.68,
  });
  const face = sidewallFace(c.tyreTread, bead);
  const low = Math.max(
    0.824,
    c.wheel === 'Stock' ? Math.min(0.885, bead + 0.052) : (0.765 * c.rimSize) / 100 + 0.043,
  );
  const custom = c.sidewall === 'Custom band' || c.sidewall === 'Bordered band';
  const profile: MarkProfile = (radial) => {
    if (custom) return [radial, half * (face(radial) - 1)];
    if (c.tyreTread === 'Stock')
      return [c.model === 'ferr312f1' && c.wheelDetail === 'Refined' ? radial - 0.054 : radial, 0];
    const rr = T.MathUtils.lerp(low, 0.923, (radial - 0.858) / 0.1);
    return [rr, half * (face(rr) - 1)];
  };
  function bandGeometry(a: number, b: number, sides: number, angle = 0, arc = tau) {
    const geo = new T.RingGeometry(
      tyre.radius * a,
      tyre.radius * b,
      sides,
      c.tyreTread === 'Stock' ? 1 : 6,
      angle,
      arc,
    );
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        radial = Math.hypot(x, y) / tyre.radius;
      const [rr, offset] = profile(radial);
      p.setXYZ(i, (x * rr) / radial, (y * rr) / radial, offset);
    }
    geo.computeVertexNormals();
    return geo;
  }
  if (custom) {
    // Keep ink above the rolled rim and below the shoulder ribs, even
    // when fitting a larger cast on just the rear axle.
    const section = factorySection(c, wheel.name.startsWith('wheel_r'));
    const start =
      c.wheel !== 'Stock'
        ? (0.765 * c.rimSize) / 100 + 0.032
        : section
          ? Math.max(bead + 0.04, (section[4] + 6) / section[0])
          : 0.824;
    const inner = Math.min(0.895, start);
    const room = 0.923 - inner;
    const span = (room * c.sidewallBand.width) / 100;
    const from = inner + ((room - span) * c.sidewallBand.placement) / 100;
    const to = from + span;
    const line = (a: number, b: number, material: T.Material, name: string) => {
      const mesh = new T.Mesh(bandGeometry(a, b, 112), material);
      mesh.name = name;
      mesh.userData.tab = 'Wheels';
      group.add(mesh);
    };
    if (c.sidewall === 'Bordered band') {
      const edge = mark.clone();
      edge.color.set(c.sidewallBand.edge);
      const trim = span * 0.155;
      line(from, from + trim, edge, 'Inner pinstripe');
      line(from + trim, to - trim, mark, c.sidewall);
      line(to - trim, to, edge, 'Outer pinstripe');
    } else line(from, to, mark, c.sidewall);
    return;
  }
  if (c.sidewall === 'Chequer' || c.sidewall === 'Rally blocks' || c.sidewall === 'Orbit') {
    const grid = c.sidewall === 'Chequer',
      n = grid ? 32 : c.sidewall === 'Orbit' ? 12 : 16;
    const rows = grid ? 2 : 1;
    for (let i = 0; i < rows; i++) {
      const band = grid ? 0.041 : c.sidewall === 'Orbit' ? 0.027 : 0.068;
      const inner = grid ? 0.868 + i * 0.041 : 0.908 - band / 2;
      const shape = bandGeometry(
        inner,
        inner + band,
        6,
        (i * Math.PI) / n,
        (tau / n) * (grid ? 0.494 : c.sidewall === 'Orbit' ? 0.78 : 0.54),
      );
      ringOfParts(group, shape, mark, n, c.sidewall);
    }
    return;
  }
  if (c.sidewall === 'Endurance') {
    lettering(group, mark, tyre.radius, [c.tyreLabel.top, c.tyreLabel.bottom], profile);
    const arc = bandGeometry(0.887, 0.926, 30, -0.72, 1.44);
    ringOfParts(group, arc, mark, 2, 'Endurance stripe');
    return;
  }
  if (c.sidewall === 'Race lettering') {
    lettering(group, mark, tyre.radius, [c.tyreLabel.top, c.tyreLabel.bottom], profile);
    return;
  }
  const stripes =
    c.sidewall === 'Triple band'
      ? [
          [0.865, 0.88],
          [0.893, 0.921],
          [0.934, 0.949],
        ]
      : c.sidewall === 'Double line'
        ? [
            [0.881, 0.895],
            [0.926, 0.94],
          ]
        : c.sidewall === 'Whitewall'
          ? [[0.858, 0.957]]
          : [[0.897, 0.921]];
  for (const [a, b] of stripes) {
    const mesh = new T.Mesh(bandGeometry(a, b, 96), mark);
    mesh.name = c.sidewall;
    mesh.userData.tab = 'Wheels';
    group.add(mesh);
  }
}

function beadRatio(c: Car) {
  return c.wheel === 'Stock' ? 0.609 : Math.max(0.52, (0.765 * c.rimSize) / 100 - 0.025);
}

// Revolve one rubber carcass per axle and instance its tread blocks. The
// original tyre is hidden on this build only, including factory lettering.
function replaceTyre(
  wheel: T.Object3D,
  c: Car,
  tyre: Profile,
  sign: number,
  w: number,
  offset: number,
  bead: number,
  pair: boolean,
) {
  const mode = c.tyreTread;
  const r = tyre.radius;

  function install(mesh: T.Mesh) {
    wheel.add(mesh);
    mesh.position.z = sign * offset;
    if (pair) {
      const other = mesh.clone();
      other.name = 'Inner ' + mesh.name;
      other.position.z = -sign * offset;
      wheel.add(other);
    }
  }
  const stock = c.wheel === 'Stock';
  const { carcass, blocks, count } = treadGeometry(mode, r, w, bead, sign);
  const rubber = new T.MeshStandardMaterial({ color: '#191b1d', roughness: 0.76 });
  for (const node of wheel.children) {
    if (node instanceof T.Mesh && /^tire/i.test(node.name)) node.visible = false;
  }
  const shell = new T.Mesh(carcass, rubber);
  shell.name = mode + ' carcass';
  shell.userData.tab = 'Wheels';
  shell.castShadow = true;
  install(shell);
  if (stock) repairRim(wheel, sign, tyre, rubber);
  if (blocks) {
    const tread = new T.InstancedMesh(
      blocks,
      new T.MeshStandardMaterial({ color: '#242629', roughness: 0.68 }),
      count,
    );
    tread.name = mode + ' blocks';
    tread.castShadow = true;
    tread.userData.tab = 'Wheels';
    const rotation = new T.Matrix4();
    for (let i = 0; i < count; i++) tread.setMatrixAt(i, rotation.makeRotationZ((i * tau) / count));
    install(tread);
  }
}
