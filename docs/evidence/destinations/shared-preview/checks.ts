import assert from 'node:assert/strict';
import 'local:table-checks';
import 'local:group-checks';
import { PartyHouse } from 'local:shared-party';
import { destinations } from '@/shared/lounge-path';

let now = 1000;
const home = new PartyHouse(() => now);
const [a, b, c, d] = ['mira', 'ravi', 'nila', 'dev'];
const pulse = (id: string, voice_id?: string, x = 0, dance?: 'spin') =>
  home.pulse(id, { zone: home.zone, x, z: 0, voice_id, dance });
const view = (id: string) => pulse(id).circle!;
const main = home.tables.mainId;
home.tables.open(c, 1, 'four-in-a-row', 2);
const side = home.tables.view(c).find((t) => t.joined)!.id;
home.tables.join(d, side);
for (const zone of destinations) {
  home.move(zone);
  const left = home.joinVoice(a, null),
    right = home.joinVoice(b, null);
  pulse(a, left, 0, 'spin');
  const nearby = pulse(b, right, 1);
  assert.equal(nearby.people.find((g) => g.id === a)?.dance, 'spin');
  assert.deepEqual(nearby.voicePeers, [{ userId: a, voiceId: left }]);
  assert.equal(pulse(b, right, 7).voicePeers!.length, 0);
  assert.equal(home.canHear(a, left, b, right), false);
  const invite = home.act(a, { action: 'invite', targetId: b }, null);
  assert.equal(pulse(a, left).voicePeers, null);
  const circle = home.act(b, { action: 'accept', offerId: view(b).offer!.id }, null);
  assert.notEqual(circle.id, invite.id);
  const one = home.joinVoice(a, circle.id),
    two = home.joinVoice(b, circle.id);
  const observer = home.joinVoice(c, null);
  home.act(a, { action: 'send', text: 'At the bridge' }, circle.id);
  assert.equal(pulse(b, two, 10).circle!.notes.length, 1);
  assert.equal(pulse(a, one, -10).voicePeers!.length, 1);
  assert.equal(pulse(c, observer, -10).voicePeers!.length, 0);
  assert.deepEqual(view(c).notes, []);
  assert.equal(home.canHear(a, one, b, two), true);
  home.atGame(b, true);
  assert.equal(home.canHear(a, one, b, two), false);
  assert.equal(pulse(a, one).voicePeers, null);
  assert.equal(pulse(a).people.length, 3);
  assert.throws(() => home.act(a, { action: 'invite', targetId: b }, null));
  home.atGame(b, false);
  assert.deepEqual(view(b).notes, []);
  assert.equal(pulse(a).tables.find((t) => t.joined)?.id, main);
  assert.equal(pulse(c).tables.find((t) => t.joined)?.id, side);
  assert.equal(pulse(d).tables.find((t) => t.joined)?.seated, 2);
  now += 5000;
}
home.tables.dispose();
if (!process.argv.includes('--stdout'))
  console.log(
    'Five spaces, four independent players, two simultaneous tables, dance, voice, private notes, scope rotation and game return passed.',
  );
