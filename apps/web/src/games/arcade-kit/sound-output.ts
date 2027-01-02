import { sampleRate } from './sound-synthesis';

export type OutputLevels = { volume: number; threshold: number; ratio?: number };

/**
 * One route to the speakers, with a limiter at the end. Browsers allow audio only after a player's
 * action, so nothing is made until open() is called from one.
 */
export function soundOutput({ volume, threshold, ratio }: OutputLevels) {
  let context: AudioContext | undefined;
  let gain: GainNode | undefined;
  let resuming: Promise<void> | undefined;
  const voices = new Map<AudioBufferSourceNode, StereoPannerNode | undefined>();

  function silence() {
    // onended callbacks can arrive after the next sounds have already started, so release
    // every voice now.
    for (const [source, panner] of voices) {
      source.onended = null;
      source.stop();
      source.disconnect();
      panner?.disconnect();
    }
    voices.clear();
  }
  function close() {
    silence();
    gain?.disconnect();
    gain = undefined;
    void context?.close().catch(() => undefined);
    context = undefined;
    resuming = undefined;
  }
  return {
    /** Undefined until open() has worked. */
    get context() {
      return context;
    },
    get gain() {
      return gain;
    },
    /** Whether the browser is still waking the audio after open(). */
    get waking() {
      return !!resuming && context?.state === 'suspended';
    },
    get voices() {
      return voices.size;
    },
    /** Starts or resumes the audio. False where the browser has none. */
    open() {
      if (typeof window === 'undefined' || !window.AudioContext) return false;
      if (!context) {
        try {
          context = new window.AudioContext({ latencyHint: 'interactive' });
          gain = context.createGain();
          gain.gain.value = volume;
          const limit = context.createDynamicsCompressor();
          if (limit.threshold) limit.threshold.value = threshold;
          if (limit.ratio && ratio) limit.ratio.value = ratio;
          gain.connect(limit);
          limit.connect(context.destination);
        } catch {
          close();
          return false;
        }
      }
      if ((context.state === 'suspended' || context.state === 'interrupted') && !resuming) {
        const target = context;
        resuming = target
          .resume()
          .catch(() => undefined)
          .finally(() => {
            if (context === target) resuming = undefined;
          });
      }
      return true;
    },
    /** Turns rendered samples into something this output can play. */
    encode(samples: Float32Array) {
      if (!context) throw new Error('Audio is disabled');
      const buffer = context.createBuffer(1, samples.length, sampleRate);
      buffer.getChannelData(0).set(samples);
      return buffer;
    },
    /** Plays a clip once. Pan runs from -1 on the left to 1 on the right. */
    play(clip: AudioBuffer, pan = 0) {
      if (!context || !gain) return;
      const source = context.createBufferSource();
      source.buffer = clip;
      const panner =
        pan && typeof context.createStereoPanner === 'function'
          ? context.createStereoPanner()
          : undefined;
      if (panner) {
        panner.pan.value = pan;
        panner.connect(gain);
      }
      source.connect(panner ?? gain);
      voices.set(source, panner);
      source.onended = () => {
        voices.delete(source);
        source.disconnect();
        panner?.disconnect();
      };
      source.start();
    },
    silence,
    close,
  };
}
