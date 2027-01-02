import { FOOT, clamp } from './sim-geometry';
import type { SimState } from './sim-model';
import type { Input, Gun, Cue, Body } from './types';
import {
  duoPath,
  encodeInput,
  edge,
  receiveDuo,
  visibleCues,
  type DuoFrame,
  type Pace,
} from './duo-wire';

export type DuoSession = {
  readonly humanPeer?: boolean;
  sample(s: SimState, input: Input, dt: number): void;
  pause(value: boolean): void;
  visualLead?(): number;
  close(): void;
};
type Options = {
  mode: 'host' | 'join' | 'bot';
  gun: Gun;
  pace: Pace;
  code?: string;
  onInvite(code: string): void;
  onStart(s: SimState): void;
  onPause(byPeer: boolean): void;
  onError(reason: string): void;
};
type Message =
  | { type: 'invite'; code: string }
  | { type: 'start'; seat: number; frame: DuoFrame }
  | { type: 'frame'; frame: DuoFrame }
  | { type: 'pause'; paused: boolean }
  | { type: 'error'; message: string };

// Interpolate only visible positions. Aim, damage, collisions, clock, rounds
// and magazine counts always come from the server's fixed-step simulation.
// `foreseen` leaves this player's own position to a predictor.
export function presentation(seat: number, first: DuoFrame, foreseen = false) {
  const state = receiveDuo(first, seat);
  let latest: DuoFrame | undefined;
  let cues: Cue[] = state.cues;
  let age = 0;
  const motion: { body: Body; x: number; y: number }[] = [];
  const track = (body: Body, from?: Body) => {
    if (!from || Math.hypot(body.x - from.x, body.y - from.y) > 1.8) return;
    motion.push({ body, x: body.x, y: body.y });
    body.x = from.x;
    body.y = from.y;
  };
  return {
    state,
    // Advance animation between snapshots without moving the server clock.
    // An absent third packet freezes the pose until the next valid frame.
    visualLead: () => Math.min(2 / 60, Math.max(0, age - 1 / 60)),
    push(f: DuoFrame) {
      if (f.time <= (latest?.time ?? state.time)) return;
      latest = f;
      cues.push(...visibleCues(f, seat));
      if (cues.length > 180) cues = cues.slice(-180);
    },
    /** True when a new frame arrived since the last update. */
    update(s: SimState, dt: number) {
      const fresh = !!latest;
      if (latest) {
        const old = new Map(s.enemies.map((m) => [m.id, m]));
        const team = new Map(s.team?.map((p) => [p.id, p]));
        receiveDuo(latest, seat, s);
        motion.length = 0;
        if (!s.over) {
          for (const mob of s.enemies) track(mob, old.get(mob.id));
          for (const mate of s.team ?? []) track(mate, team.get(mate.id));
        }
        latest = undefined;
        age = 0;
      } else if (!s.over && age < 1 / 20) {
        // Cap dead reckoning to two ticks, even during a connection stall.
        const t = Math.min(1 / 20 - age, dt);
        for (const b of s.shots) {
          b.x += b.vx * t;
          b.y += b.vy * t;
        }
        const p = s.player;
        if (p.hp > 0 && !foreseen) {
          p.x = clamp(p.x + p.vx * t, FOOT, 40 - FOOT);
          p.y = clamp(p.y + p.vy * t, FOOT, 30 - FOOT);
        }
      }
      const a = Math.min(1, dt / Math.max(0.0001, 0.05 - age));
      for (const { body, x, y } of motion) {
        body.x += (x - body.x) * a;
        body.y += (y - body.y) * a;
      }
      if (a === 1) motion.length = 0;
      age += dt;
      s.cues = cues;
      cues = [];
      return fresh;
    },
  };
}
export function connectDuo(opts: Options): DuoSession {
  const { mode, gun, pace, code } = opts;
  let view: ReturnType<typeof presentation> | undefined;
  let closed = false,
    terminal = false,
    paused = false,
    peerPaused = false;
  let sent = '',
    sentAt = -Infinity;
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(scheme + '//' + location.host + duoPath);
  // A silent network loss can leave a WebSocket open indefinitely. The first
  // frame has a longer grace period: a teammate may still be returning from
  // sharing the invite. While either player pauses, the server sends no frames.
  let timeout: number;
  function watch(delay: number, reason: string) {
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => fail(reason), delay);
  }
  function watchMatch() {
    window.clearTimeout(timeout);
    if (!closed && !terminal && !paused && !peerPaused) {
      watch(22000, 'The co-op server stopped responding. Start a new run.');
    }
  }
  watch(12000, 'The co-op server did not respond.');
  function close() {
    closed = true;
    window.clearTimeout(timeout);
    ws.close();
  }
  function fail(reason: string) {
    if (closed || terminal) return;
    close();
    opts.onError(reason);
  }
  ws.onerror = () => fail('Could not reach the co-op server.');
  ws.onclose = () => fail('Connection lost. Start a new run.');
  ws.onopen = () => {
    if (!closed)
      ws.send(
        JSON.stringify({
          type: mode,
          gun: gun.id,
          pace,
          code: code?.toUpperCase().replace(/[\s-]/g, ''),
        }),
      );
  };
  ws.onmessage = (event) => {
    if (closed || terminal) return;
    window.clearTimeout(timeout);
    const msg: Message = JSON.parse(event.data);
    switch (msg.type) {
      case 'error':
        fail(msg.message);
        break;
      case 'invite':
        watch(600000, 'Invite expired. Create another room.');
        opts.onInvite(msg.code);
        break;
      case 'start':
        view = presentation(msg.seat, msg.frame);
        watchMatch();
        opts.onStart(view.state);
        break;
      case 'frame':
        view?.push(msg.frame);
        terminal = msg.frame.over;
        if (!terminal && !paused && !peerPaused) watch(8000, 'Connection lost. Start a new run.');
        break;
      case 'pause':
        peerPaused = msg.paused;
        watchMatch();
        sent = '';
        opts.onPause(peerPaused);
        break;
    }
  };
  return {
    close,
    humanPeer: mode !== 'bot',
    visualLead: () => (paused || peerPaused ? 0 : (view?.visualLead() ?? 0)),
    pause(value) {
      if (closed || value === paused) return;
      paused = value;
      watchMatch();
      if (terminal || ws.readyState !== WebSocket.OPEN) return;
      sent = '';
      ws.send(JSON.stringify({ type: 'pause', paused }));
    },
    sample(s, input, dt) {
      if (!view || closed || paused || peerPaused) {
        s.cues = [];
        return;
      }
      view.update(s, dt);
      if (terminal || ws.readyState !== WebSocket.OPEN) return;
      const now = performance.now();
      const encoded = JSON.stringify(encodeInput(input));
      if (encoded !== sent || edge(input) || now - sentAt >= 100) {
        if (ws.bufferedAmount > 32768) return fail('Your connection is too slow for co-op.');
        ws.send(encoded);
        sent = encoded;
        sentAt = now;
      }
    },
  };
}
