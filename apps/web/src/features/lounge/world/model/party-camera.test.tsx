import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PartyCamera, type CameraView } from './party-camera';

function setup() {
  const track = Object.assign(new EventTarget(), { kind: 'video', stop: vi.fn() });
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
  const capture = vi.fn<(constraints: MediaStreamConstraints) => Promise<unknown>>(
    async () => stream,
  );
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: capture } });
  const views: CameraView[] = [];
  const camera = new PartyCamera((view) => views.push(view));
  const leave = camera.listen();
  return { camera, capture, track, stream, leave, now: () => views.at(-1) };
}

describe('party camera', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows you first, never asks for a microphone and publishes only when you say so', async () => {
    const { camera, capture, stream, now, leave } = setup();
    const publish = vi.fn(async () => {});
    expect(await camera.turnOn(publish)).toBe(false);
    await camera.preview();
    expect(capture.mock.calls[0][0]).toMatchObject({ audio: false });
    expect(now()).toMatchObject({ stage: 'preview', stream });
    expect(publish).not.toHaveBeenCalled();
    expect(await camera.turnOn(publish)).toBe(true);
    expect(publish).toHaveBeenCalledExactlyOnceWith(stream);
    expect(now()?.stage).toBe('on');
    leave();
  });

  it('drops an unseen preview when the panel closes and keeps a camera that is on', async () => {
    const first = setup();
    await first.camera.preview();
    first.camera.dismiss();
    expect(first.track.stop).toHaveBeenCalled();
    const second = setup();
    await second.camera.preview();
    await second.camera.turnOn(async () => {});
    second.camera.dismiss();
    expect(second.track.stop).not.toHaveBeenCalled();
    second.leave();
    expect(second.track.stop).toHaveBeenCalled();
  });

  it('turns off when the tab is hidden, the page closes or the camera is unplugged', async () => {
    for (const end of ['hidden', 'pagehide', 'ended'] as const) {
      const { camera, track, now, leave } = setup();
      await camera.preview();
      await camera.turnOn(async () => {});
      if (end === 'hidden') {
        Object.assign(document, { hidden: true });
        document.dispatchEvent(new Event('visibilitychange'));
        Object.assign(document, { hidden: false });
      } else if (end === 'pagehide') window.dispatchEvent(new Event('pagehide'));
      else track.dispatchEvent(new Event('ended'));
      expect(track.stop).toHaveBeenCalled();
      expect(now()?.stage).toBe('off');
      leave();
    }
  });

  it('explains a refusal in plain words and stops a camera that arrives too late', async () => {
    const { camera, capture, now, stream, track, leave } = setup();
    capture.mockRejectedValueOnce(Object.assign(new Error('raw'), { name: 'NotAllowedError' }));
    await camera.preview();
    expect(now()).toMatchObject({ stage: 'off', message: expect.stringContaining('denied') });
    const late = Promise.withResolvers<unknown>();
    capture.mockReturnValueOnce(late.promise);
    const asking = camera.preview();
    camera.stop();
    late.resolve(stream);
    await asking;
    expect(track.stop).toHaveBeenCalled();
    expect(now()?.stage).toBe('off');
    leave();
  });
});
