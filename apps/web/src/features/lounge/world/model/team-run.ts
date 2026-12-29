import type { Party, PartyRun, PartyRunGrant, RunCommand } from '@games/api-client';
import type { Crew } from '@/games/last-local/duo-crew';
import type { connectRun, RunConnection } from './run-link';

/** Everything online comes in from the party, so the floor itself stays offline. */
export interface RunDoor {
  /** Asks the party to change a team. Starting or joining one answers with a pass. */
  ask(command: RunCommand): Promise<PartyRunGrant | null>;
  connect: typeof connectRun;
}
export const TEAM_SIZE = 4;
export interface TeamState {
  available: boolean;
  runs: readonly PartyRun[];
  /** Set while this guest is in a team. */
  crew: Crew | null;
  joining: boolean;
  problem: string;
}
export interface TeamNews {
  message: string;
  team: string;
}
const empty: TeamState = { available: false, runs: [], crew: null, joining: false, problem: '' };
type Seat = {
  controller: AbortController;
  /** Pulses that left before this moment cannot know about this team yet. */
  since: number;
  grant?: PartyRunGrant;
  connection?: RunConnection;
  run?: PartyRun;
  playing: boolean;
  /** The place has been handed back to the party. */
  returned?: true;
};

/**
 * One guest's place in the arcade's Last Local teams. The server says who is in each team. The
 * game itself runs between the players' browsers, over a connection that belongs to that team.
 */
export class TeamSession {
  private state = empty;
  private seat?: Seat;
  private known?: Set<string>;
  private listeners = new Set<() => void>();
  private crewListeners = new Set<() => void>();
  private refresh: () => void = () => undefined;

  constructor(
    readonly self: string,
    private readonly door: RunDoor,
  ) {}

  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => void this.listeners.delete(notify);
  };
  snapshot = () => this.state;
  private set(next: Partial<TeamState>) {
    this.state = { ...this.state, ...next };
    for (const notify of [...this.listeners]) notify();
  }
  /** Ask the party for a fresh look after a change here. */
  onChange(refresh: () => void) {
    this.refresh = refresh;
    return () => {
      this.refresh = () => undefined;
    };
  }

  /** Take a pulse. Says so when a friend starts a team. */
  accept(party: Pick<Party, 'runs' | 'runsAvailable'>, sent: number): TeamNews | undefined {
    const { runs, runsAvailable } = party;
    const { available, runs: old } = this.state;
    if (available !== runsAvailable || JSON.stringify(old) !== JSON.stringify(runs))
      this.set({ available: runsAvailable, runs });
    const known = this.known;
    this.known = new Set(runs.map((run) => run.id));
    const { seat } = this;
    if (seat) {
      if (!seat.grant || sent < seat.since) return;
      const mine = runs.find((run) => run.id === seat.grant!.run.id);
      if (mine?.seats.some((s) => s.link === seat.grant!.link)) {
        const here = new Set(mine.seats.map((s) => s.link));
        const left = seat.run!.seats.flatMap(({ link }) => (link && !here.has(link) ? [link] : []));
        seat.run = mine;
        for (const who of left) seat.connection?.gone(who);
        for (const notify of [...this.crewListeners]) notify();
      } else seat.connection?.end(true);
      return;
    }
    const fresh = runs.find((run) => !known?.has(run.id) && run.seats.length < TEAM_SIZE);
    // On arrival, one line about a team that is still waiting is enough.
    if (!runsAvailable || !fresh || fresh.playing || fresh.seats[0].userId === this.self) return;
    return { message: fresh.seats[0].name + ' wants a team for Last Local.', team: fresh.id };
  }

  /** Start a team, or join a friend's. True once this browser is connected to it. */
  async enter(runId?: string) {
    if (this.seat) return false;
    const seat: Seat = { controller: new AbortController(), since: Infinity, playing: false };
    this.seat = seat;
    this.set({ joining: true, problem: '' });
    try {
      const grant = await this.door.ask(runId ? { action: 'join', runId } : { action: 'open' });
      if (!grant) throw new Error('This run is unavailable.');
      seat.grant = grant;
      if (this.seat !== seat) {
        this.giveBack(seat);
        return false;
      }
      seat.run = grant.run;
      seat.since = performance.now();
      const connection = await this.door.connect({ ...grant, signal: seat.controller.signal });
      if (this.seat !== seat) {
        connection.close();
        return false;
      }
      seat.connection = connection;
      // The place is free again at once, even while this guest reads why.
      connection.onLost(() => this.giveBack(seat));
      this.set({ joining: false, crew: this.crew(seat, grant, connection) });
      this.refresh();
      return true;
    } catch (error) {
      if (this.seat === seat) {
        this.leave();
        this.set({
          problem: error instanceof Error ? error.message : 'Couldn’t join. Try again.',
        });
      }
      return false;
    }
  }

  private crew(seat: Seat, grant: PartyRunGrant, link: RunConnection): Crew {
    const host = grant.run.seats[0].link!;
    return {
      link,
      host,
      members: () =>
        seat.run!.seats.flatMap(({ link: who, name }) => (who ? [{ link: who, name }] : [])),
      busy: () => (host === link.self ? seat.playing : seat.run!.playing),
      subscribe: (listener) => {
        this.crewListeners.add(listener);
        return () => void this.crewListeners.delete(listener);
      },
      playing: (on) => {
        if (seat.playing === on) return;
        seat.playing = on;
        // Only a label for the rest of the party. The run does not wait for it.
        this.door.ask({ action: on ? 'play' : 'rest', runId: grant.run.id }).catch(() => undefined);
      },
    };
  }
  private giveBack(seat: Seat) {
    if (!seat.grant || seat.returned) return;
    seat.returned = true;
    const { run, link } = seat.grant;
    this.door.ask({ action: 'leave', runId: run.id, link }).then(
      () => this.refresh(),
      () => undefined,
    );
  }

  /** Leave the team. The host's leaving ends it for everyone. Safe to call at any time. */
  leave = () => {
    const { seat } = this;
    if (!seat) return;
    this.seat = undefined;
    this.crewListeners.clear();
    seat.controller.abort();
    // Close first, so the others hear who left before the server closes the channel.
    seat.connection?.close();
    this.giveBack(seat);
    this.set({ crew: null, joining: false });
  };
}
