import * as T from 'three';
import { ENTRIES } from './rules';
import { addMesh, addTurnedMesh, box, surface, type Random } from './yard-kit';
import {
  createCeilingSheet,
  createFloorTiles,
  createPlaster,
  type Surfaces,
} from './yard-surfaces';

type RoomWall = 'front' | 'back' | 'side' | 'left';
type WallEntry = (typeof ENTRIES)[number];

// A way in, with a group standing in its opening and facing into the room. Boards go in the group.
export type Opening = {
  entry: WallEntry;
  group: T.Group;
  width: number;
  bottom: number;
  top: number;
};

const WALL_HEIGHT = 3.1;
const WALL_THICKNESS = 0.24;
// Centre line of each wall: x for the side walls, z for the front and back.
const WALL_CENTRE: Record<RoomWall, number> = { front: -4.4, back: 5.62, side: 4.22, left: -4.22 };
const WALL_RUNS: [wall: RoomWall, from: number, to: number][] = [
  ['front', -4.34, 4.34],
  ['back', -4.34, 4.34],
  ['side', -4.5, 5.74],
  ['left', -4.5, 5.74],
];
// One copy of the plaster picture covers this many metres.
const PLASTER_WIDTH = 4;
const PLASTER_HEIGHT = 3.1;

function addWallPanel(
  scene: T.Scene,
  plaster: T.Material,
  wall: RoomWall,
  from: number,
  to: number,
  bottom: number,
  top: number,
) {
  const length = to - from;
  const height = top - bottom;
  if (length < 0.01 || height < 0.01) return;
  const runsAlongZ = wall === 'side' || wall === 'left';
  const middle = (from + to) / 2;
  const centreY = (bottom + top) / 2;
  const geometry = runsAlongZ
    ? box(WALL_THICKNESS, height, length)
    : box(length, height, WALL_THICKNESS);
  // Map the picture by position in the room, so it carries on across neighbouring panels.
  const { uv, position } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const along = (runsAlongZ ? position.getZ(i) : position.getX(i)) + middle;
    uv.setXY(i, along / PLASTER_WIDTH, (position.getY(i) + centreY) / PLASTER_HEIGHT);
  }
  const centre = WALL_CENTRE[wall];
  addMesh(
    scene,
    geometry,
    plaster,
    runsAlongZ ? [centre, centreY, middle] : [middle, centreY, centre],
  );
}

// Walls are built as panels around each way in, so every opening is a real hole.
function addWalls(scene: T.Scene, plaster: T.Material) {
  for (const [wall, start, end] of WALL_RUNS) {
    const entries = ENTRIES.filter((entry) => entry.wall === wall).sort(
      (first, second) => first.hole[0] - second.hole[0],
    );
    let reached = start;
    for (const { hole } of entries) {
      const [from, to, bottom, top] = hole;
      addWallPanel(scene, plaster, wall, reached, from, 0, WALL_HEIGHT);
      addWallPanel(scene, plaster, wall, from, to, 0, bottom);
      addWallPanel(scene, plaster, wall, from, to, top, WALL_HEIGHT);
      reached = to;
    }
    addWallPanel(scene, plaster, wall, reached, end, 0, WALL_HEIGHT);
  }
}

function facing(wall: WallEntry['wall']) {
  if (wall === 'side') return -Math.PI / 2;
  return wall === 'back' ? Math.PI : 0;
}

function addOpening(
  scene: T.Scene,
  entry: WallEntry,
  walnut: T.Material,
  sill: T.Material,
): Opening {
  const [from, to, bottom, top] = entry.hole;
  const middle = (from + to) / 2;
  const width = to - from;
  const centre = WALL_CENTRE[entry.wall];
  const group = new T.Group();
  if (entry.wall === 'side') group.position.set(centre, 0, middle);
  else group.position.set(middle, 0, centre);
  group.rotation.y = facing(entry.wall);
  scene.add(group);
  for (const side of [-1, 1]) {
    addMesh(group, box(0.1, top - bottom + 0.1, 0.3), walnut, [
      (side * width) / 2,
      (bottom + top) / 2,
      0,
    ]);
  }
  addMesh(group, box(width + 0.2, 0.1, 0.3), walnut, [0, top + 0.02, 0]);
  if (bottom) addMesh(group, box(width + 0.25, 0.07, 0.42), sill, [0, bottom, 0.05]);
  return { entry, group, width, bottom, top };
}

export function buildRoom(scene: T.Scene, { walnut }: Surfaces, random: Random): Opening[] {
  const plaster = createPlaster(random);
  const ceiling = createCeilingSheet(random);
  addWalls(scene, plaster);
  addTurnedMesh(
    scene,
    new T.PlaneGeometry(8.3, 10),
    createFloorTiles(random),
    [0, 0, 0.6],
    [-Math.PI / 2, 0, 0],
  );
  addMesh(scene, box(8.6, 0.08, 10.3), ceiling, [0, 3.13, 0.6]);
  for (const z of [-3.1, -1, 1.1, 3.2, 4.8]) {
    addMesh(scene, box(8.3, 0.16, 0.12), walnut, [0, 3, z]);
  }
  const sill = surface(0x9c917a, 0.7);
  return ENTRIES.map((entry) => addOpening(scene, entry, walnut, sill));
}
