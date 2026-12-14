import assert from 'node:assert/strict';
import type { PartyPulse } from '@games/api-client';
import { destinations } from '@/shared/lounge-path';
import { onSoundChoice, setSounds, soundChoice, soundsOn } from '@/shared/sound';
import { danceMix } from './dance-audio';
import { partyWorld, position, Visit } from './model/party-visit';
import { DanceSession } from './model/party-dance';
import { partyFrame } from './model/party-stage';
import { safeCentreTarget, tiltFor, toScreenOffset } from './model/camera';
import { indexFor, you } from 'local:visitors';
import { Tables } from 'local:tables';
import { pulse } from 'local:choreography';

// The generator uses identical temporary storage in checks and in the file.
// This exercises the actual game sound switch without touching browser data.
assert.equal(soundChoice(), null);
const changes: boolean[] = [];
const unsubscribe = onSoundChoice(() => changes.push(soundsOn()));
setSounds(true);
setSounds(false);
unsubscribe();
assert.deepEqual(changes, [true, false]);

for (const zone of destinations) {
  for (const reduced of [false, true]) {
    const tables = new Tables(zone);
    const world = partyWorld(zone, you, indexFor(zone));
    const visit = new Visit(world, zone);
    const session = new DanceSession(world);
    const request = position(world, zone, null);
    const step = (time: number, dance?: PartyPulse['dance'], cue: PartyPulse['cue'] = null) => {
      session.choose(dance ?? null);
      const body = { ...request, dance, cue };
      const base = tables.pulse(body, time, reduced);
      const answer = pulse(base, body, time);
      visit.accept(answer, time);
      session.accept(answer, time, time);
      assert.ok(session.snapshot().available);
      const drift = Math.abs(session.beat(time) * 500 - (time % 8000));
      assert.ok(Math.min(drift, 8000 - drift) < 1);
      assert.equal(answer.tables, base.tables);
      assert.equal(answer.voiceAvailable, false);
      assert.deepEqual(
        answer.people.map(({ dance, ...person }) => person),
        base.people.map(({ dance, ...person }) => person),
      );
      const moves = Object.fromEntries(answer.people.map((p) => [p.id, p.dance]));
      assert.deepEqual(moves, {
        you: dance ?? null,
        mira: 'sway',
        dev: 'bounce',
        tara: dance ?? null,
      });
      for (const person of answer.people)
        assert.equal(world.danceStep(person.id) ?? null, person.dance);
      return answer;
    };

    const first = step(7999.8);
    assert.equal(first.beatMs, 7999);
    const leaders = first.people.flatMap((p) => (p.dance ? [{ ...p, dance: p.dance }] : []));
    assert.ok(danceMix(world.position, leaders).level > 0);
    assert.equal(danceMix({ x: 17, z: 11 }, leaders).level, 0);
    assert.equal(step(8000, 'spin').beatMs, 0);
    assert.equal(step(9132.5, 'bounce', 'cheer').people.find((p) => p.id === 'dev')?.cue, 'cheer');
    step(10500, 'sway', 'gather');
    step(12200, null);
    step(13900);
    assert.equal(tables.selected.mySeat, true);
    assert.equal(tables.selected.slot, 0);
    session.expire(25000);
    assert.equal(session.snapshot().available, false);
    assert.equal(world.danceStep('mira'), undefined);

    // Map-space projections only. DOM layout remains a separate browser check.
    for (const [width, height] of [
      [320, 260],
      [390, 410],
      [768, 420],
      [1024, 570],
      [1440, 750],
    ]) {
      const insets =
        width < 600
          ? { top: 64, right: 16, bottom: 16, left: 16 }
          : { top: 16, right: 64, bottom: 16, left: 16 };
      const box = { width, height };
      const { ppu, pan, yaw } = partyFrame(world, box, insets);
      const view = { yaw, tilt: tiltFor(ppu, reduced) };
      const origin = safeCentreTarget(box, insets, world.position, ppu, view);
      const target = { x: origin.x + pan.x, z: origin.z + pan.z };
      const offset = toScreenOffset(world.position, target, ppu, view);
      const x = width / 2 + offset.x;
      const y = height / 2 + offset.y;
      assert.ok(x - 22 > insets.left && x + 22 < width - insets.right, zone + ' x ' + width);
      assert.ok(y - 22 > insets.top && y + 22 < height - insets.bottom, zone + ' y ' + width);
    }
  }
}

if (!process.argv.includes('--stdout'))
  console.log(
    'Dance cast, matching, stop, beat wrap, sound switch, range and 50 map projections passed.',
  );
