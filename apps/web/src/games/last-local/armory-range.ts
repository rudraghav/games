import { soundBank } from './audio';
import { collapseDamage, gravityWindow } from './blast';
import { cold, heavyRound } from './ice';
import { loadGun, held, type SimState } from './sim-model';
import { drawPrimary } from './inventory';
import { guns } from './weapons';
import { gunArt } from './weapon-art';
import { combatVfx } from './combat-vfx';
import { shoot, advanceShots } from './sim-ballistics';
import { spawn } from './sim-horde';
import { createArena } from './simulation';
import type { Arena, Gun } from './types';
import { View } from './world';

export type RangeOptions = { map: Arena; arcade: boolean; audio: boolean; still: boolean };

// Two real volleys. Supernova can follow its own pull without swapping.
export function drillPair(gun: Gun, forged: boolean) {
  if (cold(gun, forged)) return [gun, guns.find((g) => g.id === 'bullet-train')!] as const;
  if (heavyRound(gun.family)) return [guns.find((g) => g.id === 'glacier')!, gun] as const;
  if (gun.effect === 'vortex')
    return [
      gun,
      forged && gun.evoEffect === 'splash' ? gun : guns.find((g) => g.id === 'firecracker')!,
    ] as const;
  if (gun.effect === 'splash') return [guns.find((g) => g.id === 'little-planet')!, gun] as const;
}

export function drillHint(first: Gun) {
  return first.effect === 'vortex'
    ? 'Pull, then blast in ' + gravityWindow + 's'
    : 'Chill, then shatter';
}

function drillStatus(s: SimState, pair: ReturnType<typeof drillPair>) {
  if (pair?.[0].effect === 'vortex') {
    if (s.run.collapses) return 'Collapse · +' + s.run.collapses * collapseDamage + ' damage';
    if (!s.enemies.some((e) => (e.gravityUntil ?? 0) > s.time)) return 'Pull the group';
    return pair[0] === pair[1] ? 'Pulled · fire again' : 'Pulled · switch guns';
  }
  if (!s.run.shatters)
    return s.enemies[0].frozen > 0 ? 'Chilled · switch guns' : 'Chill the target';
  return s.run.shatters === 1 ? 'Shattered · +32 damage' : s.run.shatters + ' shattered · +32 each';
}

// An isolated lane. Targets respond to pulls without chasing the shooter.
export function rangeSession(map: Arena, gun: Gun, swarm: boolean, forged: boolean, drill = false) {
  const pair = drill ? drillPair(gun, forged) : undefined;
  const s = createArena(
    { ...map, blocks: [], spawn: { x: 4, y: 15 }, gate: { x: 39, y: 1, w: 1, h: 1 } },
    pair?.[0] ?? gun,
    224,
    swarm,
    false,
  );
  s.player.primary!.upgraded = forged && held(s).gun === gun;
  s.player.primary!.primed = !pair && forged && map.id !== 'field';
  if (pair && pair[0] !== pair[1])
    s.player.stowed = [{ ...loadGun(pair[1]), upgraded: forged && pair[1] === gun }];
  s.wave = 1;
  s.pickups.length = 0;
  // Let both orbs of Cryo Pop cross the front disc instead of straddling it.
  // Keep the fourth target in line so a piercing pair can earn two breaks.
  const distance = Math.min(gun.range * 0.66, pair ? 3.25 : 9);
  for (const [dx, dy] of [
    [0, 0],
    [pair ? 0.82 : 1.7, -1.5],
    [pair ? 0.82 : 1.7, 1.5],
    [3.1, 0],
  ]) {
    spawn(s, 'walker', { x: 4 + distance + dx, y: 15 + dy });
    const target = s.enemies.at(-1)!;
    target.hp = target.maxHp = 2000;
    target.radius = 0.6;
  }
  const input = {
    mx: 0,
    my: 0,
    ax: 1,
    ay: 0,
    swap: false,
    interact: false,
    reload: false,
    fire: true,
  };
  const dt = 1 / 60;
  function tick() {
    s.cues.length = 0;
    s.time += dt;
    for (const e of s.enemies) {
      e.hit = Math.max(0, e.hit - dt);
      e.frozen = Math.max(0, e.frozen - dt);
      if (pair?.[0].effect === 'vortex') {
        e.x += dt * e.impulseX;
        e.y += dt * e.impulseY;
        e.impulseX *= Math.exp(-9 * dt);
        e.impulseY *= Math.exp(-9 * dt);
      }
    }
    if (pair && pair[0] !== pair[1] && s.time >= 0.66 && held(s).gun === pair[0])
      drawPrimary(s, pair[1].id);
    input.fire = pair
      ? s.run.volleys === 0 || (s.time >= 0.96 && s.run.volleys === 1)
      : s.time < 1.15;
    shoot(s, input, dt, false);
    advanceShots(s, dt);
  }
  return { s, tick };
}

export function testFire(
  file: HTMLElement,
  gun: Gun,
  swarm: boolean,
  forged: boolean,
  options: RangeOptions,
  drill = false,
) {
  const bench = file.querySelector<HTMLElement>('.ll-bench')!;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const action = file.querySelector<HTMLElement>(
    drill ? '[data-action="drill"]' : '[data-action="test-fire"]',
  )!;
  const image = bench.querySelector('svg')!;
  const original = image.outerHTML;
  const status = file.querySelector<HTMLElement>('[data-result]');
  const text = action.querySelector('span')!;
  const { s, tick } = rangeSession(options.map, gun, swarm, forged, drill);
  const before = text.textContent;
  let shown = gun;
  const pair = drillPair(gun, forged);
  const pull = pair?.[0].effect === 'vortex';
  const hint = pair ? drillHint(pair[0]) : '';
  if (status) status.textContent = hint;
  const fx = combatVfx(ctx);
  const view = new View();
  const audio = options.audio ? soundBank(options.arcade) : undefined;
  audio?.unlock();
  action.setAttribute('aria-pressed', 'true');
  text.textContent = 'Stop';
  bench.append(canvas);
  const w = bench.clientWidth,
    h = bench.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);
  // Targets and tracers share a flat lane, including gravity and splash.
  view.squash = 1;
  view.width = w;
  view.height = h;
  view.scale = Math.min(
    (w * 0.41) / (s.enemies[0].x - s.player.x),
    (w * 0.61) / (s.enemies[3].x - s.player.x + 0.72),
    h /
      ((drill && pull) || gun.effect === 'vortex' || (forged && gun.evoEffect === 'vortex')
        ? 7.2
        : 5.1),
  );
  view.x = s.player.x + (0.18 * w) / view.scale;
  view.y = s.player.y;
  let frame = 0,
    start = -1;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    audio?.close();
    canvas.remove();
    action.setAttribute('aria-pressed', 'false');
    text.textContent = before;
    if (drill) {
      const preview = bench.querySelector('svg');
      if (preview) preview.outerHTML = original;
      if (status && !s.run.shatters && !s.run.collapses) status.textContent = hint;
    }
    document.removeEventListener('visibilitychange', stop);
  };
  const draw = (now: number) => {
    if (start < 0) start = now;
    if (!canvas.isConnected) return stop();
    // Complete the second shot even when a busy frame skips past the outro.
    const until = Math.round(Math.min(2100, now - start) * 0.06) + 1;
    while (Math.round(s.time * 60) < until) {
      tick();
      for (const cue of s.cues) {
        fx.add(cue, s.time);
        if (cue.type === 'shot' || cue.contact === 'ice' || cue.blast)
          audio?.play(cue, held(s).gun, held(s).upgraded);
      }
    }
    if (drill) {
      const slot = held(s);
      if (shown !== slot.gun) {
        shown = slot.gun;
        bench.querySelector('svg')!.outerHTML = gunArt(shown, slot.upgraded);
      }
      const state = drillStatus(s, pair);
      if (status && status.textContent !== state) status.textContent = state;
    }
    if (now - start >= 2100) return stop();
    ctx.clearRect(0, 0, w, h);
    for (const e of s.enemies) {
      const { x, y } = view.project(e, 1.04);
      const r = Math.max(5, view.scale * e.radius);
      for (const [fraction, color] of [
        [1, '#0c1015'],
        [0.9, e.hit ? '#ffcb70' : '#9fa6b1'],
        [0.7, '#2e3541'],
        [0.5, (e.gravityUntil ?? 0) > s.time ? '#bc91ff' : e.frozen > 0 ? '#65cdeb' : '#d46149'],
        [0.27, '#ffefc5'],
      ] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r * fraction, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    fx.draw(view, s, options.still);
    frame = requestAnimationFrame(draw);
  };
  document.addEventListener('visibilitychange', stop);
  frame = requestAnimationFrame(draw);
  return stop;
}
