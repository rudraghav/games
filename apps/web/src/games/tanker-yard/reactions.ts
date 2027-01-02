// What each thing that happens in the rules looks and sounds like.
import type { Effects } from './effects';
import type { Motion } from './motion';
import type { EntryWall, FloorPoint, Game, GameEvent, Vec3, Zombie } from './rules';
import type { Sound } from './sound';
import type { Yard } from './yard';

/** The direction a board flies: into the room. */
const inward: Record<EntryWall, FloorPoint> = { front: [0, 1], side: [-1, 0], back: [0, -1] };
/** Seconds before a falling body lands. */
const LANDS_AFTER = 0.56;
const MOUTH = 1.5;

const at = ({ x, z }: Zombie, y = MOUTH): Vec3 => [x, y, z];

type Scene = {
  sound: Sound['play'];
  effects: Effects;
  motion: Motion;
  yard: Pick<Yard, 'boards' | 'muzzleFlash'>;
};

export function createReactions({ sound, effects, motion, yard }: Scene) {
  let falls: { in: number; zombie: Zombie; push: Vec3 }[] = [];
  let news = { text: '', for: 0 };
  let hit: { head: boolean; for: number } | undefined;
  let blow = { bearing: 0, strength: 0 };

  const say = (text: string, seconds: number) => {
    news = { text, for: seconds };
  };

  function react(event: GameEvent, game: Game) {
    const find = (id: number) => game.zombies.find((zombie) => zombie.id === id);
    switch (event.type) {
      case 'shot': {
        sound.shot();
        const muzzle = motion.muzzle();
        effects.shot([muzzle.x, muzzle.y, muzzle.z], event.end, event.wall);
        yard.muzzleFlash.position.copy(muzzle);
        yard.muzzleFlash.intensity = 46;
        motion.shot();
        break;
      }
      case 'hit': {
        const head = event.part === 'head';
        sound.hit(event.at, head);
        effects.blood(event.at, event.dir, head ? 16 : 9);
        hit = { head: false, for: 0.14 };
        break;
      }
      case 'kill': {
        hit = { head: true, for: 0.22 };
        if (event.part === 'head') effects.blood(event.at, event.dir, 34, true);
        const zombie = find(event.id);
        if (zombie) falls.push({ in: LANDS_AFTER, zombie, push: event.dir });
        break;
      }
      case 'legs':
        effects.blood(event.at, [0, 0, 0], 20, true);
        break;
      case 'reload':
        sound.reload();
        break;
      case 'dry':
        sound.dry();
        break;
      case 'board': {
        const board = yard.boards[event.entry][event.left];
        const entry = game.entries.find(({ id }) => id === event.entry);
        if (board && entry) {
          board.visible = false;
          effects.plank(board, inward[entry.wall]);
        }
        sound.board([event.at[0], MOUTH, event.at[1]]);
        break;
      }
      case 'repair': {
        const board = yard.boards[event.entry][event.left - 1];
        if (board) board.visible = true;
        sound.nail();
        motion.tap();
        break;
      }
      case 'ammo':
        sound.buy();
        break;
      case 'wave':
        sound.wave();
        say(`Wave ${event.wave}`, 2.6);
        break;
      case 'cleared':
        sound.calm();
        say(`Wave ${event.wave} held. Mend the boards.`, 4.2);
        break;
      case 'groan':
      case 'lunge': {
        const zombie = find(event.id);
        if (!zombie) break;
        if (event.type === 'lunge') sound.lunge(at(zombie));
        else sound.groan(at(zombie), zombie.speed > 2.5);
        break;
      }
      case 'hurt': {
        sound.hurt();
        motion.blow();
        const [x, z] = event.from;
        blow = { bearing: Math.atan2(x - game.p.x, game.p.z - z), strength: 1 };
        if (event.grab) say('Grabbed!', 0.8);
        break;
      }
      case 'over':
        sound.over();
        break;
    }
  }
  return {
    react,
    step(dt: number) {
      news.for -= dt;
      blow.strength = Math.max(0, blow.strength - dt * 1.6);
      if (hit && (hit.for -= dt) <= 0) hit = undefined;
      for (const fall of falls) {
        fall.in -= dt;
        if (fall.in > 0) continue;
        const { zombie, push } = fall;
        sound.thud(at(zombie, 0.2));
        effects.splash(
          zombie.x + push[0] * 0.4,
          zombie.z + push[2] * 0.4,
          0.9 + Math.random() * 0.6,
        );
      }
      falls = falls.filter((fall) => fall.in > 0);
    },
    clear() {
      falls = [];
      news = { text: '', for: 0 };
      hit = undefined;
      blow = { bearing: 0, strength: 0 };
    },
    get news() {
      return news.for > 0 ? news.text : '';
    },
    get hit() {
      return hit;
    },
    get blow() {
      return blow;
    },
  };
}

export type Reactions = ReturnType<typeof createReactions>;
