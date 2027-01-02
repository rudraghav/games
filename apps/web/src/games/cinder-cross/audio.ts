import { soundOutput } from '../arcade-kit/sound-output';
import { deathCry, renderTake, type Layer } from '../arcade-kit/sound-synthesis';
import type { Player, World } from './model';
import { cues, gunSounds, type CueName } from './sounds';

const MOST_VOICES = 12;
/** Seconds before the same sound may start again. */
const gaps: Partial<Record<string, number>> = { shot: 0.025, hit: 0.078, kill: 0.115 };
const GAP = 0.1;
const CRY_GAP = 0.86;
const ALERT_GAP = 1.8;
/** How close behind a zombie must be before you hear it. */
const ALERT_DISTANCE = 5;

type Spot = { x: number; z: number };

/** The picks of each sound differ a little, so repeats do not sound like a machine. */
export function effects() {
  const output = soundOutput({ volume: 0.65, threshold: -12 });
  const clips = new Map<string, AudioBuffer>();
  const last = new Map<string, number>();
  const takes = new Map<string, number>();
  let before: Player[] = [];
  let round = 0,
    alertAt = 0;

  function play(kind: string, id: string, layers: Layer[], level = 1, variants = 1, pan = 0) {
    const { context } = output;
    if (!context || output.voices >= MOST_VOICES) return;
    // A wave can start on the click that wakes the sound.
    if (context.state !== 'running' && !(output.waking && kind === 'wave')) return;
    const now = context.currentTime;
    if (now - (last.get(kind) ?? -Infinity) < (gaps[kind] ?? GAP)) return;
    last.set(kind, now);
    const cry = kind === 'kill' && now - (last.get('cry') ?? -Infinity) > CRY_GAP;
    if (cry) last.set('cry', now);
    const turn = cry ? 'cry' : id;
    const count = takes.get(turn) ?? 0;
    takes.set(turn, count + 1);
    const take = count % variants;
    const key = `${turn}:${take}`;
    let clip = clips.get(key);
    if (!clip) {
      const samples = cry
        ? deathCry(renderTake(layers, id, 0), take)
        : renderTake(layers, key, take);
      clip = output.encode(samples.map((sample) => sample * level));
      clips.set(key, clip);
    }
    output.play(clip, pan);
  }
  const cue = (name: CueName, variants = 1, pan = 0) =>
    play(name, name, cues[name].layers, cues[name].level, variants, pan);
  /** How far to the side a sound is heard. Something straight ahead or behind stays centred. */
  function panOf(me: Player, { x, z }: Spot) {
    const dx = x - me.x,
      dz = z - me.z;
    const across = dx * Math.cos(me.yaw) + dz * Math.sin(me.yaw);
    return (0.82 * across) / Math.hypot(dx, dz, 2);
  }
  function gun(p: Player, me: Player) {
    const sounds = gunSounds[p.gun];
    const forged = p.upgraded && p.gun !== 'pistol';
    play(
      'shot',
      `shot:${p.gun}${forged ? '+' : ''}`,
      forged ? sounds.forged : sounds.shot,
      1,
      4,
      p === me ? 0 : panOf(me, p),
    );
  }
  function own(w: World, me: Player, old: Player | undefined) {
    if (w.round !== round) cue('wave');
    if (me.kills > (old?.kills ?? 0)) cue('kill', 3);
    else if (me.hitmark > (old?.hitmark ?? 0)) cue('hit', 3);
    if (me.reload && !old?.reload) play('reload', `reload:${me.gun}`, gunSounds[me.gun].reload);
    if (old && me.hp < old.hp) cue('hurt');
    if (old && me.cash < old.cash) cue('buy');
    if (old?.forge && me.forge === 0) cue('forged');
  }
  /** Warns of an enemy approaching outside the view. */
  function behind(w: World, me: Player) {
    if (w.time < alertAt) return;
    const threat = w.zombies.find(
      (b) =>
        b.hp &&
        (b.x - me.x) * Math.sin(me.yaw) - (b.z - me.z) * Math.cos(me.yaw) < 0 &&
        Math.hypot(b.x - me.x, b.z - me.z) < ALERT_DISTANCE,
    );
    if (!threat) return;
    cue('behind', 1, panOf(me, threat));
    alertAt = w.time + ALERT_GAP;
  }
  return {
    unlock: output.open,
    silence: output.silence,
    close: output.close,
    /** The end of a run. Play it after the result screen, which silences everything else. */
    over: () => cue('over'),
    reset() {
      before = [];
      round = alertAt = 0;
    },
    /** Compares the world with the last one heard and plays what changed. */
    hear(w: World, seat: number) {
      const me = w.players[seat];
      for (const p of w.players) if (p.shots > (before[p.id]?.shots ?? 0)) gun(p, me);
      own(w, me, before[me.id]);
      behind(w, me);
      round = w.round;
      before = w.players.map((p) => ({ ...p }));
    },
  };
}
