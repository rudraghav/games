export type CameraView = {
  stage: 'off' | 'asking' | 'preview' | 'starting' | 'on';
  message?: string;
  stream?: MediaStream;
};

/** A face in a circle needs very little: a small square picture, 15 times a second. */
export const FACE_SIZE = 320;
export const FACE_RATE = 15;

export function captureCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: FACE_SIZE },
      height: { ideal: FACE_SIZE },
      frameRate: { ideal: FACE_RATE, max: 24 },
      facingMode: 'user',
    },
    audio: false,
  });
}

function explain(error: unknown) {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError')
    return 'Camera access was denied. Allow it in site settings and try again.';
  if (name === 'NotReadableError')
    return 'Another app is using your camera. Close it and try again.';
  return 'Camera unavailable. Check your device and try again.';
}

/**
 * One explicit camera, scoped to the current voice session. You see yourself first. Nobody else
 * does until you turn it on, and every way out of voice also stops the camera light.
 */
export class PartyCamera {
  private stream?: MediaStream;
  private attempt?: AbortController;
  private stage: CameraView['stage'] = 'off';

  constructor(private change: (view: CameraView) => void) {}

  private show(stage: CameraView['stage'], message?: string) {
    this.stage = stage;
    this.change({ stage, message, stream: this.stream });
  }

  listen() {
    const stop = () => this.stop();
    const hidden = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', hidden);
      this.stop();
    };
  }

  /** Ask for the camera and show it only here. */
  async preview() {
    if (this.attempt || document.hidden) return;
    const attempt = new AbortController();
    this.attempt = attempt;
    this.show('asking');
    try {
      const stream = await captureCamera();
      const track = stream.getVideoTracks()[0];
      if (attempt.signal.aborted || !track || document.hidden) {
        stream.getTracks().forEach((t) => t.stop());
        if (!attempt.signal.aborted) this.stop(explain(null));
        return;
      }
      this.stream = stream;
      track.addEventListener('ended', () => this.stop('Your camera stopped.'), {
        signal: attempt.signal,
      });
      this.show('preview');
    } catch (error) {
      if (!attempt.signal.aborted) this.stop(explain(error));
    }
  }

  async turnOn(publish: (stream: MediaStream) => Promise<void>) {
    const { attempt, stream } = this;
    if (!attempt || !stream || this.stage !== 'preview') return false;
    this.show('starting');
    try {
      await publish(stream);
      if (attempt.signal.aborted) return false;
      this.show('on');
      return true;
    } catch {
      if (!attempt.signal.aborted) this.stop('Couldn’t turn on your camera. Try again.');
      return false;
    }
  }

  /** Closing the panel drops a camera nobody has seen yet. One that is on stays on. */
  dismiss() {
    if (this.stage !== 'on') this.stop();
  }

  stop(message?: string) {
    if (this.stage === 'off' && !message) return;
    this.attempt?.abort();
    this.attempt = undefined;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    this.show('off', message);
  }
}
