import { afterEach, describe, expect, it, vi } from 'vitest';
import { grass, maps } from '@/games/last-local/maps';
import { createArena, createState } from '@/games/last-local/simulation';
import { spawn } from '@/games/last-local/sim-horde';
import { projectRun, readRun, watchRun } from '@/games/last-local/spectator';
import { guns } from '@/games/last-local/weapons';

const run = () => createState(grass, guns[0], 2718, true);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Open Field public projection', () => {
  it('keeps the fullest Swarm snapshot inside 800 bytes and round trips boundary coordinates', () => {
    const s = run();
    s.wave = 100000;
    s.kills = 100000000;
    Object.assign(s.player, { x: 40, y: 30, angle: -Math.PI / 4, lastShotAt: s.time });
    for (let i = 0; i < 160; i++) {
      spawn(s, 'runner', { x: i % 40, y: i % 30 });
      s.pickups.push({ x: 15, y: 20, id: i, ttl: 6, kind: 'gun', gun: guns[0] });
      s.shots.push({
        x: 2,
        y: 3,
        hostile: false,
        color: '#ffff00',
        vx: 10,
        vy: 2,
        effect: 'plain',
        extra: 'plain',
        damage: 12,
        range: 6,
        hitId: -1,
        bounce: false,
        delay: 0,
      });
    }
    // The 4:3 projection now follows solo movement. One walker at the
    // far corner proves both 10-bit axes still reach 1023 on the wire.
    Object.assign(s.enemies[0], { x: 80, y: 60, kind: 'walker', strain: undefined });
    const frame = projectRun(s);
    expect(frame.pack.slice(0, 4)).toBe('D___');
    expect(frame).toMatchObject({
      x: 512,
      y: 512,
      aim: 224,
      firing: true,
      wave: 9999,
      kills: 9999999,
    });
    expect(frame.pack.length).toBe(125 * 4);
    expect(frame.loot.length).toBe(14 * 4);
    expect(frame.shots.length).toBe(18 * 4);
    const json = JSON.stringify(frame);
    expect(new TextEncoder().encode(json).length).toBeLessThanOrEqual(800);
    expect(readRun(JSON.parse(json))).toEqual(frame);
  });

  it('does not publish equipment, identities, queued shots, random state or other game modes', () => {
    const s = run();
    const before = projectRun(s);
    for (const e of s.enemies) e.id += 10000;
    s.player.id = 518;
    s.seed = 1436;
    s.toSpawn = 230;
    s.player.primary!.gun = guns[5];
    s.shots.push({
      x: 10,
      y: 16,
      vx: 55,
      vy: -20,
      hostile: false,
      effect: 'burn',
      extra: 'plain',
      damage: 1,
      range: 16,
      delay: 0.02,
      bounce: false,
      hitId: 1,
      color: '#ff9966',
    });
    s.cues.push({ type: 'message', x: 0, y: 0, text: 'must remain local' });
    expect(projectRun(s)).toEqual(before);
    expect(Object.keys(before).sort()).toEqual(
      ['wave', 'kills', 'over', 'hp', 'aim', 'x', 'y', 'pack', 'shots', 'firing', 'loot'].sort(),
    );
    for (const hidden of [
      createState(maps[0], guns[0], 21, true),
      createState(grass, guns[0], 21, true, true),
      createState(grass, guns[0], 21, false, false),
      createArena(grass, guns[0], 21, true, false, [guns[5]]),
    ]) {
      expect(projectRun(hidden)).toMatchObject({
        over: true,
        kills: 0,
        hp: 0,
        shots: '',
        pack: '',
        loot: '',
      });
    }
  });

  it('keeps walkers, fast runners, heavies and all three strains visually distinct', () => {
    const s = createArena(grass, guns[0], 13, true, false);
    for (const kind of ['walker', 'runner', 'brute', 'walker', 'walker', 'walker'] as const)
      spawn(s, kind, { x: 7, y: 14 });
    s.enemies[3].strain = 'crawler';
    s.enemies[4].strain = 'sprinter';
    s.enemies[5].strain = 'armored';
    s.enemies[5].plate = 13;
    s.pickups.length = 0;
    s.pickups.push(
      { kind: 'gun', x: 7, y: 14, id: 1, ttl: 2 },
      { kind: 'ammo', x: 7, y: 14, id: 2, ttl: 3 },
    );
    const frame = projectRun(s);
    expect(new Set(frame.pack.match(/.{4}/g)).size).toBe(6);
    expect(new Set(frame.loot.match(/.{4}/g)).size).toBe(2);
    expect(readRun(frame)).toEqual(frame);
  });

  it('rejects malformed or unbounded snapshots before allocating any draw state', () => {
    const frame = projectRun(run());
    for (const patch of [
      { pack: '!abc' },
      { pack: 'YAAA' },
      { loot: 'IAAA' },
      { shots: 'AAA' },
      { shots: 'AAAA\n' },
      { shots: 'A'.repeat(76) },
      { pack: 'A'.repeat(504) },
      { loot: 'A'.repeat(60) },
      { x: 1024 },
      { y: 3.2 },
      { aim: -1 },
      { wave: 0 },
      { kills: 1e7 },
      { hp: Infinity },
      { hp: 101 },
      { over: 1 },
      { firing: 'true' },
      { over: true, firing: true },
      { owner: 'not public' },
      { seed: 1 },
      { loot: [] },
    ])
      expect(readRun({ ...frame, ...patch })).toBeNull();
    for (const value of [null, {}, [], true, '{"wave":1}', NaN, undefined, Object.create(frame)])
      expect(readRun(value)).toBeNull();
  });
});

describe('Lounge tactical display', () => {
  function display(reduced = false) {
    let time = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => time);
    const setTime = (ms: number) => {
      time = ms;
    };
    const actions = new Map<number, FrameRequestCallback>();
    let n = 0;
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      actions.set(++n, fn);
      return n;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => actions.delete(id));
    const remove = vi.fn();
    vi.stubGlobal('window', {
      devicePixelRatio: 3,
      matchMedia: () => ({ matches: reduced }),
      addEventListener: vi.fn(),
      removeEventListener: remove,
    });
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect = disconnect;
      },
    );
    const trace = vi.fn(),
      clear = vi.fn();
    const pen = new Proxy({ translate: trace, clearRect: clear } as Record<string, unknown>, {
      get: (target, key: string) => target[key] ?? (() => undefined),
    });
    const canvas = {
      clientWidth: 360,
      clientHeight: 270,
      width: 0,
      height: 0,
      getContext: () => pen,
    } as unknown as HTMLCanvasElement;
    const watch = watchRun(canvas);
    return { watch, trace, clear, canvas, actions, setTime, remove, disconnect };
  }

  it('smoothly follows fresh positions, handles terminal frames, stops drawing and cleans up', () => {
    const { watch, trace, canvas, actions, setTime, remove, disconnect, clear } = display();
    const frame = projectRun(run());
    watch.push({ ...frame, x: 20 });
    expect([canvas.width, canvas.height]).toEqual([900, 675]);
    const start = trace.mock.calls.at(-1)![0];
    setTime(333);
    watch.push({ ...frame, x: 80 });
    expect(actions.size).toBe(1);
    expect(trace.mock.calls.at(-1)![0]).toBeCloseTo(start);
    setTime(430);
    const [id, draw] = Array.from(actions)[0];
    actions.delete(id);
    draw(430);
    expect(trace.mock.calls.at(-1)![0]).toBeGreaterThan(start);
    expect(trace.mock.calls.at(-1)![0]).toBeLessThan((80 * 400) / 1023);
    setTime(560);
    watch.push({ ...frame, over: true, hp: 0, x: 80 });
    expect(actions.size).toBe(0);
    expect(trace.mock.calls.at(-1)![0]).toBeCloseTo((80 * 400) / 1023);
    watch.dispose();
    watch.dispose();
    expect(clear).toHaveBeenCalledOnce();
    expect(remove).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
    watch.push(frame);
    expect(actions.size).toBe(0);
  });

  it('draws a current still frame without scheduling motion for reduced motion users', () => {
    const { watch, setTime, actions, trace } = display(true);
    const frame = projectRun(run());
    watch.push(frame);
    setTime(330);
    watch.push({ ...frame, y: 200 });
    expect(trace.mock.calls.at(-1)![1]).toBeCloseTo((200 * 300) / 1023);
    expect(actions.size).toBe(0);
    watch.dispose();
  });
});
