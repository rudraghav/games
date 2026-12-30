import { describe, expect, it } from 'vitest';
import { CAMERA_TILT, PORTRAIT_YAW, keepInRoom } from './camera';
import { layoutFor } from './destinations';
import { salon } from './layout';
import {
  CURTAIN_HOLD_MS,
  CURTAIN_IN_MS,
  CURTAIN_OUT_MS,
  MOOD_HOURS,
  STEAM_PERIOD_MS,
  curtainSway,
  hourParam,
  lampFlicker,
  moodAt,
  steamFrame,
  steamSpot,
} from './room-life';
import { LIP_CELL, STAND, SUNK, discPlacement, lipPlacement, seatPose } from './sitting';
import { DOOR_WIDTH, NORTH_COPIES, WALL_ART, backWallMargin, doorHeight, wallHeight, wallPanels } from './walls';

describe('the painted walls', () => {
  const panels = wallPanels(salon);
  const height = wallHeight(salon);

  it('are as tall as the north wall’s art at its own shape, painted twice across', () => {
    const north = panels.filter((panel) => panel.side === 'north');
    expect(north).toHaveLength(NORTH_COPIES);
    for (const panel of north) {
      expect(panel.art).toBe('north');
      expect(panel.width / panel.height).toBeCloseTo(WALL_ART.north.width / WALL_ART.north.height, 5);
    }
    expect(height).toBeCloseTo(4.39, 2);
  });

  it('cover every wall end to end, with the doorway at the end of the runner', () => {
    const { bounds, portal } = salon;
    const length = { north: bounds.maxX - bounds.minX, south: bounds.maxX - bounds.minX, east: bounds.maxZ - bounds.minZ, west: bounds.maxZ - bounds.minZ };
    for (const side of ['north', 'south', 'east', 'west'] as const) {
      const total = panels.filter((panel) => panel.side === side).reduce((sum, panel) => sum + panel.width, 0);
      expect(total).toBeCloseTo(length[side], 5);
    }
    const doors = panels.filter((panel) => panel.art === 'door');
    expect(doors).toHaveLength(1);
    expect(doors[0]).toMatchObject({ side: 'east', x: bounds.maxX, z: portal.z, width: DOOR_WIDTH });
    // The carved posts frame the runner: the doorway is at least as wide as the runner, and
    // inside the walkable gap the room already has there.
    expect(DOOR_WIDTH).toBeGreaterThanOrEqual(salon.runner.maxZ - salon.runner.minZ);
    expect(DOOR_WIDTH).toBeLessThanOrEqual(portal.width);
    // The portal rises above the wall, at the art's own shape.
    expect(doors[0].height).toBeCloseTo(doorHeight(), 5);
    expect(doorHeight()).toBeGreaterThan(height);
  });

  it('stretch a woven hanging only a little to fit its stretch of wall', () => {
    const natural = (height * WALL_ART.side.width) / WALL_ART.side.height;
    for (const panel of panels.filter((entry) => entry.art === 'side')) {
      expect(panel.height).toBeCloseTo(height, 5);
      expect(panel.width / natural).toBeGreaterThan(0.85);
      expect(panel.width / natural).toBeLessThan(1.3);
    }
  });

  it('face into the room, on the wall they belong to', () => {
    const { bounds } = salon;
    for (const panel of panels) {
      // A plane faces +z before turning; turned, its face points into the room.
      const facing = { x: Math.sin(panel.turn), z: Math.cos(panel.turn) };
      const inward = panel.side === 'north' ? { x: 0, z: 1 } : panel.side === 'south' ? { x: 0, z: -1 } : panel.side === 'west' ? { x: 1, z: 0 } : { x: -1, z: 0 };
      expect(facing.x).toBeCloseTo(inward.x, 5);
      expect(facing.z).toBeCloseTo(inward.z, 5);
      if (panel.side === 'north') expect(panel.z).toBe(bounds.minZ);
      if (panel.side === 'south') expect(panel.z).toBe(bounds.maxZ);
      if (panel.side === 'west') expect(panel.x).toBe(bounds.minX);
      if (panel.side === 'east') expect(panel.x).toBe(bounds.maxX);
    }
  });

  it('let the camera look past the top wall far enough to show it whole, and no further', () => {
    const margin = backWallMargin(height, CAMERA_TILT);
    // The wall's height, foreshortened by the 55° tilt, in floor units, less a sliver.
    expect(margin).toBeCloseTo((height * Math.cos(CAMERA_TILT)) / Math.sin(CAMERA_TILT) - 0.2, 5);
    expect(margin).toBeGreaterThan(1.2);
    // A short or absent wall keeps the plain wall margin.
    expect(backWallMargin(0, CAMERA_TILT)).toBe(1.2);
    // The far end of a 24-deep room, seen 8 deep: the near wall stops at 1.2, the far one later.
    expect(keepInRoom(-20, -12, 12, 4, { low: margin, high: 1.2 })).toBeCloseTo(-12 - margin + 4, 5);
    expect(keepInRoom(20, -12, 12, 4, { low: margin, high: 1.2 })).toBeCloseTo(12 + 1.2 - 4, 5);
    // A room smaller than the view is centred with its margins, so the painted wall shows.
    expect(keepInRoom(0, -12, 12, 30, { low: 3, high: 1 })).toBeCloseTo(-1, 5);
  });
});

describe('the room’s quiet life', () => {
  it('stirs the doorway’s curtains once after an arrival, and never under reduced motion', () => {
    expect(curtainSway(-1, false)).toBe(0);
    expect(curtainSway(0, false)).toBe(0);
    expect(curtainSway(CURTAIN_IN_MS / 2, false)).toBeCloseTo(0.5, 5);
    expect(curtainSway(CURTAIN_IN_MS + CURTAIN_HOLD_MS / 2, false)).toBe(1);
    expect(curtainSway(CURTAIN_IN_MS + CURTAIN_HOLD_MS + CURTAIN_OUT_MS, false)).toBe(0);
    expect(curtainSway(Number.NEGATIVE_INFINITY, false)).toBe(0);
    for (const at of [0, CURTAIN_IN_MS, CURTAIN_IN_MS + CURTAIN_HOLD_MS + 100]) expect(curtainSway(at, true)).toBe(0);
  });

  it('steps the steam through its four poses, and holds the first under reduced motion', () => {
    const seen = new Set(Array.from({ length: 40 }, (_, index) => steamFrame((index * STEAM_PERIOD_MS) / 40, 0, false)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
    expect(steamFrame(STEAM_PERIOD_MS * 0.3, 0, true)).toBe(0);
    // Each tray starts at its own point in the loop.
    expect(steamFrame(0, 0.5, false)).toBe(2);
  });

  it('puts the steam over the tray’s pot, wherever the tray is turned', () => {
    const tray = { x: 0, z: -5, size: 1.15, turn: 0 };
    const unturned = steamSpot(tray);
    // The pot is just above the middle of the painting, whose top faces north.
    expect(unturned.z).toBeLessThan(tray.z);
    expect(Math.abs(unturned.x - tray.x)).toBeLessThan(0.05);
    // Turned half way round, the pot is south of the middle by the same distance.
    const turned = steamSpot({ ...tray, turn: Math.PI });
    expect(turned.z - tray.z).toBeCloseTo(tray.z - unturned.z, 5);
  });

  it('lets the lamps waver a little, never strobe, and burn steadily under reduced motion', () => {
    for (let second = 0; second < 30; second += 0.37) {
      const level = lampFlicker(second, 2, false);
      expect(level).toBeGreaterThan(0.9);
      expect(level).toBeLessThan(1.1);
      expect(lampFlicker(second, 2, true)).toBe(1);
    }
  });

  it('follows the local hour: brightest in the afternoon, amber in the evening, deeper at night with brighter lamps', () => {
    const afternoon = moodAt(15);
    expect(afternoon.ambient).toBeCloseTo(0.8, 5);
    expect(afternoon.sun).toBeCloseTo(0.42, 5);
    expect(afternoon.shade).toBeCloseTo(0.85, 5);
    const evening = moodAt(19);
    expect(evening.ambientColour[2]).toBeLessThan(afternoon.ambientColour[2]);
    const night = moodAt(23);
    expect(night.ambient).toBeLessThan(afternoon.ambient);
    expect(night.lamps).toBeGreaterThan(afternoon.lamps);
    expect(night.shade).toBeGreaterThan(afternoon.shade);
    // Parties happen at night: the room must stay light enough to find people and tables.
    expect(night.ambient).toBeGreaterThanOrEqual(0.74);
    expect(night.shade).toBeLessThanOrEqual(1);
    // Midnight wraps round smoothly, and every hour has a mood between the keys.
    expect(moodAt(24)).toEqual(moodAt(0));
    expect(moodAt(-1)).toEqual(moodAt(23));
    for (let hour = 0; hour < 24; hour += 0.5) {
      const mood = moodAt(hour);
      expect(mood.ambient).toBeGreaterThanOrEqual(Math.min(...MOOD_HOURS.map((entry) => entry.mood.ambient)));
      expect(mood.lamps).toBeLessThanOrEqual(Math.max(...MOOD_HOURS.map((entry) => entry.mood.lamps)));
    }
  });

  it('takes a fixed hour from the address only when it is a real hour', () => {
    expect(hourParam('21')).toBe(21);
    expect(hourParam('7.5')).toBe(7.5);
    for (const value of [null, '', ' ', 'dusk', '24', '-1', 'NaN']) expect(hourParam(value)).toBeNull();
  });
});

describe('sitting reads as sitting', () => {
  it.each([
    ['frat', 0.41], ['dunes', 0.32], ['salon', 0.2], ['reef', 0.25],
    ['garden', 0.25], ['terrace', 0.25], ['stars', 0.25],
  ] as const)('matches the table seat in %s and resets on standing', (id, surface) => {
    const room = layoutFor(id);
    const anchor = room.anchors.find((a) => a.id.startsWith('seat:'))!;
    expect(seatPose(room, { ...anchor, seated: true }, 0).surface).toBe(surface);
    expect(seatPose(room, { ...anchor, seated: false }, 0).surface).toBe(0);
  });

  it('places the sitter inside the diwan without shifting the walk target', () => {
    const bench = salon.anchors.find((a) => a.id === 'diwan:0:1')!;
    const point = { x: bench.x, z: bench.z, seated: true };
    const pose = seatPose(salon, point, PORTRAIT_YAW);
    expect(pose.surface).toBe(0.6);
    expect(Math.abs(pose.shift.z)).toBeCloseTo(0.79);
    expect(point).toEqual({ x: bench.x, z: bench.z, seated: true });
  });

  it('stands each picture on its feet and faces it to the camera in both views', () => {
    const radius = 0.57;
    for (const yaw of [0, PORTRAIT_YAW]) {
      const at = { x: 4, y: 1.8, z: -7 };
      const pose = seatPose(salon, { ...at, seated: false }, yaw);
      const disc = discPlacement(at, pose, radius, CAMERA_TILT, yaw);
      // The lower edge rests on the stand, whatever floor the person is on.
      expect(disc.y - disc.up.y * radius - at.y).toBeCloseTo(STAND);
      // A face stays round: at least 95% as tall as it is wide on screen.
      expect(Math.cos(CAMERA_TILT - disc.lean)).toBeGreaterThan(0.95);
      // It stays over the space the person takes, turned with the view.
      expect(Math.hypot(disc.x - at.x, disc.z - at.z)).toBeLessThan(radius / 2);
      expect(Math.hypot(disc.up.x, disc.up.y, disc.up.z)).toBeCloseTo(1);
    }
    const seat = salon.anchors.find((anchor) => anchor.id === 'seat:t2:0')!;
    const pose = seatPose(salon, { x: seat.x, z: seat.z, seated: true }, 0);
    const disc = discPlacement({ x: seat.x, y: pose.surface, z: seat.z }, pose, radius, CAMERA_TILT, 0);
    // Someone sitting sinks a little into the seat instead of hovering over it.
    expect(disc.y - disc.up.y * radius).toBeLessThan(pose.surface);
    expect(disc.y - disc.up.y * radius).toBeGreaterThan(0);
  });

  const seat = salon.anchors.find((anchor) => anchor.id === 'seat:t2:0')!;
  const table = salon.spots.find((spot) => spot.id === 't2')!;

  it('drops the stand on a cushion, sinks the circle below the cushion’s top and draws its painted front', () => {
    const pose = seatPose(salon, { x: seat.x, z: seat.z, seated: true }, 0);
    expect(pose.sitting).toBe('cushion');
    expect(pose.stand).toBe(false);
    expect(pose.bottom).toBe(SUNK);
    expect(pose.bottom).toBeLessThan(0.155);
    const cushion = salon.props.find((prop) => prop.kind.startsWith('cushion') && prop.x === seat.x && prop.z === seat.z)!;
    expect(pose.lip).toBe(LIP_CELL[cushion.kind]);
    expect(pose.cushion).toEqual({ x: cushion.x, z: cushion.z, size: cushion.size });
  });

  it('leans toward the table: a small shift, and a tilt toward its side of the screen', () => {
    // Seat 0 of t2 is north of the table: the table is toward the viewer on a wide screen.
    const pose = seatPose(salon, { x: seat.x, z: seat.z, seated: true }, 0);
    expect(Math.hypot(pose.shift.x, pose.shift.z)).toBeCloseTo(0.08, 5);
    expect(Math.sign(pose.shift.z)).toBe(Math.sign(table.z - seat.z));
    // Straight above the table on a wide screen: no tilt. On a turned phone the table is to
    // the side, so the circle tilts that way.
    expect(Math.abs(pose.roll)).toBeLessThan(1e-9);
    const turned = seatPose(salon, { x: seat.x, z: seat.z, seated: true }, PORTRAIT_YAW);
    expect(Math.abs(turned.roll)).toBeCloseTo(0.1, 5);
    const east = salon.anchors.find((anchor) => anchor.id === 'seat:t2:1')!;
    // A seat east of the table's middle has the table to its left on a wide screen: it leans left.
    expect(east.x).toBeGreaterThan(table.x);
    expect(seatPose(salon, { x: east.x, z: east.z, seated: true }, 0).roll).toBeGreaterThan(0);
  });

  it('keeps the stand for someone walking or standing at a standing spot; a diwan’s edge is sat on', () => {
    expect(seatPose(salon, { x: seat.x, z: seat.z, seated: false }, 0)).toMatchObject({ sitting: 'standing', stand: true, bottom: STAND, lip: null });
    const stand = salon.anchors.find((anchor) => anchor.kind === 'stand')!;
    expect(seatPose(salon, { x: stand.x, z: stand.z, seated: true }, 0)).toMatchObject({ sitting: 'standing', stand: true });
    const diwan = salon.anchors.find((anchor) => anchor.kind === 'diwan')!;
    expect(seatPose(salon, { x: diwan.x, z: diwan.z, seated: true }, 0)).toMatchObject({ sitting: 'diwan', stand: false, lip: null });
  });

  it('stands the cushion’s painted front on the cushion’s near side, toward the camera', () => {
    const cushion = { x: 0, z: 0, size: 1.1 };
    const wide = lipPlacement(cushion, 0);
    expect(wide.z).toBeGreaterThan(cushion.z);
    expect(wide.x).toBeCloseTo(cushion.x, 5);
    // On a turned phone the camera is to the west: the front moves west.
    const phone = lipPlacement(cushion, PORTRAIT_YAW);
    expect(phone.x).toBeLessThan(cushion.x);
    expect(phone.z).toBeCloseTo(cushion.z, 5);
    // As wide as the cushion's painting, at the sheet's own shape.
    expect(wide.width).toBeCloseTo(1.1 * 0.82 * (244 / 256), 5);
    expect(wide.height / wide.width).toBeCloseTo(56 / 120, 5);
  });
});
