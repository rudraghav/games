export type MicView = {
  stage: 'off' | 'asking' | 'testing' | 'arming' | 'ready' | 'talking';
  message?: string;
  level?: number;
};

export function captureMicrophone(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: false,
  });
}

// This graph only measures the local preflight. Never connect it to an output or the relay.
function meter(stream: MediaStream, sample: (level: number) => void) {
  let context: AudioContext | undefined;
  let timer: number | undefined;
  try {
    context = new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    context.createMediaStreamSource(stream).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(data);
      const power = data.reduce((sum, value) => sum + value * value, 0);
      sample(Math.min(1, Math.sqrt(power / data.length) * 5));
    }, 100);
  } catch {
    // A missing analyser needn't prevent the user from speaking.
  }
  return () => {
    window.clearInterval(timer);
    void context?.close().catch(() => {});
  };
}

function explain(error: unknown) {
  if (error instanceof Error && error.name === 'NotAllowedError')
    return 'Microphone access was denied. Allow it in site settings and try again, or keep listening.';
  return 'Microphone unavailable. Check your device or keep listening.';
}

/** Each capture belongs to one explicit test, scoped to the current voice session. */
export class PartyMic {
  private current?: AbortController;
  private track?: MediaStreamTrack;
  private stopMeter?: () => void;
  private timer?: number;
  private held?: { input: number | string; notify: (talking: boolean) => void };
  private stage: MicView['stage'] = 'off';

  constructor(private change: (view: MicView) => void) {}

  private show(stage: MicView['stage'], message?: string) {
    this.stage = stage;
    this.change({ stage, message });
  }

  listen() {
    const cancel = () => this.release();
    const stop = () => this.stop();
    const hidden = () => {
      if (document.hidden) stop();
    };
    const up = (event: PointerEvent) => this.release(event.pointerId);
    const keyUp = (event: KeyboardEvent) => this.release(event.key);
    window.addEventListener('blur', cancel);
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('keyup', keyUp, true);
    return () => {
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      window.removeEventListener('keyup', keyUp, true);
      this.stop();
    };
  }

  async test() {
    if (this.current || document.hidden) return;
    const attempt = new AbortController();
    this.current = attempt;
    this.show('asking');
    try {
      const stream = await captureMicrophone();
      const track = stream.getAudioTracks()[0];
      if (attempt.signal.aborted || !track || document.hidden) {
        stream.getTracks().forEach((t) => t.stop());
        if (!attempt.signal.aborted) this.stop(explain(null));
        return;
      }
      this.track = track;
      track.addEventListener('ended', () => this.stop(explain(null)), { signal: attempt.signal });
      track.addEventListener('mute', () => this.release(), { signal: attempt.signal });
      this.show('testing');
      this.stopMeter = meter(stream, (level) => this.change({ stage: 'testing', level }));
      this.timer = window.setTimeout(() => this.stop('Microphone test ended.'), 30000);
    } catch (error) {
      if (!attempt.signal.aborted) this.stop(explain(error));
    }
  }

  async enable(publish: (track: MediaStreamTrack) => Promise<void>) {
    const { current, track } = this;
    if (!current || !track || this.stage !== 'testing') return false;
    track.enabled = false;
    this.stopMeter?.();
    this.stopMeter = undefined;
    window.clearTimeout(this.timer);
    this.show('arming');
    this.timer = window.setTimeout(
      () => this.stop('Microphone connection timed out. Try again.'),
      15000,
    );
    try {
      await publish(track);
      if (current.signal.aborted) return false;
      window.clearTimeout(this.timer);
      track.enabled = false;
      this.show('ready');
      return true;
    } catch {
      if (!current.signal.aborted) this.stop('Couldn’t connect your microphone. Try again.');
      return false;
    }
  }

  press(input: number | string, notify: (talking: boolean) => void) {
    const track = this.track;
    if (
      this.stage !== 'ready' ||
      !track ||
      track.readyState !== 'live' ||
      track.muted ||
      document.hidden
    )
      return;
    this.held = { input, notify };
    this.timer = window.setTimeout(() => this.release(), 20000);
    track.enabled = true;
    this.show('talking');
    notify(true);
  }

  release(input?: number | string) {
    if (!this.held || (input !== undefined && this.held.input !== input)) return;
    if (this.track) this.track.enabled = false;
    const { notify } = this.held;
    this.held = undefined;
    window.clearTimeout(this.timer);
    this.show('ready');
    notify(false);
  }

  dismiss() {
    if (this.stage === 'asking' || this.stage === 'testing' || this.stage === 'arming') this.stop();
  }

  stop(message?: string) {
    this.release();
    this.current?.abort();
    this.current = undefined;
    this.track?.stop();
    this.track = undefined;
    this.stopMeter?.();
    this.stopMeter = undefined;
    window.clearTimeout(this.timer);
    this.show('off', message);
  }
}
