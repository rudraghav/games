import type { PartyRecord } from '@games/api-client';
import { audio } from '@/shared/sound-player';
import { drift, records, type PartySpeaker } from './model/party-music';

// The five long records carry half a second of their own loop at both ends (see
// scripts/make_party_records.py), so a decoder's padding never becomes a gap.
const LEAD = 0.5;
const FADE = 0.9;

interface Playing {
  record: PartyRecord;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** The record's position, in seconds, at a moment of the audio clock. */
  from: number;
  at: number;
}

/** One record on the app's audio context, held to the party's clock. Starting late, a paused
 * phone or a slow decode all end in the same place: the moment everyone else is hearing. */
export function createSpeaker(position: (now: number) => number): PartySpeaker {
  const context = audio();
  const out = context.createGain();
  const stereo = context.createStereoPanner();
  out.gain.value = 0;
  out.connect(stereo).connect(context.destination);
  let wanted: PartyRecord | null = null;
  let playing: Playing | null = null;
  let buffer: { record: PartyRecord; data: AudioBuffer } | null = null;
  let loading: PartyRecord | null = null;
  let retryAfter = 0;
  let cuedAt = -Infinity;
  const life = new AbortController();
  const { signal } = life;

  async function load(record: PartyRecord) {
    loading = record;
    try {
      const response = await fetch('/venue-audio/' + record + '.mp3', { signal });
      if (!response.ok) throw new Error('Record unavailable.');
      const data = await context.decodeAudioData(await response.arrayBuffer());
      if (signal.aborted || wanted !== record) return;
      buffer = { record, data };
      cue(FADE);
    } catch {
      retryAfter = performance.now() + 20_000;
    } finally {
      if (loading === record) loading = null;
    }
  }

  function release(fade: number) {
    if (!playing) return;
    const { source, gain } = playing;
    playing = null;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, fade / 4);
    source.stop(now + fade);
    source.onended = () => gain.disconnect();
  }

  const latency = () => (context.baseLatency || 0) + (context.outputLatency || 0);

  /** Drop the needle where the party is now. */
  function cue(fade: number) {
    if (!buffer || buffer.record !== wanted) return;
    const { record, data } = buffer;
    const { seconds, gain: cut } = records[record];
    release(fade);
    const long = data.duration > seconds;
    const source = context.createBufferSource();
    source.buffer = data;
    source.loop = true;
    source.loopStart = long ? LEAD : 0;
    source.loopEnd = long ? LEAD + seconds : data.duration;
    // The two older loops are a hair short of 24 seconds. Stretch them onto the beat.
    const rate = long ? 1 : data.duration / seconds;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    const at = context.currentTime + 0.03;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(cut, at + fade);
    source.connect(gain).connect(out);
    const from = (position(performance.now()) + 0.03 + latency()) % seconds;
    source.start(at, source.loopStart + from * rate);
    playing = { record, source, gain, from, at };
    cuedAt = performance.now();
  }

  function unlock() {
    if (wanted && context.state !== 'running') void context.resume().catch(() => undefined);
  }
  // Browsers allow sound only after a real press.
  document.addEventListener('pointerup', unlock, { signal });
  document.addEventListener('keydown', unlock, { signal });

  return {
    play(record) {
      if (record === wanted && (!record || playing?.record === record)) {
        // The same record from the top again.
        if (record) cue(0.12);
        return;
      }
      wanted = record;
      retryAfter = 0;
      if (!record) {
        release(FADE);
        buffer = null;
      } else if (buffer?.record === record) cue(FADE);
      else if (loading !== record) void load(record);
    },
    mix(level, pan) {
      const now = context.currentTime;
      out.gain.setTargetAtTime(wanted ? level : 0, now, 0.18);
      stereo.pan.setTargetAtTime(pan, now, 0.12);
      if (!wanted) return;
      if (!playing) {
        if (!loading && performance.now() >= retryAfter) void load(wanted);
        return;
      }
      if (context.state !== 'running' || performance.now() - cuedAt < 2500) return;
      const { seconds } = records[playing.record];
      const heard = playing.from + now - playing.at;
      const slip = drift(position(performance.now()) + latency(), heard, seconds);
      if (Math.abs(slip) > 0.06) cue(0.12);
    },
    dispose() {
      wanted = null;
      release(0.3);
      life.abort();
      out.gain.setTargetAtTime(0, context.currentTime, 0.08);
      setTimeout(() => stereo.disconnect(), 700);
    },
  };
}
