import { playClock, type Interruption } from '../arcade-kit/play-clock';
import { labelSpace } from './label-space';
import { graphicsLabel, watchSurface } from './graphics';
import { configureGear, nextPrimary } from './inventory';
import { autoTarget, stickGeometry, vibration, type TouchOptions } from './touch-controls';
import { frameBudget } from '../arcade-kit/frame-budget';
import { motionView } from './presentation';
import type { DuoSession } from './duo-client';
import { runningLow } from './combat-feedback';
import { reloadMeter } from './sim-ballistics';
import { pressBuffer, pressWindow } from './input-buffer';
import { advanceBoard, startBoard, boardRows } from './board';
import { makeArcade } from './arcade';
import { splatter } from './splatter';
import { charge, needed, powerFor, ready } from './special';
import { formation } from './siege';
import { resolveChoice, tourStops } from './tour';
import { decision, skipScrap, type Choice } from './survival';
import { MODS } from './upgrades';
import { bossFor, bossPhase } from './bosses';
import icons from '../arcade-kit/icons.json';
import { makeWorld, View } from './world';
import { makeFallback } from './fallback';
import { effects } from './hud';
import { headline } from './headline';
import { action } from './sim-market';
import { createState, step, type SimState } from './simulation';
import { controls } from './input';
import { grade, type Treatment } from './direction';
import type { Arena, Gun, Point } from './types';
import { chainTime, clock as runTime, multiplier, points, type ScoreRun } from './score-run';
import { held } from './sim-model';
import { clamp, distance, reviveRadius } from './sim-geometry';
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
  touch: TouchOptions;
};
/** What to say about whoever needs help, or is getting it. */
export function rescueNotice({ player: p, team = [] }: Pick<SimState, 'player' | 'team'>) {
  const percent = (value: number) => ' · ' + Math.floor(100 * value) + '%';
  if (p.hp <= 0) return p.revive ? 'Being revived' + percent(p.revive) : 'Down · Waiting for help';
  const fallen = team.filter((mate) => mate.hp <= 0);
  if (!fallen.length) return '';
  const helping = fallen.find((mate) => mate.revive && distance(p, mate) <= reviveRadius);
  if (helping) return 'Reviving' + percent(helping.revive!);
  const [first] = fallen;
  return (
    (fallen.length > 1 ? fallen.length + ' teammates' : (first.name ?? 'Teammate')) +
    ' down · Stay close for 1.5s'
  );
}

export function playfield(
  root: HTMLElement,
  prefs: Preferences,
  bank: ReturnType<typeof soundBank>,
  stop: (s: SimState) => void,
  mark: (id: string, mask: number) => void,
  observe?: (s: SimState, now: number) => void,
  saveControls?: () => void,
  refreshPause?: () => void,
  bestScore: (s: SimState) => number = () => 0,
) {
  root.innerHTML = `<canvas class="ll-ground"></canvas><canvas class="ll-fx"></canvas>
  <div class="ll-hud">
   <div class="ll-health"><b>${icons.Heart}<span data-hp>100</span></b><div class="ll-meter"><i></i></div><span class="ll-wallet">${icons.Coins}<span data-scrap>0</span></span><span data-perk></span></div>
   <div class="ll-round"><span data-wave></span><b data-times hidden></b><small data-left></small><span data-formation></span></div>
   <div class="ll-side"><button data-action="reload" aria-label="Reload"><span data-gun></span><strong data-ammo></strong><small data-title></small></button><button data-action="cycle" hidden aria-label="Cycle guns"><span data-next-gun></span><b data-pack></b></button><button data-action="swap" aria-label="Swap guns"><span data-alternate></span><span class="ll-swap-caption">${icons.Repeat2}<b data-swap-key></b></span></button><button data-action="pause" aria-label="Pause">${icons.Pause}</button></div>
  </div>
  <div class="ll-boss" hidden><b></b><div><i></i></div></div>
  <button class="ll-special" data-action="special"><span>${icons.Zap}<b></b></span><small></small></button>
  <button class="ll-dash" data-action="dash" aria-label="Dodge">${icons.ChevronsRight}<span>Shift</span></button>
  <div class="ll-pair-notice" role="status" hidden></div>
  <div class="ll-streak" hidden></div>
  <div data-msg></div><button class="ll-action" data-action="interact" hidden></button>
  <div class="ll-feedback" data-foot></div>`;
  const el = (s: string) => root.querySelector<HTMLElement>(s)!;
  const hp = el('[data-hp]'),
    health = el('.ll-meter i'),
    cash = el('[data-scrap]'),
    weapon = el('[data-gun]'),
    swapButton = root.querySelector<HTMLButtonElement>('[data-action="swap"]')!,
    cycleButton = el('[data-action="cycle"]'),
    nextArt = el('[data-next-gun]'),
    pack = el('[data-pack]'),
    alternate = el('[data-alternate]'),
    swapKey = el('[data-swap-key]'),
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
    streak = el('.ll-streak'),
    round = el('.ll-round'),
    times = el('[data-times]');
  const notice = el('.ll-pair-notice');
  const labels = labelSpace(root, [
    el('.ll-hud'),
    msg,
    boss,
    notice,
    foot,
    streak,
    special,
    dash,
    use,
  ]);
  const coarse = matchMedia('(pointer:coarse)');
  const view = new View(),
    fx = effects(root.querySelector<HTMLCanvasElement>('.ll-fx')!);
  const controller = controls(root, suspend, prefs.touch, (enabled) => {
    prefs.touch.firePicked = true;
    saveControls?.();
    alert(enabled ? 'Auto fire on' : 'Manual fire · Hold click or Space', 1.35);
  });
  const target = autoTarget();
  const pulse = vibration();
  const buffer = pressBuffer();
  const stains = splatter();
  let world: ReturnType<typeof makeWorld> | ReturnType<typeof makeArcade> | undefined;
  let arcade = false;
  let detachSurface: (() => void) | undefined;
  function releaseSurface() {
    detachSurface?.();
    detachSurface = undefined;
    world?.dispose();
    world = undefined;
  }
  let chargeLevel = -1,
    powerActive = false;
  let interruption: Interruption | undefined;
  let news = '',
    newsUntil = 0;
  const line = headline();
  let tacticalUntil = 0,
    carry = 0,
    gunKey = '',
    alternateKey = '',
    cycleKey = '',
    offerKey = '',
    simple = false,
    alive = true;
  let session: DuoSession | undefined;
  let peerPaused = false;
  function stopDuo() {
    session?.close();
    session = undefined;
    peerPaused = false;
    notice.hidden = true;
    root.setAttribute('aria-label', 'Solo survival');
  }
  let s: SimState;
  const budget = frameBudget(),
    pose = motionView();
  let board: ReturnType<typeof startBoard>;
  const show = (node: HTMLElement, t: string) => {
    if (node.textContent !== t) node.textContent = t;
  };
  let look: Treatment,
    bossTint = '',
    lastHealth = -1,
    lastBoss = -1;
  const visible = (node: HTMLElement, wanted: boolean) => {
    if (node.hidden === wanted) node.hidden = !wanted;
  };
  function hud() {
    const touch = controller.onTouch(coarse.matches);
    const p = s.player,
      g = held(s);
    show(hp, String(Math.ceil(p.hp)));
    const foe = s.enemies.find((e) => e.kind === 'boss');
    visible(boss, !!foe);
    if (foe) {
      const data = bossFor(s.map);
      const twin = s.siege && s.enemies.find((e) => e.kind === 'boss' && e !== foe);
      show(bossName, data.name + (twin ? ' ×2' : ' · ' + (bossPhase(foe) === 1 ? 'I' : 'II')));
      const ratio = (foe.hp + (twin ? twin.hp : 0)) / (foe.maxHp + (twin ? twin.maxHp : 0));
      if (ratio !== lastBoss) {
        bossMeter.style.width = ratio * 100 + '%';
        lastBoss = ratio;
      }
      if (bossTint !== data.color) bossMeter.style.backgroundColor = bossTint = data.color;
    }
    if (s.score) scoreboard(s.score);
    else rounds();
    if (!special.hidden) {
      const n = charge(s),
        max = needed(s),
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
        armed ? (touch ? 'Tap to use' : 'F · Ready') : n === max ? 'Cooling' : n + ' / ' + max,
      );
    }
    const cooldown = p.dashCooldown;
    const disabled = cooldown > pressWindow ? 'true' : 'false';
    if (dash.getAttribute('aria-disabled') !== disabled)
      dash.setAttribute('aria-disabled', disabled);
    show(dashLabel, cooldown > 0 ? cooldown.toFixed(1) + 's' : touch ? 'Dodge' : 'Shift');
    const chargeBar = Math.floor(100 * (1 - cooldown / p.dashPeriod)) + '%';
    if (dash.style.getPropertyValue('--ready') !== chargeBar)
      dash.style.setProperty('--ready', chargeBar);
    const life = p.hp / p.maxHp;
    if (lastHealth !== life) {
      health.style.width = life * 100 + '%';
      health.toggleAttribute('data-critical', life <= 0.25);
      lastHealth = life;
    }
    show(cash, String(p.scrap));
    show(
      perk,
      s.map.id === 'field'
        ? s.kills + (s.kills === 1 ? ' kill' : ' kills')
        : p.perk
          ? s.map.perk
          : '',
    );
    if (s.team) {
      const label = s.kills + ' team kills';
      if (perk.getAttribute('aria-label') !== label) perk.setAttribute('aria-label', label);
    } else if (perk.hasAttribute('aria-label')) perk.removeAttribute('aria-label');
    const arriving = s.tour && s.wave === (s.tour.stage - 1) * 5 && s.intermission > 0;
    show(
      pattern,
      s.map.overhead
        ? ''
        : [
            s.tour ? 'Stop ' + s.tour.stage + '/' + tourStops : '',
            s.streets
              ? s.streets.push && s.streets.sizes.length > 1 && !s.intermission
                ? 'Push ' + s.streets.push + '/' + s.streets.sizes.length
                : ''
              : s.siege && !arriving
                ? formation(s).name
                : '',
          ]
            .filter(Boolean)
            .join(' · '),
    );
    const key = g.gun.id + g.upgraded;
    if (key !== gunKey) {
      gunKey = key;
      weapon.innerHTML = gunArt(g.gun, g.upgraded);
    }
    show(ammo, g.ammo + ' / ' + (g === p.backup ? '∞' : g.reserve));
    const next = !s.team && p.stowed?.length ? nextPrimary(p) : undefined;
    visible(cycleButton, !!next);
    if (next) {
      const key = next.gun.id + next.upgraded;
      if (key !== cycleKey) {
        cycleKey = key;
        nextArt.innerHTML = gunArt(next.gun, next.upgraded);
        const name = next.upgraded ? next.gun.evo : next.gun.name;
        cycleButton.title = 'Next gun · ' + name + ' (X / wheel)';
        cycleButton.setAttribute('aria-label', 'Cycle guns, next ' + name);
      }
      show(pack, (touch ? 'Next ' : 'X · ') + (1 + (p.stowed?.length ?? 0)));
    }
    if (reloadButton.hasAttribute('data-auto') !== prefs.touch.autoFire)
      reloadButton.toggleAttribute('data-auto', prefs.touch.autoFire);
    const standby = g === p.backup ? p.primary : p.backup;
    const standbyId = standby ? standby.gun.id + standby.upgraded : 'none';
    const available = !!standby && (standby === p.backup || standby.ammo + standby.reserve > 0);
    if (standbyId !== alternateKey || swapButton.disabled === available) {
      alternateKey = standbyId;
      swapButton.disabled = !available;
      alternate.innerHTML = standby ? gunArt(standby.gun, standby.upgraded) : '';
      swapButton.title = !standby
        ? 'Gun at forge'
        : !available
          ? 'Out of ammo'
          : 'Swap to ' + (standby.upgraded ? standby.gun.evo : standby.gun.name);
    }
    show(swapKey, available ? (touch ? 'Swap' : 'Q') : standby ? 'Dry' : 'Forge');
    const meter = p.reload > 0 ? reloadMeter(s) : undefined;
    const fill = Math.round(100 * (meter?.progress ?? g.ammo / g.gun.mag)) + '%';
    if (reloadButton.style.getPropertyValue('--capacity') !== fill)
      reloadButton.style.setProperty('--capacity', fill);
    if (reloadButton.hasAttribute('data-loading') !== !!meter)
      reloadButton.toggleAttribute('data-loading', !!meter);
    if (reloadButton.hasAttribute('data-primed') !== !!g.primed)
      reloadButton.toggleAttribute('data-primed', !!g.primed);
    const lowAmmo = g === p.primary && g.reserve === 0 && g.ammo <= Math.ceil(g.gun.mag * 0.35);
    if (reloadButton.hasAttribute('data-low') !== lowAmmo)
      reloadButton.toggleAttribute('data-low', lowAmmo);
    const almostEmpty = !meter && runningLow(g);
    if (reloadButton.hasAttribute('data-short') !== almostEmpty)
      reloadButton.toggleAttribute('data-short', almostEmpty);
    const quick = !!meter?.ready;
    if (reloadButton.hasAttribute('data-quick') !== quick)
      reloadButton.toggleAttribute('data-quick', quick);
    show(
      title,
      quick
        ? touch
          ? 'Tap now'
          : 'R · Now'
        : p.reload
          ? 'Reloading…'
          : g.primed
            ? 'ϟ ' + g.gun.evo
            : lowAmmo
              ? 'Last rounds'
              : g.upgraded
                ? g.gun.evo
                : g.gun.name,
    );
    const noticeText =
      !s.team || s.over
        ? ''
        : peerPaused
          ? 'Teammate paused'
          : s.time < newsUntil
            ? news
            : rescueNotice(s);
    visible(notice, !!noticeText);
    show(notice, noticeText);
    const offer = p.hp > 0 && !peerPaused ? action(s) : undefined;
    visible(use, !!offer);
    if (offer) {
      const item = offer.item;
      const saved = item && s.gunBag[item.id];
      const offerId = offer.kind + offer.text + offer.price + String(touch) + (item?.id ?? '');
      if (offerKey !== offerId) {
        offerKey = offerId;
        const key = touch ? '' : '<kbd>E</kbd>';
        const gun = offer.kind === 'gun' ? item?.gun : undefined;
        use.toggleAttribute('data-weapon', !!gun);
        if (gun) {
          const count = saved ? saved.ammo + '/' + saved.reserve : gun.mag + '/' + gun.reserve;
          const meta = saved?.upgraded ? 'Forged' : gun.family;
          const label = saved?.upgraded ? gun.evo : gun.name;
          use.innerHTML =
            key +
            gunArt(gun, !!saved?.upgraded) +
            '<span>Take ' +
            label +
            '<small>' +
            meta +
            ' · ' +
            (count === '0/0' ? 'Empty' : count) +
            '</small></span>';
        } else
          use.innerHTML =
            key + '<span>' + offer.text + (offer.price ? ' · ' + offer.price : '') + '</span>';
      }
    }
    const forge = s.forging
      ? s.forgeTime
        ? 'Forge • ' + Math.ceil(s.forgeTime) + 's'
        : 'Collect at forge'
      : '';
    show(
      foot,
      forge ||
        (s.map.overhead &&
        !s.intermission &&
        s.time < tacticalUntil &&
        (s.wave === 2 || s.wave === 3)
          ? s.wave === 2
            ? 'Sidestep the dashed rush'
            : 'Flank blue plates or use piercing rounds'
          : s.map.id !== 'field' &&
              s.siege &&
              !s.streets &&
              (s.wave > 1 || s.time >= 7) &&
              !s.intermission &&
              s.remaining > 0 &&
              s.time < tacticalUntil
            ? formation(s).hint
            : s.doors && s.time >= 2.5 && s.time < 6.5 && s.wave === 1
              ? 'Clear a door · Stand beside it to repair'
              : s.time < 7 && s.wave === 1
                ? touch
                  ? s.run.volleys
                    ? ''
                    : prefs.touch.autoFire
                      ? 'Hold move to auto fire'
                      : 'Drag to aim · Hold to fire'
                  : prefs.touch.autoFire
                    ? 'Auto fire · Arrows aim · G manual'
                    : 'WASD move · Arrows aim · Click or Space fire · G auto'
                : ''),
    );
    if (line.over(s.time) || noticeText) show(msg, '');
    if (noticeText) show(foot, '');
  }
  function chainBar(node: HTMLElement, fraction: number) {
    const value = String(Math.ceil(clamp(fraction, 0, 1) * 50) / 50);
    if (node.style.getPropertyValue('--chain') !== value) node.style.setProperty('--chain', value);
  }
  function rounds() {
    const arriving = s.tour && s.wave === (s.tour.stage - 1) * 5 && s.intermission > 0;
    show(wave, 'Round ' + (arriving ? s.wave + 1 : s.wave));
    show(
      left,
      s.intermission ? 'Next in ' + Math.ceil(s.intermission) + 's' : s.remaining + ' left',
    );
    const remaining = 2 - (s.time - s.run.lastKillAt);
    visible(
      streak,
      !(s.map.id === 'field' && s.run.streak === s.kills) && s.run.streak >= 3 && remaining >= 0,
    );
    if (streak.hidden) return;
    show(streak, s.run.streak + ' streak');
    chainBar(streak, remaining / 2);
  }
  /** Score where the round used to be, the multiplier beside it, then the clock and its fuse. */
  function scoreboard(r: ScoreRun) {
    show(wave, points(r.points));
    const record = bestScore(s);
    show(
      left,
      runTime(s.time) +
        (!record ? '' : r.points > record ? ' · New best' : ' · Best ' + points(record)),
    );
    const n = multiplier(r);
    visible(streak, false);
    visible(times, true);
    show(times, '×' + n);
    times.toggleAttribute('data-live', n > 1);
    chainBar(round, r.chain ? (r.until - s.time) / chainTime(r) : 0);
  }
  function alert(t: string, life = 1.5, call = false) {
    if (line.say(s.time, life, call)) show(msg, t);
  }
  let width = 0,
    height = 0,
    stickFloor = 135,
    stickLeft = 79,
    stickRight = 79;
  function resize(anchor = s.player) {
    if (!width || !height) {
      width = root.clientWidth || innerWidth;
      height = root.clientHeight || innerHeight;
      // Only measure on layout changes, never on individual pointer events.
      const top = el('.ll-hud');
      const layout = stickGeometry(
        prefs.touch,
        width,
        height,
        height - Math.min(special.hidden ? height : special.offsetTop, dash.offsetTop),
        top.offsetLeft,
        width - dash.offsetLeft - dash.offsetWidth,
        top.offsetTop + top.offsetHeight,
      );
      stickFloor = layout.floor;
      stickLeft = layout.left;
      stickRight = layout.right;
      controller.layout(
        { x: stickLeft, y: height - stickFloor },
        { x: width - stickRight, y: height - stickFloor },
      );
    }
    if (!s.team) configureGear(s.player, prefs.touch);
    view.follow(
      anchor,
      width,
      height,
      !!s.map.overhead,
      s.map.id === 'field' && !s.team,
      // The simple and 2D renderers draw a flat floor, so only full 3D uses the street camera.
      !arcade && !simple,
    );
  }
  function ground(at: Point) {
    const spot = view.lens!.unproject(at, 1.04);
    return { x: spot.x - s.player.x, y: spot.y - s.player.y };
  }
  function draw() {
    const drawing = clock.running && !peerPaused;
    const visible = pose(
      s,
      drawing ? carry : 0,
      prefs.still,
      drawing ? session?.visualLead?.() : 0,
    );
    resize(visible.player);
    world?.draw(view, visible, prefs.still);
    fx.draw(
      view,
      visible,
      controller,
      look,
      prefs.still,
      stains,
      arcade,
      prefs.blood,
      stickFloor,
      stickLeft,
      stickRight,
      labels.boxes,
    );
    hud();
  }
  function tick(now: number, ms: number) {
    const quality = budget.sample(ms);
    if (quality < 0) world?.lower();
    if (quality > 0) world?.raise();
    carry += Math.min(ms / 1000, 0.105);
    while (carry >= 1 / 60) {
      const input = buffer.sample(
        controller.sample(view.project(s.player, 1.04), view.squash, view.lens && ground),
        s.player,
        1 / 60,
      );
      if (prefs.touch.autoFire) target(s, input, view, !peerPaused && controller.autoFire());
      if (!prefs.assist) input.assist = false;
      const previous = held(s);
      if (session) session.sample(s, input, 1 / 60);
      else step(s, input, 1 / 60);
      // A failed send can synchronously end the session and dispose the world.
      if (!clock.running) return;
      carry -= 1 / 60;
      for (const cue of s.cues) {
        if (cue.type === 'wave' && (s.siege || s.map.overhead)) tacticalUntil = s.time + 4;
        const ally = s.team?.find((mate) => mate.id === cue.owner);
        if (!ally && prefs.touch.haptics && controller.onTouch(coarse.matches)) pulse(cue, now);
        if (!ally || !['dash', 'shot', 'pickup', 'message', 'hurt'].includes(cue.type))
          fx.add(cue, s.time);
        stains.add(cue, s);
        if (cue.team) {
          news = cue.text!;
          newsUntil = s.time + 3;
        } else if (!ally && cue.text && !['over', 'hurt', 'kill'].includes(cue.type))
          alert(
            cue.text === 'Boss incoming' ? bossFor(s.map).hint : cue.text,
            cue.call ? 2.2 : cue.type === 'pickup' ? 0.89 : 1.55,
            cue.call,
          );
        if (prefs.audio) {
          const slot = ally
            ? ally.sidearm || !ally.primary
              ? ally.backup
              : ally.primary
            : cue.type === 'shot' && previous.ammo === 0 && !input.swap
              ? previous
              : held(s);
          bank.play(cue, slot.gun, slot.upgraded, s.map, s.player);
        }
      }
      if (input.special && s.special.usedAt === s.time) alert(powerFor(s.map).name, 1.1);
      const bounty = session ? undefined : advanceBoard(s, board);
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
        alert(bounty, 2.1, true);
      }
      if (s.over || decision(s)) break;
    }
    draw();
    observe?.(s, now);
    if (s.over || decision(s)) {
      suspend();
      return;
    }
  }
  function pauseRun(why?: Interruption) {
    clock.stop();
    interruption = why;
    controller.reset();
    buffer.reset();
    bank.suspend();
    if (s.over) session?.close();
    else session?.pause(true);
    stop(s);
  }
  function suspend() {
    if (clock.running) pauseRun();
  }
  function resume() {
    if (!alive || s.over || clock.running || decision(s)) return;
    interruption = undefined;
    controller.reset();
    buffer.reset();
    budget.reset();
    carry = 0;
    width = height = 0;
    resize();
    clock.start();
    if (!clock.running) return;
    if (prefs.audio && !peerPaused) bank.unlock();
    session?.pause(false);
  }
  function create(low: boolean, flat = false) {
    releaseSurface();
    const canvas = document.createElement('canvas');
    canvas.className = 'll-ground';
    el('.ll-ground').replaceWith(canvas);
    simple = low;
    arcade = flat;
    if (flat) {
      world = makeArcade(canvas, stains, () => prefs.blood);
      return;
    }
    if (!low) {
      try {
        world = makeWorld(canvas, stains);
        detachSurface = watchSurface(canvas, () => {
          if (!alive || canvas !== el('.ll-ground')) return;
          if (root.hidden) {
            releaseSurface();
            return;
          }
          create(true);
          root.dataset.renderer = 'canvas';
          world?.setup(s.map, look);
          if (clock.running) suspend();
          else refreshPause?.();
          draw();
        });
        return;
      } catch {
        create(true);
        return;
      }
    }
    world = makeFallback(canvas, stains);
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  const clock = playClock(abort.signal, tick, pauseRun, () => {
    // Only two human LAN windows need to exchange focus during a match.
    if (!session?.humanPeer) return suspend();
    controller.reset();
    buffer.reset();
  });
  window.addEventListener(
    'resize',
    () => {
      // Mobile browser chrome changes height during a swipe. Keep held sticks alive.
      // An actual change between portrait and landscape suspends before reflow.
      if (width && height && width > height !== root.clientWidth > root.clientHeight) suspend();
      width = height = 0;
      if (s && !clock.running && !root.hidden) draw();
    },
    opts,
  );
  window.screen.orientation?.addEventListener('change', suspend, opts);
  // Secondary touches may never emit a click. React on contact and reserve
  // click with detail zero for assistive activation and keyboard navigation.
  function press(e: PointerEvent | MouseEvent) {
    if (!clock.running || e.button !== 0) return;
    const name = (e.target as Element).closest('button')?.dataset.action;
    if (name === 'pause') {
      if (e.type === 'click') suspend();
      return;
    }
    if (e.type === 'click' && e.detail !== 0) return;
    if (
      name === 'reload' ||
      name === 'swap' ||
      name === 'cycle' ||
      (name === 'interact' && !use.hidden) ||
      (name === 'special' && ready(s)) ||
      (name === 'dash' && s.player.dashCooldown <= pressWindow)
    )
      controller.action(name);
  }
  root.addEventListener('pointerdown', press, opts);
  root.addEventListener('click', press, opts);
  function graphics() {
    return graphicsLabel(arcade, simple, prefs.light);
  }
  // Rebuild only the view. Keep combat, pickups, audio, world events and
  // run objectives untouched. The player always resumes explicitly.
  function paintScene() {
    try {
      world!.setup(s.map, look);
      draw();
    } catch (error) {
      if (simple || arcade) throw error;
      console.warn('Using light graphics', error);
      create(true);
      world!.setup(s.map, look);
      draw();
    }
    root.dataset.renderer = arcade ? 'arcade' : simple ? 'canvas' : 'webgl';
  }
  function retry3D() {
    if (
      !alive ||
      clock.running ||
      !s ||
      s.over ||
      decision(s) ||
      root.hidden ||
      !simple ||
      prefs.light ||
      arcade
    )
      return;
    create(false);
    paintScene();
    budget.reset();
  }
  function prepare(a: Arena) {
    width = height = 0;
    line.clear();
    controller.faceForward();
    if (!prefs.touch.firePicked) {
      prefs.touch.autoFire = !!s.score;
      prefs.touch.firePicked = false;
    }
    board = startBoard(s);
    special.hidden = a.id === 'field';
    el('.ll-wallet').hidden = special.hidden;
    use.hidden = true;
    offerKey = '';
    root.dataset.map = a.id;
    root.toggleAttribute('data-score', !!s.score);
    root.dataset.stage = String(s.tour?.stage ?? 0);
    tacticalUntil = s.wave === 1 ? 11 : 0;
    stains.clear();
    bank.configure(a, prefs.arcade, prefs.blood);
    chargeLevel = -1;
    if (!special.hidden) {
      show(specialName, a.id === 'ward' ? 'Defib' : a.id === 'base' ? 'Breach' : powerFor(a).name);
      special.style.setProperty('--local', powerFor(a).color);
      special.title = powerFor(a).hint;
    }
    root.dataset.pace = s.siege ? 'siege' : s.swarm ? 'swarm' : 'classic';
    look = grade(a.id, prefs.style);
    root.dataset.look = look;
    fx.clear();
    budget.reset();
    gunKey = '';
    const low =
      !prefs.arcade && (prefs.light || typeof window.WebGL2RenderingContext === 'undefined');
    if (!world || simple !== low || arcade !== prefs.arcade) create(low, prefs.arcade);
    paintScene();
    alert(
      simple && !prefs.light
        ? graphics()
        : a.name +
            (s.intermission
              ? ' · ' + powerFor(a).name
              : s.siege && a.id !== 'field'
                ? ' · ' + formation(s).name
                : s.siege
                  ? ' · Siege'
                  : s.swarm
                    ? ' · Swarm'
                    : ' · Round 1'),
      s.intermission ? 3 : 1.8,
    );
  }
  return {
    graphics,
    interruption: () => interruption,
    retry3D,
    objectives() {
      if (s.map.id === 'field') return '';
      return boardRows(s.map, s.swarm, board.mask, { s, board });
    },
    startDuo(state: SimState, link: DuoSession) {
      clock.stop();
      stopDuo();
      session = link;
      root.setAttribute('aria-label', 'Co-op survival');
      s = state;
      newsUntil = 0;
      prepare(s.map);
      alert(
        'Open Field · ' + (s.siege ? 'Siege' : s.swarm ? 'Swarm' : 'Classic') + ' · Team kills',
        2.2,
      );
      resume();
    },
    peerPause(value: boolean) {
      if (!session) return;
      peerPaused = value;
      controller.reset();
      buffer.reset();
      if (value) bank.suspend();
      else if (clock.running && prefs.audio) bank.unlock();
      hud();
    },
    start(a: Arena, g: Gun, seed?: number) {
      stopDuo();
      clock.stop();
      const touring = prefs.tour && a.id !== 'field';
      s = createState(
        a,
        g,
        seed ?? Math.floor(Math.random() * 4294967295),
        prefs.swarm,
        prefs.siege,
        // A tour is played in rounds, and a seeded challenge keeps the ones everyone else played.
        prefs.arcade ? (touring || seed !== undefined ? undefined : 'score') : 'street',
      );
      if (touring) s.tour = { origin: a.id, stage: 1, elapsed: 0, modern: !prefs.arcade };
      prepare(a);
      resume();
      if (clock.running && s.siege && prefs.audio)
        for (const cue of s.cues)
          if (cue.type === 'wave') bank.play(cue, held(s).gun, held(s).upgraded, s.map);
    },
    choose(choice: Choice) {
      if (clock.running || !alive || !s) return false;
      const previousMap = s.map;
      if (!resolveChoice(s, choice)) return false;
      if (previousMap !== s.map) prepare(s.map);
      if (choice === 'skip') alert('+' + skipScrap + ' scrap');
      else if (choice !== 'leave' && choice !== 'continue') alert(MODS[choice].title + ' equipped');
      if (prefs.audio && choice !== 'continue') {
        const cue = s.cues.at(-1),
          slot = held(s);
        if (cue) bank.play(cue, slot.gun, slot.upgraded, s.map);
      }
      return true;
    },
    resume,
    end() {
      stopDuo();
      bank.suspend();
      stains.clear();
      clock.stop();
      controller.reset();
      world?.clear();
      fx.clear();
    },
    destroy() {
      stopDuo();
      stains.clear();
      alive = false;
      clock.stop();
      labels.dispose();
      controller.destroy();
      abort.abort();
      releaseSurface();
      fx.clear();
    },
  };
}
