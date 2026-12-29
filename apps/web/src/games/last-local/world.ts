import {
  Scene,
  MeshBasicMaterial,
  GreaterDepth,
  OrthographicCamera,
  PerspectiveCamera,
  WebGLRenderer,
  DirectionalLight,
  HemisphereLight,
  PointLight,
  Color,
  Mesh,
  InstancedMesh,
  Texture,
} from 'three';
import type { splatter } from './splatter';
import { createActors } from './actors';
export { muzzleLight } from './district-light';
import { districtLight, tintLamp, muzzleLight, muzzleTint } from './district-light';
import { movingLights } from './scenery-motion';
import { buildScenery } from './scenery';
import { barrier } from './scenery-stations';
import type { SimState } from './sim-model';
import { streetAir } from './scenery-street';
import { treatments, type Treatment } from './direction';
import type { Arena, Block, State, Point } from './types';
import { clamp, crossing, fieldViewRadius } from './sim-geometry';
import { StreetLens, type Glance } from './street-lens';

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
  /** The low street camera, while one is in use. Everything else is a parallel projection. */
  lens: StreetLens | undefined;
  private readonly street = new StreetLens();
  readonly modeledPickups = new Set<number>();
  follow(p: Point, w: number, h: number, overhead = false, open = false, glance?: Glance) {
    this.modeledPickups.clear();
    this.lens = glance && this.street;
    if (glance) {
      this.width = w;
      this.height = h;
      this.street.follow(p, w, h, glance);
      this.x = this.street.x;
      this.y = this.street.y;
      this.squash = Math.sin(this.street.pitch);
      this.scale = this.street.size(p);
      return;
    }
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
    if (this.lens) return this.lens.project(p, height);
    return {
      x: this.width / 2 + (p.x - this.x) * this.scale,
      y:
        this.height / 2 +
        ((p.y - this.y) * this.squash - (this.squash === 1 ? 0 : lift * height)) * this.scale,
    };
  }
  /** How a short step on the ground looks on screen, for a ground unit drawn `scale` pixels wide. */
  bend(p: Point, dx: number, dy: number, height = 0): Point {
    if (!this.lens) return { x: dx, y: dy * this.squash };
    const e = 0.05,
      at = this.lens.project(p, height),
      a = this.lens.project({ x: p.x + e, y: p.y }, height),
      b = this.lens.project({ x: p.x, y: p.y + e }, height),
      k = 1 / (e * this.scale);
    return {
      x: ((a.x - at.x) * dx + (b.x - at.x) * dy) * k,
      y: ((a.y - at.y) * dx + (b.y - at.y) * dy) * k,
    };
  }
  /** Move the pen to a ground point and lay its paper flat there. Lengths stay `scale` per unit. */
  flat(c: CanvasRenderingContext2D, p: Point, height = 0) {
    const at = this.project(p, height),
      across = this.bend(p, 1, 0, height),
      down = this.bend(p, 0, 1, height);
    c.transform(across.x, across.y, down.x, down.y, at.x, at.y);
  }
  /** Whether a market stall or a tower stands between the camera and this ground point. */
  covered(p: Point, blocks: readonly Block[]) {
    if (!this.lens) return false;
    const eye = this.lens.eye();
    const run = Math.hypot(eye.x - p.x, eye.y - p.y);
    const dx = (eye.x - p.x) / run,
      dy = (eye.y - p.y) / run,
      climb = eye.height / run;
    for (const b of blocks) {
      const tall = b.prop === 0 ? 3.4 : b.prop === 1 ? 1.5 : 1.1;
      const reach = tall / climb;
      if (crossing(p, dx * reach, dy * reach, b) <= 1) return true;
    }
    return false;
  }
  /** How large something here looks beside the same thing at the player. */
  near(p: Point, height = 0) {
    return this.lens ? this.lens.size(p, height) / this.scale : 1;
  }
}

export function machinery(scene: Scene, a: Arena) {
  return barrier(scene, a);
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
    gate: ReturnType<typeof machinery>,
    air: ReturnType<typeof streetAir> | undefined;
  const flat = new OrthographicCamera(-12, 12, 8, -8, 0.1, 140);
  const deep = new PerspectiveCamera(40, 1, 1.5, 150);
  // Bodies behind a stall or a tower still show as a faint shape.
  const ghost = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.2,
    depthFunc: GreaterDepth,
    depthWrite: false,
  });
  const resolution = worldResolution();
  const flashColor = new Color();
  let ratio = 0,
    width = 0,
    height = 0;
  function clear() {
    air?.dispose();
    air = undefined;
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
      dress = buildScenery(scene, a, look, a.street);
      gate = machinery(scene, a);
      animate = movingLights(scene);
      stepActors = createActors(figures, stains, light.direction);
      if (a.street) air = streetAir(scene, figures, a, look);
      resolution.reset();
      width = 0;
    },
    lower: resolution.lower,
    raise: resolution.raise,
    draw(v: View, s: State & Pick<SimState, 'streets'>, still: boolean) {
      if (!scene || !figures || v.width <= 0 || v.height <= 0) return;
      const next = resolution.ratio(v.width, v.height, devicePixelRatio);
      if (width !== v.width || height !== v.height || next !== ratio) {
        width = v.width;
        height = v.height;
        ratio = next;
        renderer.setDrawingBufferSize(width, height, ratio);
        flat.right = width / v.scale / 2;
        flat.top = height / v.scale / 2;
        flat.bottom = -flat.top;
        flat.left = -flat.right;
        flat.updateProjectionMatrix();
      }
      const lens = v.lens;
      const camera = lens ? deep : flat;
      if (lens) {
        const eye = lens.eye();
        deep.fov = eye.field;
        deep.aspect = width / height;
        deep.updateProjectionMatrix();
        deep.position.set(eye.x, eye.height, eye.y);
        deep.lookAt(lens.x, eye.focus, lens.y);
      } else {
        flat.position.set(v.x, 54 * tilt, v.y + 54 * lift);
        flat.lookAt(v.x, 0, v.y);
      }
      for (const o of gate) o.visible = !s.gateOpen;
      const flash = muzzleLight(s, still);
      const p = s.player;
      tintLamp(lamp.color, s, still, flashColor);
      if (flash) {
        flashColor.set(muzzleTint(p));
        lamp.color.lerp(flashColor, 0.66 * flash);
      }
      lamp.intensity = 2.8 + flash * 2.6;
      lamp.position.set(
        p.x + Math.cos(p.angle) * flash * 1.25,
        2.8 - flash * 0.61,
        p.y + 0.5 * (1 - flash) + Math.sin(p.angle) * flash * 1.25,
      );
      dress(still ? 0 : s.time);
      air?.update(s, still);
      animate?.(s, still, flash);
      stepActors(s, still, v, resolution.compact());
      // Keep depth testing within each layer. A high roof, arch or lift gate
      // can never cover a running figure, including a threat behind the player.
      // Each batch is drawn exactly once and both layers use the same camera.
      renderer.info.reset();
      renderer.clear();
      renderer.render(scene, camera);
      if (lens) {
        // From down here a tower really hides what is behind it. Show those bodies faintly
        // instead of painting them on top of the roof.
        const flats = figures.children.filter((o) => /shadow|contacts|marker/.test(o.name));
        for (const o of flats) o.visible = false;
        figures.overrideMaterial = ghost;
        renderer.render(figures, camera);
        figures.overrideMaterial = null;
        for (const o of flats) o.visible = true;
      } else renderer.clearDepth();
      renderer.render(figures, camera);
    },
    clear,
    dispose() {
      clear();
      ghost.dispose();
      renderer.dispose();
      // Only the terminal dispose path gives up this dedicated canvas.
      // Restart and map changes reuse the surface via clear().
      if (!context.isContextLost()) renderer.forceContextLoss();
    },
  };
}
