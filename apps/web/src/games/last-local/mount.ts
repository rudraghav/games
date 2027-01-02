import { pickupHelp, touchOptions, touchPanel } from './touch-controls';
import { cacheName } from './cache';
import { boardRows, records as contractLedger, stars, bonus } from './board';
import { eliteFor } from './elites';
import { powerFor, cost } from './special';
import { radar } from './radar';
import { itinerary, newMaps } from './tour';
import { maps as sharedMaps, arcadeMaps, yard, grass } from './maps';
import { fieldPoster } from './field-terrain';
import { classicPoster } from './classic-terrain';
import { yardPoster } from './yard-poster';
import { guns } from './weapons';
import { inspectRack } from './armory';
import { gunArt } from './weapon-art';
import { soundBank } from './audio';
import { grade, treatments } from './direction';
import { clock, firstBoss, scoreRun } from './score-run';
import { hordeOf } from './hordes';
import { roleKey } from './threat-roles';
import { playfield, type Preferences } from './run';
import type { SimState } from './sim-model';
import { decision, type Choice } from './survival';
import { fieldRecords, verdict } from './field-record';
import type { Crew } from './duo-crew';
import type { DuoSession } from './duo-client';
import { lobby, inviteCode, networkEnabled } from './duo-lobby';
import { waitingRoom } from './duo-room';
import { carriedGuns, navigatePack, runMenu } from './run-menu';
import { drawPrimary, empty, gunName, owned } from './inventory';
import { bossFor } from './bosses';
import icons from '../arcade-kit/icons.json';
import atlas from './atlas.json';

type HostAudio = {
  soundsOn(): boolean;
  setSounds(value: boolean): void;
  back?: () => void;
  challenge?: { seed: number; observe?: (s: SimState, now: number) => void };
  /** Friends from a party playing one run together. Opens on their waiting room. */
  crew?: Crew;
};
type Sheet =
  'duo' | 'contracts' | 'maps' | 'armory' | 'guide' | 'settings' | 'touch' | 'pause' | 'pack';
type Icon = keyof typeof icons;
const num = (n: number) => String(n).padStart(2, '0');
const icon = (action: string, label: string, id: Icon) =>
  `<button class="ll-icon" data-action="${action}" aria-label="${label}" title="${label}">${icons[id]}</button>`;

const styles: Preferences['style'][] = ['auto', 'ember', 'ink', 'rain', 'vhs', 'jade'];
const filters = {
  auto: 'none',
  ember: 'sepia(.42) saturate(1.22)',
  ink: 'grayscale(.91) contrast(1.22)',
  rain: 'grayscale(.79) sepia(.28) hue-rotate(166deg) saturate(1.7)',
  vhs: 'grayscale(.5) sepia(.35) hue-rotate(250deg) saturate(1.5)',
  jade: 'grayscale(.7) sepia(.3) hue-rotate(105deg) saturate(1.4)',
};
const effect = {
  health: 'Max health',
  speed: 'Movement speed',
  damage: 'Damage',
  reload: 'Reload speed',
};

const poster = (arena: typeof yard, cls: string, style: Preferences['style'] = 'auto') =>
  `<img class="${cls}" style="filter:${filters[style]}" src="${arena === yard ? yardPoster() : arena === grass ? fieldPoster() : arena.overhead ? classicPoster(arena) : atlas[sharedMaps.indexOf(arena)]}" alt="" draggable="false"/>`;

// Static local content only. Never interpolate profile, network, or URL data into markup.
export function mount(host: HTMLElement, shared?: HostAudio) {
  const portable = host.dataset.edition;
  const siege = portable === 'siege';
  const arcade = portable === 'arcade' || siege;
  const clears = new Set<string>();
  const ledger = contractLedger();
  const records = fieldRecords();
  let personalBest = false,
    previousBest = 0;
  const completionKey = 'games.last-local.practice.clears';
  const prefs: Preferences = {
    arcade,
    swarm: arcade,
    siege,
    tour: siege,
    blood: true,
    style: 'auto',
    still: matchMedia('(prefers-reduced-motion:reduce)').matches,
    audio: shared?.soundsOn() ?? true,
    light: false,
    assist: true,
    touch: touchOptions(),
  };
  let maps = arcade ? arcadeMaps : sharedMaps;
  let index = siege ? maps.indexOf(newMaps[0]) : 0,
    equipped = 0,
    inspector: ReturnType<typeof inspectRack> | undefined,
    sheet: Sheet | undefined,
    paused: SimState | undefined,
    focusTarget: HTMLElement | null = null;
  const key = portable
    ? 'games.last-local.practice.v3.' + portable
    : 'games.last-local.practice.v1';
  try {
    const stored = JSON.parse(localStorage.getItem(completionKey) ?? 'null');
    if (Array.isArray(stored))
      for (const a of arcadeMaps) if (stored.includes(a.id)) clears.add(a.id);
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (saved) {
      if (styles.includes(saved.style)) prefs.style = saved.style;
      if (!portable && typeof saved.arcade === 'boolean') prefs.arcade = saved.arcade;
      if ((!portable || saved.arcade === arcade) && typeof saved.swarm === 'boolean')
        prefs.swarm = saved.swarm;
      if (typeof saved.siege === 'boolean') prefs.siege = prefs.swarm && saved.siege;
      if (typeof saved.tour === 'boolean') prefs.tour = saved.tour;
      if (typeof saved.blood === 'boolean') prefs.blood = saved.blood;
      prefs.touch = touchOptions(saved.touch);
      if (typeof saved.assist === 'boolean') prefs.assist = saved.assist;
      if (typeof saved.light === 'boolean') prefs.light = saved.light;
      if (!shared) prefs.audio = saved.audio === true;
      if (typeof saved.still === 'boolean') prefs.still = saved.still;
      maps = prefs.arcade ? arcadeMaps : sharedMaps;
      index = Math.max(
        0,
        maps.findIndex((m) => m.id === saved.map),
      );
      equipped = Math.max(
        0,
        guns.findIndex((g) => g.id === saved.gun),
      );
    }
  } catch {
    /* The game also runs with storage blocked. */
  }
  const challenge = shared?.challenge;
  if (challenge) {
    // Equal starts without overwriting the player's regular loadout or pace.
    prefs.arcade = prefs.swarm = true;
    prefs.siege = prefs.tour = false;
    maps = arcadeMaps;
    index = maps.indexOf(grass);
    equipped = 0;
  }
  const crew = shared?.crew;
  if (crew) {
    // Bring your own gun. The host picks the horde, and a team run keeps no solo settings.
    prefs.arcade = prefs.swarm = true;
    prefs.siege = prefs.tour = false;
    maps = arcadeMaps;
    index = maps.indexOf(grass);
  }
  function save() {
    if (challenge || crew) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ ...prefs, map: maps[index].id, gun: guns[equipped].id }),
      );
    } catch {
      /* Keep choices in memory. */
    }
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal },
    bank = soundBank();
  const app = document.createElement('div');
  app.className = 'arcade ll';
  app.innerHTML =
    '<div class="ll-home"></div><div class="ll-field" aria-label="Solo survival" hidden></div><section class="ll-overlay" role="dialog" aria-modal="true" aria-labelledby="ll-heading" hidden></section>';
  host.replaceChildren(app);
  const get = (sel: string) => app.querySelector<HTMLElement>(sel)!;
  const home = get('.ll-home'),
    field = get('.ll-field'),
    overlay = get('.ll-overlay');
  const audio = () =>
    icon('audio', prefs.audio ? 'Mute sound' : 'Enable sound', prefs.audio ? 'Volume2' : 'VolumeX');
  const game = playfield(
    field,
    prefs,
    bank,
    (s) => {
      const cleared = s.score ? s.run.bosses > 0 : decision(s)?.kind === 'exit';
      if (cleared && !clears.has(s.map.id)) {
        clears.add(s.map.id);
        try {
          localStorage.setItem(completionKey, JSON.stringify([...clears]));
        } catch {
          /* Session only. */
        }
      }
      previousBest = records.top(s);
      personalBest = !s.team && records.finish(s);
      paused = s;
      open('pause');
    },
    ledger.add,
    challenge?.observe,
    save,
    () => {
      if (sheet === 'pause' && paused) open('pause');
    },
    (s) => records.top(s),
  );
  let invite =
    networkEnabled() && location.hash.startsWith('#duo=') ? inviteCode(location.hash) : '';
  if (invite) {
    history.replaceState(history.state, '', location.pathname + location.search);
    prefs.arcade = true;
    maps = arcadeMaps;
    index = maps.indexOf(grass);
  }
  const team = {
    unlock() {
      if (prefs.audio) bank.unlock();
    },
    start(s: SimState, session: DuoSession) {
      invite = '';
      close(true);
      paused = undefined;
      home.hidden = true;
      field.hidden = false;
      game.startDuo(s, session);
    },
    pause(value: boolean) {
      game.peerPause(value);
    },
  };
  const room = crew && waitingRoom(overlay, crew, guns[equipped], { ...team, stopped: gather });
  /** Back to the waiting room, with the run over. */
  function gather() {
    paused = undefined;
    close(true);
    game.end();
    field.hidden = true;
    home.hidden = false;
    menu();
    open('duo');
  }
  const pair = lobby(overlay, {
    ...team,
    error(reason) {
      leave();
      open('duo', reason);
    },
  });
  const overheadCount = arcadeMaps.filter((a) => a.overhead).length;
  const mapButton = (i: number) =>
    `<button class="ll-tile" data-map="${i}" aria-pressed="${index === i}">${poster(maps[i], 'll-post')}<small>${maps[i].overhead ? '2D only' : num(i + 1)}${clears.has(maps[i].id) ? ' · Cleared' : newMaps.includes(maps[i]) ? ' · New' : ''}</small>${ledger.read(maps[i].id) ? '<span class="ll-stars">' + '★'.repeat(stars(ledger.read(maps[i].id))) + '</span>' : ''}<b>${maps[i].name}</b></button>`;
  const hordeNames = (a: (typeof maps)[number]) => {
    const names = hordeOf(a)!.sends.map(([name]) => name);
    return names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
  };
  /** One map alone in 2D is a score run. Tours, co-op and 3D are played in rounds. */
  const endless = () => prefs.arcade && (maps[index] === grass || !prefs.tour);
  const best = () => records.label({ ...prefs, map: maps[index], score: scoreRun() });
  const pace = () => (prefs.siege ? 'Siege' : prefs.swarm ? 'Swarm' : 'Classic');
  function menu() {
    const a = maps[index],
      g = guns[equipped],
      look = treatments[grade(a.id, prefs.style)];
    const power = a === grass ? undefined : powerFor(a);
    app.dataset.edition = prefs.arcade ? 'arcade' : 'modern';
    home.innerHTML = `${poster(a, 'll-back', prefs.style)}
    <header class="ll-head">
     <div class="ll-logo">${shared?.back ? '<button data-action="return" class="ll-back-games" aria-label="Back to lounge" title="Back to lounge">' + icons.ArrowLeft + '</button>' : portable ? icons.Crosshair : '<a class="ll-back-games" href="/#games" aria-label="Back to Games" title="Back to Games">' + icons.ArrowLeft + '</a>'}<strong>LAST <i>LOCAL</i></strong></div>
     <div class="ll-modes" role="group" aria-label="Edition">
        <button data-mode="modern" aria-pressed="${!prefs.arcade}">Modern 3D</button>
        <button data-mode="arcade" aria-pressed="${prefs.arcade}">Arcade 2D</button>
        <button data-action="pace" title="Switch horde size" aria-label="Horde size, ${pace()}. Switch to ${prefs.siege ? 'Classic' : prefs.swarm ? 'Siege' : 'Swarm'}">${icons.Skull}${pace()}${icons.Repeat2}</button>
     </div>
     <nav><button data-action="guide" aria-label="How to play">${icons.CircleHelp}<span>How to play</span></button>${audio()}${icon('settings', 'Settings', 'Settings2')}</nav>
    </header>
    <div class="ll-stage">
     <div class="ll-brief">
      <div class="ll-postmark"><div class="ll-loc">${icons.MapPin}${a.location}</div>${a === grass ? `<button data-action="duo">${icons.Gamepad2} Co-op</button>` : `<button data-action="contracts"  aria-label="Map contracts, ${stars(ledger.read(a.id))} of 3 complete">${icons.Trophy} Contracts ${stars(ledger.read(a.id))}/3</button>`}</div>
      <h1>${a.name}</h1>
      <p>${a.description}</p>
      ${
        !power
          ? `<div class="ll-intel">${icons.Crosshair}<div><strong>Score run · Auto fire</strong> <span>${best() || 'Keep moving. Grab guns. Every kill in a row raises your multiplier.'}</span></div></div>`
          : `<div class="ll-route">
        <button data-action="tour" aria-pressed="${prefs.tour}" title="Switch between single map survival and a 15-round World Tour">${icons.MapPin} World Tour ${icons.Repeat2}</button>
        <div class="ll-target">${
          prefs.tour
            ? '15 rounds · ' +
              itinerary(a.id)
                .map((m) => m.location.split(',')[0])
                .join(' → ')
            : endless()
              ? 'Score run · ' + (best() || bossFor(a).name + ' at ' + clock(firstBoss))
              : 'Single map · ' + bossFor(a).name + (prefs.siege ? ' ×2' : '') + ' in round 5'
        }</div>
      </div>
      <div class="ll-intel">${icons.Zap}<div><strong>${power.name} · ${cost(prefs.swarm)} kills</strong> <span>${power.hint}</span></div></div>`
      }
      <div class="ll-cta">
        <button class="ll-start" data-action="start">${icons.Play} Play solo</button>
        <button class="ll-gear" data-action="armory" aria-label="Armory, ${g.name} equipped">${gunArt(g)}<span><small>Armory</small><b>${g.name}</b></span>${icons.ChevronRight}</button>
      </div>
     </div>
     <button class="ll-grade" data-action="grade">${icons.Aperture}${look.name}</button>
    </div>
    <footer class="ll-strip">
     <div class="ll-bar"><h2>Destinations <small>${num(index + 1)} / ${maps.length}</small></h2>
      <button data-action="maps">${icons.Grid2X2} All maps</button>
      ${icon('prev', 'Previous map', 'ChevronLeft')}${icon('next', 'Next map', 'ChevronRight')}
     </div>
     <div class="ll-track">${maps.map((_, i) => mapButton(i)).join('')}</div>
    </footer>`;
    centerDestination();
  }
  // Keep the selected tile on screen when a phone turns or the browser changes size.
  function centerDestination() {
    if (home.hidden) return;
    const t = get('.ll-track'),
      target = get('.ll-tile[aria-pressed=true]');
    t.scrollLeft = target.offsetLeft - (t.clientWidth - target.offsetWidth) / 2;
  }
  function header(name: string) {
    return `<div class="ll-panel-head"><h2 id="ll-heading">${name}</h2>${icon('close', 'Close', 'X')}</div>`;
  }
  function armory() {
    inspector = inspectRack(overlay, equipped, prefs.swarm, icon('close', 'Close', 'X'), pace(), {
      map: maps[index],
      arcade: prefs.arcade,
      still: prefs.still,
      audio: prefs.audio,
    });
  }
  function settings() {
    overlay.innerHTML = `<div class="ll-panel ll-prefs">${header('Settings')}
    <button class="ll-open-touch" data-action="touch" aria-label="Controls &amp; pickups">${icons.Gamepad2}<span>Controls &amp; pickups<small>${prefs.touch.autoFire ? 'Auto fire' : 'Manual fire'} · ${prefs.touch.size} sticks</small></span>${icons.ChevronRight}</button>
    <h3>Visuals</h3>
    <p>Choose a look for every run or let each destination set the mood.</p>
    <div class="ll-styles">${styles.map((id) => `<button data-style="${id}" aria-pressed="${prefs.style === id}">${poster(maps[index], 'll-post', id)}<b>${id === 'auto' ? 'By map' : treatments[id].name}</b></button>`).join('')}</div>
    <label><input type="checkbox" data-opt="still" ${prefs.still ? 'checked' : ''}> Reduce motion</label>
    <label><input type="checkbox" data-opt="blood" ${prefs.blood ? 'checked' : ''}> Blood splashes and stains</label>
    ${prefs.arcade ? '' : '<label><input type="checkbox" data-opt="light" ' + (prefs.light ? 'checked' : '') + '> Light graphics for slower devices</label>'}
    <button class="ll-start" data-action="close">Done</button></div>`;
  }
  function open(which: Sheet, problem = '') {
    if (which === 'pack') {
      if (!paused || sheet !== 'pause' || decision(paused)) return;
      const menu = carriedGuns(paused);
      if (!menu) return;
      overlay.innerHTML = menu;
    }
    if (!sheet) focusTarget = document.activeElement as HTMLElement | null;
    sheet = which;
    home.inert = field.inert = true;
    overlay.hidden = false;
    const a = maps[index];
    if (which === 'duo' && room) room.show(header('Team run'));
    else if (which === 'duo')
      pair.show(
        header('Co-op'),
        guns[equipped],
        prefs.siege ? 'siege' : prefs.swarm ? 'swarm' : 'classic',
        invite,
        problem,
      );
    if (which === 'armory') {
      armory();
    }
    if (which === 'settings') settings();
    if (which === 'touch')
      overlay.innerHTML = touchPanel(
        header('Controls &amp; pickups'),
        prefs.touch,
        prefs.assist,
        typeof navigator.vibrate === 'function',
        !!paused?.team,
      );
    if (which === 'maps') {
      const missions = maps.filter((m) => m !== grass);
      const filters = prefs.arcade
        ? `<div class="ll-ways ll-map-filters" role="group" aria-label="Map view">
        <button data-view="all" aria-pressed="true">All · ${maps.length}</button>
        <button data-view="top" aria-pressed="false">Top-down · ${overheadCount}</button>
        <button data-view="shared" aria-pressed="false">Shared · ${sharedMaps.length}</button></div>`
        : '';
      overlay.innerHTML = `<div class="ll-panel ll-wide">${header('All maps')}${filters}<p>${missions.filter((m) => clears.has(m.id)).length} / ${missions.length} cleared · ${missions.reduce((sum, map) => sum + stars(ledger.read(map.id)), 0)}/${missions.length * 3} contracts · ${endless() ? 'Beat the boss' : 'Clear round 5'} to mark a destination.${prefs.arcade ? ' Open Field has no contracts or clear mark.' : ''}</p><div class="ll-grid">${maps.map((_, i) => mapButton(i)).join('')}</div></div>`;
    }
    if (which === 'contracts' && a !== grass)
      overlay.innerHTML = `<div class="ll-panel ll-guide">${header('Map contracts')}<h3>${a.name}</h3>
      <p>Earn ${bonus} scrap per contract each run. Stars stay on this device.</p>
      ${boardRows(a, prefs.swarm, ledger.read(a.id))}
      <div class="ll-layout">${radar(a)}<p>${a.eventHint}</p></div>
      <p><b>${endless() ? 'Leads each horde' : 'Round 2'} · ${eliteFor(a).name}</b> · ${eliteFor(a).hint}</p>
      <button class="ll-start" data-action="close">Back to loadout</button></div>`;
    if (which === 'guide')
      overlay.innerHTML = `<div class="ll-panel ll-guide">${header('How to play')}
    <div class="ll-ways" role="group" aria-label="Controls">
    <button data-input="touch" aria-pressed="${matchMedia('(pointer:coarse)').matches}">Touch</button>
    <button data-input="keys" aria-pressed="${!matchMedia('(pointer:coarse)').matches}">Mouse & keys</button></div>
    <div class="ll-touch-help">
    <p>${prefs.touch.position === 'floating' ? 'Drag anywhere on the left half to move.' : 'Push the left stick to move.'} ${prefs.touch.autoFire ? 'Hold the left stick to fire at visible enemies. Use the right stick to take over. Lift both thumbs to stop.' : 'Use the right stick to aim. Push farther and hold to fire. Return to the centre or lift to stop.'} Adjust Controls &amp; pickups in Settings or Pause.</p>
    <dl><dt>Dodge</dt><dd>Tap Dodge, or lift and quickly retouch the move stick</dd><dt>Solo loot</dt><dd>${pickupHelp(prefs.touch, true)}</dd>${a === grass ? '' : '<dt>Use</dt><dd>Tap the prompt at a gate or station</dd>'}<dt>Cycle</dt><dd>Tap Next to change guns in solo play</dd><dt>Swap</dt><dd>Tap the spare gun</dd><dt>Reload</dt><dd>Tap the ammo counter</dd>${a === grass ? '' : '<dt>Local power</dt><dd>Tap the charged power</dd>'}<dt>Pause</dt><dd>Tap the pause icon</dd></dl></div>
    <div class="ll-keys-help">
    <p>Move with WASD. Aim with the mouse or arrow keys, including diagonals. Hold left click or Space to fire. Press G to toggle automatic fire.</p>
    <dl><dt>Move</dt><dd>WASD</dd><dt>Dodge</dt><dd>Shift or right click</dd><dt>Solo loot</dt><dd>${pickupHelp(prefs.touch, false)}</dd>${a === grass ? '' : '<dt>Use</dt><dd>E at a gate or station</dd>'}<dt>Cycle guns</dt><dd>Z / X or scroll wheel in solo play</dd><dt>Sidearm</dt><dd>Q</dd><dt>Reload</dt><dd>R</dd>${a === grass ? '' : '<dt>Local power</dt><dd>F</dd>'}<dt>Pause</dt><dd>Esc or P</dd></dl></div>
    <p>In solo play, automatic pickups pack new guns without changing your weapon. Pause and choose Guns to equip one on resume. Cycling skips empty guns until you find ammo.</p>
    <p><b>Gravity collapse</b> · Pull enemies together with Little Planet. Switch to Firecracker and blast them within 1.8 seconds for 24 extra damage per marked enemy.${a === grass ? '' : ' A forged Supernova can do both in two shots.'} Try it in the Armory.</p>
    <p><b>Ice shatter</b> · In solo play, chill a target, then hit it with a non-freezing shotgun, revolver, railgun or marksman rifle. A blue diamond marks the opening. Shards hit nearby enemies in the open. Try the combo in the Armory.</p>
    <p>Brackets mark the first enemy in your sights. A red arc shows where a hit came from. Amber marks below you mean your magazine is almost empty.</p>
    <h3>Know your enemies</h3>
    <p>${roleKey(a === grass)}</p>
    <h3>${prefs.arcade ? 'Arcade 2D' : 'Modern 3D'} · ${pace()}</h3>
    ${a.overhead ? '<p><b>Round 1</b> · Green crawlers lunge in short bursts. <b>Round 2</b> · Sidestep a sprinter’s dashed line and watch your flanks. <b>Round 3</b> · Circle behind blue plates or use piercing rounds.</p>' : ''}
    ${
      a === grass
        ? `<h3>Open Field</h3>
    <p>Run in any direction in solo play. Hordes approach from beyond the screen. From round 3, sidestep the amber lane when a striped brute commits to a rush. Freezing it stops the charge. Pause for a map of nearby supplies. In co-op, stay in the shared arena and use Take or E to trade guns.</p>
    <p>Playing alone is one long score run. The crowd never stops and grows every minute. Kills in a row raise your multiplier up to ×8. A bite lowers it by one, and it runs out if you stop killing. Every half minute brings a surprise with new guns on the far side of it. Auto fire is on until you change it.</p>
    <p>Choose Classic for a slower start, Swarm for big groups or Siege for the largest hordes. Co-op is played in rounds, with 1.5 seconds between them.</p>`
        : `
    ${
      endless()
        ? `<p><b>Score run</b> · Alone on one map, the fight never stops. The crowd comes through the gates and grows every minute. Kills in a row raise your multiplier up to ×8. A bite lowers it by one, and it runs out if you stop killing.</p>
    <p>Every half minute a gate glows red and a bigger horde follows. Here that is ${hordeNames(a)}. Every third one is ${bossFor(a).name}. Each leaves a new gun on the far side of the map. Auto fire is on until you change it.</p>
    <p>Classic sends the smallest crowd, Swarm a busy one and Siege the largest. Change the horde size beside the edition buttons.</p>`
        : `<p>${prefs.siege ? 'Siege is the hardest. It opens with 144 enemies and sends a second boss every fifth round. A crowd touching you hurts more than one enemy, so keep a way out.' : prefs.swarm ? 'Swarm is harder than Classic. Large packs come from the opening seconds, and a crowd touching you hurts more than one enemy. Lethal hits punch through and reloads are faster.' : 'Classic is the easiest. It builds from smaller groups, leaving you time to learn the map.'} Change the horde size beside the edition buttons.</p>${prefs.arcade ? '' : `<p><b>Modern 3D</b> · Each round comes through the gates in pushes: ${hordeNames(a)}. A gate glows red before a push uses it. Every push is bigger than the last. Stay in one place for long and the next one comes from both sides.</p>`}<p>Keep moving and shoot behind you. Choose upgrades after rounds 2 and 4. Every fifth round you can extract. Stay on a single map to fight endlessly.</p>`
    }<h3>World Tour</h3><p>Turn on World Tour to visit three destinations in 15 rounds. After each boss wave, travel with your gun, scrap and upgrades. Health and ammo refill. Shop perks and local powers change with each map.</p>

    ${a === yard ? '<h3>Signal Yard</h3><p>Fire through the side barricades. When the opening is clear, stand next to it for 1.2 seconds to repair it. You can shoot while repairing. Keep an eye on the south entrance.</p>' : ''}
    <h3>${icons.Zap} ${powerFor(a).name}</h3><p>Charge with ${cost(prefs.swarm)} kills. ${powerFor(a).hint} Hold one charge at a time.</p>
    <p>Run over scrap, shields and health. Only your backup pistol, Keepsake, has unlimited reserves.</p>
    <h3>${icons.Hammer} The forge</h3><p>Deposit your gun for 200 scrap. Survive six seconds with your pistol, then circle back to collect <b>${guns[equipped].evo}</b>.</p>
    <h3>${icons.Crosshair} ${cacheName(a.id)}</h3>
    <p>Shoot the gold seal by the event zone, then collect the drop. It gives health first, then ammo if needed, otherwise scrap. A fresh supply arrives ${endless() ? 'every half minute' : 'each round'}.</p>
    <h3>${icons.Skull} ${eliteFor(a).name} · ${endless() ? 'Leads each horde' : 'Round 2'}</h3><p>${eliteFor(a).hint} Pause to check your three map contracts. Each pays ${bonus} scrap.</p>
    <h3>${icons.Skull} ${bossFor(a).name} · ${endless() ? 'Every third horde' : 'Round 5'}</h3>
    <p>${bossFor(a).hint} Shoot while the gold ring is shrinking for +45 damage on your next direct hit. Bait a rush into a wall for +75 instead. Dodge toward movement, or toward your aim when still. On touch you can lift and quickly press the movement stick again.</p>
    <h3>${a.name}</h3><div class="ll-layout">${radar(a)}<p>${a.eventHint} Spend 50 scrap to open the gate, 30 to refill, or 100 at the shop for <b>${a.perk}</b> (${effect[a.perkKind].toLowerCase()}) and ammo.</p></div>
    `
    }
    <h3>Quick reload</h3>
    <p>Press R or tap ammo as the marker crosses the green strip to finish early. You get one try per reload. Miss it and your gun reloads normally.</p>
    <button class="ll-start" data-action="close">Got it</button></div>`;
    if (which === 'pause' && paused)
      overlay.innerHTML = runMenu(
        paused,
        audio(),
        game.objectives(),
        paused.team || (!paused.score && paused.map !== grass)
          ? ''
          : paused.score && paused.over
            ? verdict(paused, previousBest, personalBest)
            : records.label(paused, personalBest),
        game.graphics(),
        game.interruption(),
      );
    if (which === 'pause' && challenge) {
      const exit = overlay.querySelector('button[data-action=leave]');
      if (exit) exit.textContent = 'Back to lounge';
      overlay.querySelector('button[data-action=start]')?.remove();
    }
    if (which === 'pause' && room) {
      const exit = overlay.querySelector('button[data-action=leave]');
      if (exit) exit.textContent = 'Back to party';
      const again = overlay.querySelector('button[data-action=duo]');
      if (again) again.textContent = 'Back to the team';
    }
    if (which === 'maps')
      overlay.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
    const first = which === 'armory' ? 'select' : 'button:not([data-action="retry-3d"])';
    // A sheet may already have picked the button that matters.
    if (!overlay.contains(document.activeElement))
      overlay.querySelector<HTMLElement>(first)?.focus({ preventScroll: true });
  }
  function close(playing = false) {
    if ((sheet === 'touch' || sheet === 'pack') && !playing && paused && !paused.over) {
      const fromPack = sheet === 'pack';
      open('pause');
      if (fromPack) overlay.querySelector<HTMLElement>('[data-action="pack"]')?.focus();
      return;
    }
    if (room && !playing) {
      if (sheet === 'duo') return shared?.back?.();
      if (sheet === 'armory') {
        inspector?.stop();
        inspector = undefined;
        return open('duo');
      }
    }
    if (sheet === 'duo' && !playing) pair.dispose();
    inspector?.stop();
    inspector = undefined;
    sheet = undefined;
    overlay.hidden = true;
    overlay.replaceChildren();
    home.inert = field.inert = false;
    if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
  }
  function select(i: number) {
    index = (i + maps.length) % maps.length;
    save();
    close();
    menu();
  }
  function leave() {
    if ((challenge || room) && shared?.back) return shared.back();
    pair.dispose();
    paused = undefined;
    close();
    game.end();
    field.hidden = true;
    home.hidden = false;
    menu();
  }
  function settle(value: Choice) {
    if (!paused || !game.choose(value)) return;
    if (paused.over) {
      open('pause');
      return;
    }
    resume();
  }
  function resume() {
    if (!paused || paused.over || decision(paused)) return;
    if (sheet === 'pack') {
      const choice = overlay.querySelector<HTMLElement>('[data-packed][aria-pressed="true"]');
      if (choice?.dataset.packed) drawPrimary(paused, choice.dataset.packed);
    }
    close(true);
    paused = undefined;
    game.resume();
  }
  overlay.addEventListener(
    'change',
    (e) => {
      const n = e.target;
      if (n instanceof HTMLSelectElement) inspector?.filter();
      if (n instanceof HTMLInputElement) {
        if (n.dataset.opt === 'autoFire') {
          prefs.touch.autoFire = n.checked;
          prefs.touch.firePicked = true;
        }
        if (n.dataset.opt === 'autoGuns') prefs.touch.autoGuns = n.checked;
        if (n.dataset.opt === 'autoAmmo') prefs.touch.autoAmmo = n.checked;
        if (n.dataset.opt === 'haptics') prefs.touch.haptics = n.checked;
        if (n.dataset.opt === 'still') prefs.still = n.checked;
        if (n.dataset.opt === 'assist') prefs.assist = n.checked;
        if (n.dataset.opt === 'blood') prefs.blood = n.checked;
        if (n.dataset.opt === 'light') prefs.light = n.checked;
        save();
      }
    },
    opts,
  );
  app.addEventListener(
    'click',
    (e) => {
      const node = e.target as HTMLElement;
      const b = node.closest('button');
      if (!b) {
        if (node === overlay && sheet !== 'pause' && !(room && sheet === 'duo')) close();
        return;
      }
      const d = b.dataset;
      if (d.packed && paused && sheet === 'pack') {
        const selected = owned(paused.player, d.packed);
        if (!selected || empty(selected)) return;
        overlay
          .querySelector('[data-packed][aria-pressed="true"]')
          ?.setAttribute('aria-pressed', 'false');
        const prior = overlay.querySelector<HTMLElement>('[data-packed][tabindex="0"]');
        if (prior) prior.tabIndex = -1;
        b.tabIndex = 0;
        b.setAttribute('aria-pressed', 'true');
        get('[data-picked]').textContent = gunName(selected);
        return;
      }
      if (d.stick === 'size' || d.stick === 'position') {
        const next = touchOptions({ ...prefs.touch, [d.stick]: d.value });
        Object.assign(prefs.touch, next);
        const preview = get('.ll-pad-preview');
        preview.dataset[d.stick] = next[d.stick];
        for (const option of overlay.querySelectorAll<HTMLElement>('[data-stick]'))
          if (option.dataset.stick === d.stick)
            option.setAttribute('aria-pressed', String(option === b));
        save();
        return;
      }
      if (d.view) {
        for (const tab of overlay.querySelectorAll<HTMLElement>('[data-view]'))
          tab.setAttribute('aria-pressed', String(tab === b));
        for (const tile of overlay.querySelectorAll<HTMLElement>('[data-map]')) {
          const top = !!maps[Number(tile.dataset.map)].overhead;
          tile.hidden = d.view !== 'all' && (d.view === 'top') !== top;
        }
        return;
      }
      if (d.input) {
        for (const input of overlay.querySelectorAll<HTMLElement>('[data-input]'))
          input.setAttribute('aria-pressed', String(input === b));
        return;
      }
      if (d.action === 'tour') {
        prefs.tour = !prefs.tour;
        save();
        menu();
        get('[data-action=tour]').focus({ preventScroll: true });
        return;
      }
      if (d.mode || d.action === 'pace') {
        if (d.mode) {
          if ((d.mode === 'arcade') === prefs.arcade) return;
          const current = maps[index];
          prefs.arcade = d.mode === 'arcade';
          maps = prefs.arcade ? arcadeMaps : sharedMaps;
          index = Math.max(0, maps.indexOf(current));
          if (!prefs.siege) prefs.swarm = prefs.arcade;
        } else if (prefs.siege) prefs.siege = prefs.swarm = false;
        else if (prefs.swarm) prefs.siege = true;
        else prefs.swarm = true;
        save();
        menu();
        get(d.mode ? '[data-mode="' + d.mode + '"]' : '[data-action="pace"]').focus({
          preventScroll: true,
        });
        return;
      }
      if (d.choice && paused) {
        if (d.choice === 'continue' || d.choice === 'leave' || d.choice === 'skip')
          settle(d.choice);
        else {
          const options = decision(paused);
          const mod = options?.kind === 'mods' && options.options.find((id) => id === d.choice);
          if (mod) settle(mod);
        }
        return;
      }
      if (d.map !== undefined) {
        select(Number(d.map));
        return;
      }
      if (
        inspector &&
        (d.gunIndex !== undefined ||
          d.preview ||
          d.step ||
          d.action === 'rack' ||
          d.action === 'test-fire' ||
          d.action === 'drill')
      ) {
        inspector.click(b);
        return;
      }
      if (d.style !== undefined) {
        prefs.style = styles.find((x) => x === d.style) ?? 'auto';
        save();
        menu();
        for (const style of overlay.querySelectorAll<HTMLElement>('[data-style]'))
          style.setAttribute('aria-pressed', String(style === b));
        get('[data-style="' + prefs.style + '"]').focus({ preventScroll: true });
        return;
      }
      switch (d.action) {
        case 'return':
          shared?.back?.();
          break;
        case 'prev':
        case 'next':
          select(index + (d.action === 'next' ? 1 : -1));
          get('[data-action="' + d.action + '"]').focus({ preventScroll: true });
          break;
        case 'duo':
          if (room) {
            gather();
            break;
          }
          if (paused) leave();
          if (maps[index] === grass) open('duo');
          break;
        case 'start':
          close();
          paused = undefined;
          home.hidden = true;
          field.hidden = false;
          game.start(maps[index], guns[equipped]);
          break;
        case 'leave':
          leave();
          break;
        case 'retry-3d':
          if (sheet !== 'pause' || !paused || paused.over || decision(paused)) return;
          game.retry3D();
          open('pause');
          if (overlay.querySelector('[data-action="retry-3d"]')) {
            const info = get('.ll-graphics');
            info.textContent = '3D still unavailable · Continue in Light graphics';
          }
          break;
        case 'resume':
          resume();
          break;
        case 'equip':
          if (!inspector) return;
          equipped = inspector.chosen();
          save();
          room?.bring(guns[equipped]);
          close();
          if (room) break;
          menu();
          get('[data-action=armory]').focus({ preventScroll: true });
          break;
        case 'close':
          close();
          break;
        case 'audio':
          prefs.audio = !prefs.audio;
          if (prefs.audio) {
            bank.unlock();
            bank.suspend();
          } else bank.close();
          shared?.setSounds(prefs.audio);
          save();
          b.outerHTML = audio();
          break;
        case 'grade':
          open('settings');
          break;
        case 'touch':
        case 'pack':
        case 'settings':
        case 'armory':
        case 'maps':
        case 'contracts':
        case 'guide':
          open(d.action);
          break;
      }
    },
    opts,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (shared?.back && e.key === 'Escape' && !sheet && !home.hidden) {
        e.preventDefault();
        shared.back();
        return;
      }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        sheet === 'pack' &&
        e.target instanceof HTMLButtonElement &&
        navigatePack(e.key, e.target)
      ) {
        e.preventDefault();
        return;
      }
      if (e.repeat) return;
      if (sheet === 'pause' && paused && /^Digit[1-4]$/.test(e.code)) {
        const options = decision(paused);
        if (options?.kind === 'mods') {
          const id = e.code === 'Digit4' ? 'skip' : options.options[Number(e.code.at(-1)) - 1];
          if (id) {
            e.preventDefault();
            settle(id);
          }
        }
        return;
      }
      if (e.code === 'KeyP' && sheet === 'pack') {
        e.preventDefault();
        resume();
        return;
      }
      if ((e.key === 'Escape' || (e.code === 'KeyP' && sheet === 'pause')) && sheet) {
        if (sheet === 'pause') {
          if (!paused?.over) resume();
          else if (room) gather();
          else leave();
        } else if (!inspector?.back()) close();
        e.preventDefault();
      } else if (!sheet && !home.hidden && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
        select(index + (e.code === 'ArrowLeft' ? -1 : 1));
      }
    },
    { ...opts, capture: true },
  );
  if (challenge) {
    home.hidden = true;
    field.hidden = false;
    game.start(grass, guns[0], challenge.seed);
  } else menu();
  if (invite || room) open('duo');
  window.addEventListener(
    'resize',
    () => {
      centerDestination();
      inspector?.resize();
    },
    opts,
  );
  return () => {
    abort.abort();
    inspector?.stop();
    pair.dispose();
    room?.dispose();
    game.destroy();
    bank.close();
    app.remove();
  };
}
