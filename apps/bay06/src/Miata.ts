import * as T from 'three';

export const roadster = 'miatamx5na';

// Identify complete connected objects inside the Mazda's packed paint
// and trim primitives. Split vertices at UV or hard-normal seams can
// still be part of the same object. Never sever a connected body face.
type Pair = { fixed: T.BufferGeometry; moving: T.BufferGeometry };
const cache = new WeakMap<T.BufferGeometry, Pair>();
export function separateLids(g: T.BufferGeometry, triangles: number) {
  const found = cache.get(g);
  if (found) return found.moving.index?.count === triangles * 6 ? found : undefined;
  const index = g.index?.array;
  const p = g.attributes.localCar ?? g.attributes.position;
  if (!index || !p) return;
  const owner = Int32Array.from({ length: p.count }, (_, i) => i);
  function root(i: number) {
    while (owner[i] !== i) {
      owner[i] = owner[owner[i]];
      i = owner[i];
    }
    return i;
  }
  const vertices = new Map<string, number>();
  const inside = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const key = x + '/' + y + '/' + z;
    if (vertices.has(key)) owner[i] = vertices.get(key)!;
    else vertices.set(key, i);
    if (
      x >= -1.78 &&
      x < -1.44 &&
      y > 0.497 &&
      y < 0.734 &&
      Math.abs(z) > 0.377 &&
      Math.abs(z) < 0.657
    )
      inside[i] = 1;
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = root(index[i]);
    owner[root(index[i + 1])] = a;
    owner[root(index[i + 2])] = a;
  }
  const outside = new Set<number>();
  for (let i = 0; i < p.count; i++) if (!inside[i]) outside.add(root(i));
  const saved: number[] = [],
    detached: number[] = [];
  let left = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2];
    if (outside.has(root(a))) saved.push(a, b, c);
    else {
      detached.push(a, b, c);
      if (p.getZ(a) > 0) left++;
    }
  }
  if (left !== triangles || detached.length !== triangles * 6 || !saved.length) return;
  const fixed = g.clone();
  fixed.setIndex(saved);
  // Compact the moving mesh. The lid needs tight bounds for camera framing
  // and culling while it pivots independently from the fenders.
  const compact = new Map<number, number>();
  const indices = detached.map((i) => {
    if (!compact.has(i)) compact.set(i, compact.size);
    return compact.get(i)!;
  });
  const moving = new T.BufferGeometry();
  for (const [key, attribute] of Object.entries(g.attributes)) {
    const n = attribute.itemSize;
    const dest = new T.BufferAttribute(new Float32Array(compact.size * n), n);
    for (const [from, to] of compact)
      for (let j = 0; j < n; j++) dest.setComponent(to, j, attribute.getComponent(from, j));
    moving.setAttribute(key, dest);
  }
  moving.setIndex(indices);
  if (!moving.attributes.normal) moving.computeVertexNormals();
  const result = { fixed, moving };
  if (g.userData.shared) {
    moving.userData.shared = fixed.userData.shared = true;
    cache.set(g, result);
    const dispose = () => {
      moving.dispose();
      fixed.dispose();
      cache.delete(g);
      g.removeEventListener('dispose', dispose);
    };
    g.addEventListener('dispose', dispose);
  }
  return result;
}

export function mountMiata(body: T.Group, covers: T.Group, hinge: T.Vector3) {
  const panel = body.getObjectByName('body_0');
  const trim = body.getObjectByName('trim_1');
  if (!(panel instanceof T.Mesh && trim instanceof T.Mesh)) return false;
  const shell = separateLids(panel.geometry, 368);
  const bucket = separateLids(trim.geometry, 544);
  if (!shell || !bucket) return false;
  for (const [mesh, pair, name] of [
    [panel, shell, 'Retractable cover'],
    [trim, bucket, 'Lamp side plates'],
  ] as const) {
    const moving = new T.Mesh(pair.moving, mesh.material);
    moving.userData.tab = 'Lights';
    moving.name = name;
    moving.position.copy(hinge).negate();
    covers.add(moving);
    mesh.geometry = pair.fixed;
  }
  for (const name of ['trim_7', 'trim_8']) {
    const old = body.getObjectByName(name);
    if (old) old.visible = false;
  }
  return true;
}
