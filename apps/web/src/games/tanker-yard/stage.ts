// Everything you see and hear in the yard, behind one small set of calls.
import { createCrowd } from './crowd';
import { KINDS, sculpt, type Model } from './cast';
import { createEffects } from './effects';
import { createMotion, type Pose, type View } from './motion';
import { createPicture } from './picture';
import { createReactions } from './reactions';
import { createGame, type Game, type Zombie, type ZombieState } from './rules';
import { createSound } from './sound';
import { createYard } from './yard';

const LOW_HEALTH = 45;

/** Lets the browser draw between two slow steps. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 20));

/** Four of the Soaked already at the window, for the title picture. */
export function titleScene(): Game {
  const game = createGame();
  const places: [x: number, z: number][] = [
    [-1.9, -4.98],
    [-0.7, -4.98],
    [0.4, -5.1],
    [2.1, -5.3],
  ];
  const state: ZombieState = 'break';
  game.zombies = places.map(([x, z], kind): Zombie => ({
    id: kind + 1,
    kind,
    size: 1,
    x,
    z,
    y: 0,
    yaw: 0,
    hp: 1,
    max: 1,
    state,
    t: 0,
    speed: 1,
    entry: 'window',
    lane: 1,
    walk: kind + 1,
    moving: 0,
    pain: 0,
    legs: 0,
    flinch: 0,
    crawl: false,
    headless: false,
    groanT: 99,
  }));
  for (const entry of game.entries) {
    if (entry.id === 'window') entry.boards = 3;
    if (entry.id === 'door') entry.boards = 1;
  }
  game.time = 1;
  Object.assign(game.p, { x: 0.6, z: 0.5 });
  return game;
}

/**
 * Builds the yard. Sculpting a body is slow, so this reports progress and lets the page draw
 * between bodies. Returns undefined when the visit ended before it was ready.
 */
export async function createStage(
  canvas: HTMLCanvasElement,
  small: boolean,
  signal: AbortSignal,
  progress: (text: string) => void,
) {
  const freeing: (() => void)[] = [];
  const dispose = () => {
    while (freeing.length) freeing.pop()?.();
  };
  signal.addEventListener('abort', dispose, { once: true });

  const yard = createYard();
  freeing.push(yard.dispose);
  if (small) yard.lights.sun.shadow.mapSize.set(768, 768);
  // First in line for the graphics card, so a browser that cannot draw says so at once.
  const picture = createPicture(canvas, yard.scene, yard.camera, small);
  freeing.push(picture.dispose);

  const models: Model[] = [];
  for (const [i, kind] of KINDS.entries()) {
    progress(`Waking the Soaked, ${i + 1} of ${KINDS.length}…`);
    await breathe();
    if (signal.aborted) {
      for (const model of models) model.dispose();
      return undefined;
    }
    models.push(sculpt(kind, small ? 2.3 : 1.6, small ? 1.7 : 1.15));
  }
  const crowd = createCrowd(yard.scene, models);
  freeing.push(crowd.dispose);
  const effects = createEffects(yard.scene);
  freeing.push(effects.dispose);
  const sound = createSound();
  freeing.push(sound.dispose);
  const motion = createMotion(yard);
  const reactions = createReactions({ sound: sound.play, effects, motion, yard });
  let clock = 0;

  const resize = () => effects.size(picture.resize());
  resize();
  return {
    sound,
    motion,
    reactions,
    resize,
    /** Counts the length of a frame, and trades sharpness for speed when needed. */
    pace(ms: number) {
      if (picture.sample(ms)) resize();
    },
    /** Sets the room as it stands in this game. */
    set(game: Game) {
      effects.clear();
      motion.reset();
      reactions.clear();
      for (const entry of game.entries)
        yard.boards[entry.id].forEach((board, i) => {
          board.visible = i < entry.boards;
        });
    },
    draw(dt: number, game: Game, view: View, pose: Pose) {
      clock += dt;
      crowd.draw(game.zombies, game.time);
      yard.glowStep(dt, clock);
      effects.air(dt, game.p);
      effects.step(dt);
      reactions.step(dt);
      motion.step(dt, game.p, view, pose);
      picture.draw(dt, {
        hurt: reactions.blow.strength,
        low: Math.min(1, Math.max(0, (LOW_HEALTH - game.p.hp) / LOW_HEALTH)),
        time: clock,
      });
    },
  };
}

export type Stage = NonNullable<Awaited<ReturnType<typeof createStage>>>;
