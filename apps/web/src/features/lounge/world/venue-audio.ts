import { soundsOn } from '@/shared/sound';
import type { DestinationAudio } from './destination-audio';
import { stops } from './model/venues';
import { screenAxes } from './model/camera';
import type { Point } from './model/layout';

export function stageMix(point: Point, listener: Point, yaw: number) {
  const dx = point.x - listener.x,
    dz = point.z - listener.z;
  const { right } = screenAxes(yaw);
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance + yaw)) return { level: 0, pan: 0 };
  const u = Math.min(1, Math.max(0, (distance - 2) / 13));
  return {
    level: 0.36 * (1 - u * u * (3 - 2 * u)),
    pan: (0.77 * (dx * right.x + dz * right.z)) / Math.max(3, distance),
  };
}

/** Only the active listener owns the loops. Each stage fades out before the other peaks. */
export function festivalAudio(): DestinationAudio {
  const controller = new AbortController();
  const stages = stops.dunes.slice(0, 2).map(({ approach }, i) => ({
    approach,
    url: '/venue-audio/' + (i ? 'afterglow' : 'courtyard') + '.mp3',
    sound: null as { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode } | null,
  }));
  let listener: Point = { x: 0, z: 0 },
    yaw = 0,
    context: AudioContext | undefined;
  const active = () => !controller.signal.aborted && !document.hidden && soundsOn();
  function refresh() {
    for (const { approach, sound } of stages) {
      if (!sound || !context) continue;
      const mix = stageMix(approach, listener, yaw);
      const t = context.currentTime;
      if (!active()) {
        sound.gain.gain.setValueAtTime(0, t);
        continue;
      }
      sound.gain.gain.setTargetAtTime(mix.level, t, 0.07);
      sound.pan.pan.setTargetAtTime(mix.pan, t, 0.055);
    }
  }
  const options = { signal: controller.signal };
  function unlock() {
    if (active() && context?.state === 'suspended') void context.resume().catch(() => undefined);
  }
  document.addEventListener('visibilitychange', refresh, options);
  window.addEventListener('storage', refresh, options);
  window.addEventListener('pointerup', unlock, options);
  window.addEventListener('keydown', unlock, options);
  void import('@/shared/sound-player')
    .then(({ audio }) => {
      if (controller.signal.aborted || !soundsOn()) return;
      const ctx = (context = audio());
      for (const stage of stages) {
        void fetch(stage.url, options)
          .then(async (res) => {
            if (!res.ok) return;
            const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
            if (controller.signal.aborted) return;
            const source = ctx.createBufferSource(),
              gain = ctx.createGain(),
              pan = ctx.createStereoPanner();
            source.buffer = buffer;
            source.loop = true;
            gain.gain.value = 0;
            source.connect(gain).connect(pan).connect(ctx.destination);
            stage.sound = { source, gain, pan };
            refresh();
            source.start();
          })
          .catch(() => undefined);
      }
    })
    .catch(() => undefined);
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
