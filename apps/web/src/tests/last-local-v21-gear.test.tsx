import { afterEach, expect, it, vi } from 'vitest';
import { controls } from '@/games/last-local/input';
import { pressBuffer } from '@/games/last-local/input-buffer';
import { configureGear, drawPrimary, nextPrimary } from '@/games/last-local/inventory';
import { carriedGuns, navigatePack, runMenu } from '@/games/last-local/run-menu';
import { grass, maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { action, drop, interact, updateMarket } from '@/games/last-local/sim-market';
import { held, loadGun, type SimState } from '@/games/last-local/sim-model';
import { createArena, step } from '@/games/last-local/simulation';
import { resolveChoice } from '@/games/last-local/tour';
import {
  autoTarget,
  pickupHelp,
  touchOptions,
  touchPanel,
} from '@/games/last-local/touch-controls';
import type { Input, Point } from '@/games/last-local/types';
import { guns } from '@/games/last-local/weapons';

const idle: Input = {
  mx: 0,
  my: 0,
  ax: 1,
  ay: 0,
  fire: false,
  swap: false,
  interact: false,
  reload: false,
};
const dt = 1 / 60;
function arena(map = grass) {
  const s = createArena(map, guns[0], 123, true, false);
  s.pickups = [];
  s.toSpawn = s.remaining = 4;
  s.untilSpawn = 60;
  configureGear(s.player, {});
  return s;
}
function gunDrop(s: SimState, index: number, spot: Point = s.player) {
  drop(s, spot, 'gun');
  s.pickups.at(-1)!.gun = guns[index];
}

it('packs each fresh gun once without interrupting the trigger, replacing a forged weapon or dropping it back', () => {
  const s = arena(maps[0]),
    p = s.player,
    first = held(s);
  Object.assign(first, { ammo: 7, reserve: 8, upgraded: true, primed: true });
  p.reload = 0.5;
  for (const index of [21, 35, 74]) gunDrop(s, index);
  expect(action(s)).toBeUndefined();
  updateMarket(s, dt);
  expect(s.pickups).toHaveLength(0);
  expect(s.gunBag).toEqual({});
  expect(p.stowed?.map((g) => g.gun)).toEqual([guns[21], guns[35], guns[74]]);
  expect(held(s)).toBe(first);
  expect(p.reload).toBe(0.5);
  for (let i = 0; i < 90; i++) updateMarket(s, dt);
  expect(s.cues.filter((c) => c.type === 'pickup')).toHaveLength(3);
  expect(p.stowed).toHaveLength(3);
  expect(nextPrimary(p)?.gun).toBe(guns[21]);
  step(s, { ...idle, cycle: 1 }, 0.1);
  expect(held(s).gun).toBe(guns[21]);
  expect(p.reload).toBe(0);
  step(s, { ...idle, cycle: -1 }, dt);
  expect(held(s)).toBe(first);
  expect(first).toMatchObject({ ammo: 7, reserve: 8, upgraded: true, primed: true });
  for (const index of [21, 35, 74, 0, 21]) {
    step(s, { ...idle, cycle: 1 }, dt);
    expect(held(s).gun).toBe(guns[index]);
  }
  step(s, { ...idle, swap: true }, dt);
  expect(held(s)).toBe(p.backup);
  step(s, { ...idle, cycle: -1 }, dt);
  expect(held(s)).toBe(first);
  expect(p.sidearm).toBe(false);
});

it('skips empty guns and brings them back into rotation when reserves are found', () => {
  const s = arena(),
    p = s.player;
  const dry = Object.assign(loadGun(guns[35]), { ammo: 0, reserve: 0 });
  p.stowed = [dry, loadGun(guns[41])];
  expect(nextPrimary(p)?.gun).toBe(guns[41]);
  step(s, { ...idle, cycle: 1 }, dt);
  expect(held(s).gun).toBe(guns[41]);
  expect(nextPrimary(p, -1)?.gun).toBe(guns[0]);
  drop(s, p, 'ammo');
  step(s, idle, dt);
  expect(nextPrimary(p, -1)).toBe(dry);
  expect(dry.reserve).toBe(Math.ceil(dry.gun.reserve / 2));
  step(s, { ...idle, cycle: -1 }, dt);
  expect(held(s)).toBe(dry);
  expect(p.reload).toBeGreaterThan(0);
});

it('keeps one copy of all 80 primaries, even in repeated passes over duplicates', () => {
  const s = arena(),
    p = s.player;
  for (let i = 1; i < guns.length; i++) gunDrop(s, i);
  updateMarket(s, dt);
  for (let i = 0; i < guns.length; i++) gunDrop(s, i);
  updateMarket(s, dt);
  expect(p.stowed).toHaveLength(guns.length - 1);
  expect(s.pickups).toHaveLength(guns.length);
  const target = p.stowed![30];
  target.reserve = 0;
  target.upgraded = true;
  updateMarket(s, dt);
  expect(target).toMatchObject({ upgraded: true, reserve: target.gun.reserve });
  expect(s.pickups).toHaveLength(guns.length - 1);
  const seen = new Set<string>();
  for (let i = 0; i < guns.length; i++) {
    step(s, { ...idle, cycle: 1 }, dt);
    seen.add(held(s).gun.id);
  }
  expect(seen.size).toBe(guns.length);
  expect(p.stowed).toHaveLength(guns.length - 1);
});

it('offers a direct choice on pause without losing upgrades, rounds, reloads or cooldown', () => {
  const s = arena(),
    p = s.player,
    first = held(s);
  expect(runMenu(s, '')).not.toContain('data-action="pack"');
  const dry = Object.assign(loadGun(guns[17]), { ammo: 0, reserve: 0 });
  const middle = loadGun(guns[9]);
  const last = Object.assign(loadGun(guns[56]), {
    ammo: 1,
    reserve: 4,
    upgraded: true,
    primed: true,
  });
  p.stowed = [dry, middle, last];
  first.ammo = 0;
  p.cooldown = 0.31;
  p.reload = 0.44;
  const html = carriedGuns(s);
  expect(runMenu(s, '')).toContain('data-action="pack"');
  expect(html.match(/data-packed=/g)).toHaveLength(4);
  expect(html.match(/tabindex="0"/g)).toHaveLength(1);
  expect(html).toContain('disabled');
  expect(html).toContain('Empty');
  expect(html).toContain('In hand');
  expect(html).toContain('Forged');
  expect(html).toContain(last.gun.evo);
  expect(drawPrimary(s, 'missing')).toBe(false);
  expect(drawPrimary(s, dry.gun.id)).toBe(false);
  expect(drawPrimary(s, first.gun.id)).toBe(false);
  expect(p.reload).toBe(0.44);
  expect(drawPrimary(s, last.gun.id)).toBe(true);
  expect(p.reload).toBe(0);
  expect(p.cooldown).toBe(0.31);
  expect(held(s)).toBe(last);
  expect(first.ammo).toBe(0);
  expect(last).toMatchObject({ ammo: 1, reserve: 4, primed: true, upgraded: true });
  expect(nextPrimary(p)).toBe(first);
  expect(nextPrimary(p, -1)).toBe(middle);
  step(s, { ...idle, fire: true }, dt);
  expect(last.ammo).toBe(1);
  p.cooldown = 0;
  expect(drawPrimary(s, first.gun.id)).toBe(true);
  expect(p.cooldown).toBeCloseTo(0.1);
  step(s, { ...idle, fire: true }, dt);
  expect(first.ammo).toBe(0);
  expect(p.reload).toBeGreaterThan(0.3);
  s.forging = last;
  expect(carriedGuns(s)).toBe('');
  expect(drawPrimary(s, middle.gun.id)).toBe(false);
  s.forging = null;
  s.team = [{ ...s.player }];
  expect(carriedGuns(s)).toBe('');
  expect(drawPrimary(s, middle.gun.id)).toBe(false);
});

it('keeps the packed grid keyboard accessible with one tab stop and skips empty slots', () => {
  const list = { querySelectorAll: () => cards };
  const cards: HTMLButtonElement[] = Array.from(
    { length: 5 },
    (_, i) =>
      ({
        dataset: { packed: String(i) },
        tabIndex: i === 0 ? 0 : -1,
        disabled: i === 1,
        focus: vi.fn(),
        parentElement: list,
      }) as unknown as HTMLButtonElement,
  );
  vi.stubGlobal('getComputedStyle', () => ({ gridTemplateColumns: '180px 180px 180px' }));
  expect(navigatePack('ArrowRight', cards[0])).toBe(true);
  expect(cards[2].focus).toHaveBeenCalledOnce();
  expect(cards[0].tabIndex).toBe(-1);
  expect(cards[2].tabIndex).toBe(0);
  navigatePack('End', cards[2]);
  expect(cards[4].focus).toHaveBeenCalledOnce();
  navigatePack('ArrowUp', cards[4]);
  expect(cards[0].focus).toHaveBeenCalledOnce();
  expect(navigatePack('Space', cards[0])).toBe(false);
});

it('respects manual collection and cycles through previously stored guns after toggling', () => {
  const s = arena(),
    p = s.player,
    first = held(s);
  configureGear(p, { autoGuns: false, autoAmmo: false });
  gunDrop(s, 10);
  updateMarket(s, dt);
  expect(action(s)).toMatchObject({ kind: 'gun' });
  interact(s);
  expect(p.stowed).toEqual([first]);
  expect(held(s).gun).toBe(guns[10]);
  const shotgun = held(s);
  shotgun.reserve = 0;
  drop(s, p, 'ammo');
  updateMarket(s, dt);
  expect(shotgun.reserve).toBe(0);
  expect(action(s)).toMatchObject({ kind: 'ammo', price: 0 });
  step(s, { ...idle, interact: true }, dt);
  expect(shotgun.reserve).toBeGreaterThan(0);
  expect(s.pickups).toHaveLength(0);
  gunDrop(s, 10);
  expect(action(s)?.kind).toBe('ammo');
  interact(s);
  expect(shotgun.reserve).toBe(shotgun.gun.reserve);
  configureGear(p, { autoGuns: true, autoAmmo: false });
  gunDrop(s, 40);
  first.reserve = 0;
  drop(s, p, 'ammo');
  updateMarket(s, dt);
  expect(p.stowed?.map((g) => g.gun)).toEqual([first.gun, guns[40]]);
  expect(first.reserve).toBe(0);
  expect(s.pickups.map((o) => o.kind)).toEqual(['ammo']);
  configureGear(p, { autoGuns: false, autoAmmo: true });
  gunDrop(s, 41);
  updateMarket(s, dt);
  expect(first.reserve).toBeGreaterThan(0);
  expect(s.pickups.map((o) => o.kind)).toEqual(['gun']);
});

it('respects walls, expired loot, negative coordinates and long distances from the original spawn', () => {
  const s = arena(),
    p = s.player;
  Object.assign(p, { x: -1245, y: 5669 });
  held(s).reserve = 0;
  const at = { x: p.x + 1, y: p.y };
  gunDrop(s, 72, at);
  drop(s, at, 'ammo');
  s.nav.walls = [{ x: p.x + 0.45, y: p.y, w: 0.15, h: 2 }];
  configureGear(p, { autoGuns: false, autoAmmo: false });
  expect(action(s)).toBeUndefined();
  configureGear(p, {});
  updateMarket(s, dt);
  expect(s.pickups).toHaveLength(2);
  s.nav.walls = [];
  gunDrop(s, 73, at);
  s.pickups.at(-1)!.ttl = dt;
  updateMarket(s, dt);
  expect(s.pickups).toHaveLength(0);
  expect(p.stowed?.map((g) => g.gun)).toEqual([guns[72]]);
  expect(held(s).reserve).toBeGreaterThan(0);
});

it('preserves the forge defence and keeps packed guns across a tour', () => {
  const s = arena(maps[0]),
    p = s.player;
  const packed = Object.assign(loadGun(guns[7]), { upgraded: true, reserve: 12 });
  p.stowed = [packed];
  Object.assign(p, s.map.press, { scrap: 200 });
  expect(action(s)?.kind).toBe('press');
  interact(s);
  expect(nextPrimary(p)).toBeUndefined();
  step(s, { ...idle, cycle: 1 }, dt);
  expect(held(s)).toBe(p.backup);
  updateMarket(s, 6);
  expect(held(s).upgraded).toBe(true);
  s.wave = 5;
  s.intermission = 4;
  s.enemies = [];
  s.remaining = s.toSpawn = 0;
  s.tour = { origin: s.map.id, stage: 1, elapsed: 0 };
  expect(resolveChoice(s, 'continue')).toBe(true);
  expect(held(s).upgraded).toBe(true);
  expect(nextPrimary(s.player)).toBe(packed);
  expect(packed.reserve).toBe(12);
});

it('keeps intentional gun trades in team play and blocks queued shots across cycle', () => {
  const duo = createArena(grass, guns[0], 404, true, false, [guns[8]]);
  duo.pickups = [];
  gunDrop(duo, 9);
  const prior = held(duo);
  updateMarket(duo, dt);
  expect(action(duo)?.kind).toBe('gun');
  interact(duo);
  expect(duo.gunBag[duo.pickups[0].id]).toBe(prior);
  const s = arena();
  s.player.stowed = [loadGun(guns[1])];
  const b = pressBuffer();
  s.player.cooldown = 0.05;
  b.sample({ ...idle, fire: true, pressed: true }, s.player, dt);
  b.sample({ ...idle, cycle: 1 }, s.player, dt);
  s.player.cooldown = 0;
  expect(b.sample({ ...idle }, s.player, dt).fire).toBe(false);
});

afterEach(() => vi.unstubAllGlobals());
function inputPad(autoFire = false) {
  const surface = Object.assign(new EventTarget(), {
    hidden: false,
    inert: false,
    clientWidth: 400,
    setPointerCapture: vi.fn(),
  });
  vi.stubGlobal('window', new EventTarget());
  const options = touchOptions({ autoFire });
  const onFireChange = vi.fn();
  const c = controls(surface as unknown as HTMLElement, vi.fn(), options, onFireChange);
  const key = (code: string, type = 'keydown', more: Record<string, boolean> = {}) =>
    window.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, ...more }));
  const mouse = (x: number, y: number, kind = 'pointermove') =>
    surface.dispatchEvent(
      Object.assign(new Event(kind), {
        pointerType: 'mouse',
        pointerId: 1,
        clientX: x,
        clientY: y,
        button: kind === 'pointermove' ? -1 : 0,
      }),
    );
  const sample = () => c.sample({ x: 100, y: 100 }, 1);
  return { surface, c, options, onFireChange, key, mouse, sample };
}

it('aims with eight directions independently of WASD, keeps the last heading and returns to the mouse', () => {
  const { c, key, mouse, sample } = inputPad();
  key('KeyD');
  key('ArrowLeft');
  key('Space');
  expect(sample()).toMatchObject({ mx: 1, my: 0, ax: -1, ay: 0, fire: true });
  key('ArrowUp');
  const diag = sample();
  expect(diag.mx).toBe(1);
  expect(diag.ax).toBeCloseTo(-Math.SQRT1_2);
  expect(diag.ay).toBeCloseTo(-Math.SQRT1_2);
  key('ArrowUp', 'keyup');
  key('ArrowLeft', 'keyup');
  key('Space', 'keyup');
  expect(sample()).toMatchObject({ ax: diag.ax, ay: diag.ay, fire: false });
  mouse(100, 200);
  expect(sample()).toMatchObject({ ax: 0, ay: 1, fire: false });
  key('ArrowRight');
  key('ArrowRight', 'keyup');
  expect(sample()).toMatchObject({ ax: 1, ay: 0, fire: false });
  mouse(100, 0, 'pointerdown');
  expect(sample()).toMatchObject({ ax: 0, ay: -1, fire: true });
  c.destroy();
});

it('toggles auto fire once with G, respects click and keyboard overrides and uses the normal targeting path', () => {
  const { c, surface, key, mouse, options, onFireChange, sample } = inputPad();
  const s = arena(),
    p = s.player;
  const target = autoTarget();
  const tick = () => {
    const input = sample();
    target(
      s,
      input,
      { width: 400, height: 300, project: () => ({ x: 190, y: 100 }) },
      c.autoFire(),
    );
    return input;
  };
  spawn(s, 'walker', { x: p.x - 3, y: p.y });
  expect(tick().fire).toBe(false);
  key('KeyG');
  key('KeyG', 'keydown', { repeat: true });
  expect(options.autoFire).toBe(true);
  expect(onFireChange).toHaveBeenCalledTimes(1);
  expect(tick()).toMatchObject({ fire: true, ax: -1, ay: 0 });
  key('ArrowDown');
  expect(tick()).toMatchObject({ fire: true, ax: 0, ay: 1 });
  mouse(230, 100, 'pointerdown');
  expect(tick()).toMatchObject({ fire: true, ax: 1, ay: 0 });
  mouse(230, 100, 'pointerup');
  expect(tick()).toMatchObject({ fire: true, ax: -1, ay: 0 });
  key('ArrowDown', 'keyup');
  key('KeyG');
  expect(onFireChange).toHaveBeenLastCalledWith(false);
  surface.inert = true;
  key('KeyG');
  surface.inert = false;
  key('KeyG', 'keydown', { metaKey: true });
  expect(options.autoFire).toBe(false);
  expect(tick().fire).toBe(false);
  c.destroy();
});

it('arms auto fire only with the movement thumb on touch and hands aim to the right stick', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const { c, surface, mouse, key, sample } = inputPad(true);
  const s = arena();
  spawn(s, 'walker', { x: s.player.x, y: s.player.y - 2 });
  const target = autoTarget();
  const tick = () => {
    const input = sample();
    target(s, input, { width: 400, height: 200, project: () => ({ x: 200, y: 50 }) }, c.autoFire());
    return input;
  };
  const finger = (type: string, id: number, x: number) =>
    surface.dispatchEvent(
      Object.assign(new Event(type), {
        pointerType: 'touch',
        pointerId: id,
        clientX: x,
        clientY: 110,
      }),
    );
  expect(tick().fire).toBe(false);
  finger('pointerdown', 1, 60);
  finger('pointermove', 1, 100);
  expect(tick()).toMatchObject({ mx: 1, ay: -1, fire: true });
  mouse(90, 130);
  expect(tick()).toMatchObject({ mx: 1, ay: -1, fire: true });
  finger('pointerdown', 2, 320);
  expect(tick().fire).toBe(false);
  finger('pointermove', 2, 370);
  expect(tick()).toMatchObject({ mx: 1, ax: 1, fire: true });
  finger('pointerup', 2, 370);
  expect(tick()).toMatchObject({ mx: 1, ay: -1, fire: true });
  finger('pointerup', 1, 100);
  expect(tick().fire).toBe(false);
  key('ArrowLeft');
  expect(tick()).toMatchObject({ ax: -1, fire: true });
  finger('pointerdown', 1, 60);
  finger('pointerup', 1, 60);
  expect(tick().fire).toBe(false);
  c.destroy();
});

it('keeps G as a play shortcut and preserves its choice through reset and saved preferences', () => {
  const { c, key, surface, options, onFireChange } = inputPad();
  surface.hidden = true;
  key('KeyG');
  expect(options.autoFire).toBe(false);
  surface.hidden = false;
  key('KeyG');
  c.reset();
  expect(c.autoFire()).toBe(true);
  expect(touchOptions(JSON.parse(JSON.stringify(options))).autoFire).toBe(true);
  expect(onFireChange).toHaveBeenCalledExactlyOnceWith(true);
  c.destroy();
});

it('cycles once per key, wheel or touch gesture, ignoring zoom and trackpad inertia', () => {
  const { c, surface, key, sample } = inputPad();
  key('KeyZ');
  expect(sample().cycle).toBe(-1);
  expect(sample().cycle).toBeUndefined();
  key('KeyX');
  expect(sample().cycle).toBe(1);
  c.action('cycle');
  expect(sample().cycle).toBe(1);
  const wheel = (dy: number, at: number, ctrlKey = false) => {
    const e = Object.assign(new Event('wheel', { cancelable: true }), {
      deltaY: dy,
      deltaX: 0,
      deltaMode: 0,
      ctrlKey,
    });
    Object.defineProperty(e, 'timeStamp', { value: at });
    surface.dispatchEvent(e);
    return sample().cycle;
  };
  expect(wheel(-90, 100)).toBe(-1);
  expect(wheel(-12, 116)).toBeUndefined();
  expect(wheel(90, 350)).toBe(1);
  expect(wheel(90, 510, true)).toBeUndefined();
  key('KeyX');
  c.reset();
  expect(sample().cycle).toBeUndefined();
  c.destroy();
});

it('loads safe pickup defaults and exposes independent controls', () => {
  const saved = touchOptions({ autoAmmo: false, autoGuns: false });
  expect(saved).toMatchObject({ autoAmmo: false, autoGuns: false });
  const loaded = touchOptions(JSON.parse('{"autoAmmo":"no","autoGuns":0}'));
  const s = arena();
  configureGear(s.player, loaded);
  expect(s.player).toMatchObject({ autoGuns: true, autoAmmo: true });
  const markup = touchPanel('', loaded, true, false);
  expect(markup).toContain('Automatic fire');
  expect(markup).toContain('data-opt="autoGuns" checked');
  expect(markup).toContain('data-opt="autoAmmo" checked');
  const team = touchPanel('', loaded, true, false, true);
  expect(team).toContain('trade guns');
  expect(team).not.toContain('data-opt="autoGuns"');
  expect(team).not.toContain('data-opt="autoAmmo"');
  expect(pickupHelp(loaded, false)).toBe('Walk over guns and ammo');
  expect(pickupHelp(saved, true)).toBe('Tap Take near guns or ammo');
  expect(pickupHelp({ ...saved, autoGuns: true }, false)).toBe('Walk over guns. Press E for ammo');
  expect(pickupHelp({ ...saved, autoAmmo: true }, true)).toBe('Tap Take for guns. Walk over ammo');
});
