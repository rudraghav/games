import { festivalAudio } from './venue-audio';
import { soundsOn } from '@/shared/sound';
import { isVenue } from './model/venues';
import type { Point } from './model/layout';
import {
  landmarkMix,
  landmarkSamples,
  SAMPLE_RATE,
  type Soundscape,
} from './model/destination-audio';

function startSource(context: AudioContext, id: Soundscape) {
  const gain = context.createGain();
  gain.gain.value = 0;
  const stereo = context.createStereoPanner();
  gain.connect(stereo).connect(context.destination);

  function render(accent: boolean) {
    const samples = landmarkSamples(id, accent);
    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  function play(buffer: AudioBuffer, loop: boolean) {
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = loop;
    node.connect(gain);
    node.start();
    return node;
  }

  const reply = render(true);
  const bed = play(render(false), true);
  let last = -Infinity;
  return {
    move({ level, pan }: ReturnType<typeof landmarkMix>) {
      gain.gain.setTargetAtTime(level, context.currentTime, 0.045);
      stereo.pan.setTargetAtTime(pan, context.currentTime, 0.035);
    },
    mute() {
      gain.gain.setValueAtTime(0, context.currentTime);
    },
    unlock() {
      if (context.state !== 'running') void context.resume().catch(() => undefined);
    },
    accent() {
      if (context.state !== 'running' || context.currentTime - last < 0.8) return;
      last = context.currentTime;
      play(reply, false);
    },
    stop() {
      bed.stop();
      stereo.disconnect();
    },
  };
}

export interface DestinationAudio {
  update(listener: Point, yaw: number): void;
  accent(): void;
  dispose(): void;
}

const silent: DestinationAudio = { update() {}, accent() {}, dispose() {} };

/** One landmark in an active lounge. Share the game context, never suspend it
 * when leaving the map, and retry autoplay only on a real user gesture. */
export function createDestinationAudio(id: string, hosted = false): DestinationAudio {
  if (isVenue(id) && typeof document !== 'undefined' && soundsOn())
    return festivalAudio(id, hosted);
  if (id !== 'terrace' && id !== 'garden' && id !== 'reef' && id !== 'stars') return silent;
  if (typeof document === 'undefined' || !soundsOn()) return silent;

  let disposed = false;
  let source: ReturnType<typeof startSource> | undefined;
  let mix = { level: 0, pan: 0 };
  const audible = () => !disposed && !document.hidden && soundsOn();
  const refresh = () => {
    if (audible()) source?.move(mix);
    else source?.mute();
  };
  const unlock = () => {
    if (audible()) source?.unlock();
  };

  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('storage', refresh);
  document.addEventListener('pointerup', unlock);
  document.addEventListener('keydown', unlock);
  void import('@/shared/sound-player')
    .then(({ audio }) => {
      if (disposed || !soundsOn()) return;
      source = startSource(audio(), id);
      refresh();
    })
    .catch(() => {
      // Unsupported Web Audio leaves the landmark's visual actions intact.
    });

  return {
    update(listener, yaw) {
      const next = landmarkMix(listener, yaw);
      if (mix.level === next.level && mix.pan === next.pan) return;
      mix = next;
      refresh();
    },
    accent() {
      if (audible() && mix.level > 0) source?.accent();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('storage', refresh);
      document.removeEventListener('pointerup', unlock);
      document.removeEventListener('keydown', unlock);
      source?.stop();
      source = undefined;
    },
  };
}
