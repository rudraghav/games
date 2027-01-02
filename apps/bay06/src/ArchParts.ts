import * as T from 'three';
import sources from './archParts.json';

type Patch = [corner: string, name: string, vertices: number, indices: number, signature: number];
const patches = sources as unknown as Record<string, Patch[]>;

export function hasArchParts(id: string) {
  return Object.hasOwn(patches, id);
}

// Pin each patch to its source pivot and topology. Quantise at 0.1 mm to
// allow for the single precision of the original Draco position streams.
export function patchSignature(wheel: T.Object3D, mesh: T.Mesh) {
  let h = 2166136261;
  const g = mesh.geometry as T.BufferGeometry,
    p = g.attributes.position;
  const add = (v: number) => {
    h = Math.imul(h ^ Math.round(v * 10000), 16777619);
  };
  wheel.position.toArray().forEach(add);
  for (let i = 0; i < p.count; i++) {
    add(p.getX(i));
    add(p.getY(i));
    add(p.getZ(i));
  }
  if (g.index) for (const j of g.index.array) h = Math.imul(h ^ j, 16777619);
  return h >>> 0;
}

// Validate all patches together before changing the loaded template.
// Preserve every original triangle and its rest position across wheel swaps.
export function freeArchParts(root: T.Group, id: string) {
  if (!hasArchParts(id)) return 0;
  const jobs: T.Mesh[] = [];
  for (const [corner, name, vertices, indices, signature] of patches[id]) {
    const wheel = root.getObjectByName('wheel_' + corner);
    const m = wheel?.children.find((part) => part.name === name);
    if (
      !wheel ||
      !(m instanceof T.Mesh) ||
      m.geometry.attributes.position.count !== vertices ||
      (m.geometry.index?.count ?? 0) !== indices ||
      m.position.lengthSq() > 1e-8 ||
      Math.abs(m.quaternion.w) < 0.99999 ||
      m.scale.toArray().some((s) => s !== 1) ||
      patchSignature(wheel, m) !== signature
    )
      return 0;
    jobs.push(m);
  }
  for (const m of jobs) {
    m.name = 'arch_return_' + m.name;
    root.attach(m);
  }
  return jobs.length;
}

const clearanceShapes = new WeakMap<T.BufferGeometry, T.BufferGeometry>();

// The SV's upright well backs share a mesh with the undertray. The
// seven triangles on each side detached by freeArchParts still overlap
// this plane. Move both layers and the four floor corners together.
function recessDiablo(body: T.Group) {
  const panel = body.getObjectByName('trim_sv_cabin');
  const backs = body.children.filter((n) => n.name.startsWith('arch_return_'));
  if (
    !(panel instanceof T.Mesh) ||
    backs.length !== 4 ||
    !backs.every((n) => Math.abs(Math.abs(n.position.z) - 0.787894) < 0.0001)
  )
    return false;
  const inset = 0.112;
  const source: T.BufferGeometry = panel.geometry;
  let shape = clearanceShapes.get(source);
  if (!shape) {
    if (patchSignature(panel, panel) !== 2685939367 || !source.index) return false;
    const vertices = new Set<number>();
    const p = source.attributes.position;
    for (const [start, end] of [
      [18547, 18561],
      [18577, 18587],
      [23400, 23444],
    ]) {
      for (let index = start * 3; index < end * 3; index++) {
        const i = source.index.getX(index);
        const z = Math.abs(p.getZ(i));
        if (z > 0.588 && z < 0.6 && p.getX(i) < -0.9) vertices.add(i);
      }
    }
    if (vertices.size !== 30) return false;
    const altered = source.clone();
    for (const i of vertices) {
      const z = p.getZ(i) - Math.sign(p.getZ(i)) * inset;
      altered.attributes.position.setZ(i, z);
      altered.attributes.localCar?.setZ(i, z);
    }
    cacheShape(source, altered);
    shape = altered;
  }
  panel.geometry = shape;
  for (const n of backs) n.position.z -= Math.sign(n.position.z) * inset;
  return true;
}
function cacheShape(source: T.BufferGeometry, altered: T.BufferGeometry) {
  altered.computeVertexNormals();
  altered.computeBoundingBox();
  altered.computeBoundingSphere();
  altered.userData.shared = true;
  clearanceShapes.set(source, altered);
  function release() {
    source.removeEventListener('dispose', release);
    clearanceShapes.delete(source);
    altered.dispose();
  }
  source.addEventListener('dispose', release);
}

// Open the measured interior surfaces for the wider Panda tyre and the
// shoulder of the Skyline at steering lock. Shift only the inner wall of
// the Fiat well and the ceiling of the Nissan well. Preserve the source
// geometry for Original, comparison and restoring saved designs.
export function recessFrontWells(body: T.Group, id: string, detail: 'Original' | 'Refined') {
  if (id === 'lamdiablosv') return detail === 'Refined' && recessDiablo(body);
  if (detail !== 'Refined' || (id !== 'fiapanda' && id !== 'r34')) return false;
  const fiat = id === 'fiapanda';
  const node = body.getObjectByName(fiat ? 'trim_80' : 'body_chassi_001_57');
  if (!(node instanceof T.Mesh)) return false;
  const source: T.BufferGeometry = node.geometry;
  let target = clearanceShapes.get(source);
  if (!target) {
    if (patchSignature(node, node) !== (fiat ? 2260659571 : 719859896)) return false;
    const altered = source.clone();
    const p = altered.attributes.position;
    let count = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (fiat) {
        if (x >= -0.68 || x <= -1.45 || Math.abs(z) >= 0.6 || Math.abs(z) <= 0.5) continue;
        p.setZ(i, z - Math.sign(z) * 0.154);
      } else {
        if (x >= -1.03 || x <= -1.704 || y <= 0.488 || Math.abs(z) <= 0.448) continue;
        p.setY(i, y + 0.006);
      }
      if (altered.attributes.localCar)
        altered.attributes.localCar.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i));
      count++;
    }
    if (count !== (fiat ? 324 : 28)) return false;
    cacheShape(source, altered);
    target = altered;
  }
  node.geometry = target;
  return true;
}
