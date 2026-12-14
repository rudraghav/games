import assert from 'node:assert/strict';
import {
  chooseTable,
  selectionChanged,
  tableDecision,
  tableGames,
  seatOptions,
} from './model/party-tables';
import { destinations } from '@/shared/lounge-path';
import { approachPartyTable, partySigns } from './model/party-stage';
import { partyWorld, position, Visit } from './model/party-visit';
import { you, indexFor } from 'local:visitors';
import { caller, exhibition, Tables } from 'local:tables';

for (const zone of destinations) {
  for (const reduced of [true, false]) {
    const tables = new Tables(zone);
    const world = partyWorld(zone, you, indexFor(zone));
    const visit = new Visit(world, zone);
    const pulse = (time: number) => tables.pulse(position(world, zone, null), time, reduced);
    const first = pulse(0);
    visit.accept(first, 0);
    const signs = partySigns(first.tables);
    assert.equal(signs.length, 4);
    assert.equal(new Set(signs.map((s) => s.spot)).size, 4);
    assert.match(signs[3].label, /Empty/);
    assert.equal(tables.list.filter((t) => t.status === 'playing').length, 2);
    for (let i = 0; i < 4; i++) {
      assert.ok(approachPartyTable(world, i, reduced));
      for (let step = 0; step < 250; step++)
        world.tick(1000 + i * 11000 + step * 40, 0.04, reduced);
      assert.ok(Number.isFinite(world.position.x) && Number.isFinite(world.position.z));
      assert.ok(tables.selected.slot === 0);
    }

    const [root, second, third] = tables.list;
    const original = tables.puzzle;
    original.flip(0);
    assert.equal(tableDecision(root, second).label, 'Visit table');
    assert.equal(tableDecision(root, root).label, 'Go to game');
    assert.equal(tableDecision(root, undefined).label, 'Open table');
    const empty = chooseTable(tables.list, 3);
    tables.join(second.id);
    assert.ok(!tables.selected.mySeat);
    assert.equal(tables.selected.seated, second.seated);
    assert.equal(tables.list[0].seated, root.seated - 1);
    tables.join(third.id);
    assert.ok(!tables.selected.mySeat);
    assert.equal(tables.selected.seated, third.seated);
    assert.throws(() => tables.close(root.id));
    assert.throws(() => tables.close(third.id));
    assert.throws(() => tables.open(2, 'housie', 8));
    assert.throws(() => tables.open(3, 'tarot', 1));
    tables.open(3, 'mancala', 2);
    assert.ok(selectionChanged(empty, tables.list));
    const fourth = tables.selected;
    assert.equal(fourth.slot, 3);
    assert.ok(fourth.mySeat);
    assert.equal(pulse(48000).tables?.length, 4);
    assert.ok(!('puzzle' in fourth));
    const puzzle = tables.puzzle;
    assert.notEqual(original, puzzle);
    const miss = puzzle.faces.findIndex((face) => face !== puzzle.faces[0]);
    puzzle.flip(0);
    puzzle.flip(0);
    puzzle.flip(miss);
    assert.equal(puzzle.turns, 1);
    assert.equal(puzzle.matched.size, 0);
    puzzle.cover();
    for (const face of new Set(puzzle.faces)) {
      puzzle.flip(puzzle.faces.indexOf(face));
      puzzle.flip(puzzle.faces.lastIndexOf(face));
    }
    assert.equal(puzzle.matched.size, 6);
    assert.equal(puzzle.turns, 4);
    tables.join(root.id);
    assert.deepEqual(tables.puzzle.revealed, [0]);
    assert.equal(tables.selected.seated, root.seated);
    assert.equal(tables.list[3].seated, 1);
    assert.equal(tables.list.filter((t) => t.mySeat).length, 1);
    tables.join(fourth.id);
    tables.move(zone === 'garden' ? 'stars' : 'garden');
    assert.equal(tables.puzzle.matched.size, 6);
    tables.close(fourth.id);
    assert.equal(tables.selected.slot, 0);
    assert.throws(() => tables.join(fourth.id));
    for (const game of tableGames) {
      assert.ok(seatOptions(game).includes(game.maxPlayers));
      tables.open(3, game.id, game.maxPlayers);
      assert.equal(tables.selected.gameId, game.id);
      tables.close(tables.selected.id);
    }
  }
}
const numbers = caller(89 * 2600).numbers;
assert.equal(new Set(numbers).size, 90);
assert.ok(numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 90));
assert.equal(caller(90 * 2600).current, caller(0).current);
assert.equal(exhibition(1550).count, 2);
assert.equal(caller(1550).numbers.length, 1);
for (let turn = 0; turn < 15; turn++) {
  const game = exhibition(1550 * turn);
  const { pieces } = game;
  assert.equal(pieces.filter(Boolean).length, turn + 1);
  let line = 0;
  for (let i = 0; i < 42; i++) {
    if (!pieces[i]) continue;
    if (i < 35) assert.ok(pieces[i + 7]);
    for (const x of [1, 0, -1]) {
      for (const y of [0, 1]) {
        if (y === 0 && x !== 1) continue;
        if ((i % 7) + 3 * x < 0 || (i % 7) + 3 * x > 6) continue;
        if ([1, 2, 3].every((d) => pieces[i + d * (7 * y + x)] === pieces[i])) line = pieces[i];
      }
    }
  }
  assert.equal(line, game.won ? 1 : 0);
}
if (!process.argv.includes('--stdout'))
  console.log(
    '10 destination and motion scenarios, four rugs, table changes, two simulated matches and independent puzzle saves passed.',
  );
