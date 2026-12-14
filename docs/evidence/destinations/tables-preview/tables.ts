// Browser-only rehearsal state. Never used by the app or its game engines.
import type { Party, PartyPulse, PartyTable } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import { destinations, type Destination } from '@/shared/lounge-path';
import { Visitors } from 'local:visitors';

// Independent spectator loops use elapsed time, so visiting a table or moving
// to another space never restarts either of the sample matches.
export function caller(time: number) {
  const call = Math.floor(time / 2600) % 90;
  const numbers = Array.from({ length: call + 1 }, (_, i) => 1 + ((i * 17 + 56) % 90));
  return { current: numbers.at(-1)!, numbers };
}

const moves = [3, 2, 4, 2, 3, 3, 5, 4, 1, 3, 4, 2, 2, 5, 6];
export function exhibition(time: number) {
  const count = Math.min(moves.length, 1 + (Math.floor(time / 1550) % (moves.length + 2)));
  const pieces = Array<number>(42).fill(0);
  const next = Array.from({ length: 7 }, (_, i) => 35 + i);
  let last = -1;
  for (let i = 0; i < count; i++) {
    last = next[moves[i]];
    pieces[last] = (i % 2) + 1;
    next[moves[i]] -= 7;
  }
  return { count, pieces, last, won: count === moves.length };
}

// An optional warm-up puzzle for waiting rooms. It has no account, stakes,
// hidden hand or game-room data. Each table keeps its own progress.
export class Pairs {
  readonly faces: Destination[];
  revealed: number[] = [];
  matched = new Set<number>();
  turns = 0;
  constructor(random = Math.random) {
    const offset = Math.floor(random() * destinations.length);
    const three = [...destinations, ...destinations].slice(offset, offset + 3);
    this.faces = [...three, ...three];
    for (let i = this.faces.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [this.faces[i], this.faces[j]] = [this.faces[j], this.faces[i]];
    }
  }
  flip(index: number) {
    if (
      !this.faces[index] ||
      this.matched.has(index) ||
      this.revealed.includes(index) ||
      this.revealed.length === 2
    )
      return;
    this.revealed.push(index);
    if (this.revealed.length < 2) return;
    this.turns++;
    const [a, b] = this.revealed;
    if (this.faces[a] === this.faces[b]) {
      this.matched.add(a);
      this.matched.add(b);
      this.revealed = [];
    }
  }
  cover() {
    if (this.revealed.length === 2) this.revealed = [];
  }
}

type Slot = Pick<PartyTable, 'id' | 'slot' | 'gameId' | 'capacity' | 'status'> & {
  others: number;
  puzzle: Pairs;
};
function room(
  slot: number,
  id: string,
  gameId: string,
  capacity: number,
  others: number,
  playing: boolean,
): Slot {
  return {
    slot,
    id,
    gameId,
    capacity,
    others,
    status: playing ? 'playing' : 'lobby',
    puzzle: new Pairs(),
  };
}

export class Tables {
  private serial = 3;
  private rooms = [
    room(0, 'first', 'uno', 6, 2, false),
    room(1, 'second', 'housie', 8, 5, true),
    room(2, 'third', 'four-in-a-row', 2, 2, true),
  ];
  private current = this.rooms[0];
  private visitors: Visitors;
  private revision = 1;
  readonly start = performance.now();
  constructor(public zone: Destination) {
    this.visitors = new Visitors(zone);
  }
  move(zone: Destination) {
    this.zone = zone;
    this.visitors = new Visitors(zone);
    this.revision++;
  }
  private project(r: Slot): PartyTable {
    const joined = this.current === r;
    const mySeat = joined && r.status !== 'playing' && r.others < r.capacity;
    return {
      id: r.id,
      slot: r.slot,
      gameId: r.gameId,
      status: r.status,
      capacity: r.capacity,
      seated: r.others + Number(mySeat),
      joined,
      mySeat,
      canClose: r.slot > 0 && r.status !== 'playing',
    };
  }
  get selected() {
    return this.project(this.current);
  }
  get puzzle() {
    return this.current.puzzle;
  }
  resetPuzzle() {
    this.current.puzzle = new Pairs();
  }
  get list() {
    return this.rooms.map((r) => this.project(r));
  }
  pulse(body: PartyPulse, time: number, reduced: boolean): Party {
    const party = this.visitors.read(body, time, false, true, reduced);
    return { ...party, revision: this.revision, tables: this.list };
  }
  open(slot: number, gameId: string, capacity: number) {
    const game = gameById(gameId);
    if (!Number.isInteger(slot) || slot < 1 || slot > 3 || this.rooms.some((r) => r.slot === slot))
      throw new Error('Choose a free table.');
    if (
      game.playMode === 'solo' ||
      !Number.isInteger(capacity) ||
      capacity < game.minPlayers ||
      capacity > game.maxPlayers
    )
      throw new Error('Choose a multiplayer game and a valid number of seats.');
    // A simulated friend sits down so visitors can leave and come back.
    const created = room(slot, 'demo-' + ++this.serial, gameId, capacity, 1, false);
    this.rooms.push(created);
    this.current = created;
    this.revision++;
  }
  get mainId() {
    return this.rooms[0].id;
  }
  join(id: string) {
    const next = this.rooms.find((r) => r.id === id);
    if (!next) throw new Error('This table has closed.');
    this.current = next;
    this.revision++;
  }
  close(id: string) {
    const target = this.rooms.find((r) => r.id === id);
    if (!target || !this.project(target).canClose)
      throw new Error('Only an extra waiting table can be closed here.');
    if (this.current === target) this.current = this.rooms[0];
    this.rooms = this.rooms.filter((r) => r !== target);
    this.revision++;
  }
}
