import type { CircleCommand, PartyCircle } from '@games/api-client';
import type { Destination } from '@/shared/lounge-path';
import { friends, you } from 'local:visitors';

const suggestions = {
  salon: 'Meet by the fire? I saved you a cushion.',
  terrace: 'Let’s send up two lanterns before the next game.',
  garden: 'Come by the pond. I think the koi recognise us.',
  reef: 'Race you to the pearl shell after this round?',
  stars: 'Can you see the planets lining up from your seat?',
} satisfies Record<Destination, string>;

type TimedNote = PartyCircle['notes'][number] & { at: number };

/** Only the local viewer is interactive. Simulated friends use scripted replies.
 * Advancing from the real party pulse keeps the demo free of background timers. */
export class CircleCast {
  private serial = 0;
  private audience: string | null = null;
  private members: string[] = [];
  private invitation: { id: string; until: number } | null = null;
  private pending: { id: string; at: number } | null = null;
  private notes: TimedNote[] = [];
  private replyAt = 0;
  private turns = 0;
  private arriving = true;
  private lastSeen = 0;

  constructor(private readonly zone: Destination) {}

  private key() {
    return 'demo-' + ++this.serial;
  }

  private replace(members: string[]) {
    this.audience = members.length ? this.key() : null;
    this.members = members;
    this.notes = [];
    this.turns = 0;
    this.replyAt = 0;
    this.invitation = this.pending = null;
  }

  reset() {
    this.replace([]);
    this.arriving = true;
  }

  private add(userId: string, text: string, at: number) {
    this.notes.push({ id: this.key(), userId, text, at });
    this.notes = this.notes.slice(-8);
  }

  read(now: number): PartyCircle {
    if (this.arriving) {
      this.invitation = { id: this.key(), until: now + 30000 };
      this.arriving = false;
    } else if (now - this.lastSeen >= 10000) this.replace([]);
    this.lastSeen = now;
    if (this.invitation && now >= this.invitation.until) this.invitation = null;
    if (this.pending && now >= this.pending.at) {
      this.replace([...this.members, this.pending.id]);
    }
    if (this.replyAt && now >= this.replyAt) {
      const partners = this.members.filter((id) => id !== you.id);
      const lines = [
        suggestions[this.zone],
        'Want to try the matching game at Table 4?',
        'I’m going to try that spin. Join me on the dance floor!',
      ];
      this.add(
        partners[this.turns % partners.length],
        lines[this.turns % lines.length],
        this.replyAt,
      );
      this.turns++;
      this.replyAt = 0;
    }
    this.notes = this.notes.filter((n) => now - n.at < 60000);
    return {
      id: this.audience,
      hostId: this.members[0] ?? null,
      memberIds: [...this.members],
      pendingId: this.pending?.id ?? null,
      offer: this.invitation
        ? { id: this.invitation.id, hostId: 'mira', memberIds: ['mira'] }
        : null,
      notes: this.notes.map(({ id, userId, text }) => ({ id, userId, text })),
    };
  }

  act = async (command: CircleCommand, expected: string | null, signal: AbortSignal) => {
    signal.throwIfAborted();
    return this.change(command, expected, performance.now());
  };

  change(command: CircleCommand, expected: string | null, now: number): PartyCircle {
    const view = this.read(now);
    if (expected !== view.id) throw new Error('The circle changed. Check who’s here.');
    switch (command.action) {
      case 'accept':
      case 'decline':
        if (!view.offer || view.offer.id !== command.offerId)
          throw new Error('That invitation expired.');
        this.invitation = null;
        if (command.action === 'accept') {
          this.replace([...view.offer.memberIds, you.id]);
          this.add('mira', 'Hey! Fancy a game after this?', now);
        }
        break;
      case 'invite':
        if (
          view.offer ||
          this.pending ||
          (view.hostId && view.hostId !== you.id) ||
          this.members.length >= 4 ||
          this.members.includes(command.targetId) ||
          !friends.some((friend) => friend.id === command.targetId)
        )
          throw new Error('Choose an available guest.');
        if (!this.audience) this.replace([you.id]);
        this.pending = { id: command.targetId, at: now + 2900 };
        break;
      case 'cancel':
        if (
          !this.pending ||
          view.hostId !== you.id ||
          (command.targetId && command.targetId !== this.pending.id)
        )
          throw new Error('That invitation ended.');
        this.pending = null;
        break;
      case 'leave':
        if (!view.id) throw new Error('The circle ended.');
        this.replace([]);
        break;
      case 'send': {
        if (this.members.length < 2) throw new Error('Wait for a friend to join.');
        const text = command.text.trim().replace(/\s+/g, ' ');
        if (!text || Array.from(command.text).length > 160 || /[\x00-\x1f\u202a-\u202e]/.test(text))
          throw new Error('Enter a short message.');
        this.add(you.id, text, now);
        this.replyAt = now + 1500;
      }
    }
    return this.read(now);
  }
}
