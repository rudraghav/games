import * as T from 'three';

// One sample grid in the unscaled vehicle frame. The whole car, including
// this patch, inherits trim dimensions and garage placement from its parent.
const budget = 18000;
const wheel = /^wheel_[fr][lr]$/;

function casters(body: T.Object3D) {
  const meshes: T.Mesh[] = [];
  let triangles = 0;
  function visit(o: T.Object3D) {
    if (!o.visible || o.userData.groundPatch || wheel.test(o.name)) return;
    if (o instanceof T.Mesh && o.geometry.attributes.position) {
      const materials: T.Material[] = Array.isArray(o.material) ? o.material : [o.material];
      if (materials.some((m) => m.visible && !m.transparent)) {
        const g = o.geometry;
        const count = Math.min(
          (g.index?.count ?? g.attributes.position.count) - g.drawRange.start,
          g.drawRange.count,
        );
        if (count >= 3) {
          triangles += Math.floor(count / 3) * (o instanceof T.InstancedMesh ? o.count : 1);
          meshes.push(o);
        }
      }
    }
    for (const child of o.children) visit(child);
  }
  visit(body);
  return { meshes, stride: Math.max(1, Math.ceil(triangles / budget)) };
}

// Two separable box filters approximate a soft footprint at a fixed distance
// in metres. Use a sliding sum so a raised chassis can cast a broad penumbra.
function soften(input: Float32Array, width: number, height: number, radius: number) {
  const scratch = new Float32Array(input.length);
  const output = new Float32Array(input.length);
  function pass(from: Float32Array, to: Float32Array, rows: number, cols: number) {
    for (let row = 0; row < rows; row++) {
      const offset = row * cols;
      let sum = 0;
      for (let x = -radius; x < cols; x++) {
        if (x + radius < cols) sum += from[offset + x + radius];
        if (x > radius) sum -= from[offset + x - radius - 1];
        if (x >= 0) to[x * rows + row] = sum / (2 * radius + 1);
      }
    }
  }
  pass(input, scratch, height, width);
  pass(scratch, output, width, height);
  pass(output, scratch, height, width);
  pass(scratch, output, width, height);
  return output;
}

export function groundContact(body: T.Object3D, length: number, breadth: number) {
  const scale = Math.min(34, 192 / (length + 1.6), 128 / (breadth + 1.6));
  const width = Math.min(192, Math.ceil((length + 1.6) * scale));
  const height = Math.min(128, Math.ceil((breadth + 1.6) * scale));
  const mask = new Float32Array(width * height);
  body.updateWorldMatrix(true, true);
  const inverse = body.parent ? body.parent.matrixWorld.clone().invert() : new T.Matrix4();
  const transform = new T.Matrix4(),
    local = new T.Matrix4(),
    instance = new T.Matrix4();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const { meshes, stride } = casters(body);

  // Project edges into the floor, including the thin vertical sills of cars
  // whose imported mesh has no undertray. Closer metal occludes more sky.
  function edge(p: T.Vector3, q: T.Vector3) {
    const dx = q.x - p.x,
      dz = q.z - p.z;
    const steps = Math.min(192, Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)))));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const x = Math.floor(p.x + t * dx),
        z = Math.floor(p.z + t * dz);
      if (x < 0 || z < 0 || x >= width || z >= height) continue;
      const y = Math.max(0, p.y + t * (q.y - p.y));
      const strength = (1 - T.MathUtils.smoothstep(y, 0.68, 1.3)) / (1 + (y / 0.41) ** 2);
      const at = z * width + x;
      if (strength > mask[at]) mask[at] = strength;
    }
  }
  for (const mesh of meshes) {
    const g = mesh.geometry;
    const pos = g.attributes.position;
    const from = g.drawRange.start;
    const count = Math.floor(Math.min((g.index?.count ?? pos.count) - from, g.drawRange.count) / 3);
    if (!count) continue;
    const instances = mesh instanceof T.InstancedMesh ? mesh.count : 1;
    local.multiplyMatrices(inverse, mesh.matrixWorld);
    let previous = -1;
    function project(out: T.Vector3, i: number) {
      out.fromBufferAttribute(pos, g.index ? g.index.getX(i) : i).applyMatrix4(transform);
      out.x = out.x * scale + width / 2;
      // PlaneGeometry's v=0 edge faces +Z after rotation onto the floor.
      out.z = height / 2 - out.z * scale;
    }
    for (let triangle = 0; triangle < count * instances; triangle += stride) {
      const copy = Math.floor(triangle / count);
      if (previous !== copy) {
        if (mesh instanceof T.InstancedMesh) {
          mesh.getMatrixAt(copy, instance);
          transform.multiplyMatrices(local, instance);
        } else transform.copy(local);
        previous = copy;
      }
      const i = from + 3 * (triangle % count);
      project(a, i);
      project(b, i + 1);
      project(c, i + 2);
      if (Math.min(a.y, b.y, c.y) >= 1.3) continue;
      edge(a, b);
      edge(b, c);
      edge(c, a);
    }
  }

  // Fill between opposing edges at each longitudinal station. The higher
  // of the two sills sets the minimum light blockage between them.
  const left = new Float32Array(height);
  for (let x = 0; x < width; x++) {
    let peak = 0;
    for (let z = 0; z < height; z++) left[z] = peak = Math.max(peak, mask[z * width + x]);
    peak = 0;
    for (let z = height - 1; z >= 0; z--) {
      const at = z * width + x;
      peak = Math.max(peak, mask[at]);
      mask[at] = Math.min(left[z], peak);
    }
  }

  const near = soften(mask, width, height, Math.max(1, Math.round(0.065 * scale)));
  const soft = soften(mask, width, height, Math.max(2, Math.round(0.235 * scale)));
  const pixels = new Uint8Array(mask.length * 4);
  for (let i = 0; i < mask.length; i++) {
    const strength = T.MathUtils.lerp(soft[i], near[i], 0.56 * near[i]);
    const x = i % width,
      z = Math.floor(i / width);
    // A wide open door can extend past the grid. Fade out before its edge.
    const margin = Math.min(x, width - x - 1, z, height - z - 1);
    pixels[4 * i + 3] = Math.round(244 * strength * T.MathUtils.smoothstep(margin, 0, 4));
  }
  const map = new T.DataTexture(pixels, width, height);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const patch = new T.Mesh(
    new T.PlaneGeometry(width / scale, height / scale),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  );
  patch.userData.groundPatch = true;
  patch.rotation.x = -Math.PI / 2;
  patch.position.y = 0.007;
  patch.renderOrder = 1;
  return patch;
}
