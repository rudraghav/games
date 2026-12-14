import assert from 'node:assert/strict';
import { destinations } from '@/shared/lounge-path';
import { CircleSession } from './model/party-circles';
import { CircleCast } from 'local:circle-cast';
import { pulse } from 'local:choreography';
import { Tables } from 'local:tables';

for (const zone of destinations) {
  for (const reduced of [false, true]) {
    const tables = new Tables(zone);
    const cast = new CircleCast(zone);
    const body = { zone, x: 0, z: 0, dance: 'bounce' } as const;
    const first = pulse(tables.pulse(body, 0, reduced), body, 0);
    const { offer } = cast.read(0);
    assert.ok(offer);
    assert.equal(offer.hostId, 'mira');
    const join = { action: 'accept', offerId: offer.id } as const;
    const member = cast.change(join, null, 1);
    assert.deepEqual(member.memberIds, ['mira', 'you']);
    assert.throws(() => cast.change(join, null, 2));
    const invite = { action: 'invite', targetId: 'dev' } as const;
    assert.throws(() => cast.change(invite, member.id, 3));
    const msg = { action: 'send', text: 'Are you at the table?' } as const;
    const received = cast.change(msg, member.id, 4);
    assert.equal(received.notes.at(-1)?.userId, 'you');
    assert.deepEqual(Object.keys(received.notes.at(-1)!).sort(), ['id', 'text', 'userId']);
    assert.equal(cast.read(1600).notes.at(-1)?.userId, 'mira');
    const leave = { action: 'leave' } as const;
    assert.equal(cast.change(leave, member.id, 1601).notes.length, 0);
    assert.throws(() => cast.change(msg, member.id, 1602));
    assert.equal(cast.change(invite, null, 1603).pendingId, 'dev');
    const host = cast.read(1604);
    assert.throws(() => cast.change(msg, host.id, 1605));
    const extra = { action: 'invite', targetId: 'tara' } as const;
    assert.throws(() => cast.change(extra, host.id, 1606));
    assert.throws(() => cast.change({ action: 'cancel', targetId: 'mira' }, host.id, 1607));
    cast.change({ action: 'cancel', targetId: 'dev' }, host.id, 1607);
    assert.deepEqual(cast.read(5400).memberIds, ['you']);
    cast.change(invite, host.id, 5401);
    const pair = cast.read(8500);
    assert.notEqual(pair.id, host.id);
    assert.deepEqual(pair.memberIds, ['you', 'dev']);
    assert.throws(() => cast.change({ ...msg, text: 'x'.repeat(161) }, pair.id, 8501));
    const pending = cast.change(extra, pair.id, 8600);
    assert.deepEqual(pending.memberIds, pair.memberIds);
    cast.change(msg, pair.id, 10900);
    const trio = cast.read(11600);
    assert.notEqual(trio.id, pair.id);
    assert.deepEqual(trio.memberIds, ['you', 'dev', 'tara']);
    assert.throws(() => cast.change(msg, pair.id, 11601));
    // The previous private message and its scheduled reply cannot cross rosters.
    assert.equal(cast.read(12500).notes.length, 0);
    for (let i = 0; i < 10; i++) cast.change(msg, trio.id, 13000 + i);
    assert.equal(cast.read(14000).notes.length, 8);
    for (let i = 15000; i < 75000; i += 2000) cast.read(i);
    assert.equal(cast.read(75000).notes.length, 0);
    cast.change({ action: 'invite', targetId: 'mira' }, trio.id, 75001);
    const full = cast.read(78000);
    assert.deepEqual(full.memberIds, ['you', 'dev', 'tara', 'mira']);
    assert.throws(() => cast.change(invite, full.id, 78001));
    cast.change(leave, full.id, 78002);
    cast.reset();
    const next = cast.read(80000);
    assert.notEqual(next.offer?.id, offer.id);
    assert.throws(() => cast.change(join, null, 80001));
    for (let i = 81000; i <= 110000; i += 1000) cast.read(i);
    assert.equal(cast.read(110001).offer, null);
    cast.reset();
    const decline = cast.read(111000).offer!;
    assert.equal(cast.change({ action: 'decline', offerId: decline.id }, null, 111001).offer, null);
    const current = cast.change(invite, null, 111002);
    assert.equal(cast.read(122000).id, null);
    assert.throws(() => cast.change(msg, current.id, 122001));
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(cast.act(invite, null, controller.signal));
    const last = pulse(tables.pulse(body, 123000, reduced), body, 123000);
    assert.deepEqual(last.tables, first.tables);
    assert.equal(last.people[0].dance, 'bounce');
    assert.equal(last.voiceAvailable, false);
    assert.ok(!JSON.stringify(last).includes(msg.text));
  }
}
// Exercise the same client controller and adapter pair that the page mounts.
// A reply to an earlier poll must never undo an accepted invitation.
const local = new CircleCast('garden');
let stopped = false;
const session = new CircleSession('you', local.act, () => {
  stopped = true;
});
const time = performance.now();
const offer = local.read(time);
const previous = session.ticket;
session.accept(offer, previous, time, time);
await session.act({ action: 'accept', offerId: offer.offer!.id }, offer);
assert.equal(stopped, true);
session.accept(offer, previous, time, time);
const active = session.snapshot().circle!;
assert.deepEqual(active.memberIds, ['mira', 'you']);
assert.equal(session.snapshot().unread, true);
session.read();
assert.equal(session.snapshot().unread, false);
await session.act({ action: 'send', text: 'See you there.' }, active);
assert.equal(session.snapshot().circle!.notes.at(-1)?.userId, 'you');
await session.act({ action: 'leave' }, session.snapshot().circle!);
assert.deepEqual(session.snapshot().circle!.notes, []);
await assert.rejects(session.act({ action: 'send', text: 'Old audience' }, active));
session.clear();
assert.equal(session.snapshot().circle, null);
if (!process.argv.includes('--stdout'))
  console.log(
    '10 circle rehearsals passed, including consent, rotation, expiry, aborted actions and isolation from the floor.',
  );
