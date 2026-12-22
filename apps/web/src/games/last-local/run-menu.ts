import { eliteFor } from './elites';
import { formation } from './siege';
import { itinerary, tourStops } from './tour';
import { maps } from './maps';
import atlas from './atlas.json';
import { powerFor, cost } from './special';
import { bossFor } from './bosses';
import icons from './icons.json';
import { eventClock, radar } from './radar';
import { decision, MODS } from './survival';
import type { SimState } from './sim-model';
import { gunArt } from './weapon-art';

const clock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function report(s: SimState) {
  const rows: [string, number | string][] = [
    ['Round', s.wave],
    [s.partner ? 'Team kills' : 'Kills', s.kills],
    ['Best streak', s.run.bestStreak],
    ['Time', clock(s.time + (s.tour?.elapsed ?? 0))],
  ];
  return `<div class="ll-stats">${rows.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>`;
}
export function runMenu(s: SimState, sound: string, objectives = '', record = '') {
  const a = s.map,
    d = decision(s);
  const field = a.id === 'field';
  const boss = bossFor(a);
  const slot = s.player.primary ?? s.forging;
  const mods = s.run.mods.map((m) => MODS[m].title).join(' · ');
  const location = `<div class="ll-loc">${icons.MapPin}${a.name}${s.tour ? ' · Stop ' + s.tour.stage + ' / ' + tourStops : ''}</div>`;
  if (d?.kind === 'mods') {
    return `<div class="ll-panel ll-choice">${location}
    <h2 id="ll-heading">Pick an upgrade</h2>
    <p>Round ${s.wave} clear. Choose one for the rest of this run.</p>
    <div class="ll-options">${d.options
      .map((id, i) => {
        const option = MODS[id];
        return `<button class="ll-mod" data-choice="${id}"><span>${icons[option.icon]}<small>${i + 1}</small></span><strong>${option.title}</strong><span>${option.body}</span></button>`;
      })
      .join('')}</div>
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
  if (s.partner && s.over) {
    return `<div class="ll-panel ll-milestone">${location}<h2 id="ll-heading">Squad down</h2>
    ${report(s)}
    <p>Team run complete. Your solo best stays separate.</p>
    <button class="ll-start" data-action="duo">${icons.RotateCcw} New team run</button>
    <div class="ll-row"><button data-action="leave">${icons.ArrowLeft} Map select</button>${sound}</div></div>`;
  }
  if (s.over) {
    const won = s.run.extracted;
    return `<div class="ll-panel ll-milestone">${location}
    <h2 id="ll-heading">${won ? (s.tour?.stage === tourStops ? 'Tour complete' : 'Extracted') : 'Run over'}</h2>
    ${report(s)}
    ${field && record ? '<p class="ll-personal-best">' + record + '</p>' : ''}
    ${slot ? `<div class="ll-loadout">${gunArt(slot.gun, slot.upgraded)}<div><small>${slot.upgraded ? 'Forged' : slot.gun.family}</small><strong>${slot.upgraded ? slot.gun.evo : slot.gun.name}</strong></div></div>` : ''}
    <p>${field ? s.run.hits + ' hits' : `${s.run.bosses} bosses defeated · ${s.run.elites ?? 0} elites · ${s.run.hits} hits · ${s.run.forged} forged`}${s.run.quickLoads ? ' · ' + s.run.quickLoads + (s.run.quickLoads === 1 ? ' quick reload' : ' quick reloads') : ''}</p>
    ${objectives}
    ${mods ? `<p class="ll-owned">${mods}</p>` : ''}
    <button class="ll-start" data-action="start">${icons.RotateCcw} ${won ? 'Play again' : 'Try again'}</button>
    <div class="ll-row"><button data-action="leave">${icons.ArrowLeft} Map select</button>${sound}</div></div>`;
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
  return `<div class="ll-panel ll-paused">${location}<h2 id="ll-heading">Paused</h2>
   ${report(s)}
   ${field && record ? '<p class="ll-personal-best">' + record + '</p>' : ''}
   <div class="ll-layout">${radar(a, s)}
    ${s.partner ? '<div><p><b>Co-op · Both players paused</b></p><p>Look for the teal diamond. Stay close to a downed teammate for 1.5s to revive them. Leaving ends this team run.</p></div>' : field ? '<div><p><b>Open ground</b></p><p>Run over ammo. Tap Take or press E to trade your gun. Your backup pistol always has reserve rounds.</p></div>' : `<div>${s.siege && !s.intermission ? '<p><b>' + formation(s).name + '</b> · ' + formation(s).hint + '</p>' : ''}<p><b>${a.eventName}${eventClock(s)}</b> · ${a.eventHint}</p><p>${advice}</p><p><b>${eliteFor(a).name}</b> · ${eliteFor(a).hint}</p><p><b>${powerFor(a).name}</b> · ${cost(s.swarm)} kills · F or tap. ${powerFor(a).hint}</p>${mods ? `<p class="ll-owned">${mods}</p>` : ''}</div>`}</div>
    ${objectives}
    <div class="ll-resume-actions"><button class="ll-start" data-action="resume">${icons.Play} Resume</button>
    <div class="ll-row"><button data-action="leave">${icons.ArrowLeft} Map select</button><button class="ll-icon" data-action="touch" title="Touch controls" aria-label="Touch controls">${icons.Gamepad2}</button>${sound}</div></div></div>`;
}
