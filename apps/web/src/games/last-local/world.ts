import {
  Scene,
  OrthographicCamera,
  WebGLRenderer,
  DirectionalLight,
  HemisphereLight,
  PointLight,
  Color,
  Mesh,
  InstancedMesh,
  MeshBasicMaterial,
  Texture,
} from 'three';
import type { splatter } from './splatter';
import { createActors } from './actors';
import { districtLight, tintLamp } from './district-light';
import { movingLights } from './scenery-motion';
import { buildScenery } from './scenery';
import { Kit } from './scenery-kit';
import { treatments, type Treatment } from './direction';
import type { Arena, State, Point } from './types';
import { clamp, fieldViewRadius } from './sim-geometry';

export const tilt = 0.823;
const lift = Math.sqrt(1 - tilt * tilt);

// Ease only where the camera stops at an edge. A positional curve avoids
// time lag when aiming, dashing, resizing, or returning from pause.
function frame(t: number, lo: number, hi: number) {
  if (hi <= lo) return (lo + hi) / 2;
  const radius = Math.min(1.35, (hi - lo) / 2);
  if (t < lo + radius) return lo + Math.max(0, t - lo + radius) ** 2 / (4 * radius);
  if (t > hi - radius) return hi - Math.max(0, hi + radius - t) ** 2 / (4 * radius);
  return t;
}

export class View {
  width = 0;
  height = 0;
  scale = 1;
  x = 20;
  y = 15;
  squash = tilt;
  follow(p: Point, w: number, h: number, overhead = false, open = false) {
    this.squash = overhead ? 1 : tilt;
    const aspect = this.squash;
    this.width = w;
    this.height = h;
    this.scale = Math.min(
      w / Math.min(35, Math.max(16, 24 * Math.sqrt(w / h / 1.6))),
      h / (13.5 * aspect),
    );
    this.scale = Math.max(this.scale, Math.min(w / 42, h / 30), h / (32 * aspect));
    // A fixed maximum diagonal lets the same offscreen wave arrive on
    // every display, including ultrawide monitors and rotated phones.
    if (open) {
      this.scale = Math.max(this.scale, Math.hypot(w, h) / (2 * fieldViewRadius));
      this.x = p.x;
      this.y = p.y;
      return;
    }
    // Make room for the HUD above the upper wall and thumbs below the lower
    // wall. The bounds are in projected units, including the character's head.
    const halfHeight = h / (2 * this.scale * aspect);
    const edgeX = w / (2 * this.scale) - clamp(54 / this.scale, 1.55, 2.75);
    const compact = h <= 490 && w > h;
    const top = clamp((compact ? 67 : 107) / (this.scale * aspect) + 0.82, 2.5, 7.9);
    const bottom = clamp((w <= 1050 ? 121 : 68) / (this.scale * aspect) - 0.6, 1.75, 7);
    this.x = frame(p.x, edgeX, 40 - edgeX);
    this.y = frame(p.y, halfHeight - top, 30 - halfHeight + bottom);
  }
  project(p: Point, height = 0) {
    return {
      x: this.width / 2 + (p.x - this.x) * this.scale,
      y:
        this.height / 2 +
        ((p.y - this.y) * this.squash - (this.squash === 1 ? 0 : lift * height)) * this.scale,
    };
  }
}

export function machinery(scene: Scene, a: Arena) {
  const k = new Kit(),
    iron = 0x282b39,
    steel = 0x657183,
    brass = 0xb97035;
  for (const [i, p] of [a.press, a.shop].entries()) {
    const mark = i ? 0x64ddcb : 0xefaa49;
    k.place(p.x, p.y);
    k.drum(0x141b23, 0, 0.07, 0, 1.12, 0.13, 1, 12);
    k.drum(steel, 0, 0.17, 0, 1, 0.09, 1, 12);
    k.drum(iron, 0, 0.23, 0, 0.91, 0.05, 1, 12);
    k.ring(mark, 0, 0.255, 0, 0.9, Math.PI / 2, 0, true);
    k.box(iron, 0, 0.46, -0.12, 1.49, 0.37, 1.1);
    k.box(mark, 0, 0.68, -0.12, 1.54, 0.1, 1.15);
    for (const sign of [-1, 1]) {
      k.box(i ? steel : brass, sign * 0.62, 1, -0.43, 0.21, 0.98, 0.42);
      k.box(iron, sign * 0.62, 1.35, -0.43, 0.22, 0.11, 0.45);
      k.bud(mark, sign * 0.62, 1.22, -0.18, 0.06, true);
    }
    if (!i) {
      // Furnace mouth and armoured platen, legible even when the forge
      // label is hidden during an interaction.
      k.box(iron, 0, 0.76, 0.06, 1.12, 0.18, 0.68);
      k.box(0xaf4824, 0, 0.86, 0.12, 0.82, 0.04, 0.32, 0, 0, 0, true);
      for (let n = 0; n < 5; n++) {
        k.box(mark, n * 0.16 - 0.32, 0.89, 0.12, 0.062, 0.025, 0.24, 0, 0, 0, true);
      }
      k.box(0xbd7e42, 0, 1.58, -0.37, 1.66, 0.28, 0.7);
      k.box(iron, 0, 1.73, -0.37, 1.32, 0.038, 0.46);
      for (const s of [-1, 1]) k.bud(mark, 0.53 * s, 1.76, -0.37, 0.057, true);
      k.box(mark, 0, 1.76, -0.37, 0.63, 0.042, 0.083, 0, 0, 0, true);
      k.drum(steel, 0, 1.31, -0.21, 0.16, 0.36);
      k.drum(iron, 0, 1.13, -0.21, 0.28, 0.12);
      for (let n = 0; n < 5; n++)
        k.box(iron, n * 0.26 - 0.5, 1.58, -0.01, 0.1, 0.24, 0.04, 0, 0, -0.38);
    } else {
      k.box(iron, 0, 1.07, -0.51, 1.1, 0.73, 0.16);
      k.box(mark, 0, 1.08, -0.416, 0.88, 0.38, 0.06, 0, 0, 0, true);
      for (let n = 0; n < 6; n++) k.drum(brass, n * 0.14 - 0.39, 0.88, 0.22, 0.054, 0.3);
      for (let n = 0; n < 6; n++)
        k.box(n % 2 ? 0x367468 : 0xbeb3a5, n * 0.27 - 0.675, 1.6, -0.18, 0.27, 0.13, 1.12, 0.15);
    }
  }
  k.flush(scene);
  const g = a.gate,
    gate = new Kit();
  gate.place(g.x, g.y, Math.max(g.w, g.h), Math.min(g.w, g.h), 1, g.w > g.h ? 0 : Math.PI / 2);
  for (const z of [-0.63, 0.63]) {
    gate.box(iron, 0, 0.56, z, 4, 0.86, 0.17);
    gate.box(steel, 0, 1, z, 4, 0.09, 0.19);
    for (let i = 0; i < 8; i++)
      gate.box(0xe5ae51, -1.75 + i * 0.5, 0.58, z, 0.25, 0.71, 0.19, 0, 0, -0.46);
  }
  // The front rails collapse to a sliver on a north–south barrier. Add
  // matching safety tape across its horizontal face for both orientations.
  gate.box(iron, 0, 1.01, 0, 3.58, 0.12, 0.65);
  for (let i = 0; i < 7; i++)
    gate.box(0xe5ae51, i * 0.5 - 1.5, 1.08, 0, 0.22, 0.035, 0.58, 0, -0.44);
  for (const x of [-1.8, 1.8]) {
    gate.box(0x3e4252, x, 0.64, 0, 0.24, 1.28, 1.75);
    gate.bud(0xff6046, x, 1.35, 0, 0.115, true);
  }
  const idx = scene.children.length;
  gate.flush(scene);
  return scene.children.slice(idx);
}
// Budget only the world. HUD, input, camera framing and aim stay in CSS
// pixels. A quality change acts on the *actual* backing resolution, even
// when the pixel limit, rather than the panel density, is the bottleneck.
export function worldResolution(light = false) {
  let level = 0;
  const scales = [1, 0.62, 0.28, 0];
  return {
    reset() {
      level = 0;
    },
    lower() {
      level = Math.min(level + 1, scales.length - 1);
    },
    raise() {
      level = Math.max(level - 1, 0);
    },
    compact() {
      return level > 0;
    },
    ratio(w: number, h: number, density: number) {
      const peak = Math.min(
        density || 1,
        light ? 1.75 : 2,
        Math.sqrt((light ? 1_690_000 : 2_400_000) / (w * h)),
        4096 / Math.max(w, h),
      );
      // Maintain legibility on smaller panels while leaving headroom on
      // displays whose pixel budget starts below the native density.
      const floor = Math.min(light ? 0.76 : 0.86, peak * 0.74);
      return floor + (peak - floor) * scales[level];
    },
  };
}

// The warm pool changes direction briefly with a shot. Reusing the
// character lamp keeps the light count and shader program constant.
export function muzzleLight(s: State, still: boolean) {
  const p = s.player;
  const slot = p.sidearm || !p.primary ? p.backup : p.primary;
  const age = s.time - (p.lastShotAt ?? -1);
  if (still || p.hp <= 0 || p.lastShotGun !== slot.gun.id || age < 0 || age >= 0.09) return 0;
  const strength = Math.min(1, 0.32 + 0.015 * slot.gun.damage * slot.gun.pellets);
  return strength * (1 - age / 0.09) ** 2;
}

// Prefer the system GPU and skip multisampling at high display densities.
// Some phones can allocate a single-sample surface but reject MSAA.
export function worldContext(canvas: HTMLCanvasElement, ratio: number) {
  const opts: WebGLContextAttributes = {
    alpha: false,
    antialias: ratio < 2,
    powerPreference: 'default',
  };
  const ctx =
    canvas.getContext('webgl2', opts) ??
    (opts.antialias ? canvas.getContext('webgl2', { ...opts, antialias: false }) : null);
  if (!ctx || ctx.isContextLost()) throw new Error('3D surface unavailable');
  return ctx;
}

export function makeWorld(canvas: HTMLCanvasElement, stains?: ReturnType<typeof splatter>) {
  const context = worldContext(canvas, window.devicePixelRatio);
  const renderer = new WebGLRenderer({ canvas, context, alpha: false });
  renderer.autoClear = false;
  renderer.info.autoReset = false;
  let scene: Scene | undefined,
    figures: Scene | undefined,
    stepActors: ReturnType<typeof createActors>,
    dress: ReturnType<typeof buildScenery>,
    lamp: PointLight,
    animate: ReturnType<typeof movingLights> | undefined,
    gate: ReturnType<typeof machinery>;
  const camera = new OrthographicCamera(-12, 12, 8, -8, 0.1, 140);
  const resolution = worldResolution();
  const flashColor = new Color();
  let ratio = 0,
    width = 0,
    height = 0;
  function clear() {
    for (const layer of [scene, figures])
      layer?.traverse((o) => {
        if (o instanceof Mesh) {
          if (o instanceof InstancedMesh) o.dispose();
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m instanceof MeshBasicMaterial && m.map instanceof Texture) m.map.dispose();
            m.dispose();
          }
        }
      });
    scene?.clear();
    figures?.clear();
    gate = [];
    renderer.renderLists.dispose();
    scene = undefined;
    figures = undefined;
    animate = undefined;
  }
  return {
    setup(a: Arena, look: Treatment) {
      clear();
      scene = new Scene();
      figures = new Scene();
      const style = treatments[look];
      canvas.style.filter = style.filter;
      renderer.setClearColor(style.ink);
      const light = districtLight(a, look);
      const sun = new DirectionalLight(light.key, light.daylight);
      sun.position.copy(light.direction);
      const sky = new HemisphereLight(light.sky, light.bounce, light.fill);
      scene.add(sky, sun);
      // Preserve the grade of each district, with a low backlight on the
      // silhouette and a warm pool moving only with nearby characters.
      const rim = new DirectionalLight(light.rim, 1.26);
      rim.position.set(4, 2.4, -7);
      lamp = new PointLight(0xffebcf, 3.1, 5.7, 1.35);
      figures.add(sky.clone(), sun.clone(), rim, lamp);
      dress = buildScenery(scene, a);
      gate = machinery(scene, a);
      animate = movingLights(scene);
      stepActors = createActors(figures, stains);
      resolution.reset();
      width = 0;
    },
    lower: resolution.lower,
    raise: resolution.raise,
    draw(v: View, s: State, still: boolean) {
      if (!scene || !figures || v.width <= 0 || v.height <= 0) return;
      const next = resolution.ratio(v.width, v.height, devicePixelRatio);
      if (width !== v.width || height !== v.height || next !== ratio) {
        width = v.width;
        height = v.height;
        ratio = next;
        renderer.setDrawingBufferSize(width, height, ratio);
        camera.right = width / v.scale / 2;
        camera.top = height / v.scale / 2;
        camera.bottom = -camera.top;
        camera.left = -camera.right;
        camera.updateProjectionMatrix();
      }
      camera.position.set(v.x, 54 * tilt, v.y + 54 * lift);
      camera.lookAt(v.x, 0, v.y);
      for (const o of gate) o.visible = !s.gateOpen;
      const flash = muzzleLight(s, still);
      const p = s.player;
      tintLamp(lamp.color, s, still, flashColor);
      if (flash) {
        const slot = p.sidearm || !p.primary ? p.backup : p.primary;
        const energy =
          slot.upgraded || ['Ray', 'Arc', 'Laser', 'Frost', 'Oddity'].includes(slot.gun.family);
        flashColor.set(slot.upgraded ? '#7ff6ff' : energy ? slot.gun.color : '#ff953d');
        lamp.color.lerp(flashColor, 0.66 * flash);
      }
      lamp.intensity = 2.8 + flash * 2.6;
      lamp.position.set(
        p.x + Math.cos(p.angle) * flash * 1.25,
        2.8 - flash * 0.61,
        p.y + 0.5 * (1 - flash) + Math.sin(p.angle) * flash * 1.25,
      );
      dress(still ? 0 : s.time);
      animate?.(s, still);
      stepActors(s, still, v, resolution.compact());
      // Keep depth testing within each layer. A high roof, arch or lift gate
      // can never cover a running figure, including a threat behind the player.
      // Each batch is drawn exactly once and both layers use the same camera.
      renderer.info.reset();
      renderer.clear();
      renderer.render(scene, camera);
      renderer.clearDepth();
      renderer.render(figures, camera);
    },
    clear,
    dispose() {
      clear();
      renderer.dispose();
      // Only the terminal dispose path gives up this dedicated canvas.
      // Restart and map changes reuse the surface via clear().
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}
