import { firstPersonGame, goButton } from '../arcade-kit/first-person-game';
import type { HostSound } from '../arcade-kit/host';
import icons from '../arcade-kit/icons.json';
import { effects } from './audio';
import { botInput } from './bot';
import { heldInput, sight } from './controls';
import { createGame, stepGame } from './engine';
import { toReadout } from './hud';
import { idle, type World } from './model';
import { connect, lanAvailable } from './network';
import { createView } from './view';

type Mode = 'solo' | 'bot' | 'lan';
const isMode = (id: string): id is Mode => id === 'solo' || id === 'bot' || id === 'lan';

const mouseKeys =
  '<p><b>WASD</b> move &nbsp; <b>Mouse</b> look &nbsp; <b>Click</b> fire &nbsp; <b>R</b> reload<br><b>Shift</b> sprint &nbsp; <b>Q</b> swap &nbsp; <b>E</b> use &nbsp; <b>Esc</b> pause</p>';
const touchKeys =
  '<p>Drag left to move and right to look. Hold the crosshair to fire. Drag it to aim as you shoot.</p>';
const guide = `<div class="fp-guide"><p>Right click to aim. If the mouse stays free, drag to look or use the arrow keys. Space also fires. P opens the menu.</p>
<p>Refill at the taproom for 30 scrap. Take the outside stairs for 50 and buy armour on the roof for 100. Find the shotgun opposite the bar for 110.</p>
<p>Wait for the fuel to die down by the bus. Leave your gun and 200 scrap at the forge, then return after six seconds. The pistol has unlimited spare rounds.</p>
<p>Mira covers nearby zombies in bot practice. Stay close to a fallen teammate for 1.5 seconds to revive them. The run ends when everyone falls.</p></div>`;

const clockTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function startTown(host: HTMLElement, sound?: HostSound) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view = sight(),
    bank = effects();
  let game = createGame(),
    world: World = game.world,
    seat = 0,
    mode: Mode = 'solo',
    lobby = false,
    title = true;
  let net: ReturnType<typeof connect> | undefined;
  let bot = idle(),
    nextBot = 0;
  let scene: ReturnType<typeof createView> | undefined;

  const shell = firstPersonGame(host, sound, {
    name: 'Cinder Cross',
    theme: 'cc',
    mark: 'First-person survival',
    buttons: ['aim', 'fire', 'swap', 'reload'],
    frame,
    look: (dx, dy, touch) => view.look(dx, dy, touch, shell.input.aiming()),
    pause,
    go(id) {
      if (isMode(id)) begin(id);
      if (id === 'menu') menu();
      if (id === 'resume') enter();
      if (id === 'host') net?.start();
      if (id === 'help') toggleGuide();
    },
    onStop: bank.silence,
    onSound(on) {
      if (on) bank.unlock();
      else bank.silence();
    },
    redraw() {
      scene?.resize();
      if (!shell.playing) draw();
    },
  });

  function advance(dt: number, intent: ReturnType<typeof view.read>) {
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
  function frame(dt: number, ms: number) {
    const intent = view.read(shell.input.read(), dt, world, seat, shell.input.touch);
    if (net) net.send(intent);
    else advance(dt, intent);
    if (shell.soundOn) bank.hear(world, seat);
    scene?.pace(ms);
    scene?.draw(world, seat, dt, intent.yaw, intent.pitch, intent.aim);
    readout(intent.aim);
    if (world.over) finish();
  }
  function readout(aim: boolean) {
    shell.readout(toReadout(world, seat, { aim, bot: mode === 'bot', touch: shell.input.touch }));
  }
  /** The still picture behind a screen. */
  function draw() {
    const index = title ? 0 : seat;
    const p = world.players[index];
    scene?.draw(world, index, 0, p.yaw, p.pitch, false, title);
  }
  const help = goButton('help', `${icons.CircleHelp} Field guide`);
  function show(heading: string, body: string, actions: string, focus = true) {
    shell.show({ title: heading, body, actions, options: help }, focus);
  }
  const keys = () => (shell.input.touch ? touchKeys : mouseKeys);
  function toggleGuide() {
    const open = shell.screen.querySelector('.fp-guide');
    if (open) return open.remove();
    shell.screen.querySelector('.fp-box')?.insertAdjacentHTML('beforeend', guide);
    shell.screen.querySelector('.fp-guide')?.scrollIntoView({ block: 'nearest' });
  }

  function leave() {
    net?.close();
    net = undefined;
    lobby = false;
    seat = 0;
  }
  function menu(message?: string) {
    leave();
    title = true;
    game = createGame();
    world = game.world;
    show(
      'Cinder Cross',
      `<p>${message || 'Hold the taproom or take to the streets. Spend scrap from kills to open the roof and forge your weapon.'}</p>${keys()}`,
      goButton('solo', `${icons.Play} Play solo`, true) +
        goButton('bot', 'Play with bot') +
        (lanAvailable() ? goButton('lan', 'Join LAN') : ''),
      !!message,
    );
    draw();
  }
  function enter(capture = true) {
    title = lobby = false;
    if (shell.soundOn) bank.unlock();
    readout(false);
    shell.play(capture);
  }
  function begin(next: Mode) {
    leave();
    mode = next;
    nextBot = 0;
    bot = idle();
    bank.reset();
    if (mode === 'lan') return join();
    game = createGame(mode === 'bot' ? 2 : 1, Math.floor(Math.random() * 4294967296));
    world = game.world;
    face();
    enter();
    draw();
  }
  function face() {
    const p = world.players[seat];
    view.face(p.yaw, p.pitch);
  }
  function join() {
    lobby = true;
    show('Connecting…', '', goButton('menu', 'Leave'));
    if (shell.soundOn) bank.unlock();
    net = connect({
      waiting(id, count) {
        seat = id;
        show(
          'LAN crew',
          `<p>${count} of 4 ready. ${id ? 'Waiting for the host.' : 'Start with two or more players.'}</p>`,
          (id === 0 && count >= 2 ? goButton('host', 'Start run', true) : '') +
            goButton('menu', 'Leave'),
        );
      },
      frame(next) {
        world = next;
        if (lobby) {
          face();
          enter(false);
        }
        if (next.over) finish();
      },
      closed: menu,
    });
  }
  function finish() {
    const p = world.players[seat];
    show(
      'Overrun',
      `<p>Round ${world.round} &nbsp; / &nbsp; ${p.kills} ${p.kills === 1 ? 'kill' : 'kills'} &nbsp; / &nbsp; ${clockTime(world.time)} survived</p>`,
      goButton(mode, net ? 'Rejoin LAN' : 'Try again', true) + goButton('menu', 'Main menu'),
    );
    if (shell.soundOn) bank.over();
  }
  function pause() {
    const p = world.players[seat];
    net?.send(idle(p.yaw, p.pitch));
    show(
      net ? 'Run still live' : 'Paused',
      keys() +
        (net ? '<p>The team keeps fighting. Return within 20 seconds to stay connected.</p>' : ''),
      goButton('resume', 'Resume', true) + goButton('menu', net ? 'Leave run' : 'End run'),
    );
  }

  try {
    scene = createView(shell.canvas, still);
    menu();
  } catch (error) {
    shell.fail(error);
  }
  return () => {
    shell.dispose();
    net?.close();
    scene?.dispose();
    bank.close();
  };
}
