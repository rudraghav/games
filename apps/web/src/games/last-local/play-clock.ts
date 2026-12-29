// The page can already be hidden when a challenge or a remote start arrives.
// Do not rely on a future visibilitychange, or advance a match on a timer.
export type Interruption = 'background' | 'no-frames';

export function playClock(
  signal: AbortSignal,
  tick: (now: number, ms: number) => void,
  interrupt: (why?: Interruption) => void,
  blur: () => void,
) {
  let frame: number | undefined;
  let startup: number | undefined;

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    if (startup !== undefined) window.clearTimeout(startup);
    frame = startup = undefined;
  }

  function background() {
    if (frame !== undefined) interrupt('background');
  }
  const opts = { signal };
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) background();
    },
    opts,
  );
  window.addEventListener('pagehide', background, opts);
  window.addEventListener(
    'pageshow',
    (event) => {
      // A restored page may have lost the pending callback while frozen.
      if (event.persisted) background();
    },
    opts,
  );
  window.addEventListener(
    'blur',
    () => {
      if (frame === undefined) return;
      if (document.hidden) background();
      else blur();
    },
    opts,
  );
  signal.addEventListener('abort', stop, { once: true });

  return {
    get running() {
      return frame !== undefined;
    },
    stop,
    start() {
      if (frame !== undefined || signal.aborted) return;
      if (document.hidden) {
        interrupt('background');
        return;
      }
      let previous: number | undefined;
      function next(now: number) {
        if (frame !== id) return;
        if (document.hidden) return background();
        if (startup !== undefined) {
          window.clearTimeout(startup);
          startup = undefined;
        }
        const ms = previous === undefined ? 1000 / 60 : Math.max(0, now - previous);
        previous = now;
        tick(now, ms);
        // A tick can pause, replace or dispose this run synchronously.
        if (frame === id) {
          id = requestAnimationFrame(next);
          frame = id;
        }
      }
      let id = requestAnimationFrame(next);
      frame = id;
      // One check per launch or resume. Never simulate in the background.
      startup = window.setTimeout(() => {
        if (frame === id && previous === undefined)
          interrupt(document.hidden ? 'background' : 'no-frames');
      }, 2000);
    },
  };
}
