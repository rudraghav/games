import type { CircleCommand, PartyCircle } from '@games/api-client';

// This local rehearsal has one coordinator for all four controls. A guest's
// panel receives a fresh projection, never a reference to the group's data.
type Group = {
  id: string;
  members: string[];
  pending?: { id: string; to: string; until: number };
  notes: (PartyCircle['notes'][number] & { at: number })[];
};

// Keep ids distinct when moving the whole party creates a new coordinator.
let serial = 0;
const key = () => 'local-circle-' + ++serial;

function refuse(message = 'That invitation is unavailable.'): never {
  throw Object.assign(new Error(message), { name: 'ApiError' });
}

export class SharedCircles {
  private guests: Set<string>;
  private groups = new Set<Group>();

  constructor(ids: string[]) {
    this.guests = new Set(ids);
  }

  private member(id: string) {
    return [...this.groups].find((group) => group.members.includes(id));
  }

  private inviting(id: string) {
    return [...this.groups].find((group) => group.pending?.to === id);
  }

  private rotate(previous: Group | undefined, members: string[]) {
    if (previous) this.groups.delete(previous);
    const group: Group = { id: key(), members, notes: [] };
    if (members.length) this.groups.add(group);
    return group;
  }

  // Loss of a presence invalidates its entire audience, unlike an explicit leave.
  depart(id: string) {
    const group = this.member(id);
    if (group) this.groups.delete(group);
    const inviter = this.inviting(id);
    if (inviter) delete inviter.pending;
  }

  view(id: string, now: number): PartyCircle {
    if (!this.guests.has(id)) refuse('Return to the party first.');
    for (const group of this.groups) {
      if (group.pending && group.pending.until <= now) delete group.pending;
      group.notes = group.notes.filter((n) => now - n.at < 60000);
    }
    const group = this.member(id);
    const inviter = this.inviting(id);
    return {
      id: group?.id ?? null,
      hostId: group?.members[0] ?? null,
      memberIds: group ? [...group.members] : [],
      pendingId: group?.members[0] === id ? (group.pending?.to ?? null) : null,
      offer: inviter?.pending
        ? { id: inviter.pending.id, hostId: inviter.members[0], memberIds: [...inviter.members] }
        : null,
      notes: group?.notes.map(({ id, userId, text }) => ({ id, userId, text })) ?? [],
    };
  }

  change(id: string, cmd: CircleCommand, expected: string | null, now: number): PartyCircle {
    const current = this.view(id, now);
    if (current.id !== expected) refuse('The circle changed. Check who’s here and try again.');
    const group = this.member(id);
    const members = group?.members ?? [id];
    switch (cmd.action) {
      case 'invite': {
        if (members[0] !== id) refuse('Only the circle host can invite someone.');
        const target = cmd.targetId;
        if (
          !this.guests.has(target) ||
          target === id ||
          this.member(target) ||
          this.inviting(target) ||
          current.offer ||
          group?.pending ||
          members.length >= 4
        )
          refuse();
        const host = group ?? this.rotate(undefined, members);
        host.pending = { id: key(), to: target, until: now + 30000 };
        break;
      }
      case 'accept':
      case 'decline': {
        const inviter = this.inviting(id);
        if (!inviter?.pending || inviter.pending.id !== cmd.offerId) refuse();
        if (cmd.action === 'accept') this.rotate(inviter, [...inviter.members, id]);
        else delete inviter.pending;
        break;
      }
      case 'cancel':
        if (
          !group?.pending ||
          members[0] !== id ||
          (cmd.targetId !== undefined && group.pending.to !== cmd.targetId)
        )
          refuse();
        delete group.pending;
        break;
      case 'send': {
        if (!group || members.length < 2) refuse('Wait for someone to join your circle.');
        const text = cmd.text.trim().replace(/\s+/gu, ' ');
        if (!text || cmd.text.length > 160 || /[\u0000-\u001f\u202a-\u202e]/u.test(text))
          refuse('Enter a short message.');
        group.notes.push({ id: key(), userId: id, text, at: now });
        group.notes = group.notes.slice(-8);
        break;
      }
      case 'leave':
        if (!group) refuse('You are no longer in that circle.');
        this.rotate(group, members[0] === id ? [] : members.filter((member) => member !== id));
        break;
    }
    return this.view(id, now);
  }
}
