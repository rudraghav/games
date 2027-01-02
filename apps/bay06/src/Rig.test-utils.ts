import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as T from 'three';
import { rigAsset } from './RigAsset.ts';

const read = (path: string) => readFileSync(new URL('../public/' + path, import.meta.url));
const load = runInNewContext(
  read('draco/draco_wasm_wrapper.js').toString() + ';DracoDecoderModule',
  { TextDecoder, console },
);
const draco = await load({ wasmBinary: read('draco/draco_decoder.wasm') });

// CPU-only equivalent of the position, normal and index path for our static Draco rigs.
// Retain the node hierarchy and reject unsupported transforms or primitives.
export function decodeRig(id: string) {
  assert.match(id, /^[a-z0-9_-]+$/);
  const file = read(rigAsset(id));
  assert.equal(file.readUInt32LE(8), file.length);
  const end = 20 + file.readUInt32LE(12);
  const doc = JSON.parse(file.toString('utf8', 20, end));
  const decoder = new draco.Decoder();
  function geometry(index: number) {
    const primitives = doc.meshes[index].primitives;
    assert.equal(primitives.length, 1);
    const ext = primitives[0].extensions.KHR_draco_mesh_compression;
    const view = doc.bufferViews[ext.bufferView];
    const start = end + 8 + (view.byteOffset ?? 0);
    const bytes = file.subarray(start, start + view.byteLength);
    const mesh = new draco.Mesh();
    let ptr = 0;
    try {
      assert(decoder.DecodeArrayToMesh(bytes, bytes.length, mesh).ok());
      const n = mesh.num_points() * 3,
        m = mesh.num_faces() * 3;
      ptr = draco._malloc(4 * Math.max(n, m));
      const position = decoder.GetAttributeByUniqueId(mesh, ext.attributes.POSITION);
      assert(
        decoder.GetAttributeDataArrayForAllPoints(mesh, position, draco.DT_FLOAT32, n * 4, ptr),
      );
      const points = new Float32Array(draco.HEAPF32.buffer, ptr, n).slice();
      const normal = decoder.GetAttributeByUniqueId(mesh, ext.attributes.NORMAL);
      assert(decoder.GetAttributeDataArrayForAllPoints(mesh, normal, draco.DT_FLOAT32, n * 4, ptr));
      const normals = new Float32Array(draco.HEAPF32.buffer, ptr, n).slice();
      assert(decoder.GetTrianglesUInt32Array(mesh, m * 4, ptr));
      const indices = new Uint32Array(draco.HEAPU32.buffer, ptr, m).slice();
      return new T.BufferGeometry()
        .setAttribute('position', new T.BufferAttribute(points, 3))
        .setAttribute('normal', new T.BufferAttribute(normals, 3))
        .setIndex(new T.BufferAttribute(indices, 1));
    } finally {
      if (ptr) draco._free(ptr);
      draco.destroy(mesh);
    }
  }
  function visit(index: number, parent: T.Object3D) {
    const node = doc.nodes[index];
    assert(!node.rotation && !node.scale && !node.matrix);
    const obj = node.mesh == null ? new T.Group() : new T.Mesh(geometry(node.mesh));
    obj.name = node.name;
    if (node.translation) obj.position.fromArray(node.translation);
    parent.add(obj);
    for (const child of node.children ?? []) visit(child, obj);
  }
  try {
    const body = new T.Group();
    for (const index of doc.scenes[doc.scene ?? 0].nodes) visit(index, body);
    body.updateMatrixWorld(true);
    body.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh)) return;
      mesh.material.side = T.DoubleSide;
      // Mimic vehicle.source's precomputed body coordinates for wing probes.
      if (mesh.name.startsWith('body')) {
        const p = mesh.geometry.attributes.position.clone().applyMatrix4(mesh.matrixWorld);
        mesh.geometry.setAttribute('localCar', p);
      }
    });
    return body;
  } finally {
    draco.destroy(decoder);
  }
}
