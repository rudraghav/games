import { pack, unpack, type CrewMessage, type HostFrame, type StartMessage } from './duo-bytes';
import { presentation, type DuoSession } from './duo-client';
import { foresight, later } from './duo-foresight';
import { createSeat, receiveInput, resetSeat, takeInput, type Seat } from './duo-seat';
import { createDuo, crewSize, leaveDuo, stepDuo } from './duo-sim';
import { decodeInput, edge, encodeInput, projectDuo, visibleCues, type Pace } from './duo-wire';
import type { SimState } from './sim-model';
import { heldInput } from './simulation';
import type { Cue, Gun, Input } from './types';
import { guns } from './weapons';

/**
 * Online co-op for friends at the same party. One player's browser runs the game and is the only
 * one whose word counts: it takes everyone's controls and sends back what happened, twenty times a
 * second. This file never touches the network. The party hands it a `RunLink`.
 *
 * Both browsers run the same rules, so both must be the same build. Raise this number when the
 * rules or the message format change.
 */
export const BUILD = 1;

export interface RunLink {
  /** This browser's own address on the link. */
  readonly self: string;
  /** To everyone else in the run. A message that is not `sure` may be lost, but is never late. */
  send(bytes: Uint8Array, sure: boolean): void;
  onData(listener: (from: string, bytes: Uint8Array) => void): () => void;
  /** Someone else's connection ended. */
  onLeave(listener: (who: string) => void): () => void;
  /** This browser's own connection ended. `closed` when the party ended it, not the network. */
  onLost(listener: (closed: boolean) => void): () => void;
}
export type Member = { link: string; name: string };
/** The party's side of a run: who is in it, and whether others can still join. */
export interface Crew {
  link: RunLink;
  /** Whose browser runs the game. */
  host: string;
  members(): readonly Member[];
  subscribe(listener: () => void): () => void;
  /** True while the host says a run is on. */
  busy(): boolean;
  /** Host only. Tells the rest of the party that a run is on. Nothing waits for it. */
  playing(on: boolean): void;
}

/** What to say when this browser's own connection ends. */
export const lostReason = (closed: boolean) =>
  closed ? 'This run has closed.' : 'Your connection dropped, so you left the run.';

/** Ask again this often while someone here has not said which gun they bring. */
const ASK = 2000;

/** Everyone tells everyone which gun they bring, however late or often they connect. */
export function crewTalk(crew: Crew, first: Gun) {
  const { link } = crew;
  const known = new Map<string, { gun: string; build: number }>();
  const listeners = new Set<() => void>();
  let gun = first;
  let begin: ((message: StartMessage) => void) | undefined;
  const hello = (ask: boolean) =>
    link.send(pack('hello', { build: BUILD, gun: gun.id, ask }), true);
  const missing = () =>
    crew.members().some(({ link: who }) => who !== link.self && !known.has(who));
  const tell = () => listeners.forEach((listener) => listener());
  const off = [
    link.onData((from, bytes) => {
      const message = unpack(bytes);
      if (message?.type === 'hello') {
        known.set(from, message);
        if (message.ask) hello(false);
        tell();
      } else if (message?.type === 'start' && from === crew.host && from !== link.self) {
        begin?.(message);
      }
    }),
    link.onLeave((who) => {
      known.delete(who);
      tell();
    }),
    crew.subscribe(tell),
  ];
  hello(true);
  const timer = setInterval(() => {
    if (missing()) hello(true);
  }, ASK);
  return {
    bring(next: Gun) {
      if (next === gun) return;
      gun = next;
      hello(false);
      tell();
    },
    /** Undefined until this player's browser has said hello. */
    gunOf(who: string) {
      if (who === link.self) return gun;
      const id = known.get(who)?.gun;
      return id ? guns.find((g) => g.id === id) : undefined;
    },
    /** Someone still has an older or newer copy of the game open. */
    mismatch: (who: string) =>
      who !== link.self && known.has(who) && known.get(who)!.build !== BUILD,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    onStart(listener: (message: StartMessage) => void) {
      begin = listener;
    },
    close() {
      clearInterval(timer);
      for (const stop of off) stop();
      listeners.clear();
      begin = undefined;
    },
  };
}
export type CrewTalk = ReturnType<typeof crewTalk>;

/** A message about someone, for this screen only. It never travels, so names stay out of frames. */
const notice = (s: SimState, text: string): Cue => ({
  type: 'message',
  team: true,
  x: s.player.x,
  y: s.player.y,
  text,
});

/** Leave a missing player's place open this long, then play on without them. */
const GONE = 12_000;
/** The run waits this long for every screen to be ready before it starts. */
const SETTLE = 6000;
/** One player may hold the others up for this long. */
const PATIENCE = 60_000;
/** Steps between frames: twenty frames a second. */
const EVERY = 3;

type HostOptions = {
  link: RunLink;
  /** Seat order. The host is first. */
  seats: readonly (Member & { gun: Gun })[];
  pace: Pace;
  seed: number;
  match: number;
  onPause(byPeer: boolean): void;
  now?: () => number;
};
export function hostRun(opts: HostOptions): { s: SimState; session: DuoSession } {
  const { link, pace, seed, match, onPause, now = () => performance.now() } = opts;
  const seats = opts.seats.slice(0, crewSize);
  const duo = createDuo(
    seats.map((seat) => seat.gun),
    seed,
    pace,
  );
  const { s } = duo;
  for (const p of duo.players) p.name = seats[p.id].name;
  const from = now();
  type Guest = {
    id: number;
    name: string;
    seat: Seat;
    heard: number;
    ready: boolean;
    pausedAt?: number;
    credit: number;
    creditAt: number;
  };
  const guests = new Map<string, Guest>(
    seats.slice(1).map(({ link: who, name }, i) => [
      who,
      {
        id: i + 1,
        name,
        seat: createSeat(from),
        heard: 0,
        ready: false,
        credit: 120,
        creditAt: from,
      },
    ]),
  );
  let closed = false;
  let paused = false;
  let shown = false;
  let started = false;
  let ticks = 0;
  let count = 0;
  let events: Cue[] = [...s.cues];
  let past: HostFrame['past'] = [];
  let local: Cue[] = [];

  function message(): HostFrame {
    const heard = seats.map(() => 0);
    for (const { id, heard: last } of guests.values()) heard[id] = last;
    const frame = projectDuo(s, events);
    const value = { match, count: ++count, heard, frame, past };
    past = frame.cues;
    events = [];
    return value;
  }
  // Everyone stops while anyone is away from the game.
  const waiting = () => [...guests.values()].some((guest) => guest.pausedAt !== undefined);
  function tellPause() {
    let away = paused ? 1 : 0;
    for (const guest of guests.values()) if (guest.pausedAt !== undefined) away |= 1 << guest.id;
    if (!closed) link.send(pack('pause', { match, away }), true);
    if (waiting() === shown) return;
    shown = !shown;
    // Nobody sent controls while the game stood still. Start everyone's clock again.
    if (!shown) for (const guest of guests.values()) guest.seat.seen = now();
    onPause(shown);
  }
  function remove(who: string) {
    const guest = guests.get(who);
    if (!guest) return;
    guests.delete(who);
    leaveDuo(duo, guest.id);
    if (!s.over) local.push(notice(s, guest.name + ' left the run'));
    tellPause();
  }
  const off = [
    link.onLeave(remove),
    link.onData((who, bytes) => {
      const guest = guests.get(who);
      if (!guest || closed) return;
      // Our own browser sends at most forty a second. Ignore a flood.
      const at = now();
      guest.credit = Math.min(120, guest.credit + (at - guest.creditAt) * 0.09) - 1;
      guest.creditAt = at;
      if (guest.credit < 0) return;
      const said: CrewMessage | undefined = unpack(bytes);
      if (!said || !('match' in said) || said.match !== match) return;
      if (said.type === 'pause') {
        guest.pausedAt = said.away ? (guest.pausedAt ?? at) : undefined;
        guest.seat.seen = at;
        resetSeat(guest.seat);
        tellPause();
      } else if (said.type === 'input') {
        const input = decodeInput(said.controls);
        if (!input) return;
        guest.ready = true;
        if (later(said.count, guest.heard)) {
          guest.heard = said.count;
          receiveInput(guest.seat, input, at);
        } else if (edge(input)) {
          // A press travels the sure way, so newer stick positions can overtake it.
          const { intent } = guest.seat;
          const { dash, dashAngle, swap, reload, interact, pressed } = input;
          receiveInput(
            guest.seat,
            { ...intent, dash, dashAngle, swap, reload, interact, pressed },
            at,
          );
        }
      }
    }),
  ];
  link.send(pack('start', { ...message(), seats: seats.map((seat) => seat.link) }), true);

  return {
    s,
    session: {
      humanPeer: true,
      sample(_, input: Input, dt) {
        s.cues = [];
        if (closed || paused || s.over) return;
        const at = now();
        for (const [who, guest] of guests) {
          const away = guest.pausedAt !== undefined;
          if (away ? at - guest.pausedAt! > PATIENCE : !waiting() && at - guest.seat.seen > GONE)
            remove(who);
        }
        if (waiting()) return;
        if (!started) {
          if (at - from < SETTLE && [...guests.values()].some((guest) => !guest.ready)) return;
          started = true;
          for (const guest of guests.values()) guest.seat.seen = at;
        }
        const inputs = [input];
        for (const guest of guests.values()) inputs[guest.id] = takeInput(guest.seat, at);
        stepDuo(duo, inputs, dt);
        events.push(...s.cues);
        if (++ticks % EVERY === 0 || s.over) link.send(pack('frame', message()), s.over);
        s.cues = [...visibleCues(s, 0), ...local];
        local = [];
      },
      pause(value) {
        if (closed || value === paused) return;
        paused = value;
        const at = now();
        for (const guest of guests.values()) guest.seat.seen = at;
        if (!s.over) tellPause();
      },
      close() {
        if (closed) return;
        closed = true;
        for (const stop of off) stop();
      },
    },
  };
}

type GuestOptions = {
  link: RunLink;
  host: string;
  start: StartMessage;
  nameOf(link: string): string;
  onPause(byPeer: boolean): void;
  onError(reason: string): void;
  now?: () => number;
};
export function joinRun(opts: GuestOptions): { s: SimState; session: DuoSession } | undefined {
  const { link, host, start, nameOf, onPause, onError, now = () => performance.now() } = opts;
  const { match } = start;
  const seat = start.seats.indexOf(link.self);
  if (seat < 1 || !start.frame.players.some((p) => p.id === seat)) return;
  const view = presentation(seat, start.frame, true);
  const s = view.state;
  for (const mate of s.team ?? []) mate.name = nameOf(start.seats[mate.id]);
  let server = s.player;
  const me = foresight(server);
  let last = start.count;
  let heard = 0;
  let sent = 0;
  let half = false;
  let lead = 0.1;
  let age = 0;
  let mode = '';
  let closed = false;
  let paused = false;
  let peerPaused = false;
  let quietSince = now();
  const sentAt = new Map<number, number>();

  function fail(reason: string) {
    if (closed) return;
    close();
    onError(reason);
  }
  function close() {
    closed = true;
    for (const stop of off) stop();
  }
  const off = [
    link.onLeave((who) => {
      if (who === host && !s.over) fail(nameOf(host) + ' left, so the run ended.');
    }),
    link.onLost((closed) => {
      if (!s.over) fail(lostReason(closed));
    }),
    link.onData((from, bytes) => {
      if (from !== host || closed) return;
      const said = unpack(bytes);
      if (!said || !('match' in said) || said.match !== match) return;
      quietSince = now();
      if (said.type === 'pause') {
        const others = (said.away & ~(1 << seat)) !== 0;
        if (others === peerPaused) return;
        peerPaused = others;
        onPause(peerPaused);
      } else if (said.type === 'frame' && said.count > last) {
        const { frame } = said;
        if (!frame.players.some((p) => p.id === seat)) {
          return fail('You were away for a while, so the run went on without you.');
        }
        if (said.count > last + 1) frame.cues = [...said.past, ...frame.cues];
        last = said.count;
        // Our own dodge was shown when we pressed it, and our own shots leave from where we stand.
        const { x, y } = me.ahead(server);
        frame.cues = frame.cues.filter((cue) => cue.owner !== seat || cue.type !== 'dash');
        for (const cue of frame.cues)
          if (cue.owner === seat && cue.type === 'shot') {
            cue.x += x;
            cue.y += y;
          }
        heard = said.heard[seat] ?? heard;
        const at = sentAt.get(heard);
        if (at !== undefined) {
          lead += (Math.min(0.5, (now() - at) / 1000) - lead) * 0.15;
          for (const key of sentAt.keys()) if (!later(key, heard)) sentAt.delete(key);
        }
        view.push(frame);
      }
    }),
  ];

  function say(input: Input, sure: boolean) {
    const at = now();
    if (sentAt.size < 200) sentAt.set(sent, at);
    link.send(pack('input', { match, count: sent, controls: encodeInput(input) }), sure);
  }

  return {
    s,
    session: {
      humanPeer: true,
      close,
      visualLead: () => (paused || peerPaused ? 0 : view.visualLead()),
      pause(value) {
        if (closed || value === paused) return;
        paused = value;
        quietSince = now();
        if (!s.over) link.send(pack('pause', { match, away: value ? 1 : 0 }), true);
      },
      sample(_, input, dt) {
        if (closed || paused || peerPaused) {
          s.cues = [];
          return;
        }
        if (now() - quietSince > GONE) return fail(lostReason(false));
        const team = s.team ?? [];
        const fresh = view.update(s, dt);
        if (fresh) {
          server = s.player;
          me.answer(server, heard, lead);
          age = 0;
          const ahead = me.ahead(server);
          for (const b of s.shots) {
            if (b.owner !== seat) continue;
            // The shot really started a step behind us. It is back on its true line in no time.
            const share = Math.max(0, 1 - Math.hypot(b.x - server.x, b.y - server.y) / 5);
            b.x += ahead.x * share;
            b.y += ahead.y * share;
          }
          for (const mate of team)
            if (!s.over && !s.team?.some((p) => p.id === mate.id))
              s.cues.push(notice(s, (mate.name ?? 'A teammate') + ' left the run'));
        } else age += dt;
        if (s.over) return;
        // Sticks go thirty times a second and may be lost. A press goes at once and arrives.
        const press = edge(input);
        const now30 = (half = !half);
        const controls = JSON.stringify(encodeInput(heldInput(input)));
        const changed = controls !== mode;
        if (press || now30 || changed) {
          sent = (sent + 1) & 0xffff;
          mode = controls;
          say(input, !!press);
        }
        me.step(s, server, input, dt, sent);
        // The timing bar runs ahead by the time a press needs to arrive, so what you see is fair.
        if (s.player.reload) s.player.reload = Math.max(0, server.reload - lead - age);
      },
    },
  };
}
