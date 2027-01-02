import { payloadFor } from './forge-volley';
import { drillHint, drillPair, testFire, type RangeOptions } from './armory-range';
import { gunArt } from './weapon-art';
import { jobs } from './weapon-jobs';
import { roles } from './threat-roles';
import { guns } from './weapons';
import { shotPower, triggerRate, reloadSeconds } from './weapon-stats';
import type { EnemyKind, Gun } from './types';
import icons from '../arcade-kit/icons.json';

const number = (n: number) => String(n).padStart(2, '0');
const format = (v: number) => String(Number(v.toFixed(2)));
export const classes: Record<string, string> = {
  Rifle: 'Rifles',
  SMG: 'Submachine guns',
  Shotgun: 'Shotguns',
  Marksman: 'Marksman rifles',
  LMG: 'Machine guns',
  Revolver: 'Revolvers',
  Launcher: 'Launchers',
  Arc: 'Arc guns',
  Frost: 'Frost guns',
  Flame: 'Flamethrowers',
  Rail: 'Railguns',
  Scatter: 'Scatter guns',
  Pistol: 'Pistols',
  Laser: 'Laser guns',
  Ray: 'Ray guns',
  Oddity: 'Oddities',
};
const departments = {
  Handguns: ['Pistol', 'Revolver'],
  Automatic: ['Rifle', 'SMG', 'LMG'],
  'Spread and precision': ['Shotgun', 'Scatter', 'Marksman'],
  Energy: ['Laser', 'Ray', 'Arc', 'Rail'],
  'Heavy and experimental': ['Launcher', 'Frost', 'Flame', 'Oddity'],
};
function gallery(ids: number[], chosen: number, equipped: number) {
  return ids
    .map((i, j) => {
      const family = guns[i].family;
      const title =
        j === 0 || guns[ids[j - 1]].family !== family
          ? `<div class="ll-family"><h3>${classes[family]}</h3><span>${jobs[family].title}</span></div>`
          : '';
      return title + gunTile(i, chosen, equipped);
    })
    .join('');
}
export function rack(family: string) {
  return guns.flatMap((g, i) => (family === 'All' || g.family === family ? [i] : []));
}

export function figures(g: Gun, swarm: boolean, forged: boolean) {
  const burst = g.effect === 'burst' || (forged && g.evoEffect === 'burst');
  const hits = g.pellets * (burst ? 3 : 1);
  return [
    ['Volley', shotPower(g, swarm, forged, burst) * hits],
    ['Rate', triggerRate(g, swarm), '/s'],
    ['Mag', g.mag],
    ['Reload', reloadSeconds(g, swarm, forged), 's'],
  ] as const;
}

export function gunTile(i: number, selected: number, equipped: number) {
  const g = guns[i];
  return `<button class="ll-model" data-gun-index="${i}" aria-pressed="${i === selected}">
      <span><small>${g.family}</small>${i === equipped ? '<em>Equipped</em>' : '<small>' + number(i + 1) + '</small>'}</span>
      ${gunArt(g)}<b>${g.name}</b></button>`;
}

const plural: Record<EnemyKind, string> = {
  walker: 'Walkers',
  runner: 'Runners',
  spitter: 'Spitters',
  charger: 'Chargers',
  brute: 'Brutes',
  boss: 'Bosses',
};
/** What the family is for, in the colours the enemies wear in the arena. */
function jobCard(family: string) {
  const job = jobs[family];
  const list = (kinds: EnemyKind[]) =>
    kinds.map((k) => `<b style="color:${roles[k].color}">${plural[k]}</b>`).join(', ');
  const against = [
    job.best.length && 'Strong against ' + list(job.best),
    job.weak.length && 'Weak against ' + list(job.weak),
  ].filter(Boolean);
  return `<div class="ll-job"><strong>${job.title}</strong><p>${job.habit}</p>${against.map((line) => `<p>${line}</p>`).join('')}</div>`;
}

export function gunDetail(
  i: number,
  equipped: number,
  swarm: boolean,
  forged: boolean,
  place: string,
  field = false,
) {
  const g = guns[i];
  const compare = guns[equipped];
  const pair = drillPair(g, forged);
  const model = (gun: Gun) => (forged && gun === g ? gun.evo : gun.name);
  const baseline = figures(forged ? g : compare, swarm, false);
  const different = forged || i !== equipped;
  const stats = figures(g, swarm, forged)
    .map(([name, v, unit], j) => {
      const diff = Number((v - baseline[j][1]).toFixed(2));
      const gain = name === 'Reload' ? diff < 0 : diff > 0;
      return `<div><dt>${name}</dt><dd>${format(v)}${unit ?? ''}</dd>${different ? `<dd class="ll-delta" data-better="${diff === 0 ? 'same' : gain}">${diff === 0 ? '—' : (diff > 0 ? '+' : '−') + format(Math.abs(diff))}</dd>` : ''}</div>`;
    })
    .join('');
  return `<div class="ll-file-body">
    <div class="ll-gun-name"><small>${g.family} · ${place}</small>
    <h3 aria-live="polite">${forged ? g.evo : g.name}</h3></div>
    <div class="ll-bench" style="--paint:${forged ? '#82f6fa' : g.color}">${gunArt(g, forged)}</div>
    <div class="ll-preview" role="group" aria-label="Weapon preview">
    <button data-preview="base" aria-pressed="${!forged}">Standard</button>
    <button ${field ? 'hidden ' : ''}data-preview="forge" aria-pressed="${forged}">${icons.Hammer} Forged</button><button data-action="test-fire" aria-pressed="false">${icons.Crosshair}<span>Test fire</span></button></div>
    <p>${forged ? g.upgrade : g.description}</p>
    ${jobCard(g.family)}
    ${forged && !field ? `<p><strong>${payloadFor(g).name}</strong> · Quick reload in the marked zone. Your next volley adds ${payloadFor(g).hint}.</p>` : ''}
    ${
      pair
        ? `<div class="ll-drill"><button data-action="drill" aria-pressed="false">${icons.Crosshair}<span>Try combo</span></button>
      <div><b>${model(pair[0])} → ${model(pair[1])}</b><small aria-live="polite" data-result>${drillHint(pair[0])}</small></div></div>`
        : ''
    }
    <dl class="ll-numbers">${stats}</dl>
    ${different ? `<p class="ll-vs">Compared with ${forged ? g.name : compare.name}</p>` : ''}
    ${
      field
        ? ''
        : `<div class="ll-recipe">
    ${gunArt(g, !forged)}
    <div><small>${forged ? 'Starts as' : 'Forge · 200 scrap'}</small><strong>${forged ? g.name : g.evo}</strong></div></div>
    <p>${forged ? 'Spend 200 scrap at the forge and survive six seconds to collect it.' : g.upgrade}</p>`
    }
    <p class="ll-note">${g.pellets > 1 ? g.pellets + ' projectiles' : '1 projectile'}${g.effect === 'burst' || (forged && g.evoEffect === 'burst') ? ' × 3 per burst' : ' per volley'} · Range ${g.range} · ${g.reserve} spare rounds</p>
    <p class="ll-note">Volley shows direct damage if every round hits. Rate counts volleys per second.${forged ? ' Test fire opens with a bonus shot, excluded from Volley.' : ''}</p>
    </div>
    <div class="ll-equip"><button class="ll-start" data-action="equip">${i === equipped ? 'Keep' : 'Equip'} ${g.name} ${icons.MoveRight}</button></div>`;
}

// The list stays mounted while inspecting a weapon, so no new SVG grid or scroll reset per tap.
export function armoryPanel(equipped: number, close: string) {
  return `<section class="ll-panel ll-armory" data-page="browse">
    <div class="ll-panel-head">
      <h2 id="ll-heading">Armory</h2>
      <button data-action="rack">${icons.ArrowLeft} Armory</button>
      <button data-step="-1" aria-label="Previous weapon">${icons.ChevronLeft}</button>
      <button data-step="1" aria-label="Next weapon">${icons.ChevronRight}</button>
      <select aria-label="Weapon type"><option value="All">All ${guns.length} guns</option>${Object.entries(
        departments,
      )
        .map(
          ([title, families]) =>
            `<optgroup label="${title}">${families.map((f) => `<option value="${f}">${classes[f]}</option>`).join('')}</optgroup>`,
        )
        .join('')}</select>
      ${close}
    </div>
    <div class="ll-rack" aria-label="Weapons">${gallery(rack('All'), equipped, equipped)}</div>
    <article class="ll-file" aria-label="Weapon details"></article>
    </section>`;
}

export function inspectRack(
  overlay: HTMLElement,
  equipped: number,
  swarm: boolean,
  close: string,
  pace: string,
  options: RangeOptions,
) {
  overlay.innerHTML = armoryPanel(equipped, close);
  const root = overlay.querySelector<HTMLElement>('.ll-armory')!;
  const grid = root.querySelector<HTMLElement>('.ll-rack')!;
  const file = root.querySelector<HTMLElement>('.ll-file')!;
  const select = root.querySelector('select')!;
  const narrow = window.matchMedia(
    '(max-width: 619px) and (orientation: portrait), (max-width: 519px)',
  );
  let chosen = equipped,
    ids = rack('All');
  let stopRange: (() => void) | undefined;
  let upgraded = false;
  const stop = () => {
    stopRange?.();
    stopRange = undefined;
  };
  const active = () => grid.querySelector<HTMLElement>('[aria-pressed="true"]')!;
  const centre = () => {
    if (grid.clientHeight) active().scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const inspect = (forged = false) => {
    stop();
    upgraded = forged;
    file.innerHTML = gunDetail(
      chosen,
      equipped,
      swarm,
      forged,
      pace + ' · ' + number(ids.indexOf(chosen) + 1) + ' / ' + ids.length,
      options.map.id === 'field',
    );
    file.querySelector('.ll-file-body')!.scrollTop = 0;
  };
  const browse = () => {
    stop();
    root.dataset.page = 'browse';
    centre();
    active().focus({ preventScroll: true });
  };
  inspect();
  centre();
  return {
    chosen: () => chosen,
    stop,
    resize() {
      stop();
      centre();
      if (
        narrow.matches &&
        root.dataset.page === 'detail' &&
        (grid.contains(document.activeElement) ||
          document.activeElement === select ||
          document.activeElement === document.body)
      )
        root.querySelector<HTMLElement>('[data-action=rack]')!.focus({ preventScroll: true });
    },
    back() {
      if (!narrow.matches || root.dataset.page !== 'detail') return false;
      browse();
      return true;
    },
    filter() {
      ids = rack(select.value);
      if (!ids.includes(chosen)) chosen = ids.includes(equipped) ? equipped : ids[0];
      grid.innerHTML = gallery(ids, chosen, equipped);
      grid.scrollTop = 0;
      root.dataset.page = 'browse';
      inspect();
      centre();
    },
    click(b: HTMLButtonElement) {
      if (b.dataset.action === 'test-fire' || b.dataset.action === 'drill') {
        const running = b.getAttribute('aria-pressed') === 'true';
        stop();
        if (!running)
          stopRange = testFire(
            file,
            guns[chosen],
            swarm,
            upgraded,
            options,
            b.dataset.action === 'drill',
          );
        return;
      }
      if (b.dataset.action === 'rack') browse();
      if (b.dataset.step) {
        active().setAttribute('aria-pressed', 'false');
        chosen = ids[(ids.indexOf(chosen) + Number(b.dataset.step) + ids.length) % ids.length];
        grid
          .querySelector('[data-gun-index="' + chosen + '"]')!
          .setAttribute('aria-pressed', 'true');
        inspect();
        return;
      }
      if (b.dataset.gunIndex !== undefined) {
        active().setAttribute('aria-pressed', 'false');
        chosen = Number(b.dataset.gunIndex);
        b.setAttribute('aria-pressed', 'true');
        root.dataset.page = 'detail';
        inspect();
        if (narrow.matches)
          root.querySelector<HTMLElement>('[data-action=rack]')!.focus({ preventScroll: true });
        else centre();
      }
      if (b.dataset.preview) {
        const forged = b.dataset.preview === 'forge';
        inspect(forged);
        file.querySelector<HTMLElement>('[aria-pressed="true"]')!.focus({ preventScroll: true });
      }
    },
  };
}
