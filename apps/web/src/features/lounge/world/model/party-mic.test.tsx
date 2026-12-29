import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PartyVoice } from '../PartyVoice';
import { PartyMic, type MicView } from './party-mic';

function device() {
  const track = Object.assign(new EventTarget(), {
    kind: 'audio',
    enabled: true,
    muted: false,
    readyState: 'live',
    stop: vi.fn(() => {
      track.readyState = 'ended';
    }),
  });
  const stream = {
    getTracks: () => [track],
    getAudioTracks: () => [track],
  };
  return { track, stream };
}

function setup() {
  const { track, stream } = device();
  const capture = vi.fn(async () => stream);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: capture } });
  let view: MicView = { stage: 'off' };
  const mic = new PartyMic((next) => {
    view = next;
  });
  const leave = mic.listen();
  const publish = vi.fn(async (input: MediaStreamTrack) => {
    expect(input.enabled).toBe(false);
    expect(input).toBe(track);
  });
  const talk = vi.fn();
  return { track, stream, mic, capture, leave, view: () => view, publish, talk };
}

async function ready() {
  const setupMic = setup();
  await setupMic.mic.test();
  expect(await setupMic.mic.enable(setupMic.publish)).toBe(true);
  return setupMic;
}

describe('private party microphone', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'window',
      Object.assign(new EventTarget(), { setInterval, clearInterval, setTimeout, clearTimeout }),
    );
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('starts closed and offers listening without requesting a microphone', () => {
    const { capture, leave } = setup();
    for (const status of ['idle', 'live'] as const) {
      const html = renderToStaticMarkup(
        <PartyVoice
          status={status}
          error={null}
          peers={[]}
          playbackBlocked={false}
          join={vi.fn()}
          leave={leave}
          toggleMute={vi.fn()}
          toggleCamera={vi.fn()}
          cameraAvailable
          showCamera={vi.fn()}
          hideCamera={vi.fn()}
          resumeAudio={vi.fn()}
          publish={vi.fn()}
          onTalking={vi.fn()}
        />,
      );
      expect(html).toContain('aria-label="Party voice"');
      expect(html).not.toContain('Hold to talk');
    }
    expect(capture).not.toHaveBeenCalled();
    leave();
  });

  it('measures a local input without an output and disables the track before publishing', async () => {
    const { mic, view, capture, track, publish, talk, leave } = setup();
    const connect = vi.fn();
    const close = vi.fn(async () => {});
    const analyser = { getFloatTimeDomainData: (data: Float32Array) => data.fill(0.1) };
    vi.stubGlobal(
      'AudioContext',
      class {
        createAnalyser = () => analyser;
        createMediaStreamSource = () => ({ connect });
        close = close;
      },
    );
    await mic.test();
    expect(capture).toHaveBeenCalledWith({
      audio: expect.objectContaining({ echoCancellation: true }),
      video: false,
    });
    expect(connect).toHaveBeenCalledExactlyOnceWith(analyser);
    vi.advanceTimersByTime(200);
    expect(view().level).toBeCloseTo(0.5);
    mic.press(' ', talk);
    expect(talk).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
    await mic.enable(publish);
    expect(publish).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(track.enabled).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    leave();
  });

  it('releases only the pointer or keyboard hold that started transmission', async () => {
    const { mic, track, talk, leave } = await ready();
    mic.press(13, talk);
    expect(track.enabled).toBe(true);
    mic.press(4, talk);
    window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 4 }));
    expect(track.enabled).toBe(true);
    window.dispatchEvent(Object.assign(new Event('pointercancel'), { pointerId: 13 }));
    expect(track.enabled).toBe(false);
    mic.press(' ', talk);
    window.dispatchEvent(Object.assign(new Event('keyup'), { key: ' ' }));
    expect(track.enabled).toBe(false);
    expect(talk.mock.calls).toEqual([[true], [false], [true], [false]]);
    leave();
  });

  it('fails quiet on blur, hardware mute, 20 second timeout and leave', async () => {
    const { mic, track, talk, leave } = await ready();
    mic.press('Enter', talk);
    window.dispatchEvent(new Event('blur'));
    expect(track.enabled).toBe(false);
    mic.press(1, talk);
    track.dispatchEvent(new Event('mute'));
    expect(track.enabled).toBe(false);
    mic.press(2, talk);
    vi.advanceTimersByTime(19999);
    expect(track.enabled).toBe(true);
    vi.advanceTimersByTime(1);
    expect(track.enabled).toBe(false);
    mic.press(3, talk);
    leave();
    expect(track.enabled).toBe(false);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(talk).toHaveBeenLastCalledWith(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['pagehide', 'visibilitychange', 'ended'])('ends capture on %s', async (event) => {
    const { mic, track, talk, leave, view } = await ready();
    mic.press(3, talk);
    if (event === 'visibilitychange') {
      Object.assign(document, { hidden: true });
      document.dispatchEvent(new Event(event));
    } else if (event === 'ended') track.dispatchEvent(new Event(event));
    else window.dispatchEvent(new Event(event));
    expect(track.enabled).toBe(false);
    expect(track.stop).toHaveBeenCalledOnce();
    expect(view().stage).toBe('off');
    leave();
  });

  it('disposes delayed device permission without overwriting a new test', async () => {
    const { mic, capture, track, leave, view } = setup();
    const old = device();
    capture.mockResolvedValueOnce(old.stream);
    const first = mic.test();
    mic.dismiss();
    await mic.test();
    await first;
    expect(old.track.stop).toHaveBeenCalledOnce();
    expect(track.stop).not.toHaveBeenCalled();
    expect(view().stage).toBe('testing');
    vi.advanceTimersByTime(30000);
    expect(track.stop).toHaveBeenCalledOnce();
    leave();
  });

  it('never arms after dismissing a pending publish', async () => {
    const { mic, track, publish, view, leave } = setup();
    await mic.test();
    const enabling = mic.enable(publish);
    mic.dismiss();
    expect(await enabling).toBe(false);
    expect(track.enabled).toBe(false);
    expect(track.stop).toHaveBeenCalledOnce();
    expect(view().stage).toBe('off');
    leave();
  });

  it('expires a stalled publication and keeps a late success from arming the microphone', async () => {
    const { mic, track, view, leave } = setup();
    await mic.test();
    const pending = mic.enable(async () => {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 16000));
    });
    vi.advanceTimersByTime(15000);
    expect(view().stage).toBe('off');
    expect(track.stop).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    expect(await pending).toBe(false);
    leave();
  });

  it('explains denied permission, allows retry and stops on failed publication', async () => {
    const { mic, track, capture, publish, view, leave } = setup();
    capture.mockRejectedValueOnce(new DOMException('sensitive', 'NotAllowedError'));
    await mic.test();
    expect(view().message).toContain('site settings');
    expect(view().message).not.toContain('sensitive');
    await mic.test();
    publish.mockRejectedValueOnce(new Error('sensitive'));
    expect(await mic.enable(publish)).toBe(false);
    expect(track.stop).toHaveBeenCalledOnce();
    expect(view().stage).toBe('off');
    expect(view().message).not.toContain('sensitive');
    leave();
  });
});
