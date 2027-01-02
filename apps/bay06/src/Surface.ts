import * as T from 'three';
import fleet from './FleetDimensions';
import { rollWells } from './WheelWell';
import { pressNormals, blazerWings, pandaHatch } from './PanelNormals';

export const bodySurfaces = ['Original', 'Crisp', 'Smooth', 'Pressed'] as const;
export type BodySurface = (typeof bodySurfaces)[number];
// The installed Samara has two flat, disconnected paint faces. Pressed
// yields exactly the same normals as Crisp on those 199 triangles.
const flatSurfaces = bodySurfaces.filter((mode) => mode !== 'Pressed');
export const surfaceOptions = (id: string) => (id === 'cmu000210' ? flatSurfaces : bodySurfaces);
const imported = new Set(fleet.map((car) => car.id));
export const canResurface = (id: string, count: number) =>
  imported.has(id) && count >= 80 && count <= 16000;
const cache = new WeakMap<T.BufferGeometry, Map<BodySurface, T.BufferGeometry>>();

// Input rigs use metre positions in the vehicle frame. Two vertices split
// for UVs may describe the same edge. Keep UV corners separate but pair
// opposite half-edges by position, joining only the smooth normal fans.
export function resurface(source: T.BufferGeometry, mode: BodySurface) {
  if (mode === 'Original') return source;
  const attr = source.attributes.position;
  const ix = source.index?.array;
  const count = ix?.length ?? attr.count;
  if (count < 6 || count % 3 || count > 48000 || source.groups.length > 1) return source;
  const threshold = Math.cos(T.MathUtils.degToRad(mode === 'Smooth' ? 59 : 36));
  const split = count <= 24000;
  const stride = split ? 6 : 3,
    outSize = (count / 3) * stride;
  const faces = new Array<T.Vector3>(count / 3);
  const weights = new Float32Array(count);
  const points = Array.from({ length: attr.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(attr, i),
  );
  const welded = new Map<string, number>();
  const keys = points.map((p) => {
    const key = [p.x, p.y, p.z].map((x) => Math.round(x * 100000)).join('/');
    if (!welded.has(key)) welded.set(key, welded.size);
    return welded.get(key)!;
  });
  const at = (i: number) => ix?.[i] ?? i;
  const next = (i: number) => (i % 3 === 2 ? i - 2 : i + 1);
  const owner = Int32Array.from({ length: count }, (_, i) => i);
  const root = (i: number): number => {
    while (owner[i] !== i) {
      owner[i] = owner[owner[i]];
      i = owner[i];
    }
    return i;
  };
  // Some exports repeat an outward-facing triangle at the same three
  // positions with different UV corners. Keep every attribute, but count
  // that oriented face only once for adjacency, angle weights and bends.
  // Cyclic rotations match. Reversed winding remains a distinct surface.
  const primary = new Int32Array(count).fill(-1);
  const first = new Map<number, number>();
  for (let i = 0; i < count; i += 3) {
    let a = i;
    if (keys[at(i + 1)] < keys[at(a)]) a = i + 1;
    if (keys[at(i + 2)] < keys[at(a)]) a = i + 2;
    const b = next(a),
      c = next(b);
    const id = (keys[at(a)] * welded.size + keys[at(b)]) * welded.size + keys[at(c)];
    const seen = first.get(id);
    if (seen === undefined) first.set(id, a);
    else {
      primary[a] = seen;
      primary[b] = next(seen);
      primary[c] = next(next(seen));
    }
  }
  const edges = new Map<number, number>();
  const previous = new Int32Array(count).fill(-1);
  const twins = new Int32Array(count).fill(-1);
  const u = new T.Vector3(),
    v = new T.Vector3();
  for (let i = 0; i < count; i++) {
    if (primary[i] >= 0) continue;
    const a = at(i),
      b = at(next(i)),
      c = at(next(next(i)));
    u.subVectors(points[b], points[a]);
    v.subVectors(points[c], points[a]);
    weights[i] = u.lengthSq() * v.lengthSq() > 1e-20 ? u.angleTo(v) : 0;
    if (i % 3 === 0) faces[i / 3] = new T.Vector3().crossVectors(u, v).normalize();
    if (keys[a] === keys[b]) continue;
    const e = Math.min(keys[a], keys[b]) * points.length + Math.max(keys[a], keys[b]);
    previous[i] = edges.get(e) ?? -1;
    edges.set(e, i);
  }
  const start = (i: number) => keys[at(i)];
  const tip = (i: number) => keys[at(next(next(i)))];
  function pair(i: number, j: number) {
    twins[i] = j;
    twins[j] = i;
  }
  for (const a of edges.values()) {
    const b = previous[a];
    if (b < 0) continue;
    const c = previous[b];
    if (c < 0) {
      if (start(a) !== start(b)) pair(a, b);
      continue;
    }
    // Some two-sided panels (Corolla E90) include both windings of
    // each triangle. Require exactly two distinct tips, each with its
    // exact reverse. Pair along each skin, never through it. Leave all
    // other multi-face junctions and open boundaries unpaired.
    const d = previous[c];
    if (d < 0 || previous[d] >= 0) continue;
    const sameDirection = [b, c, d].filter((i) => start(i) === start(a));
    if (sameDirection.length !== 1) continue;
    const other = sameDirection[0];
    if (tip(a) === tip(other)) continue;
    const reverse = [b, c, d].filter((i) => i !== other);
    const back = reverse.find((i) => tip(i) === tip(a));
    const across = reverse.find((i) => tip(i) === tip(other));
    if (back === undefined || across === undefined) continue;
    pair(a, across);
    pair(other, back);
  }
  const face = (i: number) => faces[Math.floor(i / 3)];
  const continuous = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const j = twins[i];
    if (j <= i || face(i).dot(face(j)) < threshold) continue;
    owner[root(i)] = root(next(j));
    owner[root(next(i))] = root(j);
    continuous[i] = continuous[j] = 1;
  }
  for (let i = 0; i < count; i++) {
    const copy = primary[i];
    if (copy < 0) continue;
    owner[i] = copy;
    continuous[i] = continuous[copy];
    twins[i] = twins[copy];
  }
  const norms = new Array<T.Vector3>(count);
  for (let i = 0; i < count; i++)
    if (primary[i] < 0) (norms[root(i)] ??= new T.Vector3()).addScaledVector(face(i), weights[i]);
  for (const n of norms) if (n) n.normalize();
  const normal = (i: number) =>
    norms[root(i)].lengthSq() > 0 ? norms[root(i)] : face(primary[i] >= 0 ? primary[i] : i);
  const out = new T.BufferGeometry();
  const slots = Object.entries(source.attributes)
    .filter(([k]) => k !== 'normal' && k !== 'tangent')
    .map(([key, a]) => {
      const values = new T.BufferAttribute(new Float32Array(outSize * a.itemSize), a.itemSize);
      out.setAttribute(key, values);
      return { a, values };
    });
  const nOut = new T.BufferAttribute(new Float32Array(outSize * 3), 3);
  out.setAttribute('normal', nOut);
  const idx: number[] = [];
  const curve = new T.Vector3();
  for (let i = 0; i < count; i++) {
    const j = next(i);
    const base = Math.floor(i / 3) * stride,
      k = base + (i % 3);
    const a = at(i),
      b = at(j),
      na = normal(i),
      nb = normal(j);
    nOut.setXYZ(k, na.x, na.y, na.z);
    for (const { a: src, values } of slots)
      for (let d = 0; d < src.itemSize; d++) {
        const value = src.getComponent(a, d);
        values.setComponent(k, d, value);
        if (split) values.setComponent(k + 3, d, (value + src.getComponent(b, d)) * 0.5);
      }
    if (!split) {
      idx.push(k);
      continue;
    }
    v.addVectors(na, nb).normalize();
    nOut.setXYZ(k + 3, v.x, v.y, v.z);
    // Hermite midpoint from endpoint tangent planes. Unpaired edges,
    // hard creases and near-degenerate triangles keep their chord.
    if (continuous[i]) {
      u.subVectors(points[b], points[a]);
      const edge = u.length();
      const altitude = (corner: number) => {
        v.subVectors(points[at(next(next(corner)))], points[a]);
        return v.cross(u).length() / Math.max(edge, 1e-9);
      };
      const limit = Math.min(0.012, 0.045 * edge, 0.14 * altitude(i), 0.14 * altitude(twins[i]));
      curve
        .copy(nb)
        .multiplyScalar(u.dot(nb))
        .addScaledVector(na, -u.dot(na))
        .multiplyScalar(0.125);
      curve.clampLength(0, limit);
      for (const key of ['position', 'localCar']) {
        const p = out.getAttribute(key);
        if (p)
          p.setXYZ(
            k + 3,
            p.getX(k + 3) + curve.x,
            p.getY(k + 3) + curve.y,
            p.getZ(k + 3) + curve.z,
          );
      }
    }
    if (i % 3 === 0)
      idx.push(
        base,
        base + 3,
        base + 5,
        base + 1,
        base + 4,
        base + 3,
        base + 2,
        base + 5,
        base + 4,
        base + 3,
        base + 4,
        base + 5,
      );
  }
  out.setIndex(idx);
  // Use the same mask, tessellation and tangent-plane displacements as
  // Crisp. Only change the normals once the panel and decal positions exist.
  if (mode === 'Pressed')
    pressNormals(nOut, stride, primary, root, weights, faces, (i) => points[at(i)]);
  out.userData.repeatedFaces = count / 3 - first.size;
  out.userData.shared = source.userData.shared === true;
  return out;
}

// The TS020 has an outer rim and a short return at each wheel opening.
// Their sixteen-sided chords pass through the round tyres. Move only
// these two rings, keeping split UV corners together. The 32 mm allowance
// leaves 18 mm at the rolled edge after accounting for chord depth.
function openPrototypeArches(source: T.BufferGeometry, body: T.Group) {
  const p = source.attributes.localCar;
  const front = body.getObjectByName('wheel_fl')?.position;
  const rear = body.getObjectByName('wheel_rl')?.position;
  if (p?.count !== 3856 || !front || !rear) return;
  const ring: [number, number, number][] = [];
  for (const [hub, expected] of [
    [front, 130],
    [rear, 176],
  ] as const) {
    const start = ring.length;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getZ(i)) < 0.93) continue;
      const x = p.getX(i) - hub.x;
      const y = p.getY(i) - hub.y;
      const r = Math.hypot(x, y);
      if (r < 0.427 || r > 0.515 || y < -0.21) continue;
      const scale = (hub.y + 0.032) / r;
      ring.push([i, x * scale - x, y * scale - y]);
    }
    if (ring.length - start !== expected) return;
  }
  const result = source.clone();
  for (const key of ['position', 'localCar']) {
    const attr = result.attributes[key];
    for (const [i, dx, dy] of ring) attr.setXY(i, attr.getX(i) + dx, attr.getY(i) + dy);
  }
  return result;
}

// The Panda's pressed front wings have a shallow crown over the arch.
// Large, thin triangles alternate between the shoulder and the inner
// return, causing angular glints on what should read as a continuous
// stamping. Fit normal slopes to the measured arch, shoulder and bonnet
// rows. Keep the crease, hidden return and original vertex positions.
function fairPandaPanels(surface: T.BufferGeometry) {
  const p = surface.attributes.position,
    n = surface.attributes.normal;
  const v = new T.Vector3(),
    fair = new T.Vector3();
  const ease = T.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      side = Math.sign(z);
    // The rear pressing undulates by several millimetres between
    // neighbouring triangles. Fit the reflected slope through the waist
    // and the return behind the rear arch. Keep the hard inner flange.
    if (
      x >= 0.412 &&
      x <= 1.535 &&
      y >= 0.297 &&
      y <= 0.899 &&
      Math.abs(z) >= 0.644 &&
      n.getZ(i) * side > 0.69 &&
      n.getY(i) > -0.29
    ) {
      const camber = ease(y, 0.54, 0.912);
      const taper = ease(x, 1.075, 1.545);
      const bow = 1 - ease(x, 0.401, 0.862);
      fair
        .set(
          -0.061 * bow + taper * (0.149 - 0.097 * camber),
          0.015 + 0.34 * camber - 0.034 * (1 - ease(y, 0.31, 0.48)),
          side,
        )
        .normalize();
      v.fromBufferAttribute(n, i).lerp(fair, 0.952).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      continue;
    }
    // The bonnet centre falls towards the front lip at a steeper angle
    // than at the windscreen. Preserve its two folded outer ridges.
    if (
      x >= -1.568 &&
      x <= -0.755 &&
      Math.abs(z) < 0.397 &&
      y > 0.76 &&
      y < 0.92 &&
      n.getY(i) > 0.884 &&
      Math.abs(n.getZ(i)) < 0.193
    ) {
      fair.set(-0.11 - 0.149 * ease(-x, 0.91, 1.56), 1, 0.066 * z).normalize();
      v.fromBufferAttribute(n, i).lerp(fair, 0.95).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      continue;
    }
    if (
      x < -1.527 ||
      x > -0.595 ||
      y < 0.56 ||
      y > 0.82 ||
      Math.abs(z) < 0.61 ||
      n.getZ(i) * side < 0.68
    )
      continue;
    v.fromBufferAttribute(n, i);
    const crown = ease(y, 0.585, 0.776);
    const nose = 1 - ease(x, -1.49, -1.211);
    const rear = ease(x, -0.968, -0.657);
    const along = -0.255 * nose + 0.099 * rear - 0.026;
    const rise = 0.116 + crown * (0.36 - 0.23 * nose - 0.115 * rear);
    fair.set(along, rise, side).normalize();
    v.lerp(fair, 0.92).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
}

export function shapeBody(body: T.Group, id: string, mode: BodySurface) {
  if (mode === 'Original' || !imported.has(id)) return;
  const parts: T.Mesh[] = [];
  let size = 0;
  body.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.name.startsWith('body')) return;
    const g: T.BufferGeometry = o.geometry;
    size += (g.index?.count ?? g.attributes.position.count) / 3;
    parts.push(o);
  });
  if (!canResurface(id, size)) return;
  body.userData.shapedModel = id;
  for (const part of parts) {
    const g: T.BufferGeometry = part.geometry;
    let variants = cache.get(g);
    if (!variants) {
      const held = new Map<BodySurface, T.BufferGeometry>();
      cache.set(g, held);
      variants = held;
      const release = () => {
        for (const variant of held.values()) if (variant !== g) variant.dispose();
        held.clear();
        cache.delete(g);
        g.removeEventListener('dispose', release);
      };
      g.addEventListener('dispose', release);
    }
    if (!variants.has(mode)) {
      const corrected =
        id === 'toyogt-onets020' && part.name === 'body_0'
          ? openPrototypeArches(g, body)
          : undefined;
      const surface = resurface(corrected ?? g, mode);
      if (
        id === 'fiapanda' &&
        part.name === 'body_13' &&
        g.attributes.position.count === 5033 &&
        surface !== g &&
        body.getObjectByName('grill_panda')
      ) {
        fairPandaPanels(surface);
        if (mode === 'Pressed' && surface.attributes.position.count === 10728) pandaHatch(surface);
      }
      if (
        id === 'cheblazerk5' &&
        mode === 'Pressed' &&
        surface !== g &&
        body.getObjectByName('chrome_light_surround')
      ) {
        if (
          (part.name === 'body_trim_35' || part.name === 'body_trim_36') &&
          g.attributes.position.count === 1276 &&
          surface.attributes.position.count === 5016
        )
          blazerWings(surface, false);
        if (
          part.name === 'body_17' &&
          g.attributes.position.count === 2456 &&
          surface.attributes.position.count === 16080
        )
          blazerWings(surface, true);
      }
      if (corrected && corrected !== surface) corrected.dispose();
      variants.set(mode, surface);
    }
    part.geometry = variants.get(mode)!;
  }
}

// Keep the extra return and liner out of replacement widebody kits. Both
// individual surface modes and arch changes start from a new rig clone.
export function fitWells(body: T.Group, id: string, mode: BodySurface, stock: boolean) {
  if (!stock || mode === 'Original' || !imported.has(id)) return;
  if (body.userData.shapedModel === id) rollWells(body);
}
