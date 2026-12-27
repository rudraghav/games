import { afterEach, expect, it, vi } from 'vitest';
import { arcadeActors } from '@/games/last-local/arcade-actors';
import { arcadeMaps, grass } from '@/games/last-local/maps';
import { overheadActors } from '@/games/last-local/overhead-actors';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

afterEach(() => vi.unstubAllGlobals());

// Keep atlas painting separate from final screen draws. Trace the actual
// canvas basis at each sprite instead of relying on how a pose is built.
type Basis = [number, number, number, number, number, number];
const unit: Basis = [1, 0, 0, 1, 0, 0];

function scene(overhead = true) {
  vi.stubGlobal(
    'Path2D',
    class {
      roundRect() {}
      ellipse() {}
    },
  );
  const gradient = () => ({ addColorStop() {} });
  const fills = vi.fn();
  const ink = new Proxy(
    { createLinearGradient: gradient, createRadialGradient: gradient, fill: fills },
    { get: (o, k) => Reflect.get(o, k) ?? (() => {}) },
  );
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ink }) });

  let basis: Basis = unit;
  const stack: Basis[] = [];
  type Sprite = { frame: string; angle: number; x: number; y: number };
  let sprites: Sprite[] = [];
  let wrists: { x: number; y: number }[] = [];
  function point(x: number, y: number) {
    const [a, b, c, d, tx, ty] = basis;
    return { x: a * x + c * y + tx, y: b * x + d * y + ty };
  }
  function apply(i: number, j: number, k: number, l: number, x: number, y: number) {
    const [a, b, c, d] = basis;
    const t = point(x, y);
    basis = [a * i + c * j, b * i + d * j, a * k + c * l, b * k + d * l, t.x, t.y];
  }
  const ctx = {
    save() {
      stack.push(basis);
    },
    restore() {
      basis = stack.pop()!;
    },
    translate(x: number, y: number) {
      apply(1, 0, 0, 1, x, y);
    },
    rotate(r: number) {
      apply(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0);
    },
    scale(x: number, y: number) {
      apply(x, 0, 0, y, 0, 0);
    },
    transform(...args: Basis) {
      apply(...args);
      wrists.push(point(10, 0));
    },
    fillRect() {},
    drawImage(
      _: unknown,
      sx: number,
      sy: number,
      edge: number,
      _h: number,
      x: number,
      y: number,
      w: number,
      h: number,
    ) {
      sprites.push({
        ...point(x + w / 2, y + h * (overhead ? 0.5 : 37 / 48)),
        frame: [sx, sy, edge].join(','),
        angle: Math.atan2(basis[1], basis[0]),
      });
    },
  } as unknown as CanvasRenderingContext2D;
  const map = overhead ? grass : arcadeMaps.find((m) => !m.overhead)!;
  const s = createArena(map, guns[0], 224, true, true);
  const view = new View();
  view.follow(s.player, 390, 844, overhead);
  const actors = overhead ? overheadActors() : arcadeActors();
  function draw(still = false) {
    sprites = [];
    wrists = [];
    actors.draw(ctx, view, s, still);
    expect(stack).toHaveLength(0);
    expect(basis).toEqual(unit);
    return { sprites, wrists };
  }
  return { s, draw, fills, dispose: actors.dispose };
}

it('keeps both wrists attached through a pump cycle, a reload and a side hit while the sight holds', () => {
  const { s, draw, dispose } = scene();
  const p = s.player;
  const shotgun = guns.find((g) => g.family === 'Shotgun')!;
  p.primary!.gun = shotgun;
  p.lastShotGun = shotgun.id;
  p.angle = 0.78;
  const aim = draw();
  p.hit = 0.21;
  p.impactAngle = p.angle - Math.PI / 2;
  const hit = draw();
  expect(hit.sprites.at(-1)).toEqual(aim.sprites.at(-1));
  expect(hit.sprites).not.toEqual(aim.sprites);
  p.lastShotAt = s.time - 0.21;
  const pump = draw();
  p.reload = shotgun.reload / 2;
  const reload = draw();
  expect(reload.wrists).not.toEqual(pump.wrists);
  for (const { wrists, sprites } of [aim, hit, pump, reload]) {
    expect(wrists).toHaveLength(2);
    for (const wrist of wrists)
      expect(sprites.some((slot) => Math.hypot(slot.x - wrist.x, slot.y - wrist.y) < 1e-6)).toBe(
        true,
      );
  }
  dispose();
});

it('folds the struck shoulder but holds a shield and a committed rush on their original axes', () => {
  const { s, draw, fills, dispose } = scene();
  spawn(s, 'walker', { x: s.player.x + 1, y: s.player.y });
  const mob = s.enemies[0];
  Object.assign(mob, { id: 8, angle: 0, hit: 0.11, impactAngle: Math.PI / 2 });
  const right = draw().sprites[2];
  mob.impactAngle = -Math.PI / 2;
  const left = draw().sprites[2];
  expect(right.angle).toBeGreaterThan(0);
  expect(left.angle).toBeLessThan(0);
  expect(right.frame).not.toBe(left.frame);
  fills.mockClear();
  mob.impactAngle = Math.PI / 2;
  expect(draw().sprites[2]).toEqual(right);
  expect(fills).not.toHaveBeenCalled();
  mob.strain = 'armored';
  mob.plate = 20;
  expect(draw().sprites[2].angle).toBe(0);
  mob.plate = 0;
  mob.strain = 'sprinter';
  mob.charge = 0.3;
  expect(draw().sprites[2].angle).toBe(0);
  dispose();
});

it.each([true, false])(
  'suppresses recoil, impact twists and scarf movement with still mode (overhead %s)',
  (overhead) => {
    const { s, draw, dispose } = scene(overhead);
    spawn(s, 'walker', { x: s.player.x + 1, y: s.player.y });
    const calm = draw(true);
    Object.assign(s.enemies[0], { hit: 0.11, impactAngle: 0 });
    Object.assign(s.player, {
      hit: 0.21,
      impactAngle: 0,
      lastShotAt: s.time,
      lastShotGun: guns[0].id,
    });
    const saved = structuredClone(s);
    expect(draw(true)).toEqual(calm);
    expect(draw().sprites[2]).not.toEqual(calm.sprites[2]);
    expect(s).toEqual(saved);
    dispose();
  },
);
