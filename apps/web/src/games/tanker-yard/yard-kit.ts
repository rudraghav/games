import * as T from 'three';

export type Random = () => number;
export type Triple = [x: number, y: number, z: number];

// The yard looks the same on every visit, so its scuffs and litter come from a fixed seed.
export function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export function between(random: Random, low: number, high: number) {
  return low + (high - low) * random();
}

export function surface(
  color: T.ColorRepresentation,
  roughness = 0.7,
  metalness = 0,
  extra: T.MeshStandardMaterialParameters = {},
) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

// Brighter than white on purpose: the bloom pass picks these out.
export function glowing(color: T.ColorRepresentation, strength: number) {
  return new T.MeshBasicMaterial({
    color: new T.Color(color).multiplyScalar(strength),
    fog: false,
  });
}

export function box(width: number, height: number, depth: number) {
  return new T.BoxGeometry(width, height, depth);
}

export function cylinder(top: number, bottom: number, height: number, sides = 14) {
  return new T.CylinderGeometry(top, bottom, height, sides);
}

export function addMesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  [x, y, z]: Triple = [0, 0, 0],
  shadows = true,
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  parent.add(mesh);
  return mesh;
}

export function addTurnedMesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  position: Triple,
  [turnX, turnY, turnZ]: Triple,
) {
  const mesh = addMesh(parent, geometry, material, position);
  mesh.rotation.set(turnX, turnY, turnZ);
  return mesh;
}

// Marks something that moves, flickers or hides, so mergeStill() leaves it as its own object.
export function keepSeparate<Kept extends T.Object3D>(object: Kept) {
  object.traverse((part) => {
    part.userData.live = true;
  });
  return object;
}
