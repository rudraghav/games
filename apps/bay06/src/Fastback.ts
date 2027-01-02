import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Hardware } from './hardware';
import { panelMap, type Skin } from './IntakeFit';
import type { Car, Tab } from './model';
import { fastback } from './Retractable';

type XYZ = [number, number, number];
function finish(color: string, roughness = 0.48, metalness = 0.12) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

// This 1989 shell has windows but the original artist left the cabin empty.
// All dimensions are measured in its local frame, ahead of stance adjustments.
function cockpit(body: T.Group, c: Car) {
  const cabin = new T.Group();
  cabin.name = 'Fastback interior';
  body.add(cabin);
  const cushion = finish(
    c.seats,
    c.fabric === 'Leather' ? 0.43 : c.fabric === 'Suede' ? 0.9 : 0.7,
    0.03,
  );
  const rim = finish(c.steering),
    dash = finish(c.dash, 0.68),
    trim = finish(c.leather, 0.58),
    dark = finish('#14151a', 0.77);
  const details = new Hardware(cabin, 'Cabin');
  function pad(material: T.Material, at: XYZ, size: XYZ, r: number, rake = 0) {
    const o = new T.Mesh(new RoundedBoxGeometry(...size, 3, r), material);
    o.position.set(...at);
    o.rotation.z = rake;
    o.userData.tab = 'Cabin';
    cabin.add(o);
  }
  pad(dash, [-0.535, 0.741, 0], [0.36, 0.168, 1.387], 0.067);
  pad(trim, [-0.45, 0.824, 0.347], [0.193, 0.092, 0.393], 0.045);
  pad(dark, [0.946, 0.699, 0], [0.872, 0.142, 1.411], 0.057);
  pad(dark, [0.675, 0.79, 0], [0.283, 0.204, 1.23], 0.082);
  pad(trim, [0.057, 0.544, 0], [0.92, 0.245, 0.196], 0.055);
  for (const side of [-1, 1]) {
    const z = 0.349 * side;
    pad(trim, [0.022, 0.473, z], [0.452, 0.144, 0.452], 0.056);
    pad(cushion, [0.296, 0.71, z], [0.137, 0.474, 0.436], 0.063, -0.244);
    pad(cushion, [0.377, 1.005, z], [0.129, 0.153, 0.251], 0.064, -0.15);
    for (const y of [0.63, 0.669, 0.708, 0.747, 0.786, 0.825])
      details.box(trim, [0.222 + (y - 0.71) * 0.237, y, z], [0.012, 0.005, 0.248], [0, 0, -0.24]);
    for (const edge of [-1, 1]) {
      details.rod(dark, [0.373, 0.924, z + edge * 0.064], 0.009, 0.057);
      pad(trim, [0.242, 0.703, z + edge * 0.17], [0.145, 0.379, 0.098], 0.049, -0.25);
      pad(cushion, [0.245, 0.781, z + edge * 0.168], [0.135, 0.245, 0.086], 0.043, -0.32);
      pad(trim, [0.037, 0.517, z + edge * 0.17], [0.403, 0.109, 0.098], 0.047, -0.14);
      details.rod(trim, [0.228, 0.72, z + edge * 0.127], 0.004, 0.402, [0, 0, -0.244]);
    }
    pad(trim, [0.022, 0.711, side * 0.707], [1.165, 0.195, 0.079], 0.039);
  }
  details.rod(dark, [-0.336, 0.765, 0.347], 0.047, 0.262, [0, 0, -1.22]);
  const wheel = new T.Mesh(new T.TorusGeometry(0.145, 0.016, 10, 48), rim);
  wheel.rotation.set(0, Math.PI / 2, 0.32, 'ZYX');
  wheel.position.set(-0.214, 0.809, 0.347);
  wheel.userData.tab = 'Cabin';
  cabin.add(wheel);
  pad(rim, [-0.214, 0.809, 0.347], [0.047, 0.09, 0.106], 0.022, 0.32);
  details.box(rim, [-0.214, 0.809, 0.347], [0.029, 0.036, 0.288], [0, 0, 0.32]);
  details.box(rim, [-0.192, 0.74, 0.347], [0.028, 0.13, 0.049], [0, 0, 0.32]);
  details.rod(trim, [-0.12, 0.707, 0], 0.019, 0.168);
  pad(dark, [-0.12, 0.804, 0], [0.052, 0.06, 0.052], 0.024);
  pad(dark, [-0.287, 1.096, 0], [0.046, 0.064, 0.238], 0.02);
  details.rod(dark, [-0.293, 1.148, 0], 0.01, 0.077);
  details.flush();
}

export function dressFastback(body: T.Group, c: Car) {
  if (c.model !== fastback) return;
  cockpit(body, c);
  const rubber = finish('#101219', 0.57),
    trim = finish(c.trim, 0.37, 0.36);
  const panels: Skin[] = [];
  body.traverseVisible((o) => {
    if (o instanceof T.Mesh && o.name.startsWith('body') && o.geometry.attributes.localCar)
      panels.push({ position: o.geometry.attributes.localCar, index: o.geometry.index });
  });
  function install(name: string, mesh: T.Mesh, tab: Tab = 'Body') {
    mesh.name = name;
    mesh.userData.tab = tab;
    body.add(mesh);
    return mesh;
  }
  function moulding(path: XYZ[], radius: number, lamp = false) {
    const curve = new T.CurvePath<T.Vector3>();
    for (let i = 1; i < path.length; i++)
      curve.add(new T.LineCurve3(new T.Vector3(...path[i - 1]), new T.Vector3(...path[i])));
    install(
      lamp ? 'Lamp surround' : 'Window rubber',
      new T.Mesh(new T.TubeGeometry(curve, 32, radius, 7), rubber),
      lamp ? 'Lights' : 'Body',
    );
  }
  for (const s of [-1, 1]) {
    moulding(
      [
        [-0.7, 0.862, 0.777 * s],
        [0.21, 0.86, 0.799 * s],
        [0.58, 0.862, 0.803 * s],
        [0.795, 0.861, 0.802 * s],
        [1.5, 0.878, 0.737 * s],
        [1.697, 0.89, 0.707 * s],
      ],
      0.014,
    );
    moulding(
      [
        [-0.701, 0.861, 0.775 * s],
        [-0.155, 1.185, 0.554 * s],
        [0.19, 1.226, 0.55 * s],
        [0.514, 1.217, 0.55 * s],
        [0.525, 0.874, 0.792 * s],
      ],
      0.013,
    );
    moulding(
      [
        [0.581, 0.873, 0.798 * s],
        [0.556, 1.212, 0.554 * s],
        [0.77, 1.19, 0.554 * s],
        [1.662, 0.941, 0.585 * s],
        [1.695, 0.891, 0.707 * s],
      ],
      0.013,
    );
    moulding(
      [
        [-0.75, 0.834, 0.769 * s],
        [-0.13, 1.213, 0.532 * s],
        [-0.127, 1.231, 0],
      ],
      0.014,
    );
    const depth = panelMap(panels, 4.52, 0.86, 1.315, s);
    const z = depth(0.433, 0.777);
    if (!z) continue;
    const recess = install(
      'Handle recess',
      new T.Mesh(new RoundedBoxGeometry(0.18, 0.046, 0.055, 3, 0.019), rubber),
    );
    recess.position.set(0.433, 0.777, s * (z - 0.013));
    const outside = install(
      'Door handle',
      new T.Mesh(new RoundedBoxGeometry(0.134, 0.026, 0.022, 2, 0.008), trim),
    );
    outside.position.set(0.429, 0.785, s * (z + 0.015));
    const next = depth(0.522, 0.777);
    if (next) recess.rotation.y = outside.rotation.y = -s * Math.atan2(next - z, 0.089);
  }
  // The centre insert wraps around the original bumper crease. Each row
  // follows one of the measured rakes either side of the 277 mm break.
  if (c.frontBumper === 'Stock' && c.grilleStyle === 'Stock') {
    const intake = finish('#08090c', 0.8);
    // Sample only triangles in the central aperture. Project onto the
    // installed bumper, including the Smooth or Crisp surface, so none of
    // its convex portions can emerge between the horizontal blades.
    const faces: T.Triangle[] = [];
    for (const { position: p, index } of panels) {
      for (let i = 0; i < (index?.count ?? p.count); i += 3) {
        const corners = [0, 1, 2].map((j) =>
          new T.Vector3().fromBufferAttribute(p, index ? index.getX(i + j) : i + j),
        );
        if (
          corners.every((q) => q.x > -2.1) ||
          corners.every((q) => q.y > 0.36) ||
          corners.every((q) => q.y < 0.2) ||
          corners.every((q) => q.z > 0.42) ||
          corners.every((q) => q.z < -0.42)
        )
          continue;
        faces.push(new T.Triangle(corners[0], corners[1], corners[2]));
      }
    }
    const ray = new T.Ray(new T.Vector3(), new T.Vector3(1, 0, 0));
    const hit = new T.Vector3();
    function ribbon(lo: number, hi: number, offset: number, material: T.Material) {
      const g = new T.PlaneGeometry(1, 1, 24, 6);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * 2;
        const taper = Math.pow(Math.abs(u), 10);
        const y =
          T.MathUtils.lerp(lo, hi, p.getY(i) + 0.5) -
          Math.min(0.012, (hi - lo) * 0.2) * taper * (p.getY(i) * 2);
        const z = u * (0.382 + (y - 0.28) * 0.29);
        ray.origin.set(-2.4, y, z);
        let depth = Infinity;
        for (const tri of faces)
          if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit))
            depth = Math.min(depth, hit.x);
        if (!Number.isFinite(depth)) {
          g.dispose();
          return;
        }
        p.setXYZ(i, depth - offset, y, z);
      }
      g.computeVertexNormals();
      install('Centre intake', new T.Mesh(g, material), 'Parts');
    }
    ribbon(0.217, 0.353, 0.003, trim);
    ribbon(0.226, 0.344, 0.006, intake);
    for (const y of [0.25, 0.282, 0.314]) ribbon(y, y + 0.006, 0.011, trim);
  }
  // Split the combined white front indicators and reverse lamps by their
  // actual vertex positions. Preserve the artist's separate recesses.
  const signals = body.getObjectByName('trim_8');
  if (signals instanceof T.Mesh) {
    const glass = new T.MeshPhysicalMaterial({
      color: '#ffffff',
      metalness: 0.32,
      roughness: 0.23,
      clearcoat: 0.88,
      vertexColors: true,
    });
    const g = signals.geometry.clone();
    g.userData.shared = false;
    const p = g.attributes.position,
      colors = new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3);
    for (let i = 0; i < p.count; i++) {
      const amber = p.getX(i) < 0 && Math.abs(p.getZ(i)) > 0.65;
      const color = new T.Color(amber ? '#ff8c1e' : '#dad7c9');
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    g.setAttribute('color', colors);
    signals.geometry = g;
    signals.material = glass;
    signals.userData.tab = 'Lights';
  }
  if (c.tailStyle === 'Stock') {
    const smoked = body.getObjectByName('taillight_12');
    if (smoked instanceof T.Mesh) smoked.material = finish('#35151a', 0.23, 0.45);
    const lenses = body.getObjectByName('taillight_11');
    if (lenses instanceof T.Mesh)
      lenses.material = new T.MeshPhysicalMaterial({
        color: '#a00d17',
        metalness: 0.28,
        roughness: 0.27,
        clearcoat: 1,
        emissive: '#ff0914',
        emissiveIntensity: c.lamps ? 0.45 : 0.07,
      });
    for (const side of [-1, 1])
      for (const y of [0.682, 0.737, 0.787]) {
        const slope = (y - 0.668) * 0.078;
        const path: XYZ[] = [
          [2.089 - slope, y, 0],
          [2.065 - slope, y, side * 0.409],
          [2.054 - slope, y, side * 0.598],
          [2.039 - slope, y, side * 0.695],
        ];
        moulding(path, 0.005, true);
      }
  }
}
