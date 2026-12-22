import { reloadMeter } from './sim-ballistics';
import { pressBuffer, pressWindow } from './input-buffer';
import { advanceBoard, startBoard, boardRows } from './board';
import { makeArcade } from './arcade';
import { splatter } from './splatter';
import { charge, cost, powerFor, ready } from './special';
import { formation } from './siege';
import { resolveChoice, tourStops } from './tour';
import { decision, MODS } from './survival';
import { bossFor, bossPhase } from './bosses';
import type { Mod } from './sim-model';
import icons from './icons.json';
import { makeWorld, View, tilt } from './world';
import { makeFallback } from './fallback';
import { effects } from './hud';
import { createState, step, prompt, type SimState } from './simulation';
import { controls } from './input';
import { grade, type Treatment } from './direction';
import type { Arena, Gun } from './types';
import { held } from './sim-model';
import type { soundBank } from './audio';
import { gunArt } from './weapon-art';

export type Preferences = {
  style: Treatment | 'auto';
  still: boolean;
  audio: boolean;
  arcade: boolean;
  swarm: boolean;
  siege: boolean;
  tour: boolean;
  blood: boolean;
  light: boolean;
  assist: boolean;
};
export function playfield(
  root: HTMLElement,
  prefs: Preferences,
  bank: ReturnType<typeof soundBank>,
  stop: (s: SimState) => void,
  mark: (id: string, mask: number) => void,
) {
  root.innerHTML = `<canvas class="ll-ground"></canvas><canvas class="ll-fx"></canvas>
  <div class="ll-hud">
   <div class="ll-health"><b>${icons.Heart}<span data-hp>100</span></b><div class="ll-meter"><i></i></div><span class="ll-wallet">${icons.Coins}<span data-scrap>0</span></span><span data-perk></span></div>
   <div class="ll-round"><span data-wave></span><small data-left></small><span data-formation></span></div>
   <div class="ll-side"><button data-action="reload" aria-label="Reload"><span data-gun></span><strong data-ammo></strong><small data-title></small></button><button data-action="swap" aria-label="Swap guns">${icons.Repeat2}</button><button data-action="pause" aria-label="Pause">${icons.Pause}</button></div>
  </div>
  <div class="ll-boss" hidden><b></b><div><i></i></div></div>
  <button class="ll-special" data-action="special"><span>${icons.Zap}<b></b></span><small></small></button>
  <button class="ll-dash" data-action="dash" aria-label="Dodge">${icons.ChevronsRight}<span>Shift</span></button>
  <div class="ll-streak" hidden></div>
  <div data-msg></div><button class="ll-action" data-action="interact" hidden></button>
  <div class="ll-feedback" data-foot></div>`;
  const el = (s: string) => root.querySelector<HTMLElement>(s)!;
  const hp = el('[data-hp]'),
    health = el('.ll-meter i'),
    cash = el('[data-scrap]'),
    weapon = el('[data-gun]'),
    reloadButton = el('[data-action="reload"]'),
    ammo = el('[data-ammo]'),
    title = el('[data-title]'),
    wave = el('[data-wave]'),
    left = el('[data-left]'),
    pattern = el('[data-formation]'),
    use = el('.ll-action'),
    msg = el('[data-msg]'),
    foot = el('[data-foot]'),
    perk = el('[data-perk]'),
    boss = el('.ll-boss'),
    bossName = el('.ll-boss b'),
    bossMeter = el('.ll-boss i'),
    special = el('.ll-special'),
    specialName = el('.ll-special b'),
    specialCount = el('.ll-special small'),
    dash = el('.ll-dash'),
    dashLabel = el('.ll-dash span'),
    streak = el('.ll-streak');
  const coarse = matchMedia('(pointer:coarse)');
  const view = new View(),
    fx = effects(root.querySelector<HTMLCanvasElement>('.ll-fx')!);
  const controller = controls(root, suspend);
  const buffer = pressBuffer();
  const stains = splatter();
  let world: ReturnType<typeof makeWorld> | ReturnType<typeof makeArcade> | undefined;
  let pixel = false;
  let chargeLevel = -1,
    powerActive = false;
  let active = false,
    raf = 0,
    prev = 0,
    alertUntil = 0,
    tacticalUntil = 0,
    carry = 0,
    slow = 0,
    frames = 0,
    gunKey = '',
    simple = false,
    alive = true;
  let s: SimState;
  let board: ReturnType<typeof startBoard>;
  const show = (node: HTMLElement, t: string) => {
    if (node.textContent !== t) node.textContent = t;
  };
  function hud() {
    const p = s.player,
      g = held(s);
    show(hp, String(Math.ceil(p.hp)));
    const foe = s.enemies.find((e) => e.kind === 'boss');
    boss.hidden = !foe;
    if (foe) {
      const data = bossFor(s.map);
      const twin = s.siege && s.enemies.find((e) => e.kind === 'boss' && e !== foe);
      show(bossName, data.name + (twin ? ' ×2' : ' · ' + (bossPhase(foe) === 1 ? 'I' : 'II')));
      bossMeter.style.width =
        (100 * (foe.hp + (twin ? twin.hp : 0))) / (foe.maxHp + (twin ? twin.maxHp : 0)) + '%';
      bossMeter.style.backgroundColor = data.color;
    }
    streak.hidden = s.run.streak < 3 || s.time - s.run.lastKillAt > 2;
    if (!streak.hidden) show(streak, s.run.streak + ' streak');
    const n = charge(s),
      max = cost(s.swarm),
      armed = ready(s);
    if (n !== chargeLevel || armed !== powerActive) {
      chargeLevel = n;
      powerActive = armed;
      special.style.setProperty('--power', Math.round((n / max) * 100) + '%');
      special.setAttribute('aria-disabled', String(!armed));
      special.setAttribute(
        'aria-label',
        powerFor(s.map).name + (armed ? ' ready' : ' ' + n + ' of ' + max),
      );
    }
    show(
      specialCount,
      armed
        ? coarse.matches
          ? 'Tap to use'
          : 'F · Ready'
        : n === max
          ? 'Cooling'
          : n + ' / ' + max,
    );
    const cooldown = p.dashCooldown;
    const disabled = cooldown > pressWindow ? 'true' : 'false';
    if (dash.getAttribute('aria-disabled') !== disabled)
      dash.setAttribute('aria-disabled', disabled);
    show(dashLabel, cooldown > 0 ? cooldown.toFixed(1) + 's' : coarse.matches ? 'Dodge' : 'Shift');
    const chargeBar = Math.floor(100 * (1 - cooldown / p.dashPeriod)) + '%';
    if (dash.style.getPropertyValue('--ready') !== chargeBar)
      dash.style.setProperty('--ready', chargeBar);
    const lifeBar = (p.hp / p.maxHp) * 100 + '%';
    if (health.style.width !== lifeBar) health.style.width = lifeBar;
    show(cash, String(p.scrap));
    show(perk, p.perk ? s.map.perk : '');
    const arriving = s.tour && s.wave === (s.tour.stage - 1) * 5 && s.intermission > 0;
    show(wave, 'Round ' + (arriving ? s.wave + 1 : s.wave));
    show(
      pattern,
      [
        s.tour ? 'Stop ' + s.tour.stage + '/' + tourStops : '',
        s.siege && !arriving ? formation(s).name : '',
      ]
        .filter(Boolean)
        .join(' · '),
    );
    show(
      left,
      s.intermission ? 'Next in ' + Math.ceil(s.intermission) + 's' : s.remaining + ' left',
    );
    const key = g.gun.id + g.upgraded;
    if (key !== gunKey) {
      gunKey = key;
      weapon.innerHTML = gunArt(g.gun, g.upgraded);
    }
    show(ammo, g.ammo + ' / ' + (g === p.backup ? '∞' : g.reserve));
    const quick = p.reload > 0 && reloadMeter(s).ready;
    if (reloadButton.hasAttribute('data-quick') !== quick)
      reloadButton.toggleAttribute('data-quick', quick);
    show(
      title,
      quick
        ? coarse.matches
          ? 'Tap now'
          : 'R · Now'
        : p.reload
          ? 'Reloading…'
          : g.upgraded
            ? g.gun.evo
            : g.gun.name,
    );
    const hint = prompt(s);
    use.hidden = !hint;
    if (hint) show(use, (coarse.matches ? '' : 'E   ') + hint);
    const forge = s.forging
      ? s.forgeTime
        ? 'Forge • ' + Math.ceil(s.forgeTime) + 's'
        : 'Collect at forge'
      : '';
    show(
      foot,
      forge ||
        (s.siege &&
        (s.wave > 1 || s.time >= 7) &&
        !s.intermission &&
        s.remaining > 0 &&
        s.time < tacticalUntil
          ? formation(s).hint
          : s.time < 7 && s.wave === 1
            ? coarse.matches
              ? 'Left to move · Right to fire · Tap dodge'
              : 'WASD to move · Mouse to aim & fire · Shift to dodge · E to use'
            : ''),
    );
    if (s.time >= alertUntil) show(msg, '');
  }
  function alert(t: string, life = 1.5) {
    show(msg, t);
    alertUntil = s.time + life;
  }
  let width = 0,
    height = 0,
    stickFloor = 135;
  function resize() {
    if (!width || !height) {
      width = root.clientWidth || innerWidth;
      height = root.clientHeight || innerHeight;
      // Only measure on layout changes. Bottom insets can put the old stick centre
      // inside the power button, so leave room for the full 45px stick radius.
      stickFloor = height - Math.min(special.offsetTop, dash.offsetTop) + 53;
    }
    view.follow(s.player, width, height);
  }
  function draw() {
    resize();
    world?.draw(view, s, prefs.still);
    fx.draw(
      view,
      s,
      controller,
      grade(s.map.id, prefs.style),
      prefs.still,
      stains,
      pixel,
      prefs.blood,
      stickFloor,
    );
    hud();
  }
  function tick(now: number) {
    if (!active) return;
    const ms = prev ? now - prev : 16.7;
    prev = now;
    frames++;
    if (ms > 25) slow++;
    if (frames >= 110) {
      if (slow > 19) world?.lower();
      frames = slow = 0;
    }
    carry += Math.min(ms / 1000, 0.105);
    while (carry >= 1 / 60) {
      const input = buffer.sample(
        controller.sample(view.project(s.player, 1.04), tilt),
        s.player,
        1 / 60,
      );
      if (!prefs.assist) input.assist = false;
      const previous = held(s);
      step(s, input, 1 / 60);
      carry -= 1 / 60;
      for (const cue of s.cues) {
        if (s.siege && cue.type === 'wave') tacticalUntil = s.time + 4;
        fx.add(cue, s.time);
        stains.add(cue, s);
        if (cue.text && !['over', 'hurt', 'kill'].includes(cue.type))
          alert(
            cue.text === 'Boss incoming' ? bossFor(s.map).hint : cue.text,
            cue.type === 'pickup' ? 0.89 : 1.55,
          );
        if (prefs.audio) {
          const slot =
            cue.type === 'shot' && previous.ammo === 0 && !input.swap ? previous : held(s);
          bank.play(cue, slot.gun, slot.upgraded, s.map, s.player);
        }
      }
      if (input.special && s.special.usedAt === s.time) alert(powerFor(s.map).name, 1.1);
      const bounty = advanceBoard(s, board);
      if (bounty) {
        mark(s.map.id, board.mask);
        if (prefs.audio)
          bank.play(
            { type: 'message', signal: 'contract', x: s.player.x, y: s.player.y },
            held(s).gun,
            held(s).upgraded,
            s.map,
            s.player,
          );
        alert(bounty, 2.1);
      }
      if (s.over || decision(s)) break;
    }
    draw();
    if (s.over || decision(s)) {
      suspend();
      return;
    }
    raf = requestAnimationFrame(tick);
  }
  function suspend() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    controller.reset();
    buffer.reset();
    bank.suspend();
    stop(s);
  }
  function resume() {
    if (!alive || s.over || active || decision(s)) return;
    if (prefs.audio) bank.unlock();
    controller.reset();
    buffer.reset();
    active = true;
    prev = carry = 0;
    resize();
    raf = requestAnimationFrame(tick);
  }
  function create(low: boolean, retro = false) {
    world?.dispose();
    const canvas = document.createElement('canvas');
    canvas.className = 'll-ground';
    el('.ll-ground').replaceWith(canvas);
    simple = low;
    pixel = retro;
    if (retro) {
      world = makeArcade(canvas, stains, () => prefs.blood);
      return;
    }
    if (!low) {
      try {
        world = makeWorld(canvas);
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          if (!alive || canvas !== el('.ll-ground') || root.hidden) return;
          suspend();
          create(true);
          root.dataset.renderer = 'canvas';
          world?.setup(s.map, grade(s.map.id, prefs.style));
          draw();
        });
        return;
      } catch {
        create(true);
        return;
      }
    }
    world = makeFallback(canvas);
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) suspend();
    },
    opts,
  );
  window.addEventListener('blur', suspend, opts);
  window.addEventListener(
    'resize',
    () => {
      width = height = 0;
      controller.reset();
      buffer.reset();
      if (s && !active && !root.hidden) draw();
    },
    opts,
  );
  window.screen.orientation?.addEventListener('change', suspend, opts);
  // Count the press, not the end of a tap. A fast reload can have a short
  // window on touch. Keyboard and assistive clicks have detail zero.
  reloadButton.addEventListener(
    'pointerdown',
    (e) => {
      if (active && e.button === 0) controller.action('reload');
    },
    opts,
  );
  root.addEventListener(
    'click',
    (e) => {
      const name = (e.target as HTMLElement).closest('button')?.dataset.action;
      if (name === 'pause') suspend();
      else if (
        (name === 'reload' && e.detail === 0) ||
        name === 'interact' ||
        name === 'swap' ||
        (name === 'special' && ready(s)) ||
        (name === 'dash' && s.player.dashCooldown <= pressWindow)
      )
        controller.action(name);
    },
    opts,
  );
  function prepare(a: Arena) {
    width = height = 0;
    board = startBoard(s);
    root.dataset.map = a.id;
    root.dataset.stage = String(s.tour?.stage ?? 0);
    tacticalUntil = s.wave === 1 ? 11 : 0;
    stains.clear();
    bank.configure(a, prefs.arcade, prefs.blood);
    chargeLevel = -1;
    show(specialName, powerFor(a).name);
    special.style.setProperty('--local', powerFor(a).color);
    special.title = powerFor(a).hint;
    root.dataset.pace = s.siege ? 'siege' : s.swarm ? 'swarm' : 'classic';
    root.dataset.look = grade(a.id, prefs.style);
    fx.clear();
    frames = slow = 0;
    gunKey = '';
    const low =
      !prefs.arcade && (prefs.light || typeof window.WebGL2RenderingContext === 'undefined');
    if (!world || simple !== low || pixel !== prefs.arcade) create(low, prefs.arcade);
    try {
      world!.setup(a, grade(a.id, prefs.style));
      draw();
    } catch (error) {
      if (simple) throw error;
      console.warn('Using light graphics', error);
      create(true);
      world!.setup(a, grade(a.id, prefs.style));
      draw();
    }
    root.dataset.renderer = pixel ? 'arcade' : simple ? 'canvas' : 'webgl';
    alert(
      a.name +
        (s.intermission
          ? ' · ' + powerFor(a).name
          : s.siege
            ? ' · ' + formation(s).name
            : s.swarm
              ? ' · Swarm'
              : ' · Round 1'),
      s.intermission ? 3 : 1.8,
    );
  }
  return {
    objectives() {
      return boardRows(s.map, s.swarm, board.mask, { s, board });
    },
    start(a: Arena, g: Gun) {
      active = false;
      cancelAnimationFrame(raf);
      s = createState(a, g, Math.floor(Math.random() * 4294967295), prefs.swarm, prefs.siege);
      if (prefs.tour) s.tour = { origin: a.id, stage: 1, elapsed: 0 };
      prepare(a);
      resume();
      if (s.siege && prefs.audio)
        for (const cue of s.cues)
          if (cue.type === 'wave') bank.play(cue, held(s).gun, held(s).upgraded, s.map);
    },
    choose(choice: Mod | 'leave' | 'continue') {
      if (active || !alive || !s) return false;
      const previousMap = s.map;
      if (!resolveChoice(s, choice)) return false;
      if (previousMap !== s.map) prepare(s.map);
      if (choice !== 'leave' && choice !== 'continue') alert(MODS[choice].title + ' equipped');
      if (prefs.audio && choice !== 'continue') {
        const cue = s.cues.at(-1),
          slot = held(s);
        if (cue) bank.play(cue, slot.gun, slot.upgraded, s.map);
      }
      return true;
    },
    resume,
    end() {
      bank.suspend();
      stains.clear();
      active = false;
      cancelAnimationFrame(raf);
      controller.reset();
      world?.clear();
      fx.clear();
    },
    destroy() {
      stains.clear();
      alive = false;
      active = false;
      cancelAnimationFrame(raf);
      controller.destroy();
      abort.abort();
      world?.dispose();
      fx.clear();
    },
  };
}
