import type { Object3D } from 'three';

// GLTFLoader sanitizes node names for animation binding. Our fit tables
// address the original GLB identifiers, including Blender's .001 suffix.
// Only repair the known loss on static models. Never rename a collision.
export function restorePartNames(scene: Object3D) {
  const names = new Set<string>();
  const copies: Object3D[] = [];
  scene.traverse((node) => {
    names.add(node.name);
    const source = node.userData.name;
    if (
      typeof source === 'string' &&
      /\.\d{3}$/.test(source) &&
      node.name === source.slice(0, -4) + source.slice(-3)
    )
      copies.push(node);
  });
  for (const node of copies) {
    const source = node.userData.name;
    if (names.has(source)) continue;
    node.name = source;
    names.add(source);
  }
}
