// Ties the rules, the stage, the controls and the screens together.
import { nearestToSight, wrapAngle } from '../arcade-kit/angles';
import { firstPersonGame, goButton } from '../arcade-kit/first-person-game';
import type { Controls } from '../arcade-kit/first-person-input';
import type { StartGame } from '../arcade-kit/host';
import icons from '../arcade-kit/icons.json';
import { toReadout } from './readout';
import { createGame, shapes, step, type Game, type Input } from './rules';
import { LOOK_SPEED, keep, loadSaved } from './saved';
import { createStage, titleScene, type Stage } from './stage';

const MOUSE_TURN = 0.0021;
const THUMB_TURN = 0.00525;
const KEY_TURN = 2.25;
const STEEPEST = 1.4;
/** Seconds on the floor before the result appears. */
const LIE_FOR = 1.9;
/** Aim help for thumbs: how close to the crosshair, in radians, and how near, in metres. */
const HELP = { cone: 0.17, distance: 11 };

const waves = (count: number) => `${count} ${count === 1 ? 'wave' : 'waves'}`;

const mouseKeys = `<dl class="fp-keys"><dt>W A S D</dt><dd>Walk</dd><dt>Shift</dt><dd>Sprint</dd><dt>Mouse</dt><dd>Look, left button to fire, right button to aim</dd><dt>R</dt><dd>Reload</dd><dt>E</dt><dd>Hold to mend boards or buy ammo</dd><dt>Esc</dt><dd>Pause</dd></dl>`;
const touchKeys = `<dl class="fp-keys"><dt>Left thumb</dt><dd>Walk, push far to sprint</dd><dt>Right thumb</dt><dd>Look around</dd><dt>Buttons</dt><dd>Fire, aim, reload and use</dd></dl>`;

export const startYard: StartGame = (host, hostSound) => {
  const small = matchMedia('(pointer: coarse)').matches;
  const saved = loadSaved();
  const abort = new AbortController();
  const view = { yaw: 0, pitch: 0 };
  let stage: Stage | undefined,
    game: Game = titleScene(),
    fallen = 0,
    untilStep = 0;

  const shell = firstPersonGame(host, hostSound, {
    name: 'Tanker Yard',
    theme: 'ty',
    mark: 'First-person survival',
    buttons: ['aim', 'fire', 'reload'],
    frame,
    look(dx, dy, touch) {
      const turn =
        (touch ? THUMB_TURN : MOUSE_TURN) * saved.lookSpeed * (1 - 0.38 * (stage?.motion.aim ?? 0));
      turnBy(dx * turn, dy * turn);
    },
    pause() {
      if (!game.over) paused();
    },
    go(id) {
      if (id === 'play') begin();
      if (id === 'resume') enter();
      if (id === 'menu') menu();
    },
    onStop: () => stage?.sound.hush(true),
    onSound(on) {
      if (on) stage?.sound.wake();
      // The screens are quiet. Play turns the sound up again.
      stage?.sound.hush(true);
    },
    redraw() {
      stage?.resize();
      if (!shell.playing) still();
    },
  });

  function turnBy(right: number, down: number) {
    view.yaw -= right;
    view.pitch = Math.max(-STEEPEST, Math.min(STEEPEST, view.pitch - down));
  }
  /** Leans gently towards a zombie that is already close to the crosshair. */
  function help(dt: number) {
    const { p } = game;
    const targets = game.zombies
      .filter((zombie) => zombie.state !== 'dead')
      .map((zombie) => {
        const [x, y, z] = shapes(zombie)[1].c;
        const distance = Math.hypot(x - p.x, z - p.z);
        return {
          distance,
          across: wrapAngle(Math.atan2(p.x - x, p.z - z) - view.yaw),
          up: Math.atan2(y - 1.6, distance) - view.pitch,
        };
      })
      .filter((target) => target.distance < HELP.distance);
    const target = nearestToSight(targets, HELP.cone);
    if (!target) return;
    view.yaw += target.across * Math.min(1, dt * 5);
    view.pitch += target.up * Math.min(1, dt * 2.2);
  }
  function toInput(controls: Controls): Input {
    const kick = stage?.motion.kick ?? { yaw: 0, pitch: 0 };
    return {
      yaw: view.yaw + kick.yaw,
      pitch: view.pitch + kick.pitch,
      mx: controls.right,
      mz: controls.forward,
      sprint: controls.sprint,
      ads: controls.aim,
      fire: controls.down('fire'),
      reload: controls.down('reload'),
      use: controls.down('use'),
    };
  }
  function advance(dt: number, input: Input) {
    const steps = Math.max(1, Math.ceil(dt * 55));
    for (let i = 0; i < steps && !game.over; i++)
      for (const event of step(game, input, dt / steps)) {
        stage?.reactions.react(event, game);
        if (event.type === 'cleared') remember(event.wave);
      }
  }
  function footsteps(dt: number) {
    const { moving, sprinting } = game.p;
    if (moving <= 0.3) return;
    untilStep -= dt * moving;
    if (untilStep >= 0) return;
    untilStep = 0.46;
    stage?.sound.play.step(sprinting ? 1.7 : 1);
  }
  function frame(dt: number, ms: number) {
    if (!stage) return;
    stage.pace(ms);
    const controls = shell.input.read();
    let working = false;
    if (game.over) {
      fallen += dt;
      game.time += dt;
    } else {
      turnBy(controls.turn * dt * KEY_TURN, controls.tilt * dt * KEY_TURN);
      if (shell.input.touch && (controls.aim || controls.down('fire'))) help(dt);
      const input = toInput(controls);
      advance(dt, input);
      working = !!input.use && game.p.useT > 0;
      footsteps(dt);
    }
    stage.sound.ears(game.p.x, game.p.z, view.yaw);
    stage.sound.heart(dt, game.p.hp);
    stage.draw(dt, game, view, {
      fallen: game.over ? fallen : undefined,
      working,
      calm: saved.calm,
      wide: shell.input.touch,
    });
    shell.readout(toReadout(game, view.yaw, stage.motion, stage.reactions, shell.input.touch));
    if (fallen > LIE_FOR) finish();
  }
  /** One picture behind a screen, without advancing anything. */
  function still() {
    stage?.draw(0, game, view, {
      // Keeps the carbine out of the title picture, and the camera on the floor after the end.
      fallen: game.over ? fallen : game.wave || game.phase === 'fight' ? undefined : 0,
      working: false,
      calm: true,
      wide: shell.input.touch,
    });
  }
  function remember(held: number) {
    if (held <= saved.best) return;
    saved.best = held;
    keep(saved);
  }

  function enter() {
    shell.play();
    if (!stage || !shell.soundOn) return;
    stage.sound.wake();
    stage.sound.hush(false);
  }
  function begin() {
    if (!stage) return;
    game = createGame({ seed: 1 + Math.floor(Math.random() * 2e9), cap: small ? 12 : 24 });
    Object.assign(view, { yaw: 0, pitch: 0 });
    fallen = 0;
    stage.set(game);
    enter();
  }
  function menu() {
    game = titleScene();
    // Keep the zombies clear of the panel, which is below the picture on an upright phone.
    const upright = innerWidth <= 650;
    Object.assign(view, upright ? { yaw: -0.4, pitch: -0.34 } : { yaw: 0.42, pitch: 0.02 });
    fallen = 0;
    stage?.set(game);
    shell.show(
      {
        title: 'Tanker Yard',
        body: `<p>A fuel tanker has split open outside a highway dhaba. The Soaked are coming in through the windows. Hold the room for as many waves as you can.</p>${shell.input.touch ? touchKeys : mouseKeys}${saved.best ? `<p>Your best is ${waves(saved.best)} held.</p>` : ''}`,
        actions: goButton('play', `${icons.Play} Hold the dhaba`, true),
      },
      false,
    );
    still();
  }
  function paused() {
    shell.show({
      title: 'Paused',
      body: `<label class="fp-field">Look speed <output>${saved.lookSpeed.toFixed(1)}×</output><input name="lookSpeed" type="range" min="${LOOK_SPEED.min}" max="${LOOK_SPEED.max}" step="${LOOK_SPEED.step}" value="${saved.lookSpeed}"></label>
  <label class="fp-field">Less camera shake<input name="calm" type="checkbox"${saved.calm ? ' checked' : ''}></label>`,
      actions: goButton('resume', 'Keep fighting', true) + goButton('menu', 'End game'),
    });
  }
  function finish() {
    shell.show({
      title: `The dhaba fell on wave ${game.wave}`,
      body: `<p>You dropped ${game.kills} of the Soaked, ${game.heads} with head shots. ${saved.best ? `Your best is ${waves(saved.best)} held.` : 'Hold a whole wave to set your best.'}</p>`,
      actions: goButton('play', 'Try again', true) + goButton('menu', 'Main menu'),
    });
  }

  shell.screen.addEventListener('input', ({ target }) => {
    if (!(target instanceof HTMLInputElement)) return;
    if (target.name === 'calm') saved.calm = target.checked;
    if (target.name === 'lookSpeed') {
      saved.lookSpeed = target.valueAsNumber;
      const output = target.parentElement?.querySelector('output');
      if (output) output.value = `${saved.lookSpeed.toFixed(1)}×`;
    }
    keep(saved);
  });

  function loading(text: string) {
    shell.show({ title: 'Tanker Yard', body: `<p role="status">${text}</p>`, actions: '' }, false);
  }
  void createStage(shell.canvas, small, abort.signal, loading)
    .then((ready) => {
      if (!ready) return;
      stage = ready;
      menu();
    })
    .catch((error: unknown) => {
      if (!abort.signal.aborted) shell.fail(error);
    });
  return () => {
    // The stage gives up the canvas, so the page must stop using it first.
    shell.dispose();
    abort.abort();
  };
};
