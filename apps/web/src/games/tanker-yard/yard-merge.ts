import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const KEPT_ATTRIBUTES = ['position', 'normal', 'uv'];

type Batch = { material: T.Material; castShadow: boolean; geometries: T.BufferGeometry[] };

function isStill(object: T.Object3D) {
  for (let part: T.Object3D | null = object; part; part = part.parent) {
    if (part.userData.live) return false;
  }
  return true;
}

function bakedGeometry(mesh: T.Mesh) {
  const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  for (const name of Object.keys(geometry.attributes)) {
    if (!KEPT_ATTRIBUTES.includes(name)) geometry.deleteAttribute(name);
  }
  geometry.clearGroups();
  return geometry.applyMatrix4(mesh.matrixWorld);
}

// Folds everything that never moves into one mesh per material, to keep the draw calls down.
export function mergeStill(scene: T.Scene) {
  scene.updateMatrixWorld(true);
  const batches = new Map<string, Batch>();
  const merged: T.Mesh[] = [];
  scene.traverse((object) => {
    if (!(object instanceof T.Mesh) || object instanceof T.SkinnedMesh) return;
    if (!isStill(object)) return;
    const mesh: T.Mesh<T.BufferGeometry, T.Material> = object;
    const key = `${mesh.material.uuid}${mesh.castShadow}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { material: mesh.material, castShadow: mesh.castShadow, geometries: [] };
      batches.set(key, batch);
    }
    batch.geometries.push(bakedGeometry(mesh));
    merged.push(mesh);
  });
  for (const mesh of merged) mesh.removeFromParent();
  for (const { material, castShadow, geometries } of batches.values()) {
    const mesh = new T.Mesh(mergeGeometries(geometries), material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
