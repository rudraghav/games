// Only the local preview uses this in-memory lobby. Game rooms and results
// in the app are owned by the Games server.
import type { PartyTable } from '@games/api-client';
import { seatOptions, tableGames } from './model/party-tables';
import { Pairs } from 'local:tables';

type Lobby = Pick<PartyTable, 'id' | 'slot' | 'gameId' | 'capacity'> & {
  seated: Set<string>;
  watching: Set<string>;
  puzzle: Pairs;
  version: number;
  lastPlayer?: string;
  cover?: ReturnType<typeof setTimeout>;
};

function lobby(slot: number, id: string, gameId: string, capacity: number): Lobby {
  return {
    slot,
    id,
    gameId,
    capacity,
    seated: new Set(),
    watching: new Set(),
    puzzle: new Pairs(),
    version: 0,
  };
}

export class SharedTables {
  readonly mainId = 'main';
  #host: string;
  #serial = 0;
  #lobbies: Lobby[];
  #revision = 0;
  #listeners = new Set<() => void>();

  constructor(ids: string[]) {
    if (!ids.length || ids.length > 6 || new Set(ids).size !== ids.length || ids.some((id) => !id))
      throw new Error('Choose distinct guests.');
    this.#host = ids[0];
    const main = lobby(0, this.mainId, 'uno', 6);
    main.seated = new Set(ids);
    this.#lobbies = [main];
  }

  subscribe = (notify: () => void) => {
    this.#listeners.add(notify);
    return () => {
      this.#listeners.delete(notify);
    };
  };
  snapshot = () => this.#revision;

  #changed() {
    this.#revision++;
    for (const notify of this.#listeners) notify();
  }

  #current(id: string) {
    const table = this.#lobbies.find((t) => t.seated.has(id) || t.watching.has(id));
    if (!table) throw new Error('Join the party first.');
    return table;
  }

  #table(tableId: string) {
    const target = this.#lobbies.find((t) => t.id === tableId);
    if (!target) throw new Error('That table closed.');
    return target;
  }

  #leader(table: Lobby) {
    if (!table.slot && table.seated.has(this.#host)) return this.#host;
    return table.seated.values().next().value;
  }

  #canClose(id: string, table: Lobby) {
    return table.slot !== 0 && (id === this.#host || id === this.#leader(table));
  }

  view(id: string): PartyTable[] {
    const current = this.#current(id);
    return this.#lobbies.map((t) => ({
      id: t.id,
      slot: t.slot,
      gameId: t.gameId,
      capacity: t.capacity,
      status: 'lobby',
      seated: t.seated.size,
      joined: t === current,
      mySeat: t.seated.has(id),
      canClose: this.#canClose(id, t),
    }));
  }

  open(id: string, slot: number, gameId: string, capacity: number) {
    this.#current(id);
    if (![1, 2, 3].includes(slot) || this.#lobbies.some((t) => t.slot === slot))
      throw new Error('Choose an empty rug.');
    const game = tableGames.find((g) => g.id === gameId);
    if (!game || !seatOptions(game).includes(capacity)) throw new Error('Choose a game and seats.');
    const created = lobby(slot, 'extra-' + ++this.#serial, gameId, capacity);
    this.#lobbies.push(created);
    this.#lobbies.sort((a, b) => a.slot - b.slot);
    this.join(id, created.id);
  }

  join(id: string, tableId: string) {
    const current = this.#current(id);
    const target = this.#table(tableId);
    if (current === target && current.seated.has(id)) return;
    current.seated.delete(id);
    current.watching.delete(id);
    if (target.seated.size < target.capacity) target.seated.add(id);
    else target.watching.add(id);
    this.#changed();
  }

  close(id: string, tableId: string) {
    const target = this.#table(tableId);
    if (!this.#canClose(id, target)) throw new Error('Only a host can close this table.');
    clearTimeout(target.cover);
    const main = this.#table(this.mainId);
    for (const guest of [...target.seated, ...target.watching]) main.seated.add(guest);
    this.#lobbies = this.#lobbies.filter((t) => t !== target);
    this.#changed();
  }

  // Only the seated guest's or spectator's current table. Return copies,
  // including only revealed faces. No board state goes on the party pulse.
  board(id: string) {
    const t = this.#current(id);
    const p = t.puzzle;
    return {
      id: t.id,
      slot: t.slot,
      gameId: t.gameId,
      version: t.version,
      seated: [...t.seated],
      watching: [...t.watching],
      leader: this.#leader(t),
      openSeat: t.seated.size < t.capacity,
      lastPlayer: t.lastPlayer,
      turns: p.turns,
      matched: p.matched.size / 2,
      total: p.faces.length / 2,
      comparing: p.revealed.length === 2,
      tiles: p.faces.map((face, i) => ({
        face: p.matched.has(i) || p.revealed.includes(i) ? face : null,
        matched: p.matched.has(i),
      })),
    };
  }

  flip(id: string, tableId: string, version: number, index: number) {
    const t = this.#current(id);
    const p = t.puzzle;
    if (
      t.id !== tableId ||
      !t.seated.has(id) ||
      t.version !== version ||
      !Number.isInteger(index) ||
      !p.faces[index] ||
      p.matched.has(index) ||
      p.revealed.includes(index) ||
      t.cover !== undefined
    )
      return;
    p.flip(index);
    t.lastPlayer = id;
    t.version++;
    if (p.revealed.length === 2) {
      // One clock for everyone. A different guest can visit or return
      // before the pair turns back over.
      t.cover = setTimeout(() => {
        t.cover = undefined;
        t.lastPlayer = undefined;
        p.cover();
        t.version++;
        this.#changed();
      }, 1200);
    }
    this.#changed();
  }

  replay(id: string, tableId: string, version: number) {
    const t = this.#current(id);
    if (
      t.id !== tableId ||
      t.version !== version ||
      this.#leader(t) !== id ||
      t.puzzle.matched.size !== t.puzzle.faces.length
    )
      return;
    t.puzzle = new Pairs();
    t.version++;
    t.lastPlayer = undefined;
    this.#changed();
  }

  dispose() {
    for (const t of this.#lobbies) clearTimeout(t.cover);
    this.#listeners.clear();
  }
}
