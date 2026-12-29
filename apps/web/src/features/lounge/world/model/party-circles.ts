import type { CircleCommand, PartyCircle } from '@games/api-client';
import { voiceScope } from './party-groups';

export type { CircleCommand };
export type CircleDoor = (
  command: CircleCommand,
  circleId: string | null,
  signal: AbortSignal,
) => Promise<PartyCircle>;

type Snapshot = { circle: PartyCircle | null; unread: boolean };
const empty: Snapshot = { circle: null, unread: false };
const stale = () => new Error('The circle changed. Check who’s here and try again.');

function includesViewer(circle: PartyCircle, self: string) {
  return (
    (!circle.id || circle.memberIds.includes(self)) &&
    !circle.offer?.memberIds.includes(self) &&
    (!circle.pendingId || self === circle.hostId)
  );
}

/** Whether this is about to change who can hear you. Then voice stops before anyone new listens. */
function changesAudience(command: CircleCommand, present: PartyCircle) {
  switch (command.action) {
    case 'leave':
      return Boolean(voiceScope(present));
    case 'invite':
      return !present.id;
    case 'accept':
    case 'split':
    case 'open':
    case 'close':
      return true;
    default:
      return false;
  }
}

/** The panel has no durable query cache. Only a snapshot from this visit
 * and this audience can be used for a write or for the audio controls. */
export class CircleSession {
  private current = empty;
  private listeners = new Set<() => void>();
  private active?: AbortController;
  private revision = 0;
  private deadline = 0;
  constructor(
    private readonly self: string,
    private readonly door: CircleDoor | undefined,
    private readonly stopVoice: () => void,
  ) {}
  subscribe = (handler: () => void) => {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  };
  snapshot = () => this.current;
  get ticket() {
    return this.revision;
  }
  private publish(next: Snapshot) {
    this.current = next;
    for (const handler of this.listeners) handler();
  }
  read = () => {
    if (this.current.unread) this.publish({ ...this.current, unread: false });
  };
  private display(circle: PartyCircle, sent: number) {
    const old = this.current.circle;
    const same = old?.id === circle.id;
    // Voice belongs to an audience. Between open circles and the floor it stays the same one.
    if (old && voiceScope(old) !== voiceScope(circle)) this.stopVoice();
    const note = circle.notes.at(-1);
    const unread = Boolean(
      note &&
      note.userId !== this.self &&
      (!same || this.current.unread || old?.notes.at(-1)?.id !== note.id),
    );
    this.deadline = sent + 5500;
    this.publish({ circle, unread });
  }
  accept(circle: PartyCircle | null | undefined, ticket: number, sent: number, now: number) {
    if (!this.door) return;
    if (ticket !== this.revision || this.active) return;
    if (!circle || !includesViewer(circle, this.self) || now - sent >= 5500) {
      this.clear();
      return;
    }
    this.display(circle, sent);
  }
  async act(command: CircleCommand, seen: PartyCircle) {
    const present = this.current.circle;
    if (
      !this.door ||
      this.active ||
      !present ||
      seen.id !== present.id ||
      seen.offer?.id !== present.offer?.id ||
      seen.pendingId !== present.pendingId ||
      performance.now() >= this.deadline
    )
      throw stale();
    if (changesAudience(command, present)) this.stopVoice();
    // A late response from a different request must never put the old
    // thread back on screen, even if it began during the mutation.
    const controller = new AbortController();
    this.active = controller;
    this.revision++;
    const sent = performance.now();
    try {
      const payload =
        command.action === 'cancel' && present.pendingId
          ? { ...command, targetId: present.pendingId }
          : command;
      const next = await this.door(payload, present.id, controller.signal);
      if (
        controller.signal.aborted ||
        performance.now() - sent >= 5500 ||
        !includesViewer(next, this.self)
      )
        throw stale();
      this.display(next, sent);
    } finally {
      if (this.active === controller) {
        this.active = undefined;
        this.revision++;
      }
    }
  }
  expire(now: number) {
    if (this.current.circle && now >= this.deadline) this.clear();
  }
  clear = () => {
    this.active?.abort();
    this.active = undefined;
    this.revision++;
    if (this.current !== empty) {
      if (voiceScope(this.current.circle)) this.stopVoice();
      this.publish(empty);
    }
  };
}
