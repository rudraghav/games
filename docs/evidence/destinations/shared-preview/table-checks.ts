import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { SharedTables } from 'local:shared-tables';

const ids = ['mira', 'ravi', 'nila', 'dev'];
const [a, b, c, d] = ids;
const rooms = new SharedTables(ids);
const board = (id: string) => rooms.board(id);
const current = (id: string) => rooms.view(id).find((t) => t.joined)!;
const flip = (id: string, index: number) => {
  const { id: tableId, version } = board(id);
  rooms.flip(id, tableId, version, index);
};
const checkSeats = () => {
  const tables = rooms.view(a);
  for (const guest of ids) {
    const directory = rooms.view(guest);
    assert.equal(directory.filter((t) => t.joined).length, 1);
    assert.equal(directory.filter((t) => t.mySeat).length, Number(current(guest).mySeat));
    assert.deepEqual(
      directory.map((t) => t.slot),
      tables.map((t) => t.slot),
    );
  }
  for (const t of tables) {
    assert.equal(
      t.seated,
      ids.filter((id) => current(id).id === t.id && current(id).mySeat).length,
    );
    assert.ok(t.seated <= t.capacity);
    assert.deepEqual(Object.keys(t).sort(), [
      'canClose',
      'capacity',
      'gameId',
      'id',
      'joined',
      'mySeat',
      'seated',
      'slot',
      'status',
    ]);
  }
};

assert.throws(() => new SharedTables([a, a]));
assert.throws(() => rooms.view('outsider'));
assert.throws(() => rooms.open('outsider', 1, 'uno', 4));
assert.throws(() => rooms.open(a, 0, 'uno', 4));
assert.throws(() => rooms.open(a, 1, 'tarot', 2));
assert.throws(() => rooms.open(a, 1, 'uno', 200));
assert.throws(() => rooms.close(a, rooms.mainId));
assert.throws(() => rooms.join(b, 'missing'));
assert.equal(current(a).seated, 4);
checkSeats();

flip(a, 0);
const mainPuzzle = board(a).tiles;
assert.equal(mainPuzzle.filter((t) => t.face).length, 1);
assert.deepEqual(board(b).tiles, mainPuzzle);
rooms.open(b, 3, 'four-in-a-row', 2);
const extra = current(b).id;
assert.throws(() => rooms.open(c, 3, 'uno', 5));
assert.throws(() => rooms.close(c, extra));
rooms.join(c, extra);
rooms.join(d, extra);
assert.equal(current(d).mySeat, false);
assert.equal(current(d).seated, 2);
assert.equal(current(b).canClose, true);
assert.equal(rooms.view(a).find((t) => t.id === extra)!.canClose, true);
checkSeats();
const fresh = board(c);
assert.equal(
  fresh.tiles.every((t) => t.face === null),
  true,
);
let updates = 0;
const stop = rooms.subscribe(() => {
  updates++;
});
flip(d, 0);
rooms.flip(c, rooms.mainId, fresh.version, 2);
flip(b, -1);
flip(b, 1.5);
assert.deepEqual(board(b), fresh);
assert.equal(updates, 0);
flip(b, 0);
rooms.flip(c, extra, fresh.version, 1);
assert.equal(updates, 1);
stop();
assert.equal(board(c).tiles.filter((t) => t.face).length, 1);
assert.deepEqual(board(d), board(c));
assert.deepEqual(board(a).tiles, mainPuzzle);

// Exercise a whole puzzle using only the same visible tiles as the players.
// A mismatch turns back once on a shared timer, even across table visits.
mock.timers.enable({ apis: ['setTimeout'] });
try {
  for (let i = 0; i < 6; i++) {
    if (board(b).tiles[i].matched) continue;
    for (let j = i + 1; j < 6; j++) {
      if (board(b).tiles[j].matched) continue;
      if (!board(b).tiles[i].face) flip(b, i);
      flip(c, j);
      assert.deepEqual(board(c), board(d));
      if (board(b).tiles[i].matched) break;
      const before = board(c);
      assert.ok(before.comparing);
      flip(b, (j + 1) % 6);
      mock.timers.tick(1199);
      assert.deepEqual(board(c), before);
      mock.timers.tick(1);
      assert.equal(board(b).tiles[i].face, null);
      assert.equal(board(b).lastPlayer, undefined);
      assert.equal(board(d).tiles[j].face, null);
    }
  }
} finally {
  mock.timers.reset();
}
assert.equal(board(b).matched, 3);
assert.equal(updates, 1);
const won = board(b);
rooms.replay(c, extra, won.version);
rooms.replay(d, extra, won.version);
assert.deepEqual(board(c), won);
rooms.replay(b, extra, won.version);
assert.ok(board(d).tiles.every((t) => !t.face));
assert.deepEqual(board(a).tiles, mainPuzzle);

rooms.join(b, rooms.mainId);
assert.equal(board(c).leader, c);
assert.equal(current(c).canClose, true);
assert.throws(() => rooms.close(b, extra));
rooms.join(d, extra);
assert.equal(current(d).mySeat, true);
flip(c, 0);
const saved = board(c).tiles;
rooms.open(c, 1, 'uno', 4);
rooms.open(d, 2, 'housie', 8);
assert.deepEqual(
  rooms.view(a).map((t) => t.slot),
  [0, 1, 2, 3],
);
assert.equal(rooms.view(a)[3].seated, 0);
checkSeats();
rooms.join(d, extra);
assert.equal(board(d).leader, d);
assert.deepEqual(board(d).tiles, saved);
rooms.close(d, extra);
assert.equal(current(d).id, rooms.mainId);
rooms.open(a, 3, 'uno', 4);
assert.notEqual(current(a).id, extra);
assert.throws(() => rooms.join(b, extra));
assert.ok(board(a).tiles.every((t) => t.face === null));
rooms.close(a, current(c).id);
assert.equal(current(c).id, rooms.mainId);
checkSeats();
rooms.dispose();
if (!process.argv.includes('--stdout'))
  console.log(
    'Shared tables passed seat transfers, four lobbies, spectator access, shared puzzle, replay and retirement.',
  );
