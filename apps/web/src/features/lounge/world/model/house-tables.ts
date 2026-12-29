import type {
  HouseCommand,
  HouseSeating,
  HouseTableId,
  HouseTableView,
  Party,
} from '@games/api-client';

export type HouseDoor = (
  table: HouseTableId,
  command: HouseCommand,
) => Promise<HouseTableView | null>;
export const gameNames: Record<HouseTableId, string> = {
  pong: 'beer pong',
  flip: 'flip cup',
  pool: 'pool',
  darts: 'darts',
};
/** Where people are standing, rather than what they would play. */
export const gamePlaces: Record<HouseTableId, string> = {
  pong: 'beer pong table',
  flip: 'flip cup table',
  pool: 'pool table',
  darts: 'dartboard',
};
type Person = { id: string; name: string };
export interface HouseState {
  tables: HouseSeating[];
  /** The table this guest has open, if anyone is at it. */
  table: HouseTableView | null;
  open: HouseTableId | null;
  /** A throw or a change of seat that the server has not answered yet. */
  pending: boolean;
  /** Asked to leave in the middle of a game. */
  leaving: boolean;
  problem: string;
}
export interface HouseNews {
  message: string;
  play: HouseTableId;
}
const empty: HouseState = {
  tables: [],
  table: null,
  open: null,
  pending: false,
  leaving: false,
  problem: '',
};

/** One guest's view of the four house tables. The server's answer always replaces what is here. */
export class HouseSession {
  private state = empty;
  private listeners = new Set<() => void>();
  private settledAt = -Infinity;
  private known: HouseSeating[] = [];
  private answer: Promise<void> = Promise.resolve();

  private refresh: () => void = () => undefined;

  constructor(
    readonly self: string,
    private readonly door: HouseDoor,
  ) {}

  /** Ask the party for a fresh look after a change here. */
  onChange(refresh: () => void) {
    this.refresh = refresh;
    return () => {
      this.refresh = () => undefined;
    };
  }

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => void this.listeners.delete(notify);
  };
  snapshot = () => this.state;
  private set(next: Partial<HouseState>) {
    this.state = { ...this.state, ...next };
    for (const notify of this.listeners) notify();
  }

  at = (table: HouseTableId) => this.state.tables.find((t) => t.table === table);
  private seated = (table?: HouseSeating | null) => Boolean(table?.seats.includes(this.self));

  /** Take a pulse, unless it left before the latest answer to a throw. */
  accept(party: Pick<Party, 'house' | 'houseTable'>, sent: number, people: Person[]) {
    if (this.state.pending || sent < this.settledAt) return;
    const news = this.news(party.house, people);
    const table = party.houseTable?.table === this.state.open ? party.houseTable : null;
    const rival = this.state.table?.match && this.seated(this.state.table) && table && !table.match;
    if (party.house.length || this.state.tables.length || table !== this.state.table)
      this.set({ tables: party.house, table });
    if (rival) this.set({ problem: 'Your friend left. You still have the table.' });
    const mine = party.house.find((t) => this.seated(t) && t.seats.every(Boolean));
    const before = this.known.find((t) => t.table === mine?.table);
    this.known = party.house;
    // A seat can also reach you when someone drops off the network. Claiming it starts the clock
    // that lets either player move a quiet game along.
    if (mine && mine.round !== before?.round) void this.act(mine.table, { action: 'sit' });
    return news;
  }

  /** Someone wants a game, or your turn came up while you were elsewhere in the house. */
  private news(tables: HouseSeating[], people: Person[]): HouseNews | undefined {
    if (this.state.open) return;
    for (const table of tables) {
      const before = this.known.find((t) => t.table === table.table);
      if (before && before.round === table.round) continue;
      const name = gameNames[table.table];
      if (this.seated(table) && table.seats.every(Boolean))
        return { message: 'You’re up at ' + name + '.', play: table.table };
      const waiting = table.seats.find(Boolean);
      if (!waiting || waiting === this.self || table.seats.every(Boolean)) continue;
      const who = people.find((p) => p.id === waiting)?.name ?? 'Someone';
      return { message: who + ' wants a game of ' + name + '.', play: table.table };
    }
  }

  /** Sit down here, or join the line. */
  join(table: HouseTableId) {
    this.look(table);
    void this.act(table, { action: 'sit' });
  }

  look(open: HouseTableId) {
    if (this.state.open === open) return;
    this.set({ open, table: null, problem: '', leaving: false });
    this.refresh();
  }

  /** Close the table. In the middle of a game, ask first. */
  exit(sure = false) {
    const { open, table } = this.state;
    if (!open) return true;
    const seated = this.seated(table);
    if (seated && table?.match && !table.over && !sure) {
      this.set({ leaving: true });
      return false;
    }
    this.set({ open: null, table: null, leaving: false, problem: '' });
    // Someone in the line may walk around and chat. A seat needs a person in it.
    if (seated) void this.act(open, { action: 'leave' });
    else this.refresh();
    return true;
  }
  stay() {
    this.set({ leaving: false });
  }

  act(table: HouseTableId, command: HouseCommand) {
    // Standing up waits for the throw before it. Anything else would be a double tap.
    if (this.state.pending && command.action !== 'leave') return this.answer;
    this.answer = this.state.pending
      ? this.answer.then(() => this.send(table, command))
      : this.send(table, command);
    return this.answer;
  }
  private async send(table: HouseTableId, command: HouseCommand) {
    this.set({ pending: true, problem: '' });
    try {
      const view = await this.door(table, command);
      const others = this.state.tables.filter((t) => t.table !== table);
      this.set({
        tables: view ? [...others, view] : others,
        table: this.state.open === table ? view : this.state.table,
      });
      this.known = this.state.tables;
    } catch (error) {
      const said =
        error && typeof error === 'object' && 'status' in error && Number(error.status) === 409
          ? (error as { message?: string }).message
          : undefined;
      this.set({
        problem:
          command.action === 'shoot'
            ? 'That one didn’t count. Try again.'
            : (said ?? 'That didn’t work. Try again.'),
      });
    } finally {
      this.settledAt = performance.now();
      this.set({ pending: false });
      this.refresh();
    }
  }
}

/** Who is at a table, in a few words for the guide. */
export function tableLine(table: HouseSeating | undefined, self: string, people: Person[]) {
  if (!table) return;
  const name = (id: string) =>
    id === self ? 'You' : (people.find((p) => p.id === id)?.name ?? 'Someone');
  const [a, b] = table.seats.filter((id) => id !== null).map(name);
  if (!a) return;
  return b
    ? a + ' and ' + b + ' are playing'
    : a + (a === 'You' ? ' are' : ' is') + ' waiting for a game';
}
