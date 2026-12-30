import type { HouseTableId, PartyCircle } from '@games/api-client';
import type { Point } from './layout';
import { stops, type Stop } from './venues';

/**
 * The party's quiet suggestions. Each watches what is already on the floor, speaks once, and
 * keeps a "no" for as long as it promised. Nothing here is sent or stored.
 */

/** How long each guest has stood still, and whether they have walked since you saw them. */
class Standing {
  private at = new Map<string, Point & { since: number; walked: boolean }>();
  look(now: number, people: readonly ({ id: string } & Point)[]) {
    const here = new Set(people.map((p) => p.id));
    for (const id of this.at.keys()) if (!here.has(id)) this.at.delete(id);
    for (const { id, x, z } of people) {
      const last = this.at.get(id);
      if (!last) this.at.set(id, { x, z, since: now, walked: false });
      else if (Math.hypot(last.x - x, last.z - z) > 0.25)
        this.at.set(id, { x, z, since: now, walked: true });
    }
  }
  still(id: string, now: number) {
    const last = this.at.get(id);
    return last ? now - last.since : 0;
  }
  walked(id: string) {
    return Boolean(this.at.get(id)?.walked);
  }
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** A guest as these watchers see them. `free` is false in a circle, a dance or a game. */
export type Bystander = { id: string; x: number; z: number; free: boolean };

const BESIDE = 1.9;
const SETTLED_MS = 4000;

/** Two people who stop next to each other are offered a circle, once per pair. */
export class SideBySide {
  private standing = new Standing();
  private asked = new Set<string>();
  private greeted = new Set<string>();

  /** One of you waved at the other: now standing together means something, even by the door. */
  greet(id: string) {
    this.greeted.add(id);
  }

  /** `quiet` keeps watching without offering, while something else is being said. */
  look(now: number, self: Bystander, others: readonly Bystander[], quiet = false) {
    this.standing.look(now, [self, ...others]);
    if (quiet || !self.free || this.standing.still(self.id, now) < SETTLED_MS) return;
    const beside = others
      .filter(
        (p) =>
          p.free &&
          !this.asked.has(p.id) &&
          apart(p, self) <= BESIDE &&
          this.standing.still(p.id, now) >= SETTLED_MS &&
          // Arriving side by side at the door is not stopping to talk.
          (this.greeted.has(p.id) || this.standing.walked(self.id) || this.standing.walked(p.id)),
      )
      .sort((a, b) => apart(a, self) - apart(b, self))[0];
    if (beside) this.asked.add(beside.id);
    return beside?.id;
  }
}

const MANY = 5;
const CROWDED_MS = 40_000;

/**
 * Talk holds at about four. When a circle has been five or more for a while, the newest member
 * is offered a circle with the person who came before them; from seven, one more pair is too.
 */
export class CrowdWatch {
  private since: number | null = null;
  private asked = false;

  look(now: number, circle: Pick<PartyCircle, 'memberIds'> | null, selfId: string, quiet = false) {
    const members = circle?.memberIds ?? [];
    if (members.length < MANY) {
      this.since = null;
      return;
    }
    this.since ??= now;
    if (this.asked || quiet || now - this.since < CROWDED_MS) return;
    const last = members.length - 1;
    const partner =
      members[last] === selfId
        ? members[last - 1]
        : last >= 6 && members[last - 2] === selfId
          ? members[last - 3]
          : undefined;
    if (partner) this.asked = true;
    return partner;
  }
}

/** Who the host has not met yet. Everyone already here when the host looked in is no news. */
export class Newcomers {
  private known: Set<string> | null = null;
  private waiting: string[] = [];

  accept(here: readonly string[], nextDoor: readonly string[] = []) {
    const known = (this.known ??= new Set([...here, ...nextDoor]));
    for (const id of nextDoor) known.add(id);
    for (const id of here) {
      if (known.has(id)) continue;
      known.add(id);
      this.waiting.push(id);
    }
    this.waiting = this.waiting.filter((id) => here.includes(id));
  }

  /** Everyone who came since the last welcome, oldest first. Each is handed over once. */
  take() {
    const came = this.waiting;
    this.waiting = [];
    return came;
  }
}

const IDLE_MS = 45_000;
const ALONE = 2.2;
const AT_TABLE = 4;
export const QUIET_MS = 10 * 60_000;
export type Nudge =
  { kind: 'answer'; free: number } | { kind: 'table'; table: HouseTableId; near: number };

/** One suggestion for the host when at least three people have been idle and apart for a while. */
export class HostNudge {
  private standing = new Standing();
  private quietUntil = -Infinity;

  /** "Not now", or a suggestion taken: nothing more for ten minutes. */
  rest(now: number) {
    this.quietUntil = now + QUIET_MS;
  }

  look(
    now: number,
    self: Bystander,
    others: readonly Bystander[],
    options: { canAsk: boolean; freeTables?: readonly HouseTableId[]; tables?: readonly Stop[]; quiet?: boolean },
  ): Nudge | undefined {
    const people = [self, ...others];
    this.standing.look(now, people);
    if (options.quiet || now < this.quietUntil) return;
    const idle = people.filter(
      (p) =>
        p.free &&
        this.standing.still(p.id, now) >= IDLE_MS &&
        people.every((other) => other === p || apart(other, p) > ALONE),
    );
    if (idle.length < 3) return;
    const guests = idle.filter((p) => p !== self);
    for (const table of options.freeTables ?? []) {
      const stop = (options.tables ?? stops.frat).find((s) => s.id === table);
      const near = stop ? guests.filter((p) => apart(p, stop.approach) <= AT_TABLE).length : 0;
      if (near >= 2) return { kind: 'table', table, near };
    }
    return options.canAsk ? { kind: 'answer', free: guests.length } : undefined;
  }
}
