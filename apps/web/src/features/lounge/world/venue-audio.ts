import { recordAt } from './model/house-activities';
import { crackleLevel } from './model/fireside';
import { setFireLevel, soundsOn } from '@/shared/sound';
import type { DestinationAudio } from './destination-audio';
import { stops, type Venue } from './model/venues';
import { screenAxes } from './model/camera';
import type { Point } from './model/layout';

export function stageMix(point: Point, listener: Point, yaw: number, fade = 13) {
  const dx = point.x - listener.x,
    dz = point.z - listener.z;
  const { right } = screenAxes(yaw);
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance + yaw)) return { level: 0, pan: 0 };
  const u = Math.min(1, Math.max(0, (distance - 2) / fade));
  return {
    level: 0.36 * (1 - u * u * (3 - 2 * u)),
    pan: (0.77 * (dx * right.x + dz * right.z)) / Math.max(3, distance),
  };
}

/** Only the active listener owns the loops. Each stage fades out before the other peaks. */
export function festivalAudio(
  zone: Venue = 'dunes',
  /** The party has its own DJ. Keep the fire, leave the stages quiet. */
  hosted = false,
): DestinationAudio {
  const controller = new AbortController();
  // Every venue but the palace has one fire and a deck where people pick the record.
  const house = zone !== 'dunes';
  const bonfire = stops[zone].find((s) => s.id === 'firepit') ?? stops.dunes[0];
  const fade = zone === 'frat' ? 7 : 13;
  const sources = hosted
    ? []
    : house
      ? stops[zone].filter((s) => s.id === 'dj' || s.id === 'loft')
      : stops.dunes.slice(0, 2);
  const stages = Array.from({ length: sources.length ? 2 : 0 }, (_, i) => ({
    url: '/venue-audio/' + (i ? 'afterglow' : 'courtyard') + '.mp3',
    pending: false,
    retryAfter: 0,
    sound: null as { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode } | null,
  }));
  let listener: Point = { x: 0, z: 0 },
    yaw = 0,
    context: AudioContext | undefined;
  const active = () => !controller.signal.aborted && !document.hidden && soundsOn();
  // Fetch on entering earshot. Reuse each loop across decks and visits.
  async function load(stage: (typeof stages)[number]) {
    stage.pending = true;
    try {
      const { audio } = await import('@/shared/sound-player');
      if (!active()) return;
      const ctx = (context ??= audio());
      const res = await fetch(stage.url, options);
      if (!res.ok) throw new Error();
      const data = await res.arrayBuffer();
      if (controller.signal.aborted) return;
      const buffer = await ctx.decodeAudioData(data);
      if (controller.signal.aborted) return;
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        pan = ctx.createStereoPanner();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(pan).connect(ctx.destination);
      source.start();
      stage.sound = { source, gain, pan };
      refresh();
    } catch {
      stage.retryAfter = Date.now() + 30000;
    } finally {
      stage.pending = false;
    }
  }
  let fire = 0;
  function refresh() {
    if (house) {
      const level = active()
        ? crackleLevel(1.22 * Math.hypot(listener.x - bonfire.x, listener.z - bonfire.z))
        : 0;
      if (Math.abs(fire - level) >= 0.02 || (!level && fire)) {
        fire = level;
        setFireLevel(level);
      }
    }
    const audible = active();
    for (const [i, stage] of stages.entries()) {
      const { sound } = stage;
      if (!audible) {
        if (sound && context) sound.gain.gain.setValueAtTime(0, context.currentTime);
        continue;
      }
      // One looping source per track. If both decks play it, pan toward
      // the nearer deck, without doubling the level.
      let mix = { level: 0, pan: 0 };
      for (const { id, approach } of sources) {
        const record = id === 'dj' || id === 'loft' ? recordAt(id) : id === 'palace' ? 0 : 1;
        if (record !== i) continue;
        const here = stageMix(approach, listener, yaw, fade);
        if (here.level > mix.level) mix = here;
      }
      if (!sound || !context) {
        if (mix.level > 0 && !stage.pending && Date.now() >= stage.retryAfter) void load(stage);
        continue;
      }
      const t = context.currentTime;
      sound.gain.gain.setTargetAtTime(mix.level, t, 0.07);
      sound.pan.pan.setTargetAtTime(mix.pan, t, 0.055);
    }
  }
  const options = { signal: controller.signal };
  function unlock() {
    if (active() && context?.state === 'suspended') void context.resume().catch(() => undefined);
  }
  document.addEventListener('visibilitychange', refresh, options);
  if (house) window.addEventListener('house-record', refresh, options);
  window.addEventListener('storage', refresh, options);
  window.addEventListener('pointerup', unlock, options);
  window.addEventListener('keydown', unlock, options);
  return {
    update(p, rotation) {
      listener = p;
      yaw = rotation;
      refresh();
    },
    accent() {
      if (active()) unlock();
    },
    dispose() {
      controller.abort();
      if (house) setFireLevel(0);
      for (const stage of stages) {
        if (!stage.sound) continue;
        const { source, gain, pan } = stage.sound;
        source.stop();
        source.disconnect();
        gain.disconnect();
        pan.disconnect();
        stage.sound = null;
      }
    },
  };
}
