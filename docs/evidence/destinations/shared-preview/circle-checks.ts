import assert from 'node:assert/strict';
import { SharedCircles } from 'local:shared-circles';

const ids = ['mira', 'ravi', 'nila', 'dev'];
const [a, b, c, d] = ids;
const floor = new SharedCircles(ids);
let now = 0;
const view = (id: string) => floor.view(id, now);
const invite = (id: string, targetId: string) =>
  floor.change(id, { action: 'invite', targetId }, view(id).id, now);
const accept = (id: string, offerId = view(id).offer!.id) =>
  floor.change(id, { action: 'accept', offerId }, null, now);
const send = (id: string, text: string, expected = view(id).id) =>
  floor.change(id, { action: 'send', text }, expected, now);
const leave = (id: string) => floor.change(id, { action: 'leave' }, view(id).id, now);

const empty = view(a);
assert.throws(() => view('visitor'));
assert.throws(() => invite(a, 'visitor'));
assert.throws(() => invite(a, a));
assert.deepEqual(view(a), empty);
const waiting = invite(a, b);
assert.equal(waiting.pendingId, b);
assert.deepEqual(view(c), empty);
assert.throws(() => send(a, 'Still waiting'));
assert.throws(() => invite(a, c));
assert.throws(() => invite(b, c));
assert.throws(() => invite(c, b));
const first = view(b).offer!.id;
assert.throws(() => accept(c, first));
assert.throws(() => floor.change(a, { action: 'cancel', targetId: c }, waiting.id, now));
floor.change(a, { action: 'cancel', targetId: b }, waiting.id, now);
invite(a, b);
assert.throws(() => accept(b, first));
floor.change(b, { action: 'decline', offerId: view(b).offer!.id }, null, now);
assert.equal(view(a).pendingId, null);
invite(a, b);
const old = view(b).offer!.id;
now += 30000;
assert.throws(() => accept(b, old));
assert.equal(view(a).pendingId, null);

invite(a, b);
const pair = accept(b);
assert.notEqual(pair.id, waiting.id);
assert.throws(() => invite(b, c));
invite(c, d);
const other = accept(d);
assert.notEqual(pair.id, other.id);
assert.throws(() => invite(a, c));
const copy = send(a, '  Meet   here!  ');
copy.notes[0].text = 'rewritten';
copy.memberIds.push(d);
assert.deepEqual(view(b).memberIds, [a, b]);
assert.equal(view(b).notes[0].text, 'Meet here!');
assert.deepEqual(view(c).notes, []);
send(d, 'hello');
assert.throws(() => send(a, ' ', pair.id));
assert.throws(() => send(a, 'x'.repeat(161), pair.id));
assert.throws(() => send(a, '\u202e', pair.id));
assert.throws(() => send(c, 'wrong audience', pair.id));
leave(c);
assert.deepEqual(view(d), empty);
invite(a, c);
assert.equal(view(b).pendingId, null);
assert.deepEqual(view(c).notes, []);
assert.deepEqual(view(c).offer!.memberIds, [a, b]);
view(c).offer!.memberIds.length = 0;
const trio = accept(c);
assert.deepEqual(trio.memberIds, [a, b, c]);
assert.deepEqual(view(b).notes, []);
assert.throws(() => send(a, 'stale', pair.id));
assert.notEqual(trio.id, pair.id);
send(b, 'fresh');
invite(a, d);
leave(c);
assert.deepEqual(view(d), empty);
assert.deepEqual(view(b).notes, []);
assert.notEqual(view(a).id, pair.id);
invite(a, c);
accept(c);
invite(a, d);
accept(d);
for (let i = 0; i < 10; i++) send(c, String(i));
assert.deepEqual(
  view(d).notes.map((n) => n.text),
  ['2', '3', '4', '5', '6', '7', '8', '9'],
);
now += 59999;
assert.equal(view(b).notes.length, 8);
now++;
assert.deepEqual(view(b).notes, []);
floor.depart(d);
for (const id of ids) assert.deepEqual(view(id), empty);
invite(a, b);
floor.depart(b);
assert.equal(view(a).pendingId, null);
invite(a, b);
const reset = new SharedCircles(ids);
reset.change(a, { action: 'invite', targetId: b }, null, now);
assert.notEqual(view(a).id, reset.view(a, now).id);
assert.throws(() => reset.change(b, { action: 'accept', offerId: view(b).offer!.id }, null, now));
console.error(
  'Four interactive guests passed consent, independent circles, audience changes, stale requests, note bounds and resets.',
);
