// Imported relative to the requested source tree by render-check.mjs.
// Timings cover JavaScript and draw submission only. No audio or DOM HUD.
import { createArena, step } from '../../apps/web/src/games/last-local/simulation';
import { startWave } from '../../apps/web/src/games/last-local/sim-horde';
import { arcadeMaps } from '../../apps/web/src/games/last-local/maps';
import { guns } from '../../apps/web/src/games/last-local/weapons';
import { effects } from '../../apps/web/src/games/last-local/hud';
import { makeArcade } from '../../apps/web/src/games/last-local/arcade';
import { grade } from '../../apps/web/src/games/last-local/direction';
import { View, makeWorld } from '../../apps/web/src/games/last-local/world';
import { splatter } from '../../apps/web/src/games/last-local/splatter';
import { motionView } from '../../apps/web/src/games/last-local/presentation';
const q = new URLSearchParams(location.search),
  label = document.querySelector('output')!,
  base = document.querySelector('#art') as HTMLCanvasElement,
  ui = document.querySelector('#fx') as HTMLCanvasElement;
const level = arcadeMaps.find((a) => a.id === (q.get('id') ?? 'field')),
  gun = guns[Number(q.get('gun') || 0)];
if (!level || !gun || (level.overhead && q.has('three')))
  throw new Error('Unsupported map, renderer or gun');
const map = level;
const look = grade(map.id, 'auto'),
  flat = !q.has('three'),
  v = new View(),
  pose = motionView(),
  stains = splatter(),
  fx = effects(ui);
const world = flat ? makeArcade(base, stains, () => true) : makeWorld(base, stains);
let calls = 0,
  gradients = 0,
  paints = 0;
// Optional counters run only in a disposable document, never on the Games route.
// Enable separately from timings because the wrappers themselves cost CPU.
const restore: Array<() => void> = [];
function measure(target: object, key: string, fn: () => void) {
  const prev = Reflect.get(target, key);
  restore.push(() => Reflect.set(target, key, prev));
  Reflect.set(target, key, function (this: unknown, ...args: unknown[]) {
    fn();
    return Reflect.apply(prev, this, args);
  });
}
if (q.has('count')) {
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'])
    measure(WebGL2RenderingContext.prototype, name, () => calls++);
  for (const name of ['drawImage', 'stroke', 'fill', 'fillRect', 'fillText', 'strokeRect'])
    measure(CanvasRenderingContext2D.prototype, name, () => paints++);
  measure(CanvasRenderingContext2D.prototype, 'createRadialGradient', () => gradients++);
}
const s = createArena(map, gun, 224, true, true);
s.wave = 14;
s.player.hp = s.player.maxHp = 10000;
startWave(s);
const setup = performance.now();
world.setup(map, look);
const cost = performance.now() - setup;
const sticks = { onTouch: () => false, sticks: () => ({}) } as unknown as Parameters<
  typeof fx.draw
>[2];
let i = 0;
const start = 150,
  end = start + 200,
  cpu: number[] = [],
  scene: number[] = [],
  hud: number[] = [],
  elapsed: number[] = [],
  stats: number[][] = [];
let t0 = 0;
function run() {
  const a = i / 60;
  step(
    s,
    {
      mx: Math.cos(a * 0.8),
      my: Math.sin(a * 0.8),
      ax: Math.cos(a * 2),
      ay: Math.sin(a * 2),
      fire: true,
      assist: true,
      dash: i % 180 === 90,
      interact: false,
      reload: false,
      swap: false,
    },
    1 / 60,
  );
  for (const cue of s.cues) {
    fx.add(cue, s.time);
    stains.add(cue, s);
  }
  i++;
}
function frame(t: number) {
  const a = performance.now();
  run();
  const vis = pose(s, 0.008, false);
  v.follow(vis.player, innerWidth, innerHeight, !!map.overhead, map.id === 'field');
  const b = performance.now();
  calls = gradients = paints = 0;
  world.draw(v, vis, false);
  const c = performance.now();
  fx.draw(v, vis, sticks, look, false, stains, flat, true);
  const d = performance.now();
  if (i > start + 20) {
    cpu.push(d - a);
    scene.push(c - b);
    hud.push(d - c);
    elapsed.push(t - t0);
    stats.push([calls, paints, gradients]);
  }
  t0 = t;
  if (i < end) requestAnimationFrame(frame);
  else {
    const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length,
      summary = (a: number[]) => {
        a.sort((x, y) => x - y);
        return [avg(a), a[Math.floor(a.length * 0.5)], a[Math.floor(a.length * 0.95)]].map(
          (i) => +i.toFixed(2),
        );
      };
    const result = {
      map: map.id,
      flat,
      gun: gun.name,
      look,
      i,
      live: s.enemies.length,
      kills: s.kills,
      size: [base.width, base.height],
      msSetup: Math.round(cost),
      n: cpu.length,
      cpu: summary(cpu),
      scene: summary(scene),
      hud: summary(hud),
      elapsed: summary(elapsed),
      drawCalls: q.has('count')
        ? [0, 1, 2].map((k) => Math.round(avg(stats.map((row) => row[k]))))
        : undefined,
    };
    for (const undo of restore) undo();
    label.textContent = JSON.stringify(result);
    document.title = 'Finished';
  }
}
while (i < start) run();
requestAnimationFrame(frame);
