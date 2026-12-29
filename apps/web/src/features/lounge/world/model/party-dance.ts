import type { Party, PartyPulse } from '@games/api-client';
import type { DanceAudio } from '../dance-audio';
import type { LoungeWorld } from '../lounge-world';
import type { Guest } from './party-visit';

export type DanceStep = NonNullable<PartyPulse['dance']>;
export const moves = { sway: 'Sway', bounce: 'Bounce', spin: 'Spin' } satisfies Record<
  DanceStep,
  string
>;
export const moving = { sway: 'Swaying', bounce: 'Bouncing', spin: 'Spinning' } satisfies Record<
  DanceStep,
  string
>;

/** Map a server phase to the monotonic local clock. Ignore slow outliers and
 * cross the bar line by the short path, even if a phone's wall clock is wrong. */
export class DanceClock {
  constructor(private readonly cycle = 8000) {}
  private offset: number | null = null;
  private best = Infinity;
  private sampled = 0;
  sync(phase: number, sent: number, received: number) {
    const lag = received - sent;
    const { cycle } = this;
    if (lag < 0 || !Number.isFinite(lag) || phase < 0 || phase >= cycle || !Number.isInteger(phase))
      return;
    const offset = this.wrap(phase - (sent + lag / 2));
    if (this.offset === null || received - this.sampled > 12000) {
      this.offset = offset;
      this.best = lag;
    } else {
      if (lag > this.best + 100) return;
      const correction = this.wrap(offset - this.offset + cycle / 2) - cycle / 2;
      this.offset = this.wrap(this.offset + correction * (lag < this.best / 2 ? 1 : 0.25));
      this.best = Math.min(this.best, lag);
    }
    this.sampled = received;
  }
  private wrap(ms: number) {
    return ((ms % this.cycle) + this.cycle) % this.cycle;
  }
  /** Milliseconds into the cycle. */
  at = (now: number) => this.wrap(now + (this.offset ?? 0));
  beat = (now: number) => this.at(now) / 500;
}

type Dancer = Guest & { dance: DanceStep };
interface State {
  available: boolean;
  step: DanceStep | null;
  audio: 'off' | 'starting' | 'on' | 'failed';
}
const idle: State = { available: false, step: null, audio: 'off' };
type Percussion = Pick<DanceAudio, 'start' | 'update' | 'stop'>;

/** Holds just this visit's choice. A slow echo must not undo a later stop.
 * No clock ticks through React and no per-guest sound sources. */
export class DanceSession {
  private clock = new DanceClock();
  private state = idle;
  private listeners = new Set<() => void>();
  private dancers: Dancer[] = [];
  private sound?: Percussion;
  private deadline = 0;
  private offerAfter = 0;
  private timer?: ReturnType<typeof setInterval>;
  constructor(private readonly world: LoungeWorld) {}
  snapshot = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private publish(next: State) {
    this.state = next;
    for (const listen of this.listeners) listen();
  }
  beat = (now: number) => this.clock.beat(now);
  accept(party: Party, sent: number, received: number) {
    if (party.beatMs == null || received - sent >= 9000) {
      this.clear();
      return;
    }
    this.clock.sync(party.beatMs, sent, received);
    this.deadline = sent + 9500;
    // Offer to join only at the start of a new group. Never replay an
    // invitation on first paint, on reconnect or on every change of step.
    const quiet = this.state.available && !this.state.step && !this.dancers.length;
    this.dancers = party.people.filter(
      (g): g is Dancer => g.id !== this.world.selfId && Boolean(g.dance),
    );
    if (!this.state.available) this.publish({ ...idle, available: true });
    this.draw();
    if (quiet && this.dancers.length && received >= this.offerAfter) {
      this.offerAfter = received + 30000;
      return this.dancers[0];
    }
  }
  choose = (step: DanceStep | null) => {
    if (!this.state.available || this.state.step === step) return;
    this.publish({ ...this.state, step });
    this.draw();
  };
  private draw() {
    const steps = new Map(this.dancers.map((p) => [p.id, p.dance]));
    if (this.state.step) steps.set(this.world.selfId, this.state.step);
    this.world.setDancers(steps, this.beat);
  }
  expire = (now: number) => {
    if (this.state.available && now >= this.deadline) this.clear();
  };
  private mix = () => {
    const now = performance.now();
    this.expire(now);
    if (!this.sound) return;
    const { position, yaw } = this.world;
    const { step } = this.state;
    const sources = step ? [...this.dancers, { ...position, dance: step }] : this.dancers;
    this.sound.update(this.beat(now), position, sources, yaw);
  };
  async hear(sound: Percussion) {
    if (!this.state.available || this.sound) return;
    this.sound = sound;
    this.publish({ ...this.state, audio: 'starting' });
    const ready = await sound.start();
    if (sound !== this.sound) return;
    if (!ready) {
      this.silence();
      this.publish({ ...this.state, audio: 'failed' });
      return;
    }
    this.publish({ ...this.state, audio: 'on' });
    this.timer = setInterval(this.mix, 70);
    this.mix();
  }
  private silence() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.sound?.stop();
    this.sound = undefined;
  }
  mute = () => {
    this.silence();
    if (this.state.audio !== 'off') this.publish({ ...this.state, audio: 'off' });
  };
  clear = () => {
    this.silence();
    if (this.state === idle) return;
    this.clock = new DanceClock();
    this.dancers = [];
    this.publish(idle);
    this.draw();
  };
}
