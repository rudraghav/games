// Pure checks run during export. Exercise the exact cast against PartyFloor's
// production visit logic and collision map, without a browser or a database.
import assert from 'node:assert/strict';
import { destinations } from '@/shared/lounge-path';
import { position, Visit, partyWorld, byObject } from './model/party-visit';
import { isFree } from './model/navigation';
import { Visitors, admit, friends, indexFor, you } from 'local:visitors';

assert.equal(admit(false, true).here, false);
assert.equal(admit(false, false).here, true);
assert.equal(admit(true, true).here, false);
let scenarios = 0;
for (const zone of destinations) {
  for (const asGuest of [false, true]) {
    for (const reduced of [false, true]) {
      const party = new Visitors(zone);
      const world = partyWorld(zone, you, indexFor(zone));
      const visit = new Visit(world, zone);
      assert.equal(byObject(zone, world), true, zone + ' must start at a landmark');
      const first = party.read(position(world, zone, null), 100, asGuest, false, reduced);
      assert.equal(first.people.length, 3);
      assert.equal(first.ownerId, asGuest ? friends[0].id : you.id);
      assert.equal(visit.accept(first, 100)[0].cue, asGuest ? 'gather' : 'wave');
      assert.equal(visit.accept(first, 102).length, 0);
      const wave = party.read(position(world, zone, 'wave'), 1900, asGuest, false, reduced);
      assert.equal(visit.accept(wave, 1900)[0].cue, 'wave');
      const arrived = party.read(position(world, zone, null), 3500, asGuest, true, reduced);
      assert.equal(visit.accept(arrived, 3500)[0].name, 'Tara');
      assert.equal(world.people(3500).length, 4);
      const uniquePositions = new Set(arrived.people.map((p) => p.x + ',' + p.z));
      assert.equal(uniquePositions.size, 4, zone + ' overlapping guests');
      const gather = party.read(
        position(world, zone, asGuest ? null : 'gather'),
        4800,
        asGuest,
        false,
        reduced,
      );
      visit.accept(gather, 4800);
      assert.equal(world.people(4800).length, 3);
      for (const guest of gather.people.slice(1)) {
        assert(isFree(world.zone, guest), zone + ' visitor walked into an obstacle');
      }
      const response = party.read(position(world, zone, 'landmark'), 6800, asGuest, false, reduced);
      assert.equal(visit.accept(response, 6800)[0].cue, 'cheer');
      scenarios++;
    }
  }
}
if (!process.argv.includes('--stdout'))
  console.log(scenarios + ' offline host/guest and motion scenarios passed.');
