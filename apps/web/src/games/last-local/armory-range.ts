import { soundBank } from './audio';
import { combatVfx } from './combat-vfx';
import { shoot, advanceShots } from './sim-ballistics';
import { spawn } from './sim-horde';
import { createArena } from './simulation';
import type { Arena, Gun } from './types';
import { View } from './world';

export type RangeOptions = { map: Arena; arcade: boolean; audio: boolean; still: boolean };

// An isolated lane with stationary targets. No live player, save, room or map economy.
export function rangeSession(map: Arena, gun: Gun, swarm: boolean, forged: boolean) {
  const s = createArena(
    { ...map, blocks: [], spawn: { x: 4, y: 15 }, gate: { x: 39, y: 1, w: 1, h: 1 } },
    gun,
    224,
    swarm,
    false,
  );
  s.player.primary!.upgraded = forged;
  s.player.primary!.primed = forged && map.id !== 'field';
  s.wave = 1;
  s.pickups.length = 0;
  const distance = Math.min(gun.range * 0.66, 9);
  for (const [dx, dy] of [
    [0, 0],
    [1.7, -1.5],
    [1.7, 1.5],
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
    for (const e of s.enemies) e.hit = Math.max(0, e.hit - dt);
    input.fire = s.time < 1.15;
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
) {
  const bench = file.querySelector<HTMLElement>('.ll-bench')!;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const action = file.querySelector<HTMLElement>('[data-action="test-fire"]')!;
  const text = action.querySelector('span')!;
  const { s, tick } = rangeSession(options.map, gun, swarm, forged);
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
  view.width = w;
  view.height = h;
  view.scale = Math.min(
    (w * 0.41) / (s.enemies[0].x - s.player.x),
    (w * 0.61) / (s.enemies[3].x - s.player.x + 0.72),
    h / 4.05,
  );
  view.x = s.player.x + (0.18 * w) / view.scale;
  view.y = s.player.y - 0.72;
  let frame = 0,
    start = -1;
  const stop = () => {
    cancelAnimationFrame(frame);
    audio?.close();
    canvas.remove();
    action.setAttribute('aria-pressed', 'false');
    text.textContent = 'Test fire';
    document.removeEventListener('visibilitychange', stop);
  };
  const draw = (now: number) => {
    if (start < 0) start = now;
    if (!canvas.isConnected || now - start > 2100) return stop();
    const until = Math.round((now - start) * 0.06) + 1;
    while (Math.round(s.time * 60) < until) {
      tick();
      for (const cue of s.cues) {
        fx.add(cue, s.time);
        if (cue.type === 'shot') audio?.play(cue, gun, forged);
      }
    }
    ctx.clearRect(0, 0, w, h);
    for (const e of s.enemies) {
      const { x, y } = view.project(e, 1.04);
      const r = Math.max(5, view.scale * e.radius);
      for (const [fraction, color] of [
        [1, '#0c1015'],
        [0.9, e.hit ? '#ffcb70' : '#9fa6b1'],
        [0.7, '#2e3541'],
        [0.5, '#d46149'],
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
