import * as T from 'three';
import type { EntryId } from './rules';
import { addMesh, between, cylinder, surface, type Random, type Triple } from './yard-kit';
import type { Opening } from './yard-room';
import type { Surfaces } from './yard-surfaces';

export type EntryBoards = Record<EntryId, T.Mesh[]>;

const BOARD_HEIGHT = 0.18;
const BOARD_THICKNESS = 0.035;

// A plank with splintered ends and a slight bow.
function splinteredPlank(length: number, y: number, random: Random) {
  const geometry = new T.BoxGeometry(length, BOARD_HEIGHT, BOARD_THICKNESS, 26, 3, 1);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const isEnd = Math.abs(x) / (length / 2) > 0.99;
    if (isEnd) position.setX(i, x - Math.sign(x) * between(random, 0, 0.1));
    position.setY(i, position.getY(i) + Math.sin(position.getX(i) * 5 + y * 9) * 0.006);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createBoard(
  parent: T.Object3D,
  { plank, steel }: Surfaces,
  [x, y, z]: Triple,
  length: number,
  tilt: number,
  random: Random,
) {
  const board = addMesh(parent, splinteredPlank(length, y, random), plank, [x, y, z]);
  board.rotation.z = tilt;
  for (const end of [-1, 1]) {
    for (const nailY of [-0.035, 0.035]) {
      const nail = addMesh(board, cylinder(0.011, 0.011, 0.02, 8), steel, [
        end * (length / 2 - 0.14),
        nailY,
        0.022,
      ]);
      nail.rotation.x = Math.PI / 2;
    }
  }
  board.userData.live = true;
  return board;
}

// One mesh per board: hidden when it is torn off, shown again when it is nailed back.
export function addBoards(openings: Opening[], surfaces: Surfaces, random: Random): EntryBoards {
  const boards: EntryBoards = { window: [], door: [], side: [], hatch: [] };
  for (const { entry, group, width, bottom, top } of openings) {
    const count = entry.full;
    for (let i = 0; i < count; i++) {
      // Every other slot first. Five boards then fill the gaps; four land on the same two slots twice.
      const slot = ((i * 2) % count) / (count - 1 || 1);
      const y = bottom + 0.2 + slot * (top - bottom - 0.4);
      const length = width + between(random, 0.15, 0.4);
      const tilt = between(random, -0.09, 0.09);
      const z = 0.19 + i * 0.006;
      boards[entry.id].push(createBoard(group, surfaces, [0, y, z], length, tilt, random));
    }
  }
  return boards;
}

// The front door, off its hinges and leaning in the corner.
export function addFallenDoor(scene: T.Scene, { woodGrain }: Surfaces) {
  const door = addMesh(
    scene,
    new T.BoxGeometry(1.1, 2.1, 0.06),
    surface(0x2c6a66, 0.75, 0, { map: woodGrain, bumpMap: woodGrain, bumpScale: 3 }),
    [3.28, 1.05, -3.86],
  );
  door.rotation.set(0.04, -0.85, 0.05);
}
