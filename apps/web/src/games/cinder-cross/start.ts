import { playClock } from '../arcade-kit/play-clock';
import icons from '../arcade-kit/icons.json';
import { botInput } from './bot';
import { createGame, stepGame } from './engine';
import { idle, type World } from './model';
import { createView } from './view';
import { connect, lanAvailable } from './network';
import { controls, heldInput } from './controls';
import { effects } from './audio';
import { headsUp, markup } from './hud';
import type { HostSound } from '../arcade-kit/host';

const button = (id: string, text: string, primary = false) =>
  `<button data-go="${id}" ${primary ? 'class="cc-primary"' : ''}>${text}</button>`;

export function startTown(host: HTMLElement, sound?: HostSound) {
  const root = document.createElement('div');
  root.className = 'arcade cc';
  root.innerHTML = markup;
  host.replaceChildren(root);
  const screen = root.querySelector<HTMLElement>('.cc-screen')!;
  const hud = root.querySelector<HTMLElement>('.cc-hud')!;
  const canvas = root.querySelector('canvas')!;
  const stats = headsUp(root);
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  const back = sound
    ? `<a class="cc-back" href="/#games">${icons.ArrowLeft} Games</a>`
    : '';
  let game = createGame(),
    world: World = game.world,
    seat = 0;
  let mode: 'solo' | 'bot' | 'lan' = 'solo';
  let panel = 'start';
  let net: ReturnType<typeof connect> | undefined;
  let enabled = sound?.soundsOn() ?? true;
  const bank = effects();
  let bot = idle(),
    nextBot = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view: ReturnType<typeof createView>;
  const input = controls(root, canvas, abort.signal, () => !panel, pause);
  const clock = playClock(
    abort.signal,
    (_, ms) => {
      const dt = Math.min(0.1, ms / 1000);
      const intent = input.read(dt, world, seat);
      if (net) net.send(intent);
      else {
        const steps = Math.max(1, Math.ceil(dt * 60));
        for (let i = 0; i < steps; i++) {
          if (mode === 'bot' && world.time >= nextBot) {
            bot = botInput(structuredClone(world), 1);
            nextBot = world.time + 0.1;
          }
          stepGame(game, [i ? heldInput(intent) : intent, bot], dt / steps);
          bot = heldInput(bot);
        }
      }
      if (enabled) bank.hear(world, seat);
      view.draw(world, seat, dt, intent.yaw, intent.pitch, intent.aim);
      stats(world, seat, intent.aim, mode === 'bot');
      if (world.over) finish();
    },
    pause,
    pause,
  );
  function draw() {
    const preview = panel === 'start' || panel === 'lobby';
    const index = preview ? 0 : seat;
    const p = world.players[index];
    view.draw(world, index, 0, p.yaw, p.pitch, false, preview);
  }
  function show(name: string, title: string, body: string, actions: string) {
    panel = name;
    clock.stop();
    input.release();
    bank.suspend();
    hud.hidden = true;
    screen.hidden = false;
    screen.innerHTML = `<div class="cc-box">
  ${back}<p class="cc-mark">${icons.Crosshair} First-person survival</p>
  <h1>${title}</h1>${body}
  <div class="cc-actions">${actions}</div>
  <div class="cc-options"><button data-go="audio"></button>${button('help', icons.CircleHelp + ' Field guide')}</div>
  </div>`;
    audioLabel();
    screen.scrollTop = 0;
    if (name !== 'start')
      screen.querySelector<HTMLButtonElement>('.cc-primary')?.focus({ preventScroll: true });
  }
  function audioLabel() {
    const el = screen.querySelector<HTMLButtonElement>('[data-go=audio]')!;
    el.innerHTML = enabled ? icons.Volume2 + ' Sound on' : icons.VolumeX + ' Sound off';
    el.setAttribute('aria-pressed', String(enabled));
  }
  const keys = () =>
    root.classList.contains('cc-touch')
      ? '<p>Drag left to move and right to look. Hold the crosshair to fire. Drag it to aim as you shoot.</p>'
      : '<p><b>WASD</b> move &nbsp; <b>Mouse</b> look &nbsp; <b>Click</b> fire &nbsp; <b>R</b> reload<br><b>Shift</b> sprint &nbsp; <b>Q</b> swap &nbsp; <b>E</b> use &nbsp; <b>Esc</b> pause</p>';
  function menu(message = '') {
    net?.close();
    net = undefined;
    seat = 0;
    game = createGame();
    world = game.world;
    show(
      'start',
      'Cinder Cross',
      `<p>${message || 'Hold the taproom or take to the streets. Spend scrap from kills to open the roof and forge your weapon.'}</p>${keys()}`,
      button('solo', icons.Play + ' Play solo', true) +
        button('bot', 'Play with bot') +
        (lanAvailable() ? button('lan', 'Join LAN') : ''),
    );
    draw();
  }
  function activate(capture = true) {
    panel = '';
    screen.hidden = true;
    hud.hidden = false;
    if (enabled) bank.unlock();
    if (capture) input.capture();
    stats(world, seat, false, mode === 'bot');
    clock.start();
  }
  function begin(type: typeof mode) {
    mode = type;
    seat = 0;
    net?.close();
    net = undefined;
    nextBot = 0;
    bot = idle();
    bank.reset();
    if (type === 'lan') {
      show('lobby', 'Connecting…', '', button('menu', 'Leave'));
      if (enabled) bank.unlock();
      net = connect({
        waiting(id, count) {
          seat = id;
          show(
            'lobby',
            'LAN crew',
            '<p>' +
              count +
              ' of 4 ready. ' +
              (id ? 'Waiting for the host.' : 'Start with two or more players.') +
              '</p>',
            (id === 0 && count >= 2 ? button('host', 'Start run', true) : '') +
              button('menu', 'Leave'),
          );
        },
        frame(frame) {
          world = frame;
          if (panel === 'lobby') {
            const p = world.players[seat];
            input.face(p.yaw, p.pitch);
            activate(false);
          }
          if (frame.over) finish();
        },
        closed(message) {
          menu(message);
        },
      });
      return;
    }
    game = createGame(type === 'bot' ? 2 : 1, Math.floor(Math.random() * 4294967296));
    world = game.world;
    const p = world.players[0];
    input.face(p.yaw, p.pitch);
    activate();
    draw();
  }
  function finish() {
    const p = world.players[seat];
    show(
      'over',
      'Overrun',
      `<p>Round ${world.round} &nbsp; / &nbsp; ${p.kills} kills &nbsp; / &nbsp; ${Math.floor(world.time / 60)}:${String(Math.floor(world.time % 60)).padStart(2, '0')} survived</p>`,
      button(mode, net ? 'Rejoin LAN' : 'Try again', true) + button('menu', 'Main menu'),
    );
  }
  function pause() {
    if (panel) return;
    const p = world.players[seat];
    net?.send(idle(p.yaw, p.pitch));
    show(
      'pause',
      net ? 'Run still live' : 'Paused',
      keys() +
        (net ? '<p>The team keeps fighting. Return within 20 seconds to stay connected.</p>' : ''),
      button('resume', 'Resume', true) + button('menu', net ? 'Leave run' : 'End run'),
    );
  }
  function failure() {
    clock.stop();
    panel = 'error';
    input.release();
    bank.suspend();
    net?.close();
    net = undefined;
    hud.hidden = true;
    screen.hidden = false;
    screen.innerHTML = `<div class="cc-box">${back}<h1>Graphics unavailable</h1><p>Cinder Cross needs WebGL 2. Try a browser with hardware acceleration.</p>${button('retry', 'Reload', true)}</div>`;
  }
  root.addEventListener(
    'click',
    (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go;
      switch (id) {
        case 'solo':
        case 'bot':
        case 'lan':
          begin(id);
          break;
        case 'audio':
          enabled = !enabled;
          sound?.setSounds(enabled);
          audioLabel();
          break;
        case 'pause':
          pause();
          break;
        case 'menu':
          menu();
          break;
        case 'resume':
          activate();
          break;
        case 'host':
          net?.start();
          break;
        case 'retry':
          location.reload();
          break;
        case 'help': {
          const guide = screen.querySelector('.cc-guide');
          if (guide) guide.remove();
          else {
            screen.querySelector('.cc-box')!.insertAdjacentHTML(
              'beforeend',
              `<div class="cc-guide"><p>Right click to aim. If the mouse stays free, drag to look or use the arrow keys. Space also fires. P opens the menu.</p>
      <p>Refill at the taproom for 30 scrap. Take the outside stairs for 50 and buy armour on the roof for 100. Find the shotgun opposite the bar for 110.</p>
      <p>Wait for the fuel to die down by the bus. Leave your gun and 200 scrap at the forge, then return after six seconds. The pistol has unlimited spare rounds.</p>
      <p>Mira covers nearby zombies in bot practice. Stay close to a fallen teammate for 1.5 seconds to revive them. The run ends when everyone falls.</p></div>`,
            );
            screen.querySelector('.cc-guide')?.scrollIntoView({ block: 'nearest' });
          }
          break;
        }
      }
    },
    opts,
  );
  canvas.addEventListener('webglcontextlost', failure, opts);
  try {
    view = createView(canvas, still);
    menu();
    window.addEventListener(
      'resize',
      () => {
        view.resize();
        if (panel) draw();
      },
      opts,
    );
  } catch (error) {
    console.error('Cinder Cross graphics failed', error);
    failure();
  }
  return () => {
    abort.abort();
    net?.close();
    view?.dispose();
    bank.close();
    root.remove();
  };
}
