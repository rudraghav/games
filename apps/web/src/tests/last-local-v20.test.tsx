import { Matrix4, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { Rig } from '@/games/arcade-kit/actors-rig';
import { atmosphere } from '@/games/last-local/atmosphere';
import { combatFeedback, impactBearing, runningLow } from '@/games/last-local/combat-feedback';
import { controls } from '@/games/last-local/input';
import { grass } from '@/games/last-local/maps';
import { frameBudget } from '@/games/arcade-kit/frame-budget';
import { motionView } from '@/games/last-local/presentation';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { autoTarget } from '@/games/last-local/touch-controls';
import type { Input, Point } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';
import { View } from '@/games/last-local/world';

afterEach(() => vi.unstubAllGlobals());

it('transforms unrotated parts like Three even after rotated parts on a moving frame', () => {
  const rig = new Rig();
  const batch = rig.meshes.find((m) => m.name.endsWith('panels'))!;
  const result = new Matrix4();
  for (const angle of [0, 0.4, Math.PI, -1.5]) {
    const frame = new Matrix4()
      .makeRotationY(angle)
      .multiply(new Matrix4().makeRotationZ(0.74))
      .scale(new Vector3(0.81, 1.12, 1.9))
      .setPosition(8, -2, 9.6);
    rig.part('plate', 0x876318, frame, 0, 1, 3, 1, 2, 3, 0.8);
    rig.part('plate', 0xffcc84, frame, 1.1, -0.4, 0.07, 0.4, 0.6, 1.8);
    batch.getMatrixAt(batch.count - 1, result);
    const expected = frame
      .clone()
      .multiply(new Matrix4().makeScale(0.4, 0.6, 1.8).setPosition(1.1, -0.4, 0.07));
    expect(result.elements).toEqual(Array.from(Float32Array.from(expected.elements)));
  }
});

it('drops a detail level early only for sustained severe frame delays, then recovers slowly', () => {
  const budget = frameBudget();
  const block = (n: number, dt: number) =>
    Array.from({ length: n }, () => budget.sample(dt)).filter(Boolean);
  expect(block(15, 52)).toEqual([]);
  expect(block(1, 1700)).toEqual([]);
  expect(block(16, 52)).toEqual([-1]);
  expect(block(359, 16)).toEqual([]);
  expect(budget.sample(16)).toBe(1);
  budget.reset();
  expect(block(15, 53)).toEqual([]);
  budget.reset();
  expect(block(1, 53)).toEqual([]);
});

it('keeps fire steady at the thumb threshold without latching an extra shot', () => {
  vi.stubGlobal('window', new EventTarget());
  const pad = Object.assign(new EventTarget(), { clientWidth: 360, setPointerCapture: vi.fn() });
  const c = controls(pad as unknown as HTMLElement, vi.fn());
  const finger = (type: string, x: number) => {
    pad.dispatchEvent(
      Object.assign(new Event(type), {
        pointerType: 'touch',
        pointerId: 1,
        clientX: 240 + x,
        clientY: 50,
      }),
    );
    return c.sample({ x: 160, y: 150 }, 1);
  };
  finger('pointerdown', 0);
  expect(finger('pointermove', 12).fire).toBe(false);
  expect(finger('pointermove', 15)).toMatchObject({ fire: true, pressed: true });
  expect(finger('pointermove', 11)).toMatchObject({ fire: true, pressed: false });
  expect(finger('pointermove', 8).fire).toBe(false);
  expect(finger('pointermove', 11).fire).toBe(false);
  expect(finger('pointerup', 25).fire).toBe(false);
  c.destroy();
});

it('leads a crossing target only on clear, visible auto-fire paths', () => {
  const s = createArena(grass, guns[0], 224, true, false);
  const { x, y } = s.player;
  spawn(s, 'runner', { x: x + 5, y });
  const runner = s.enemies[0];
  runner.vy = 4;
  const camera = { width: 390, height: 840, project: (p: Point) => ({ x: p.x * 10, y: p.y * 10 }) };
  const target = autoTarget();
  function sample(manual = false) {
    const input: Input = {
      mx: 0,
      my: 0,
      ax: -1,
      ay: 0,
      swap: false,
      reload: false,
      interact: false,
      fire: manual,
    };
    target(s, input, camera, true);
    return input;
  }
  expect(sample().ay).toBeGreaterThan(0);
  expect(sample(true)).toMatchObject({ ax: -1, ay: 0 });
  camera.height = y * 10 + 0.1;
  expect(sample()).toMatchObject({ ax: 1, ay: 0 });
  camera.height = 840;
  s.nav.walls = [{ x: x + 5, y: y + 0.12, w: 0.4, h: 0.16 }];
  expect(sample()).toMatchObject({ ax: 1, ay: 0 });
  s.nav.walls = [];
  runner.frozen = 1;
  expect(sample()).toMatchObject({ ax: 1, ay: 0 });
  runner.frozen = 0;
  runner.x = x + 1;
  expect(sample()).toMatchObject({ ax: 1, ay: 0 });
});

it('keeps full magazines clear, including single-shot and short weapons', () => {
  for (const gun of guns) {
    const slot = { gun, ammo: gun.mag, reserve: gun.reserve, upgraded: false };
    expect(runningLow(slot)).toBe(false);
    expect(runningLow({ ...slot, ammo: 1 })).toBe(gun.mag > 1);
    expect(runningLow({ ...slot, ammo: 0 })).toBe(true);
  }
});

function canvas() {
  const pen = {
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    stroke: vi.fn(),
    drawImage: vi.fn(),
    strokeRect: vi.fn(),
    rotate: vi.fn(),
    fillRect: vi.fn(),
  };
  const c = new Proxy(pen, {
    get: (o, k) => Reflect.get(o, k) ?? (() => {}),
  }) as unknown as CanvasRenderingContext2D;
  return { pen, c };
}

it('caches the soft masks and batches rain without a flash in reduced motion', () => {
  const { pen, c } = canvas();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => c }) });
  const draw = atmosphere(c);
  for (let i = 0; i < 8; i++) draw(390, 844, i, 'jade', false, 0);
  expect(pen.createRadialGradient).toHaveBeenCalledTimes(2);
  expect(pen.drawImage).toHaveBeenCalledTimes(24);
  draw(844, 390, 10, 'rain', false, 0);
  expect(pen.createRadialGradient).toHaveBeenCalledTimes(3);
  expect(pen.stroke).toHaveBeenCalledOnce();
  draw(844, 390, 11, 'rain', true, 0.2);
  expect(pen.stroke).toHaveBeenCalledOnce();
  expect(pen.strokeRect).not.toHaveBeenCalled();
});

it('projects incoming damage once and drops stale bearings across restarts', () => {
  const { pen, c } = canvas();
  const s = createArena(grass, guns[0], 224, true, false);
  const v = new View();
  v.follow(s.player, 390, 844, true);
  const fx = combatFeedback(c);
  const f = { type: 'hurt' as const, x: 1, y: 2, to: { x: 0, y: 3 } };
  expect(impactBearing(f, 0.8)).toBeCloseTo(Math.atan2(0.8, -1));
  expect(impactBearing({ ...f, to: undefined }, 1)).toBeUndefined();
  fx.add(f, 0);
  const draw = () => fx.draw(s, v, v.project(s.player), true);
  draw();
  expect(pen.rotate).toHaveBeenCalledWith((3 * Math.PI) / 4);
  s.time = 0.6;
  draw();
  fx.add(f, 0.6);
  fx.clear();
  draw();
  expect(pen.rotate).toHaveBeenCalledOnce();
});

it('reuses a projection without retaining boss, champion or damage state on the next occupant', () => {
  const s = createArena(grass, guns[0], 224, true, false);
  spawn(s, 'boss', { x: 2, y: 6 });
  spawn(s, 'walker', { x: 13, y: 18 });
  const boss = s.enemies[0];
  Object.assign(boss, {
    pattern: 'rush',
    turn: 3,
    enraged: true,
    mark: { x: 1, y: 2 },
    champion: true,
    secondSalvo: true,
    plate: 100,
    elite: 'guard',
    ralliedUntil: 12,
    impactAngle: 1,
  });
  const pose = motionView();
  const first = pose(s, 1 / 120, false).enemies[0];
  expect(first).toEqual(boss);
  s.enemies.shift();
  const next = pose(s, 1 / 120, false).enemies[0];
  expect(next).toBe(first);
  expect(next).toEqual(s.enemies[0]);
  expect(next).not.toBe(s.enemies[0]);
});
