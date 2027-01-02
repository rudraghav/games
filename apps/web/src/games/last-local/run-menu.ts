import { unavailable, type Graphics } from './graphics';
import type { Interruption } from '../arcade-kit/play-clock';
import { eliteFor } from './elites';
import { formation } from './siege';
import { itinerary, tourStops } from './tour';
import { maps } from './maps';
import atlas from './atlas.json';
import { powerFor, needed } from './special';
import { bossFor } from './bosses';
import icons from '../arcade-kit/icons.json';
import { eventClock, radar } from './radar';
import { decision, skipScrap } from './survival';
import { gainOf, MODS } from './upgrades';
import type { SimState } from './sim-model';
import { gunArt } from './weapon-art';
import { jobOf } from './weapon-jobs';
import { empty, gunName } from './inventory';
import { clock, points } from './score-run';

function report(s: SimState) {
  const r = s.score;
  const rows: [string, number | string][] = r
    ? [
        ['Score', points(r.points)],
        ['Time', clock(s.time)],
        ['Kills', s.kills],
        ['Top multiplier', '×' + r.best],
      ]
    : [
        ['Round', s.wave],
        [s.team ? 'Team kills' : 'Kills', s.kills],
        ['Best streak', s.run.bestStreak],
        ['Time', clock(s.time + (s.tour?.elapsed ?? 0))],
      ];
  return `<div class="ll-stats">${rows.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>`;
}
function packSize(s: SimState) {
  if (s.team || s.over || s.forging || !s.player.primary || !s.player.stowed?.length) return 0;
  return s.player.stowed.length + 1;
}

// Build the larger SVGs only on request. A long run may carry all 80 guns.
export function carriedGuns(s: SimState) {
  const p = s.player;
  if (!packSize(s) || !p.primary || !p.stowed) return '';
  const guns = [p.primary, ...p.stowed];
  const first = guns.find((slot) => !empty(slot));
  const cards = guns
    .map((slot) => {
      const holding = slot === p.primary && !p.sidearm;
      const description = empty(slot) ? 'Empty' : slot.ammo + ' / ' + slot.reserve;
      const state = holding ? 'In hand' : slot.upgraded ? 'Forged' : jobOf(slot.gun.family).title;
      return `<button data-packed="${slot.gun.id}" aria-pressed="${holding}" tabindex="${slot === first ? 0 : -1}" ${empty(slot) ? 'disabled' : ''}>
      ${gunArt(slot.gun, slot.upgraded)}
      <span><b>${gunName(slot)}</b><small>${state} · ${description}</small></span>
      </button>`;
    })
    .join('');
  return `<div class="ll-panel ll-pack">
    <div class="ll-panel-head"><h2 id="ll-heading">Carried guns · ${guns.length}</h2>
      <button data-action="close">${icons.ArrowLeft} Back</button></div>
    <div class="ll-pack-list" role="group" aria-label="Equip on resume">${cards}</div>
    <div class="ll-pack-actions">
      <span aria-live="polite"><small>On resume</small><b data-picked>${gunName(p.sidearm ? p.backup : p.primary)}</b></span>
      <button class="ll-start" data-action="resume">${icons.Play} Resume</button>
    </div>
  </div>`;
}

// One Tab stop for the list keeps Resume within reach even with a full pack.
export function navigatePack(key: string, button: HTMLButtonElement) {
  const list = button.parentElement;
  if (!list || !button.dataset.packed || !/^(Arrow(Left|Right|Down|Up)|Home|End)$/.test(key))
    return false;
  const cards = Array.from(list.querySelectorAll<HTMLButtonElement>('[data-packed]'));
  const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length;
  const step = key === 'ArrowLeft' || key === 'ArrowUp' || key === 'End' ? -1 : 1;
  const stride = key === 'ArrowUp' || key === 'ArrowDown' ? columns : 1;
  const index = cards.indexOf(button);
  let i = key === 'Home' ? 0 : key === 'End' ? cards.length - 1 : index + stride * step;
  while (cards[i]?.disabled) i += step;
  if (cards[i]) {
    button.tabIndex = -1;
    cards[i].tabIndex = 0;
    cards[i].focus();
  }
  return true;
}

/** Names are known only in a run between friends at one party. */
function teamHelp(s: SimState) {
  const friends = s.team!.some((p) => p.name);
  const leaving = !friends
    ? 'Leaving ends this team run.'
    : s.player.id === 0
      ? 'If you leave, the run ends for everyone.'
      : 'If you leave, your friends play on.';
  return `<div><p><b>Co-op · ${friends ? 'Your friends are waiting' : 'Both players paused'}</b></p>
    <p>Diamonds on the radar are teammates. Stay close to a downed teammate for 1.5s to revive them. ${leaving}</p></div>`;
}

export function runMenu(
  s: SimState,
  sound: string,
  objectives = '',
  record = '',
  graphics: '' | Graphics = '',
  interruption?: Interruption,
) {
  const a = s.map,
    d = decision(s);
  const field = a.id === 'field';
  const pack = packSize(s);
  const boss = bossFor(a);
  const slot = s.player.primary ?? s.forging;
  const mods = s.run.mods.map((m) => MODS[m].title).join(' · ');
  const location = `<div class="ll-loc">${icons.MapPin}${a.name}${s.tour ? ' · Stop ' + s.tour.stage + ' / ' + tourStops : ''}</div>`;
  if (d?.kind === 'mods') {
    return `<div class="ll-panel ll-choice">${location}
    <h2 id="ll-heading">Pick an upgrade</h2>
    <p>Round ${s.wave} clear. Each one lasts for the rest of this run and costs you something.</p>
    <div class="ll-options">${d.options
      .map((id, i) => {
        const option = MODS[id];
        return `<button class="ll-mod" data-choice="${id}"><span>${icons[option.icon]}<small>${i + 1}</small></span><strong>${option.title}</strong><span>${gainOf(id, s.swarm)}<em>${option.cost}</em></span></button>`;
      })
      .join('')}</div>
    <button class="ll-skip" data-choice="skip">Skip and take ${skipScrap} scrap ${icons.MoveRight}</button>
    ${mods ? `<p class="ll-owned">Equipped · ${mods}</p>` : ''}</div>`;
  }
  if (d?.kind === 'exit' && s.tour) {
    const next = itinerary(s.tour.origin)[s.tour.stage];
    return `<div class="ll-panel ll-milestone">${location}
    <h2 id="ll-heading">${next ? 'Round ' + s.wave + ' clear' : 'Last stop clear'}</h2>
    ${report(s)}
    ${
      next
        ? `<div class="ll-transfer"><img src="${atlas[maps.indexOf(next)]}" alt=""><div><small>Up next · ${next.location}</small><strong>${next.name}</strong><p>${powerFor(next).name} · ${powerFor(next).hint}</p></div></div>
    <p>Take your weapon, scrap and upgrades. Health and ammo refill. Your shop perk expires.${s.forging ? ' Your forge order will be ready on arrival.' : ''}</p>
    <div class="ll-exit"><button class="ll-start" data-choice="continue">${icons.MoveRight} Travel to ${next.name}</button><button data-choice="leave">Extract</button></div>`
        : `
    <p>${itinerary(s.tour.origin)
      .map((m) => m.name)
      .join(
        ' → ',
      )} · ${s.run.bosses} bosses defeated</p><button class="ll-start" data-choice="leave">${icons.MoveRight} Finish tour</button>`
    }
    </div>`;
  }
  if (d?.kind === 'exit') {
    return `<div class="ll-panel ll-milestone">${location}
     <h2 id="ll-heading">Round ${s.wave} clear</h2><p>${s.siege ? 'Both bosses are down.' : boss.name + ' is down.'} Extract now to finish this run, or keep your gear and fight on. The next exit opens after round ${s.wave + 5}.</p>
     ${report(s)}
     <div class="ll-exit"><button class="ll-start" data-choice="leave">${icons.MoveRight} Extract</button><button data-choice="continue">${icons.ChevronsRight} Keep fighting</button></div>
     </div>`;
  }
  if (s.team && s.over) {
    return `<div class="ll-panel ll-milestone">${location}<h2 id="ll-heading">Squad down</h2>
    ${report(s)}
    <p>Team run complete. Your solo best stays separate.</p>
    <div class="ll-replay"><button class="ll-start" data-action="duo">${icons.RotateCcw} New team run</button>
    <div class="ll-row"><button data-action="leave">${icons.ArrowLeft} Map select</button>${sound}</div></div></div>`;
  }
  if (s.over) {
    const won = s.run.extracted;
    return `<div class="ll-panel ll-milestone">${location}
    <h2 id="ll-heading">${won ? (s.tour?.stage === tourStops ? 'Tour complete' : 'Extracted') : 'Run over'}</h2>
    ${report(s)}
    ${record ? '<p class="ll-personal-best">' + record + '</p>' : ''}
    ${slot ? `<div class="ll-loadout">${gunArt(slot.gun, slot.upgraded)}<div><small>${slot.upgraded ? 'Forged' : slot.gun.family}</small><strong>${slot.upgraded ? slot.gun.evo : slot.gun.name}</strong></div></div>` : ''}
    <p>${field ? s.run.hits + ' hits' : `${s.run.bosses} bosses defeated · ${s.run.elites ?? 0} elites · ${s.run.hits} hits · ${s.run.forged} forged`}${s.run.quickLoads ? ' · ' + s.run.quickLoads + (s.run.quickLoads === 1 ? ' quick reload' : ' quick reloads') : ''}</p>
    ${s.run.shatters ? '<p>Ice shatters · ' + s.run.shatters + '</p>' : ''}
    ${objectives}
    ${mods ? `<p class="ll-owned">${mods}</p>` : ''}
    <div class="ll-replay"><button class="ll-start" data-action="start">${icons.RotateCcw} ${won ? 'Play again' : 'Try again'}</button>
    <div class="ll-row"><button data-action="leave">${icons.ArrowLeft} Map select</button>${sound}</div></div></div>`;
  }
  const advice = s.enemies.some((e) => e.kind === 'boss')
    ? boss.hint
    : s.forging
      ? s.forgeTime > 0
        ? `${slot?.gun.evo} ready in ${Math.ceil(s.forgeTime)}s. Return to the forge.`
        : `Collect ${slot?.gun.evo} at the forge.`
      : slot?.upgraded
        ? slot.gun.upgrade
        : 'Forge ' +
          (slot?.gun.evo ?? 'your gun') +
          ' for 200 scrap. Survive six seconds and collect it.';
  const reason =
    interruption === 'background'
      ? 'Game paused in the background. Return to this tab to resume.'
      : interruption === 'no-frames'
        ? 'Animation did not start. Bring this window forward and try Resume.'
        : '';
  const retry =
    graphics === unavailable
      ? '<button type="button" data-action="retry-3d">Retry 3D</button>'
      : '';
  return `<div class="ll-panel ll-paused">
   <div class="ll-pause-meta">${location}
     ${graphics ? '<span class="ll-graphics" role="status">' + graphics + '</span>' : ''}${retry}
     ${reason ? '<span class="ll-graphics" role="status">' + reason + '</span>' : ''}
   </div>
   <h2 id="ll-heading">Paused</h2>
   ${report(s)}
   ${record ? '<p class="ll-personal-best">' + record + '</p>' : ''}
   <div class="ll-layout">${radar(a, s)}
    ${s.team ? teamHelp(s) : field ? '<div>' + (s.score ? '<p><b>Score run</b></p><p>Kills in a row raise your multiplier. A bite lowers it. Keep moving, and change guns with Z / X or the wheel.</p></div>' : '<p><b>Open ground</b></p><p>Keep running in any direction. Cycle collected guns with Z / X, the wheel or Next. Your backup pistol always has reserve rounds.</p></div>') : `<div>${s.score ? '<p><b>Score run</b> · Kills in a row raise your multiplier. A bite lowers it.</p>' : s.siege && !s.streets && !s.intermission ? '<p><b>' + formation(s).name + '</b> · ' + formation(s).hint + '</p>' : ''}<p><b>${a.eventName}${eventClock(s)}</b> · ${a.eventHint}</p><p>${advice}</p><p><b>${eliteFor(a).name}</b> · ${eliteFor(a).hint}</p><p><b>${powerFor(a).name}</b> · ${needed(s)} kills · F or tap. ${powerFor(a).hint}</p>${mods ? `<p class="ll-owned">${mods}</p>` : ''}</div>`}</div>
    ${objectives}
    <div class="ll-resume-actions"><div class="ll-resume-primary"><button class="ll-start" data-action="resume">${icons.Play} Resume</button>
    ${pack ? `<button data-action="pack" title="Carried guns" aria-label="Carried guns">Guns · ${pack}</button>` : ''}</div>
    <div class="ll-row"><button data-action="leave">${icons.ArrowLeft} Map select</button><button class="ll-icon" data-action="touch" title="Controls &amp; pickups" aria-label="Controls &amp; pickups">${icons.Gamepad2}</button>${sound}</div></div></div>`;
}
