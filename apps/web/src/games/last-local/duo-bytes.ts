import type { DuoFrame } from './duo-wire';
import type { Cue, Effect, EnemyKind } from './types';
import { guns, pistol } from './weapons';

/**
 * A co-op frame as bytes. Another player's browser sends these, so reading one trusts nothing:
 * every number has a range, every list a limit and every name a place in a known list. A frame
 * that does not fit exactly is dropped whole. It is also about a quarter of the size of JSON.
 */
class Writer {
  private bytes = new Uint8Array(4096);
  private view = new DataView(this.bytes.buffer);
  private at = 0;
  private room(size: number) {
    if (this.at + size > this.bytes.length) {
      const bigger = new Uint8Array(Math.max(this.bytes.length * 2, this.at + size));
      bigger.set(this.bytes);
      this.bytes = bigger;
      this.view = new DataView(bigger.buffer);
    }
    const from = this.at;
    this.at += size;
    return from;
  }
  u8(n: number) {
    this.view.setUint8(this.room(1), n);
  }
  u16(n: number) {
    this.view.setUint16(this.room(2), n);
  }
  i16(n: number) {
    this.view.setInt16(this.room(2), n);
  }
  u32(n: number) {
    this.view.setUint32(this.room(4), n);
  }
  f32(n: number) {
    this.view.setFloat32(this.room(4), n);
  }
  raw(bytes: Uint8Array) {
    const from = this.room(bytes.length);
    this.bytes.set(bytes, from);
  }
  done() {
    return this.bytes.slice(0, this.at);
  }
}

class Reader {
  private view: DataView;
  private at = 0;
  constructor(private readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  private step(size: number) {
    const from = this.at;
    this.at += size;
    return from;
  }
  // DataView throws a RangeError past the end. The caller treats any throw as a bad frame.
  u8 = () => this.view.getUint8(this.step(1));
  u16 = () => this.view.getUint16(this.step(2));
  i16 = () => this.view.getInt16(this.step(2));
  u32 = () => this.view.getUint32(this.step(4));
  f32() {
    const n = this.view.getFloat32(this.step(4));
    if (!Number.isFinite(n)) bad();
    return n;
  }
  raw(size: number) {
    const from = this.step(size);
    if (this.at > this.bytes.length) bad();
    return this.bytes.subarray(from, this.at);
  }
  get finished() {
    return this.at === this.bytes.length;
  }
}

function bad(): never {
  throw new RangeError('Not a co-op frame.');
}
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** How to write one kind of value, and how to read it back. */
type Codec<T> = { write(w: Writer, value: T): void; read(r: Reader): T };

const byte: Codec<number> = { write: (w, n) => w.u8(clamp(n, 0, 255)), read: (r) => r.u8() };
const word: Codec<number> = { write: (w, n) => w.u16(clamp(n, 0, 65535)), read: (r) => r.u16() };
const long: Codec<number> = { write: (w, n) => w.u32(n), read: (r) => r.u32() };
const real: Codec<number> = { write: (w, n) => w.f32(n), read: (r) => r.f32() };
const flag: Codec<boolean> = { write: (w, v) => w.u8(v ? 1 : 0), read: (r) => r.u8() === 1 };
/** Never below zero, to this many parts of a unit. */
const parts = (scale: number): Codec<number> => ({
  write: (w, n) => w.u16(clamp(Math.round(n * scale), 0, 65535)),
  read: (r) => r.u16() / scale,
});
const signed = (scale: number): Codec<number> => ({
  write: (w, n) => w.i16(clamp(Math.round(n * scale), -32767, 32767)),
  read: (r) => r.i16() / scale,
});
const angle: Codec<number> = {
  write: (w, n) => w.i16(Math.round(Math.atan2(Math.sin(n), Math.cos(n)) * 10000)),
  read: (r) => r.i16() / 10000,
};
const oneOf = <T>(list: readonly T[]): Codec<T> => ({
  write(w, value) {
    const i = list.indexOf(value);
    if (i < 0) bad();
    w.u8(i);
  },
  read(r) {
    const i = r.u8();
    return i < list.length ? list[i] : bad();
  },
});
const maybe = <T>(codec: Codec<T>): Codec<T | undefined> => ({
  write(w, value) {
    w.u8(value === undefined ? 0 : 1);
    if (value !== undefined) codec.write(w, value);
  },
  read: (r) => (r.u8() ? codec.read(r) : undefined),
});
const nullable = <T>(codec: Codec<T>): Codec<T | null> => ({
  write: (w, value) => maybe(codec).write(w, value ?? undefined),
  read: (r) => maybe(codec).read(r) ?? null,
});
/** At most `max`. The oldest ones matter most here, so extra entries at the end are left out. */
const list = <T>(codec: Codec<T>, max: number): Codec<T[]> => ({
  write(w, values) {
    const count = Math.min(values.length, max);
    w.u16(count);
    for (let i = 0; i < count; i++) codec.write(w, values[i]);
  },
  read(r) {
    const count = r.u16();
    if (count > max) bad();
    return Array.from({ length: count }, () => codec.read(r));
  },
});
type Fields<T> = { [K in keyof T]-?: Codec<T[K]> };
function record<T extends object>(fields: Fields<T>): Codec<T> {
  const keys = Object.keys(fields) as (keyof T)[];
  return {
    write(w, value) {
      for (const key of keys) fields[key].write(w, value[key]);
    },
    read(r) {
      const value = {} as T;
      for (const key of keys) value[key] = fields[key].read(r);
      return value;
    },
  };
}
const TEXT = 48;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
/** A short line for the screen. The game draws it as text, never as markup. */
const text: Codec<string> = {
  write(w, value) {
    const bytes = encoder.encode(value).subarray(0, TEXT);
    w.u8(bytes.length);
    w.raw(bytes);
  },
  read(r) {
    const size = r.u8();
    if (size > TEXT) bad();
    return decoder.decode(r.raw(size)).replace(/[\p{C}<>&]/gu, '');
  },
};
const color: Codec<string> = {
  write(w, value) {
    const n = /^#[0-9a-f]{6}$/i.test(value) ? parseInt(value.slice(1), 16) : 0xffffff;
    w.u8(n >> 16);
    w.u16(n & 65535);
  },
  read: (r) => '#' + (r.u8() * 65536 + r.u16()).toString(16).padStart(6, '0'),
};

// The field is 40 by 30, so a thousandth of a unit fits. Seconds here are always short.
const place = parts(1000);
const seconds = parts(1000);
const speed = signed(256);

const arsenal = [...guns, pistol].map((gun) => gun.id);
const families = [...new Set([...guns, pistol].map((gun) => gun.family))];
const effects = [
  'plain',
  'pierce',
  'chain',
  'burn',
  'frost',
  'splash',
  'shove',
  'split',
  'seek',
  'bounce',
  'drain',
  'vortex',
  'reap',
  'nova',
  'burst',
] as const satisfies readonly Effect[];
const cueTypes = [
  'dash',
  'mod',
  'extract',
  'shot',
  'hit',
  'kill',
  'blast',
  'pickup',
  'link',
  'wave',
  'hurt',
  'reload',
  'upgrade',
  'buy',
  'message',
  'over',
] as const satisfies readonly Cue['type'][];
const signals = ['mortar', 'guard', 'caller', 'contract', 'quick'] as const;
const kinds = [
  'walker',
  'runner',
  'spitter',
  'charger',
  'brute',
  'boss',
] as const satisfies readonly EnemyKind[];
const strains = [undefined, 'crawler', 'sprinter', 'armored'] as const;

type Operator = DuoFrame['players'][number];
type EnemyRow = DuoFrame['enemies'][number];
type VisibleShot = DuoFrame['shots'][number];
type Item = DuoFrame['items'][number];
type VisibleCue = DuoFrame['cues'][number];

// The pistol never runs out, and its reserve is Infinity.
const rounds: Codec<number> = {
  write: (w, n) => w.u16(n > 65534 ? 65535 : Math.max(0, n)),
  read(r) {
    const n = r.u16();
    return n === 65535 ? Infinity : n;
  },
};
const magazine = record<Operator['backup']>({ id: oneOf(arsenal), ammo: word, reserve: rounds });
const operator = record<Operator>({
  id: oneOf([0, 1, 2, 3]),
  x: place,
  y: place,
  vx: speed,
  vy: speed,
  angle,
  hp: parts(100),
  maxHp: word,
  hit: seconds,
  dashTime: seconds,
  dashAngle: angle,
  dashPeriod: seconds,
  dashCooldown: seconds,
  reload: seconds,
  reloadTotal: maybe(seconds),
  reloadTried: maybe(flag),
  invulnerable: seconds,
  cooldown: signed(1000),
  lastShotAt: maybe(real),
  lastShotGun: maybe(oneOf(arsenal)),
  sidearm: flag,
  revive: maybe(parts(1000)),
  primary: nullable(magazine),
  backup: magazine,
});

// Enemies are most of a frame. Their row already holds whole thousandths, and the six timers at
// the end are nearly always zero, so one byte says which of them follow.
const enemy: Codec<EnemyRow> = {
  write(w, row) {
    const [id, kind, strain, x, y, vx, vy, facing, radius, hp, maxHp, ...rest] = row;
    w.u32(id * 256 + kind * 16 + strain);
    for (const n of [x, y]) w.u16(clamp(n, 0, 65535));
    for (const n of [vx, vy]) w.i16(clamp(n, -32767, 32767));
    angle.write(w, facing / 1000);
    w.u16(clamp(radius, 0, 65535));
    w.u16(clamp(Math.ceil(hp / 1000), 0, 65535));
    w.u16(clamp(maxHp, 0, 65535));
    w.u8(rest.reduce<number>((all, n, i) => all | (n === null || (i < 6 && !n) ? 0 : 1 << i), 0));
    rest.forEach((n, i) => {
      if (i === 6 && n !== null) angle.write(w, n / 1000);
      else if (n) w.u16(clamp(n, 0, 65535));
    });
  },
  read(r) {
    const head = r.u32();
    const kind = (head >> 4) & 15;
    const strain = head & 15;
    if (kind > 2 || strain > 3) bad();
    const base = [r.u16(), r.u16(), r.i16(), r.i16(), Math.round(angle.read(r) * 1000)] as const;
    const [radius, hp, maxHp, some] = [r.u16(), r.u16(), r.u16(), r.u8()];
    const timer = (i: number) => (some & (1 << i) ? r.u16() : 0);
    return [
      head >>> 8,
      kind,
      strain,
      ...base,
      radius,
      hp * 1000,
      maxHp,
      timer(0),
      timer(1),
      timer(2),
      timer(3),
      timer(4),
      timer(5),
      some & 64 ? Math.round(angle.read(r) * 1000) : null,
    ];
  },
};

const shot = record<VisibleShot>({
  x: place,
  y: place,
  vx: speed,
  vy: speed,
  family: maybe(oneOf(families)),
  color,
  effect: oneOf<Effect>(effects),
  extra: oneOf<Effect>(effects),
  range: place,
  bounce: flag,
  owner: maybe(byte),
});
const item = record<Item>({
  x: place,
  y: place,
  id: long,
  ttl: seconds,
  gun: maybe(oneOf(arsenal)),
  dropped: maybe(magazine),
});
const point = record({ x: place, y: place });
const cue = record<VisibleCue>({
  type: oneOf<Cue['type']>(cueTypes),
  x: place,
  y: place,
  text: maybe(text),
  to: maybe(point),
  signal: maybe(oneOf<NonNullable<Cue['signal']>>(signals)),
  color: maybe(color),
  owner: maybe(byte),
  fallen: maybe(
    record<NonNullable<VisibleCue['fallen']>>({
      angle,
      radius: place,
      kind: oneOf<EnemyKind>(kinds),
      id: long,
      strain: oneOf<(typeof strains)[number]>(strains),
      plate: maybe(parts(100)),
      impactAngle: maybe(angle),
    }),
  ),
});
const cueList = list(cue, 120);

const frame = record<Omit<DuoFrame, 'cues'>>({
  time: real,
  over: flag,
  remaining: word,
  wave: word,
  kills: long,
  intermission: seconds,
  swarm: flag,
  siege: flag,
  run: record<DuoFrame['run']>({
    lastKillAt: real,
    streak: word,
    bestStreak: word,
    volleys: long,
    hits: long,
    quickLoads: maybe(word),
  }),
  players: list(operator, 4),
  enemies: list(enemy, 200),
  shots: list(shot, 260),
  items: list(item, 80),
});

/** What the host says about a run. `past` repeats the frame before, in case that one was lost. */
export type HostFrame = {
  /** Which run this is. A crew can play several, one after another. */
  match: number;
  count: number;
  /** The last input used from each seat, by seat number. */
  heard: number[];
  frame: DuoFrame;
  past: DuoFrame['cues'];
};
const hostFrame: Codec<HostFrame> = {
  write(w, value) {
    w.u8(value.match);
    w.u32(value.count);
    list(word, 4).write(w, value.heard);
    frame.write(w, value.frame);
    cueList.write(w, value.frame.cues);
    cueList.write(w, value.past);
  },
  read(r) {
    const [match, count, heard] = [r.u8(), r.u32(), list(word, 4).read(r)];
    const body = frame.read(r);
    const { players } = body;
    if (!players.length || new Set(players.map((p) => p.id)).size < players.length) bad();
    if (players.some((p) => p.x > 40 || p.y > 30)) bad();
    const cues = cueList.read(r);
    return { match, count, heard, frame: { ...body, cues }, past: cueList.read(r) };
  },
};
/** The first frame, and which connection has which seat. */
export type StartMessage = HostFrame & { seats: string[] };
const start: Codec<StartMessage> = {
  write(w, value) {
    list(text, 4).write(w, value.seats);
    hostFrame.write(w, value);
  },
  read: (r) => ({ seats: list(text, 4).read(r), ...hostFrame.read(r) }),
};
/** What a player's own controls say. Six small numbers, checked again by `decodeInput`. */
export type InputMessage = { match: number; count: number; controls: (number | null)[] };
const input: Codec<InputMessage> = {
  write(w, value) {
    w.u8(value.match);
    w.u16(value.count);
    for (const n of value.controls) w.i16(n ?? -32768);
  },
  read: (r) => ({
    match: r.u8(),
    count: r.u16(),
    controls: Array.from({ length: 6 }, () => {
      const n = r.i16();
      return n === -32768 ? null : n;
    }),
  }),
};
/** Which build this browser runs, which gun its player brings, and whether it wants a reply. */
export type HelloMessage = { build: number; gun: string; ask: boolean };

const messages = {
  hello: record<HelloMessage>({ build: word, gun: oneOf(arsenal), ask: flag }),
  start,
  frame: hostFrame,
  input,
  /** One bit for each seat that is away from the game. A player sends any bit for themselves. */
  pause: record({ match: byte, away: byte }),
};
type Messages = { [K in keyof typeof messages]: ReturnType<(typeof messages)[K]['read']> };
export type CrewMessage = { [K in keyof Messages]: { type: K } & Messages[K] }[keyof Messages];
const types = Object.keys(messages) as (keyof Messages)[];
/** Far above a full field. A longer message is not one of ours. */
const LIMIT = 32 * 1024;

export function pack<K extends keyof Messages>(type: K, value: Messages[K]) {
  const w = new Writer();
  w.u8(types.indexOf(type));
  (messages[type] as unknown as Codec<Messages[K]>).write(w, value);
  return w.done();
}

/** Read a message from another player's browser, or nothing if any part of it is wrong. */
export function unpack(bytes: Uint8Array): CrewMessage | undefined {
  if (!bytes.length || bytes.length > LIMIT) return;
  try {
    const r = new Reader(bytes);
    const type = types[r.u8()];
    if (!type) return;
    const value = messages[type].read(r);
    if (!r.finished) return;
    return { type, ...value } as CrewMessage;
  } catch {
    return;
  }
}
