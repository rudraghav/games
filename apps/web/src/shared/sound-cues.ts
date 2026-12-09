/**
 * The game sound kit (house-party plan C12): Codex's fifteen original cues in one style
 * (teak, brass, paper, cloth), served from `/sounds`. Pure, so the rules are unit-tested:
 * which file each cue plays and how loud (small things soft, a win the one big sound), the
 * guard that never lets two sounds land within 100 ms, and the semitone steps that keep a
 * burst of repeats from droning. Only the player (loaded once sounds are on) imports this;
 * which room changes make which sound is in `sound-moments.ts`.
 */
export type Cue =
  | 'arrive'
  | 'sit'
  | 'join'
  | 'ready'
  | 'tick'
  | 'go'
  | 'deal'
  | 'turn'
  | 'win'
  | 'lose'
  | 'clink'
  | 'cheer'
  | 'roll'
  | 'flip'
  | 'draw';

export const CUES: Record<Cue, { file: string; gain: number }> = {
  arrive: { file: 'chime-arrive.mp3', gain: 0.5 },
  sit: { file: 'sit.mp3', gain: 0.45 },
  join: { file: 'join.mp3', gain: 0.6 },
  ready: { file: 'ready.mp3', gain: 0.5 },
  tick: { file: 'count-tick.mp3', gain: 0.55 },
  go: { file: 'count-go.mp3', gain: 0.7 },
  deal: { file: 'deal.mp3', gain: 0.6 },
  turn: { file: 'your-turn.mp3', gain: 0.65 },
  win: { file: 'win.mp3', gain: 0.85 },
  lose: { file: 'lose.mp3', gain: 0.55 },
  clink: { file: 'clink.mp3', gain: 0.55 },
  cheer: { file: 'cheer-pop.mp3', gain: 0.4 },
  roll: { file: 'toy-roll.mp3', gain: 0.5 },
  flip: { file: 'toy-flip.mp3', gain: 0.5 },
  draw: { file: 'toy-draw.mp3', gain: 0.5 },
};

export const SOUNDS_PATH = '/sounds';
/** No two sounds closer than this. */
export const SOUND_GAP_MS = 100;
/** The same cue again within this is a repeat, and steps a semitone. */
export const REPEAT_MS = 1500;
const SEMITONE = 2 ** (1 / 12);

/**
 * Decides whether a cue may play now and at what pitch. A cue within `SOUND_GAP_MS` of the
 * last sound is dropped; repeats of one cue step up and down a semitone in turn
 * (as written, up, down, up…), so ten cheers never sound like one cheer ten times.
 */
export class CueGuard {
  private last = Number.NEGATIVE_INFINITY;
  private readonly recent = new Map<Cue, { at: number; count: number }>();

  /** The playback rate for this cue now, or null when it should stay silent. */
  take(cue: Cue, now: number): number | null {
    if (now - this.last < SOUND_GAP_MS) return null;
    this.last = now;
    const previous = this.recent.get(cue);
    const count = previous && now - previous.at < REPEAT_MS ? previous.count + 1 : 0;
    this.recent.set(cue, { at: now, count });
    return count === 0 ? 1 : count % 2 ? SEMITONE : 1 / SEMITONE;
  }
}
