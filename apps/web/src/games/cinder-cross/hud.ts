import icons from '../arcade-kit/icons.json';
import { ammo, guns, maxHealth, offer } from './loadout';
import { distance } from './geometry';
import type { World } from './model';

export const markup = `<canvas class="cc-world" aria-label="Cinder Cross first-person town"></canvas>
<div class="cc-hud" hidden>
 <div class="cc-bleed"></div><div class="cc-direction"></div>
 <div class="cc-wave"><b></b><span></span></div>
 <button class="cc-menu" aria-label="Pause" data-go="pause">${icons.Pause}</button>
 <div class="cc-party"></div>
 <div class="cc-life"><strong>${icons.Heart}<b></b></strong><meter min="0" aria-label="Health"></meter><div></div></div>
 <div class="cc-gun"><div></div><b></b> <span></span></div>
 <div class="cc-target"></div>
 <div class="cc-call"></div>
 <button data-control="use" class="cc-use"></button>
 <div class="cc-mobile">
  <div class="cc-ring" data-control="walk"><div class="cc-pad"></div></div>
  <button data-control="aim" aria-label="Aim down sights">${icons.Locate}</button>
  <button data-control="fire" aria-label="Fire">${icons.Crosshair}</button>
  <button data-control="swap" aria-label="Switch weapon">${icons.Repeat2}</button>
  <button data-control="reload" aria-label="Reload">${icons.RotateCcw}</button>
 </div>
</div><div class="cc-screen"></div>`;

export function headsUp(root: HTMLElement) {
  const get = (name: string) => root.querySelector<HTMLElement>('.cc-' + name)!;
  const wave = get('wave b'),
    left = get('wave span'),
    party = get('party'),
    life = get('life b'),
    meter = get('life meter') as HTMLMeterElement,
    cash = get('life div'),
    gun = get('gun div'),
    count = get('gun b'),
    reserve = get('gun span'),
    target = get('target'),
    notice = get('call'),
    use = get('use'),
    damage = get('bleed'),
    arc = get('direction');
  function set(el: HTMLElement, s: string) {
    if (el.textContent !== s) el.textContent = s;
  }
  return (w: World, seat: number, aim: boolean, bot: boolean) => {
    const p = w.players[seat];
    set(wave, 'Round ' + w.round);
    set(left, w.rest ? 'Next wave in ' + Math.ceil(w.rest) : w.remaining + ' left');
    set(life, String(Math.ceil(p.hp)));
    meter.max = maxHealth(p);
    meter.value = p.hp;
    set(cash, p.cash + ' scrap  ·  ' + p.kills + (p.kills === 1 ? ' kill' : ' kills'));
    set(gun, (p.upgraded && p.gun !== 'pistol' ? 'Forged ' : '') + guns[p.gun].name);
    set(count, String(ammo(p)));
    set(reserve, ' / ' + (p.gun === 'pistol' ? '∞' : p.reserve));
    set(
      party,
      w.players
        .filter((q) => q !== p)
        .map(
          (q) =>
            (bot ? 'Mira' : 'P' + (q.id + 1)) +
            '  ' +
            (q.hp ? Math.ceil(q.hp) + ' HP' : 'Down') +
            '  ·  ' +
            Math.ceil(distance(p, q)) +
            ' m',
        )
        .join('    '),
    );
    damage.style.opacity = String(Math.min(1, p.hit * 1.65 + Math.max(0, 0.35 - p.hp / 100)));
    arc.style.transform = 'rotate(' + (p.lastHitYaw - p.yaw) + 'rad)';
    arc.style.opacity = String(p.hit * 3);
    target.classList.toggle('hit', p.hitmark > 0);
    target.classList.toggle('head', p.head && p.hitmark > 0);
    target.classList.toggle('aim', aim && !p.hitmark);
    const action = offer(w, p);
    use.hidden = !action;
    use.setAttribute('aria-disabled', String(!!action && action.cost > p.cash));
    if (action)
      set(
        use,
        (action.cost > p.cash || root.classList.contains('cc-touch') ? '' : 'E  ·  ') +
          action.title +
          (action.cost > p.cash
            ? ' · Need ' + (action.cost - p.cash) + ' more scrap'
            : action.cost
              ? '  /  ' + action.cost + ' scrap'
              : ''),
      );
    const down = w.players.find((q) => !q.hp && q !== p);
    let call = '';
    if (!p.hp) call = p.revive ? 'Being revived…' : 'Down · waiting for help';
    else if (down) {
      const angle = Math.atan2(down.x - p.x, p.z - down.z) - p.yaw;
      const compass = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
      call = down.revive
        ? 'Reviving…'
        : compass[((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8] +
          '  Get close to revive · ' +
          Math.ceil(distance(p, down)) +
          ' m';
    } else if (p.reload) call = 'Reloading…';
    else if (p.forge)
      call =
        p.forge > 0 ? 'Forging · ' + Math.ceil(p.forge) + 's' : 'Collect your weapon at the bus';
    else if (p.hitmark > 0 && p.head) call = 'Headshot';
    else if (w.remaining <= 2 && w.remaining > 0) {
      const b = w.zombies.find((b) => b.hp);
      if (b) {
        const a = Math.atan2(b.x - p.x, p.z - b.z) - p.yaw;
        call =
          ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round((a * 4) / Math.PI) % 8) + 8) % 8] +
          '  ' +
          Math.ceil(distance(b, p)) +
          ' m';
      }
    }
    set(notice, call);
  };
}
