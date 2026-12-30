import assert from 'node:assert/strict';
import { destinations } from '@/shared/lounge-path';
import { meet, partyWorld, position } from './model/party-visit';
import { PartyMic } from './model/party-mic';
import { PartyVoiceSession } from './model/party-voice';
import { isFree } from './model/navigation';
import { you, indexFor } from 'local:visitors';
import { Rehearsal } from 'local:cast';
import { voice, joined } from 'local:relay';

// Exercise the production voice session with its rehearsal relay. Node never
// plays audio. A minimal fake verifies the direction of the scheduled notes.
const pitches: number[] = [];
const param = {
  setValueAtTime() {},
  linearRampToValueAtTime() {},
  exponentialRampToValueAtTime() {},
};
const node = () => ({ gain: { ...param }, connect: (to) => to, disconnect() {} });
let closed = 0;
class Track extends EventTarget {
  enabled = true;
  readyState = 'live';
  stop() {
    this.readyState = 'ended';
  }
}
class Stream {
  constructor(private tracks: Track[]) {}
  get active() {
    return this.tracks.some((track) => track.readyState === 'live');
  }
  getAudioTracks() {
    return this.tracks;
  }
  getTracks() {
    return this.tracks;
  }
}
let captured: Track;

class Context extends EventTarget {
  state = 'running';
  currentTime = 0;
  async close() {
    this.state = 'closed';
    closed++;
  }
  async resume() {}
  createGain = node;
  createMediaStreamDestination() {
    captured = new Track();
    return { stream: new Stream([captured]) };
  }
  createAnalyser() {
    return { getFloatTimeDomainData: (data) => data.fill(0.1) };
  }
  createMediaStreamSource = node;

  createOscillator() {
    const frequency = { value: 0 };
    return { ...node(), frequency, start: () => pitches.push(frequency.value), stop() {} };
  }
}
Object.assign(globalThis, {
  AudioContext: Context,
  MediaStream: Stream,
  document: Object.assign(new EventTarget(), { hidden: false }),
  window: Object.assign(new EventTarget(), {
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }),
});
for (const zone of destinations) {
  for (const reduced of [false, true]) {
    const cast = new Rehearsal(zone);
    const world = partyWorld(zone, you, indexFor(zone));
    const session = new PartyVoiceSession(world, voice);
    const read = (time: number, cue = null) =>
      cast.read({ ...position(world, zone, cue), voice_id: session.voiceId }, time, reduced);
    const pulse = (time: number, cue = null) => {
      const result = read(time, cue);
      session.accept(result, session.voiceId, Date.now());
      return result;
    };
    const heard = () => session.snapshot().peers.map((p) => p.id);
    assert.equal(read(10).voicePeers, null);
    await session.join();
    try {
      const first = pulse(50);
      await new Promise((resolve) => setTimeout(resolve, 10));
      assert.equal(session.snapshot().status, 'live');
      assert.deepEqual(heard(), ['mira']);
      assert(isFree(world.zone, first.people[2]));
      if (!pitches.length) {
        await new Promise((resolve) => setTimeout(resolve, 135));
        assert.deepEqual(pitches, [587.33, 739.99, 880]);
        assert.equal(session.snapshot().peers[0].speaking, true);
      }
      session.toggleMute('mira');
      assert.equal(session.snapshot().peers[0].muted, true);
      assert.equal(session.snapshot().peers[0].speaking, false);
      session.toggleMute('mira');
      meet(world, first.people[2], true);
      session.mix();
      assert.deepEqual(heard(), []);
      pulse(1300);
      assert.deepEqual(heard(), ['dev']);
      pulse(2400, 'gather');
      pulse(3900);
      pulse(5400);
      pulse(6900);
      assert.deepEqual(heard(), ['mira', 'dev']);
      const mic = new PartyMic(() => {});
      const stop = mic.listen();
      try {
        await mic.test();
        assert.equal(await mic.enable(session.publish), true);
        assert.equal(captured.enabled, false);
        mic.press(2, session.onTalking);
        assert.equal(captured.enabled, true);
        assert.equal(session.snapshot().talking, true);
        window.dispatchEvent(new Event('blur'));
        assert.equal(captured.enabled, false);
        assert.equal(session.snapshot().talking, false);
      } finally {
        stop();
      }
      assert.equal(captured.readyState, 'ended');
      const id = session.voiceId;
      session.leave();
      assert.equal(joined(id), false);
      assert.deepEqual(heard(), []);
      assert.equal(read(8300).voicePeers, null);
    } finally {
      session.leave();
    }
  }
}
// Every space, each rehearsed twice with two relays.
assert.equal(closed, destinations.length * 4);
if (!process.argv.includes('--stdout'))
  console.log(
    `${destinations.length * 2} space and motion scenarios passed, including relay, mute, distance, gather, mic, blur and exit.`,
  );
