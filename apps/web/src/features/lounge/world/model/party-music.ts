import type { Party, PartyDeck, PartyRecord } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';
import { screenAxes } from './camera';
import type { Point } from './layout';
import { DanceClock } from './party-dance';
import { stops, type Venue } from './venues';

/** What a record is called, how long it runs before it comes round, and how loud it was cut.
 * All of them run at 120 BPM, the tempo of the shared dance clock. */
export const records: Record<
  PartyRecord,
  { name: string; mood: string; seconds: number; gain: number; label: string }
> = {
  'terrace-gold': { name: 'Terrace Gold', mood: 'Disco', seconds: 64, gain: 1, label: '#d99a2b' },
  'house-warming': {
    name: 'House Warming',
    mood: 'Deep house',
    seconds: 64,
    gain: 1,
    label: '#c65d3b',
  },
  'baraat-bass': {
    name: 'Baraat Bass',
    mood: 'Dhol and bass',
    seconds: 64,
    gain: 1,
    label: '#b4315a',
  },
  'monsoon-dub': { name: 'Monsoon Dub', mood: 'Slow dub', seconds: 64, gain: 1, label: '#2f7f83' },
  'night-bus-home': {
    name: 'Night Bus Home',
    mood: 'Late and quiet',
    seconds: 64,
    gain: 1,
    label: '#4c5aa8',
  },
  courtyard: {
    name: 'Courtyard',
    mood: 'Desert drums',
    seconds: 24,
    gain: 1.75,
    label: '#a9713a',
  },
  afterglow: { name: 'Afterglow', mood: 'After dark', seconds: 24, gain: 1.75, label: '#7b4aa0' },
};
export const crate = Object.keys(records) as PartyRecord[];
export const RECORD_CYCLE = 192_000;

const stop = (zone: Venue, id: string) => stops[zone].find((s) => s.id === id)!.approach;
/** Where the music comes from: the decks, the jukebox, or the middle of the space. */
const speakers: Record<Destination, Point> = {
  salon: { x: 15.5, z: 3 },
  terrace: { x: 0, z: 0.5 },
  garden: { x: 0, z: 0.5 },
  reef: { x: 0, z: 0.5 },
  stars: { x: 0, z: 0.5 },
  dunes: stop('dunes', 'palace'),
  frat: stop('frat', 'dj'),
  beach: stop('beach', 'dj'),
  fair: stop('fair', 'dj'),
  lodge: stop('lodge', 'dj'),
};

/** Everybody hears the same DJ from anywhere in the space. It is louder beside the decks, and
 * it leans back while someone near you is talking. */
export function musicMix(zone: Destination, listener: Point, yaw: number, talking: boolean) {
  const { x, z } = speakers[zone];
  const dx = x - listener.x;
  const dz = z - listener.z;
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance + yaw)) return { level: 0, pan: 0 };
  const far = Math.min(1, Math.max(0, (distance - 2) / 15));
  const { right } = screenAxes(yaw);
  return {
    level: (0.17 + 0.25 * (1 - far * far * (3 - 2 * far))) * (talking ? 0.35 : 1),
    pan: (0.45 * (dx * right.x + dz * right.z)) / Math.max(4, distance),
  };
}

type Deck = Omit<PartyDeck, 'elapsedMs'>;

/** Follows the server's deck. React hears about a new pick, never about the passing time. */
export class PartyMusic {
  private clock = new DanceClock(RECORD_CYCLE);
  private deck: Deck | null = null;
  private listeners = new Set<() => void>();
  snapshot = () => this.deck;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  /** Returns true for a pick that someone made while you were here. */
  accept(next: Party['deck'], sent: number, received: number) {
    if (!next) {
      this.clear();
      return false;
    }
    const old = this.deck;
    const news = old?.pickId !== next.pickId;
    if (news) this.clock = new DanceClock(RECORD_CYCLE);
    this.clock.sync(next.elapsedMs, sent, received);
    if (news || old.by !== next.by || old.record !== next.record) {
      this.deck = { record: next.record, pickId: next.pickId, by: next.by };
      for (const listener of this.listeners) listener();
    }
    return Boolean(old) && news;
  }
  /** Seconds into the record at this moment, the same for every guest. */
  position = (now: number) => this.clock.at(now) / 1000;
  clear = () => {
    if (!this.deck) return;
    this.deck = null;
    this.clock = new DanceClock(RECORD_CYCLE);
    for (const listener of this.listeners) listener();
  };
}

/** The only part that makes a sound. It lives outside the party floor, which stays offline. */
export interface PartySpeaker {
  play(record: PartyRecord | null): void;
  /** Called while you move; also keeps the record in time. */
  mix(level: number, pan: number): void;
  dispose(): void;
}
export interface MusicDoor {
  choose(record: PartyRecord | null): Promise<PartyDeck>;
  speaker(position: (now: number) => number): Promise<PartySpeaker>;
}

/** How far the speaker has slipped from the party, the short way round the record. */
export function drift(wanted: number, playing: number, length: number) {
  const gap = (((wanted - playing) % length) + length) % length;
  return gap > length / 2 ? gap - length : gap;
}
