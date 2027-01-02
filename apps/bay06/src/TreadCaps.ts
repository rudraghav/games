import * as T from 'three';

// Some fused tyres have a band of tread classified as paint above the axle.
// Only detach a dense, tyre-wide strip entirely inside the rolling envelope.
// Run once on the freshly loaded rig, before any editable clones or GPU buffers.
export function seatTreadCaps(body: T.Group) {
  const hubs = ['fl', 'fr', 'rl', 'rr'].map((id) => body.getObjectByName('wheel_' + id));
  if (hubs.some((h) => !h)) return 0;
  body.updateMatrixWorld(true);
  let total = 0;
  const local = new T.Vector3();
  body.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh) || !mesh.name.startsWith('body')) return;
    const g = mesh.geometry as T.BufferGeometry;
    const index = g.index;
    const p = g.attributes.localCar;
    if (!index || !p) return;
    const bands = hubs.map(() => ({ triangles: [] as number[], bounds: new T.Box3() }));
    const flags = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const side = (p.getX(i) > 0 ? 2 : 0) + (p.getZ(i) < 0 ? 1 : 0);
      const hub = hubs[side]!.position,
        r = hub.y;
      const x = p.getX(i) - hub.x,
        y = p.getY(i) - hub.y,
        z = p.getZ(i) - hub.z;
      if (
        r > 0.18 &&
        y > 0.808 * r &&
        Math.abs(x) < 0.57 * r &&
        Math.abs(z) < 0.204 &&
        x * x + y * y < r * r * 1.021
      )
        flags[i] = side + 1;
    }
    for (let i = 0; i < index.count; i += 3) {
      const f = flags[index.getX(i)];
      if (!f || flags[index.getX(i + 1)] !== f || flags[index.getX(i + 2)] !== f) continue;
      const band = bands[f - 1];
      band.triangles.push(i);
      for (let j = 0; j < 3; j++)
        band.bounds.expandByPoint(local.fromBufferAttribute(p, index.getX(i + j)));
    }
    const removed = new Set<number>();
    bands.forEach(({ triangles, bounds }, i) => {
      const wheel = hubs[i]!,
        h = wheel.position;
      if (
        triangles.length < 30 ||
        bounds.max.z - bounds.min.z < 0.105 ||
        bounds.min.x > h.x - h.y * 0.16 ||
        bounds.max.x < h.x + h.y * 0.16 ||
        bounds.max.y < h.y * 1.954
      )
        return;
      const tyre = wheel.children.find((n) => n instanceof T.Mesh && n.name.startsWith('tire'));
      if (!(tyre instanceof T.Mesh)) return;
      const pos = new Float32Array(triangles.length * 9);
      const inverse = wheel.matrixWorld.clone().invert();
      for (const [at, offset] of triangles.entries()) {
        removed.add(offset);
        for (let j = 0; j < 3; j++)
          local
            .fromBufferAttribute(p, index.getX(offset + j))
            .applyMatrix4(inverse)
            .toArray(pos, at * 9 + j * 3);
      }
      const rubber = new T.BufferGeometry();
      rubber.setAttribute('position', new T.BufferAttribute(pos, 3));
      rubber.computeVertexNormals();
      const patch = new T.Mesh(rubber, tyre.material);
      patch.name = 'tire_crown';
      wheel.add(patch);
    });
    if (!removed.size) return;
    const rest = new Uint32Array(index.count - removed.size * 3);
    let n = 0;
    for (let i = 0; i < index.count; i += 3)
      if (!removed.has(i)) for (let j = 0; j < 3; j++) rest[n++] = index.getX(i + j);
    g.setIndex(new T.BufferAttribute(rest, 1));
    total += removed.size;
  });
  return total;
}

// The MGB source packs each wheel into one surface. A centroid split
// cuts across alternating sidewall triangles. Use the gap between the
// bead (0.686 R) and outer sidewall (0.924 R) on this reviewed rig.
export function splitSidewalls(body: T.Group, id: string) {
  const taxi = id === 'cmu000136';
  if (!taxi && id !== 'mgbgtstudy') return 0;
  // The Crown Victoria's narrow outer shoulder and inner rubbing band were
  // painted as spokes. Keep both with the tyre when a rim is swapped.
  const count = taxi ? 28 : 96;
  const jobs = [];
  for (const [i, key] of ['fl', 'fr', 'rl', 'rr'].entries()) {
    const wheel = body.getObjectByName('wheel_' + key);
    if (!wheel) return 0;
    const rim = wheel.children.find((m) =>
      taxi ? m.name === 'rim_' + (12 + i * 2) : m.name.startsWith('rim_'),
    );
    const band = taxi ? wheel.getObjectByName('rim_' + (20 + i * 2)) : undefined;
    if (
      taxi &&
      (!(band instanceof T.Mesh) ||
        band.geometry.index?.count !== 84 ||
        band.geometry.attributes.position.count !== 60)
    )
      return 0;
    const tyre = wheel.children.find((m) => m.name.startsWith('tire_'));
    if (!(rim instanceof T.Mesh) || !(tyre instanceof T.Mesh)) return 0;
    const g = rim.geometry as T.BufferGeometry;
    const ix = g.index,
      p = g.attributes.position;
    if (!ix || ix.count !== (taxi ? 140 : 1248) * 3 || !p) return 0;
    const rubber: number[] = [],
      metal: number[] = [];
    for (let i = 0; i < ix.count; i += 3) {
      const tri = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
      const outer = tri.some((j) => Math.hypot(p.getX(j), p.getY(j)) > 0.8 * wheel.position.y);
      (outer ? rubber : metal).push(...tri);
    }
    if (rubber.length !== count * 3) return 0;
    jobs.push({ wheel, g, tyre, metal, rubber, band });
  }
  for (const { wheel, g, tyre, metal, rubber, band } of jobs) {
    if (band instanceof T.Mesh) {
      band.name = 'tire_rub_strip';
      band.material = tyre.material;
    }
    const segment = new T.BufferGeometry();
    for (const [key, attr] of Object.entries(g.attributes)) segment.setAttribute(key, attr);
    segment.setIndex(rubber);
    segment.userData.shared = true;
    const panel = new T.Mesh(segment, tyre.material);
    panel.name = 'tire_sidewall';
    wheel.add(panel);
    g.setIndex(metal);
  }
  return jobs.length * count;
}
