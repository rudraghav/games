import * as T from 'three';

type Point = { r: number; z: number; normal?: T.Vector3 };
export type Opening = {
  centre: T.Vector3;
  side: number;
  edge: Point[];
  radius: number;
  clearance: number;
};
const start = -0.205;
const samples = 76,
  arc = (Math.PI - 2 * start) / samples;
const rays = Array.from(
  { length: samples + 1 },
  (_, i) => [Math.cos(start + arc * i), Math.sin(start + arc * i)] as const,
);

// Intersect radial lines with the projected edges of painted triangles.
// A long straight edge can cross many rays without a single nearby vertex.
// Ignore edges at the far side, floor, sill return and inside the wheel well.
export function wheelOpening(parts: T.BufferGeometry[], centre: T.Vector3): Opening | undefined {
  const side = Math.sign(centre.z);
  const rc = centre.y;
  const depth = Math.abs(centre.z);
  if (rc < 0.19 || rc > 0.56 || depth < 0.4) return;
  const max = rc * 1.42;
  const edge: Point[] = rays.map(() => ({ r: Infinity, z: 0 }));
  for (const g of parts) {
    const p = g.attributes.localCar;
    if (!p) continue;
    const idx = g.index?.array;
    const count = idx?.length ?? p.count;
    for (let i = 0; i < count; i++) {
      const a = idx?.[i] ?? i,
        j = i % 3 === 2 ? i - 2 : i + 1,
        b = idx?.[j] ?? j;
      const z0 = side * p.getZ(a),
        z1 = side * p.getZ(b);
      if (Math.max(z0, z1) < depth - 0.018) continue;
      const x = p.getX(a) - centre.x,
        y = p.getY(a) - rc;
      const bx = p.getX(b) - centre.x,
        by = p.getY(b) - rc;
      if (
        Math.min(x, bx) > max ||
        Math.max(x, bx) < -max ||
        Math.min(y, by) > max ||
        Math.max(y, by) < -rc * 0.36
      )
        continue;
      const dx = bx - x,
        dy = by - y;
      const area = x * dy - y * dx;
      if (Math.abs(area) < 1e-8) continue;
      for (let k = 0; k < rays.length; k++) {
        const [u, v] = rays[k];
        const det = u * dy - v * dx;
        if (Math.abs(det) < 1e-9) continue;
        const r = area / det;
        if (r < rc * 0.52 || r > max || r > edge[k].r + 0.0001) continue;
        const t = (x * v - y * u) / det;
        if (t < -0.00001 || t > 1.00001) continue;
        const z = z0 + t * (z1 - z0);
        if (z < depth - 0.018 || z > depth + 0.25) continue;
        if (r < edge[k].r - 0.0001 || z > edge[k].z) {
          const hit: Point = { r, z };
          const n = g.attributes.normal;
          if (n) {
            const normal = new T.Vector3()
              .fromBufferAttribute(n, a)
              .lerp(new T.Vector3().fromBufferAttribute(n, b), t)
              .normalize();
            if (normal.z * side > 0.55) hit.normal = normal;
          }
          edge[k] = hit;
        }
      }
    }
  }
  let smallest = Infinity,
    largest = 0;
  for (const [i, p] of edge.entries()) {
    if (!Number.isFinite(p.r + p.z)) return;
    if (i && (Math.abs(p.r - edge[i - 1].r) > 0.031 || Math.abs(p.z - edge[i - 1].z) > 0.036))
      return;
    smallest = Math.min(smallest, p.r);
    largest = Math.max(largest, p.r);
  }
  if (
    smallest < rc + 0.012 ||
    smallest > rc + 0.092 ||
    largest - smallest > 0.112 ||
    largest - smallest < 0.009
  )
    return;
  const clearance = Math.min(0.028, smallest - rc - 0.005);
  return { centre, side, edge, radius: rc + clearance, clearance };
}

function shell(seat: Opening, inside: boolean) {
  const { centre, side, edge, radius } = seat;
  const geometry = new T.BufferGeometry(),
    positions: number[] = [],
    indices: number[] = [];
  const columns = inside ? 4 : 7;
  const clamp = (i: number) => edge[T.MathUtils.clamp(i, 0, samples)];
  for (const [i, p] of edge.entries()) {
    const [u, v] = rays[i];
    const fade = Math.min(1, i / 4, (samples - i) / 4);
    const smooth =
      (clamp(i - 2).z + clamp(i + 2).z + 2 * (clamp(i - 1).z + clamp(i + 1).z) + 3 * p.z) / 9;
    const lip = radius + Math.max(0, -v) * 0.065;
    const r = T.MathUtils.lerp(p.r, Math.min(lip, p.r - 0.004), fade);
    const z = T.MathUtils.lerp(p.z, smooth + 0.008, fade);
    const vertex = (dist: number, width: number) =>
      positions.push(centre.x + u * dist, centre.y + v * dist, width * side);
    if (inside) {
      vertex(r + 0.002, z - 0.006);
      vertex(r + 0.002, z - 0.022);
      vertex(r + 0.004, Math.abs(centre.z) - 0.164);
      vertex(0.075, Math.abs(centre.z) - 0.164);
    } else {
      vertex(p.r + 0.008, p.z - 0.007);
      vertex(p.r + 0.001, p.z + 0.0006);
      vertex(T.MathUtils.lerp(p.r, r, 0.45), T.MathUtils.lerp(p.z, z, 0.55));
      vertex(r + 0.003, z);
      vertex(r + 0.0006, z - 0.0015);
      vertex(r, z - 0.005);
      vertex(r + 0.001, z - 0.016);
    }
    if (!i) continue;
    for (let j = 0; j < columns - 1; j++) {
      const a = (i - 1) * columns + j,
        b = a + columns;
      if (side > 0) indices.push(a, b, a + 1, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('localCar', geometry.attributes.position.clone());
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (!inside) {
    // Area-weighted face normals exaggerate every corner of a sparse
    // opening. Continue the donor's paint normal at the seam and turn it
    // through a circular shoulder into the dark return.
    const normals = geometry.attributes.normal;
    for (const [i, p] of edge.entries()) {
      const [u, v] = rays[i];
      const seam = p.normal ?? new T.Vector3(0, 0, side);
      const shoulder = new T.Vector3(0.105 * u, 0.105 * v, side).normalize();
      const into = new T.Vector3(-u, -v, 0);
      const cross = [
        seam,
        seam,
        seam.clone().lerp(shoulder, 0.64).normalize(),
        shoulder.clone().lerp(into, 0.14).normalize(),
        shoulder.clone().lerp(into, 0.52).normalize(),
        into,
        into,
      ];
      for (const [j, n] of cross.entries()) normals.setXYZ(i * columns + j, n.x, n.y, n.z);
    }
  }
  return geometry;
}

type Well = { panel: T.BufferGeometry; liner: T.BufferGeometry; seat: Opening };
const cache = new WeakMap<T.BufferGeometry, Map<string, Well[]>>();
export function measureWells(body: T.Group) {
  const parts: T.BufferGeometry[] = [];
  body.traverseVisible((node) => {
    if (node instanceof T.Mesh && node.name.startsWith('body') && node.geometry.attributes.localCar)
      parts.push(node.geometry);
  });
  if (!parts.length) return [];
  // A small panel can survive several smoothing modes unchanged. Key
  // on the entire painted set and axle positions, never just that panel.
  const anchor = parts.reduce((a, b) =>
    a.attributes.position.count >= b.attributes.position.count ? a : b,
  );
  const key =
    parts.map((part) => part.uuid).join('/') +
    ['fl', 'fr', 'rl', 'rr']
      .map((w) =>
        body
          .getObjectByName('wheel_' + w)
          ?.position.toArray()
          .join(','),
      )
      .join('/');
  const cached = cache.get(anchor)?.get(key);
  if (cached) return cached;
  const wells: Well[] = [];
  for (const axle of ['f', 'r']) {
    const seats = ['l', 'r'].map((s) => {
      const wheel = body.getObjectByName('wheel_' + axle + s);
      return wheel ? wheelOpening(parts, wheel.position.clone()) : undefined;
    });
    const [a, b] = seats;
    if (!a || !b || a.side === b.side || Math.abs(a.radius - b.radius) > 0.009) continue;
    // Compare overhang from each hub. A scan's symmetry plane can be
    // offset from the scene origin (90 mm on the GT-One).
    const offset = Math.abs(a.centre.z) - Math.abs(b.centre.z);
    if (
      a.edge.some(
        ({ r, z }, i) =>
          Math.abs(r - b.edge[i].r) > 0.021 || Math.abs(z - b.edge[i].z - offset) > 0.026,
      )
    )
      continue;
    for (const seat of [a, b])
      wells.push({ panel: shell(seat, false), liner: shell(seat, true), seat });
  }
  if (parts.every((g) => g.userData.shared)) {
    for (const { panel, liner } of wells) panel.userData.shared = liner.userData.shared = true;
    if (!cache.has(anchor)) {
      const variants = new Map<string, Well[]>();
      const release = () => {
        for (const pair of variants.values())
          for (const { panel, liner } of pair) {
            panel.dispose();
            liner.dispose();
          }
        variants.clear();
        anchor.removeEventListener('dispose', release);
        cache.delete(anchor);
      };
      anchor.addEventListener('dispose', release);
      cache.set(anchor, variants);
    }
    cache.get(anchor)!.set(key, wells);
  }
  return wells;
}

export function rollWells(body: T.Group) {
  const wells = measureWells(body);
  if (!wells.length) return;
  const base = new T.MeshStandardMaterial({ color: 0x101113, side: T.DoubleSide, roughness: 0.88 });
  for (const { panel, liner, seat } of wells) {
    const lip = new T.Mesh(panel, base);
    lip.name = 'body_rolled_arch';
    const lining = new T.Mesh(liner, base);
    lining.name = 'inner_liner';
    lining.userData.linedAxle = seat.centre.x < 0 ? 'f' : 'r';
    body.add(lip, lining);
  }
}
