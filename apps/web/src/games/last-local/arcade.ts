import { surfaceRatio } from './presentation';
import { fieldTerrain } from './field-terrain';
import { drawDoors } from './yard-doors';
import { classicTerrain } from './classic-terrain';
import { yardTerrain } from './yard-terrain';
import { overheadActors } from './overhead-actors';
import { arcadeActors } from './arcade-actors';
import { arcadeTerrain } from './arcade-terrain';
import type { Treatment } from './direction';
import type { SimState } from './sim-model';
import type { splatter } from './splatter';
import type { Arena } from './types';
import type { View } from './world';

// Keep scene geometry in CSS pixels. Increase only raster density, so thumb
// travel, sight lines and hitboxes agree at every quality level.
export function makeArcade(
  canvas: HTMLCanvasElement,
  stains: ReturnType<typeof splatter>,
  blood: () => boolean,
) {
  const c = canvas.getContext('2d', { alpha: false })!;
  canvas.style.imageRendering = 'auto';
  let terrain: ReturnType<typeof arcadeTerrain> | undefined;
  let figures: ReturnType<typeof arcadeActors> | undefined;
  let quality = 0;
  function clear() {
    terrain?.dispose();
    figures?.dispose();
    terrain = figures = undefined;
  }
  return {
    setup(map: Arena, look: Treatment) {
      clear();
      quality = 0;
      const paint =
        map.id === 'field'
          ? fieldTerrain
          : map.id === 'yard'
            ? yardTerrain
            : map.overhead
              ? classicTerrain
              : arcadeTerrain;
      terrain = paint(map, look);
      figures = map.overhead ? overheadActors(stains) : arcadeActors(stains);
    },
    draw(v: View, s: SimState, still: boolean) {
      if (!terrain || !figures || v.width < 1 || v.height < 1) return;
      const scale = surfaceRatio(v.width, v.height, window.devicePixelRatio, quality);
      const w = Math.max(1, Math.round(v.width * scale)),
        h = Math.max(1, Math.round(v.height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      c.setTransform(w / v.width, 0, 0, h / v.height, 0, 0);
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'medium';
      if (s.map.id !== 'field') {
        c.fillStyle = '#0c0c13';
        c.fillRect(0, 0, v.width, v.height);
      }
      c.save();
      terrain.draw(c, v, s, still);
      c.restore();
      c.save();
      stains.draw(c, v, s, still, true, blood(), 'ground');
      c.restore();
      c.save();
      if (s.doors) drawDoors(c, v, s, still);
      figures.draw(c, v, s, still);
      c.restore();
    },
    lower() {
      quality = Math.min(3, quality + 1);
    },
    raise() {
      quality = Math.max(0, quality - 1);
    },
    clear,
    dispose: clear,
  };
}
