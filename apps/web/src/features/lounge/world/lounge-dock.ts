'use client';
import type { LoungeTable } from '@games/api-client/lounge';
import { gameById } from '@games/api-client/catalog';
import { setLoungeDocked } from '@/shared/lounge-dock-signal';
import { loungeApi } from './lounge-api';
import { LoungeSession, type SessionStatus } from './lounge-session';
import { LoungeWorld } from './lounge-world';
import type { ListedRoom } from './model/scene-spec';

export function listedRoom(table: LoungeTable): ListedRoom {
  return {
    code: table.code,
    name: table.name,
    gameId: table.gameId,
    gameName: gameById(table.gameId).name,
    seatsTaken: table.seatsTaken,
    seatsTotal: table.seatsTotal,
    status: table.status,
    hostName: table.hostName,
    spot: table.spot,
    watchable: table.watchable,
    result: table.result,
  };
}

export interface DockState {
  status: SessionStatus;
  ended: string | null;
  needsName: boolean;
}

/**
 * One stay in the lounge that outlives the lounge page: the world (who is where, your seat)
 * and the session (pass, channels, renewals). The lounge page draws it; while you play a game
 * joined from a table, or watch one, it keeps you there and the mini map shows it. It ends
 * when you leave the lounge, go to a page that isn't a game or a table, or close the tab.
 */
export class LoungeDock {
  readonly session: LoungeSession;
  state: DockState = { status: 'entering', ended: null, needsName: false };
  /** The game page you went to from here, for "Back to your game". */
  game: string | null = null;
  /** That game's room code, so its table says "Back to your game" rather than "Join". */
  gameCode: string | null = null;
  private listeners = new Set<() => void>();
  private mover = 0;
  private started = false;
  private readonly onPageHide = () => this.session.leaveQuietly();

  constructor(
    readonly zone: string,
    readonly world: LoungeWorld,
  ) {
    const session: LoungeSession = new LoungeSession(zone, {
      ticket: (ticket) => world.setProfile(ticket.profile),
      people: (people) => world.setPeople(people.people, people.moderator),
      tables: (tables) => world.setRooms(tables.map(listedRoom)),
      presence: (event) => {
        const now = performance.now();
        if (event.kind === 'state') world.receive(event.userId, event.state, now);
        else if (event.kind === 'keys') world.setPresenceKeys(event.userIds);
        else if (event.kind === 'chat') world.hear(event.message, now);
        else if (event.kind === 'removed') {
          void session.confirmRemoval(event.userId, world.selfId).then(() => {
            if (event.userId !== world.selfId && !world.server.has(event.userId)) world.forget(event.userId);
          });
        }
      },
      status: (status) => this.update({ status }),
      // Entering needs a display name, as at any table: ask for one instead of ending.
      ended: (message) =>
        this.update(message.includes('display name') ? { needsName: true } : { ended: message }),
      state: () => world.presenceState(),
    });
    this.session = session;
  }

  /** Join the zone; safe to call again (the lounge page calls it on every visit). */
  start() {
    if (this.started) return;
    // A render can be discarded by React. Only change live sessions after commit.
    activateDock(this);
    this.started = true;
    void this.session.start();
    window.addEventListener('pagehide', this.onPageHide);
    // Your presence goes out from the world; the lounge page's frame loop moves it.
    this.mover = window.setInterval(() => this.session.presence?.move(this.world.presenceState(), performance.now()), 50);
    void loungeApi
      .blocks()
      .then((blocks) => this.world.setBlocked(blocks.map((block) => block.userId)))
      .catch(() => undefined);
    setLoungeDocked(true);
  }

  on(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private update(change: Partial<DockState>) {
    this.state = { ...this.state, ...change };
    if (change.ended) this.close(false);
    for (const listener of this.listeners) listener();
  }

  /** Leave the lounge: the pass is given back and the mini map goes. */
  leave() {
    this.close(true);
  }

  private close(leave: boolean) {
    window.clearInterval(this.mover);
    window.removeEventListener('pagehide', this.onPageHide);
    if (leave) void this.session.stop();
    if (current === this) {
      current = null;
      setLoungeDocked(false);
    }
  }
}

let current: LoungeDock | null = null;

function activateDock(dock: LoungeDock) {
  current?.leave();
  current = dock;
}

/** The stay in this zone (a new one when there is none, or the last one ended); `start()` joins. */
export function openDock(zone: string, create: () => LoungeWorld) {
  if (current && current.zone === zone && !current.state.ended) return current;
  return new LoungeDock(zone, create());
}

export function currentDock() {
  return current;
}

export function leaveDock() {
  current?.leave();
}
