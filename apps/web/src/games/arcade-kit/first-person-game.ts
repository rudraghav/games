import icons from './icons.json';
import { firstPersonInput } from './first-person-input';
import { headsUp, headsUpMarkup, type TouchButton } from './heads-up';
import type { HostSound } from './host';
import { playClock } from './play-clock';

/** The longest step a game is asked to take, so a stall never throws the player across the map. */
const LONGEST_STEP = 0.1;

const isTyping = (target: EventTarget | null) => target instanceof HTMLInputElement;

export type Screen = {
  title: string;
  /** Trusted markup: paragraphs, fields and lists. */
  body?: string;
  actions: string;
  /** More controls beside the sound switch. */
  options?: string;
};

type Setup = {
  name: string;
  /** The class that carries this game's colours and type. */
  theme: string;
  mark: string;
  buttons: readonly TouchButton[];
  /** One frame of play: the seconds to advance and the real length of the frame. */
  frame(dt: number, ms: number): void;
  look(dx: number, dy: number, touch: boolean): void;
  /** The player stopped, or the browser did. Show a screen. */
  pause(): void;
  /** A button with `data-go` was pressed. */
  go(id: string): void;
  /** Play stopped for a screen. */
  onStop(): void;
  onSound(on: boolean): void;
  /** Draw the still picture behind a screen again. */
  redraw(): void;
};

/** A button that calls `go` with its id. */
export const goButton = (id: string, text: string, primary = false) =>
  `<button data-go="${id}"${primary ? ' class="fp-primary"' : ''}>${text}</button>`;

/**
 * Everything a first-person game has apart from the game: the canvas, the readouts, the controls,
 * the clock, the screens, the sound switch, the failure page and the clean-up.
 */
export function firstPersonGame(host: HTMLElement, sound: HostSound | undefined, setup: Setup) {
  const root = document.createElement('div');
  root.className = `arcade fp ${setup.theme}`;
  root.innerHTML = `<canvas class="fp-world" aria-label="${setup.name}, first-person view"></canvas>
${headsUpMarkup(setup.buttons)}<div class="fp-screen"></div>`;
  host.replaceChildren(root);
  const canvas = root.querySelector('canvas')!,
    hud = root.querySelector<HTMLElement>('.fp-hud')!,
    screen = root.querySelector<HTMLElement>('.fp-screen')!;
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  // A file opened on its own has no Games page to return to.
  const back = sound ? `<a class="fp-back" href="/#games">${icons.ArrowLeft} Games</a>` : '';
  let playing = false,
    broken = false,
    soundOn = sound?.soundsOn() ?? true;

  const pause = () => {
    if (playing) setup.pause();
  };
  const input = firstPersonInput({
    root,
    canvas,
    signal: abort.signal,
    active: () => playing,
    pause,
    look: setup.look,
  });
  const clock = playClock(
    abort.signal,
    (_, ms) => setup.frame(Math.min(LONGEST_STEP, ms / 1000), ms),
    pause,
    pause,
  );

  function stop() {
    playing = false;
    clock.stop();
    input.release();
    hud.hidden = true;
    screen.hidden = false;
    setup.onStop();
  }
  function labelSound() {
    const el = screen.querySelector('[data-go=sound]');
    if (!el) return;
    el.innerHTML = soundOn ? `${icons.Volume2} Sound on` : `${icons.VolumeX} Sound off`;
    el.setAttribute('aria-pressed', String(soundOn));
  }
  /** Stops play and shows a screen. The first one leaves the focus where the page had it. */
  function show({ title, body = '', actions, options = '' }: Screen, focus = true) {
    if (broken) return;
    stop();
    screen.innerHTML = `<div class="fp-box">
  ${back}<p class="fp-mark">${icons.Crosshair} ${setup.mark}</p>
  <h1>${title}</h1>${body}
  <div class="fp-actions">${actions}</div>
  <div class="fp-options"><button data-go="sound"></button>${options}</div>
  </div>`;
    labelSound();
    screen.scrollTop = 0;
    if (focus) screen.querySelector<HTMLElement>('.fp-primary')?.focus({ preventScroll: true });
  }
  /** Starts or resumes play. Pass false when no click led here: the browser would refuse the mouse. */
  function play(capture = true) {
    if (broken) return;
    playing = true;
    screen.hidden = true;
    hud.hidden = false;
    if (capture) void input.capture();
    clock.start();
  }
  function fail(error?: unknown) {
    if (error) console.error(`${setup.name} graphics failed`, error);
    stop();
    broken = true;
    screen.innerHTML = `<div class="fp-box">${back}<h1>Graphics unavailable</h1><p>${setup.name} needs WebGL 2. Try a browser with hardware acceleration.</p><div class="fp-actions">${goButton('reload', 'Reload', true)}</div></div>`;
  }

  // Space also fires. Held past the end of a run, its repeats must not press the focused button.
  root.addEventListener(
    'keydown',
    (event) => {
      if (!playing && event.repeat && event.code === 'Space') event.preventDefault();
    },
    opts,
  );
  root.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element) || isTyping(event.target)) return;
      const id = event.target.closest<HTMLElement>('[data-go]')?.dataset.go;
      if (!id) return;
      if (id === 'sound') {
        soundOn = !soundOn;
        sound?.setSounds(soundOn);
        labelSound();
        setup.onSound(soundOn);
      } else if (id === 'reload') location.reload();
      else if (id === 'pause') pause();
      else setup.go(id);
    },
    opts,
  );
  canvas.addEventListener('webglcontextlost', () => fail(), opts);
  window.addEventListener('resize', () => setup.redraw(), opts);

  return {
    root,
    canvas,
    screen,
    input,
    readout: headsUp(root),
    show,
    play,
    fail,
    get playing() {
      return playing;
    },
    get soundOn() {
      return soundOn;
    },
    dispose() {
      playing = false;
      abort.abort();
      root.remove();
    },
  };
}
