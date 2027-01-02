import * as T from 'three';
import { matchesCut } from './FactorySpoiler';

// Two narrow triangles closing the windshield were exported as black
// trim. All six corners coincide with existing glass vertices to 0.11 mm.
// Swap in the last two lip faces to keep the three grille ranges intact.
export function bindSupraGlass(scene: T.Group) {
  const trim = scene.getObjectByName('trim_10'),
    glass = scene.getObjectByName('glass_11');
  if (!(trim instanceof T.Mesh) || !(glass instanceof T.Mesh)) return;
  const t: T.BufferGeometry = trim.geometry,
    g: T.BufferGeometry = glass.geometry;
  if (
    !matchesCut(t, [trim.name, 2896, 1573, 2418310600, []]) ||
    !matchesCut(g, [glass.name, 378, 202, 2606339715, []])
  )
    return;
  const retained = Array.from(t.index!.array);
  const pane = Array.from(g.index!.array);
  const a = new T.Vector3(),
    b = new T.Vector3();
  for (const [tri, ...ids] of [
    [0, 181, 228, 185],
    [81, 220, 169, 185],
  ]) {
    for (const [i, id] of ids.entries()) {
      a.fromBufferAttribute(t.attributes.position, retained[tri * 3 + i]);
      b.fromBufferAttribute(g.attributes.position, id);
      if (!(a.distanceTo(b) < 0.00011)) return;
    }
    pane.push(...ids);
    retained.splice(tri * 3, 3, ...retained.splice(-3));
  }
  t.setIndex(retained);
  g.setIndex(pane);
  return true;
}

// Slopes of a symmetric quadratic fit to the A90 glass samples. Use the
// fitted curvature only on the large front sheet. Positions and print UVs
// remain those of the original glass.
export function supraScreen(g: T.BufferGeometry, vertices: number[]) {
  const { position, normal } = g.attributes;
  if (!normal || position.count !== 378 || g.index?.count !== 612) return false;
  const n = new T.Vector3(),
    original = new T.Vector3();
  for (const i of vertices) {
    const x = position.getX(i),
      z = position.getZ(i);
    n.set(-0.4133 + 0.5387 * x + 0.0473 * z * z, 1, (0.424 + 0.0946 * x) * z).normalize();
    original.fromBufferAttribute(normal, i).normalize();
    const angle = n.angleTo(original);
    if (angle > 0.19) n.copy(original.lerp(n, 0.19 / angle)).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return true;
}
