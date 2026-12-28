import { arcadeActors } from './arcade-actors';
import type { SimState } from './sim-model';
import type { splatter } from './splatter';
import { CanvasTexture, Mesh, MeshBasicMaterial, Scene } from 'three';
import { treatments, type Treatment } from './direction';
import { reflectedLights } from './scenery-motion';
import { buildScenery } from './scenery';
import { districtLight } from './district-light';
import { bake } from './scenery-bake';
import type { Arena } from './types';
import { machinery, tilt, worldResolution, type View } from './world';

const dark = '#121322';
const extent = { x: -3, y: -8, w: 46, h: 45 };
// Flatten the same world, including its machinery, once. Keep the gate
// separate so opening it never requires rendering a second map.
function backdrop(a: Arena, look: Treatment) {
  const scene = new Scene();
  buildScenery(scene, a, look);
  const gate = new Scene();
  gate.add(...machinery(scene, a));
  const g = a.gate;
  const door = { x: g.x - g.w / 2 - 1, y: g.y - g.h / 2 - 2, w: g.w + 2, h: g.h + 3 };
  const light = districtLight(a, look);
  const barrier = bake(gate, light, door);
  const base = bake(scene, light, extent);
  const paint = base.getContext('2d')!;
  paint.save();
  paint.scale(base.width / extent.w, base.height / extent.h);
  paint.translate(-extent.x, -extent.y);
  paint.globalCompositeOperation = 'destination-over';
  const textures = scene.children.filter(
    (o) => o instanceof Mesh && o.material.map instanceof CanvasTexture,
  );
  // Main surface before the lower, wider apron.
  textures.sort((a, b) => b.position.y - a.position.y);
  for (const obj of textures) {
    if (!(obj instanceof Mesh)) continue;
    const { width, height } = obj.geometry.parameters;
    const image = obj.material.map.image as HTMLCanvasElement;
    paint.drawImage(image, obj.position.x - width / 2, obj.position.z - height / 2, width, height);
    image.width = image.height = 0;
  }
  paint.restore();
  for (const obj of [...scene.children, ...gate.children]) {
    if (!(obj instanceof Mesh)) continue;
    obj.geometry.dispose();
    if (obj.material instanceof MeshBasicMaterial) obj.material.map?.dispose();
    obj.material.dispose();
  }
  return { base, door, barrier };
}

export function makeFallback(canvas: HTMLCanvasElement, stains: ReturnType<typeof splatter>) {
  const c = canvas.getContext('2d', { alpha: false })!;
  let actors: ReturnType<typeof arcadeActors> | undefined;
  const animate = reflectedLights(c, Math.sqrt(1 - tilt * tilt) / tilt);
  let art: ReturnType<typeof backdrop> | undefined;
  const resolution = worldResolution(true);
  let sky = dark;
  function clear() {
    actors?.dispose();
    actors = undefined;
    if (art) {
      for (const image of [art.base, art.barrier]) image.width = image.height = 0;
      art = undefined;
    }

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
  }
  return {
    setup(a: Arena, look: Treatment) {
      clear();
      sky = treatments[look].ink;
      canvas.style.filter = treatments[look].filter;
      art = backdrop(a, look);
      // Keep articulated silhouettes and equipment on the same projected
      // terrain, with fewer cached poses on constrained devices.
      actors = arcadeActors(stains, true);
      resolution.reset();
    },
    lower: resolution.lower,
    raise: resolution.raise,
    draw(v: View, s: SimState, still: boolean) {
      if (!art || !actors || v.width <= 0 || v.height <= 0) return;
      const ratio = resolution.ratio(v.width, v.height, devicePixelRatio);
      const w = Math.max(1, Math.floor(v.width * ratio)),
        h = Math.max(1, Math.floor(v.height * ratio));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const p = v.project({ x: 0, y: 0 });
      const sx = w / v.width,
        sy = h / v.height;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);
      c.setTransform(sx * v.scale, 0, 0, sy * v.scale * tilt, p.x * sx, p.y * sy);
      c.drawImage(art.base, extent.x, extent.y, extent.w, extent.h);
      if (!s.gateOpen) {
        const d = art.door;
        c.drawImage(art.barrier, d.x, d.y, d.w, d.h);
      }
      animate(s, still);
      c.setTransform(sx, 0, 0, sy, 0, 0);
      actors.draw(c, v, s, still);
    },
    clear,
    dispose() {
      clear();
      canvas.width = canvas.height = 0;
    },
  };
}
