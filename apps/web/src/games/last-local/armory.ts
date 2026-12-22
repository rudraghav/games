import { gunArt } from './weapon-art';
import { guns } from './weapons';
import { shotPower, triggerRate, reloadSeconds } from './weapon-stats';
import type { Gun } from './types';
import icons from './icons.json';

const number = (n: number) => String(n).padStart(2, '0');
const format = (v: number) => String(Number(v.toFixed(2)));
const families = [...new Set(guns.map((g) => g.family))];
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

export function gunDetail(
  i: number,
  equipped: number,
  swarm: boolean,
  forged: boolean,
  place: string,
) {
  const g = guns[i];
  const compare = guns[equipped];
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
    <button data-preview="forge" aria-pressed="${forged}">${icons.Hammer} Forged</button></div>
    <p>${forged ? g.upgrade : g.description}</p>
    <dl class="ll-numbers">${stats}</dl>
    ${different ? `<p class="ll-vs">Compared with ${forged ? g.name : compare.name}</p>` : ''}
    <div class="ll-recipe">
    ${gunArt(g, !forged)}
    <div><small>${forged ? 'Starts as' : 'Forge · 200 scrap'}</small><strong>${forged ? g.name : g.evo}</strong></div></div>
    <p>${forged ? 'Spend 200 scrap at the forge and survive six seconds to collect it.' : g.upgrade}</p>
    <p class="ll-note">Volley shows direct damage if every round hits. Rate counts volleys per second.</p>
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
      <select aria-label="Weapon type">${['All', ...families].map((f) => `<option value="${f}">${f === 'All' ? 'All ' + guns.length + ' guns' : f}</option>`).join('')}</select>
      ${close}
    </div>
    <div class="ll-rack" aria-label="Weapons">${rack('All')
      .map((i) => gunTile(i, equipped, equipped))
      .join('')}</div>
    <article class="ll-file" aria-label="Weapon details"></article>
    </section>`;
}

export function inspectRack(
  overlay: HTMLElement,
  equipped: number,
  swarm: boolean,
  close: string,
  pace: string,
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
  const active = () => grid.querySelector<HTMLElement>('[aria-pressed="true"]')!;
  const centre = () => {
    if (grid.clientHeight) active().scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const inspect = (forged = false) => {
    file.innerHTML = gunDetail(
      chosen,
      equipped,
      swarm,
      forged,
      pace + ' · ' + number(ids.indexOf(chosen) + 1) + ' / ' + ids.length,
    );
    file.querySelector('.ll-file-body')!.scrollTop = 0;
  };
  const browse = () => {
    root.dataset.page = 'browse';
    centre();
    active().focus({ preventScroll: true });
  };
  inspect();
  centre();
  return {
    chosen: () => chosen,
    resize() {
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
      grid.innerHTML = ids.map((i) => gunTile(i, chosen, equipped)).join('');
      grid.scrollTop = 0;
      root.dataset.page = 'browse';
      inspect();
      centre();
    },
    click(b: HTMLButtonElement) {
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
