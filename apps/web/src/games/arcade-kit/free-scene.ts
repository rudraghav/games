import * as T from 'three';

type Disposable = { dispose(): void };

function addMaterial(material: T.Material, resources: Set<Disposable>) {
  resources.add(material);
  for (const value of Object.values(material)) {
    if (value instanceof T.Texture) resources.add(value);
  }
}

/** Lists everything under `root` that holds graphics memory, once each. */
export function collectResources(root: T.Object3D, resources = new Set<Disposable>()) {
  root.traverse((object) => {
    if (object instanceof T.Mesh || object instanceof T.Points) {
      const drawn: T.Mesh<T.BufferGeometry, T.Material | T.Material[]> | T.Points = object;
      resources.add(drawn.geometry);
      for (const material of [drawn.material].flat()) addMaterial(material, resources);
      if (object instanceof T.InstancedMesh) resources.add(object);
    } else if (object instanceof T.Sprite) {
      // Three.js shares one geometry between all sprites on the page, so that one is left alone.
      addMaterial(object.material, resources);
    } else if (object instanceof T.Light) {
      // Frees the shadow map.
      resources.add(object);
    }
  });
  return resources;
}

/** Frees everything the given scenes hold. */
export function freeScenes(...scenes: T.Scene[]) {
  const resources = new Set<Disposable>();
  for (const scene of scenes) collectResources(scene, resources);
  for (const resource of resources) resource.dispose();
  for (const scene of scenes) scene.clear();
}

/** Gives up a canvas for good. Only for the end of a visit: the canvas cannot be used again. */
export function freeRenderer(renderer: T.WebGLRenderer) {
  renderer.dispose();
  if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
}
