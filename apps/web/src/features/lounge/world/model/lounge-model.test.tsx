import { describe, expect, it } from 'vitest';
import { wayOut } from '../lounge-world';
import {
  CAMERA_TILT,
  CLOSE_AT,
  FAR_BELOW,
  ZOOM_MAX,
  ZOOM_MIN,
  circlePixels,
  clampZoom,
  defaultZoom,
  fitToInsets,
  levelOf,
  levelWords,
  safeCentreTarget,
  toScreenOffset,
  zoomAround,
  FAR_TILT,
  PORTRAIT_YAW,
  farEdge,
  farFloor,
  levelBlend,
  fromScreen,
  keepInSafeArea,
  screenToWorld,
  tiltFor,
  yawFor,
} from './camera';
import { TAG_GAP, declutter, place } from './declutter';
import { FrameGovernor, percentile, startingRatio } from './frame-governor';
import { HapticTrigger, PATTERNS, defaultSettings } from './haptics';
import { PERSON_DIAMETER, SEAT_DISTANCE, anchorAt, salon, spotAt } from './layout';
import {
  CAPTURE_RADIUS,
  RELEASE_MS,
  RELEASE_RADIUS,
  beats,
  claims,
  freeMagnet,
  giveWay,
  magnetStep,
  nearestFree,
  passPull,
  type Claim,
  type MagnetState,
} from './magnet';
import { banEnds, banMinutes, banNotice, reportAccess, reportRequest } from './moderation';
import {
  JOYSTICK_RADIUS,
  PERSONAL_SPACE,
  WALK_SPEED,
  idle,
  joystickInput,
  joystickKnob,
  lookAhead,
  pose,
  repulsion,
  step,
  still,
} from './motion';
import { BODY_RADIUS, buildGrid, findPath, isFree, resolveMove } from './navigation';
import { PresenceThrottle, RemoteTrack, admitPosition, parseState, withinEarshot } from './presence';
import { seeded } from './random';
import { buildSceneSpec, cluster, crowds, depthOrder, groupLabel, resultLine, tableLabel, type ListedRoom } from './scene-spec';
import { callsForPlayers, clothFor, poolOpacity, tableLook } from './table-look';
import { quickSeat } from './quick-seat';
import { arrivalsBetween } from './arrivals';
import { besideOf, whosHere } from './whos-here';
import { fittingGames, kindsAvailable, ofKind, seatRange, surprise } from './game-picker';
import { CLINK_MS, EMOTES, EMOTE_MS, QUICK_LINES, TRAY_EMOTES, bubbleText, clinkWith, clinksForYou, emoteHop, emoteOf } from './emotes';
import { backoff, classifyRefusal, needsPeopleRefresh, renewDelay, visiblePeople } from './session-rules';
import { listingControl, removalEffect } from '@/shared/lounge-access';

const grid = buildGrid(salon);
const uno: ListedRoom = {
  code: '123456',
  name: 'Friday table',
  gameId: 'uno',
  gameName: 'Uno',
  seatsTaken: 2,
  seatsTotal: 6,
  status: 'open',
  hostName: 'Ada',
};

describe('the salon and its anchors', () => {
  it('puts every anchor on free floor, a cushion per seat, and seats far enough apart for medallions', () => {
    for (const anchor of salon.anchors) expect(isFree(salon, anchor), anchor.id).toBe(true);
    const seats = salon.anchors.filter((anchor) => anchor.kind === 'seat');
    expect(seats).toHaveLength(salon.spots.reduce((sum, spot) => sum + spot.seats.length, 0));
    expect(salon.anchors.some((anchor) => anchor.kind === 'diwan')).toBe(true);
    expect(salon.anchors.some((anchor) => anchor.kind === 'stand')).toBe(true);
    // Neighbouring cushions are further apart than a medallion plus personal space.
    for (const spot of salon.spots) {
      const gap = 2 * SEAT_DISTANCE * Math.sin(Math.PI / spot.seats.length);
      expect(gap).toBeGreaterThan(PERSON_DIAMETER + 0.4);
    }
    const seat = seats[0];
    const spot = salon.spots.find((entry) => entry.id === seat.spot)!;
    // Facing the table's centre.
    expect(Math.cos(seat.facing) * (spot.x - seat.x) + Math.sin(seat.facing) * (spot.z - seat.z)).toBeGreaterThan(2);
    expect(anchorAt(salon, { x: seat.x + 0.2, z: seat.z })?.id).toBe(seat.id);
    expect(spotAt(salon, { x: -12, z: -5 })?.id).toBe('t1');
    expect(salon.spots[0].id).toBe('t3'); // The first listed room sits by the doorway.
  });

  it('keeps a body outside tables, slides along edges, and paths around furniture', () => {
    const spot = salon.spots[0];
    const pushed = resolveMove(salon, { x: spot.x + 0.2, z: spot.z });
    expect(Math.hypot(pushed.x - spot.x, pushed.z - spot.z)).toBeGreaterThanOrEqual(1.15 + BODY_RADIUS - 1e-9);
    // Pressing diagonally into the table's edge still moves along it (a slide, not a stop).
    const edge = { x: spot.x + 1.5 + BODY_RADIUS, z: spot.z };
    const slid = resolveMove(salon, { x: edge.x - 0.2, z: edge.z + 0.3 });
    expect(Math.abs(slid.z - edge.z)).toBeGreaterThan(0.1);
    const path = findPath(grid, { x: -16.5, z: -9 }, { x: 16, z: 9.5 });
    expect(path.length).toBeGreaterThan(0);
    let from = { x: -16.5, z: -9 };
    for (const point of path) {
      for (let k = 0; k <= 20; k += 1) {
        const at = { x: from.x + ((point.x - from.x) * k) / 20, z: from.z + ((point.z - from.z) * k) / 20 };
        expect(isFree(salon, at, BODY_RADIUS * 0.9)).toBe(true);
      }
      from = point;
    }
  });
});

function run(state: MagnetState, options: { position: { x: number; z: number }; speed?: number; input?: { x: number; z: number }; taken?: Map<string, Claim>; ms?: number; now?: number }) {
  return magnetStep(state, {
    position: options.position,
    speed: options.speed ?? 0,
    input: options.input ?? { x: 0, z: 0 },
    anchors: salon.anchors,
    taken: options.taken ?? new Map(),
    self: 'me',
    dt: (options.ms ?? 16) / 1000,
    now: options.now ?? 1000,
  });
}

describe('magnetic seats', () => {
  const seat = salon.anchors.find((anchor) => anchor.id === 'seat:t1:0')!;

  it('captures within the radius when slow, eases you on, and snaps once', () => {
    // North of the northmost cushion, so no neighbouring seat is in reach.
    const near = { x: seat.x, z: seat.z - CAPTURE_RADIUS * 0.8 };
    expect(run(freeMagnet, { position: { x: seat.x, z: seat.z - CAPTURE_RADIUS - 0.2 } }).state.mode).toBe('free');
    expect(run(freeMagnet, { position: near, speed: 2.5 }).state.mode).toBe('free'); // Walking past fast.
    let state = run(freeMagnet, { position: near }).state;
    expect(state.mode).toBe('pulling');
    let position = near;
    const snaps: string[] = [];
    for (let frame = 0; frame < 120; frame += 1) {
      const next = run(state, { position });
      state = next.state;
      position = next.position;
      snaps.push(...next.events);
    }
    expect(state.mode).toBe('seated');
    expect(position).toEqual({ x: seat.x, z: seat.z });
    expect(snaps).toEqual(['snap']);
    expect(run(state, { position }).facing).toBe(seat.facing);
  });

  it('releases only after pushing away for about 150 ms, then will not recapture until clear', () => {
    let state: MagnetState = { mode: 'seated', anchor: seat.id, since: 1, pushMs: 0, cooldown: null };
    const away = { x: 0, z: -1 };
    const short = run(state, { position: seat, input: away, ms: RELEASE_MS - 40 });
    expect(short.state.mode).toBe('seated');
    expect(short.events).toEqual([]);
    // A brief nudge resets.
    expect(run(short.state, { position: seat }).state.pushMs).toBe(0);
    const held = run(short.state, { position: seat, input: away, ms: 50 });
    expect(held.state.mode).toBe('free');
    expect(held.events).toEqual(['release']);
    state = held.state;
    // Hovering at the capture edge never catches you again (hysteresis).
    for (const distance of [0.3, CAPTURE_RADIUS * 0.9, 0.5, CAPTURE_RADIUS, RELEASE_RADIUS * 0.95]) {
      const next = run(state, { position: { x: seat.x, z: seat.z - distance } });
      expect(next.state.mode).toBe('free');
      state = next.state;
    }
    state = run(state, { position: { x: seat.x, z: seat.z - RELEASE_RADIUS - 0.2 } }).state;
    expect(state.cooldown).toBeNull();
    expect(run(state, { position: { x: seat.x, z: seat.z - 0.5 } }).state.mode).toBe('pulling');
  });

  it('never seats you on an anchor someone else holds, and the earlier claim wins a race', () => {
    const taken = new Map([[seat.id, { id: 'other', anchor: seat.id, since: 5 }]]);
    const next = run(freeMagnet, { position: { x: seat.x + 0.1, z: seat.z }, taken });
    expect(next.state.anchor).not.toBe(seat.id);
    expect(beats({ id: 'a', anchor: 'x', since: 1 }, { id: 'b', anchor: 'x', since: 2 })).toBe(true);
    expect(beats({ id: 'a', anchor: 'x', since: 2 }, { id: 'b', anchor: 'x', since: 2 })).toBe(true);
    expect(beats({ id: 'b', anchor: 'x', since: 2 }, { id: 'a', anchor: 'x', since: 2 })).toBe(false);
    expect(claims([{ id: 'b', anchor: 'x', since: 9 }, { id: 'a', anchor: 'x', since: 3 }]).get('x')?.id).toBe('a');
    // You took it later than someone else: you give way and slide to the nearest free seat.
    const mine: MagnetState = { mode: 'seated', anchor: seat.id, since: 10, pushMs: 0, cooldown: null };
    const lost = run(mine, { position: seat, taken });
    // You let go of it, and are sent walking to the nearest free cushion at that table (a
    // pull would be released at once: the next cushion is beyond the release radius).
    expect(lost.state).toMatchObject({ mode: 'free', anchor: null, cooldown: seat.id });
    expect(lost.moveTo).toMatch(/^seat:t1:/);
    expect(lost.moveTo).not.toBe(seat.id);
    const slide = salon.anchors.find((anchor) => anchor.id === lost.moveTo)!;
    expect(Math.hypot(slide.x - seat.x, slide.z - seat.z)).toBeGreaterThan(RELEASE_RADIUS);
    // You took it first: you keep it.
    const won = run({ ...mine, since: 1 }, { position: seat, taken });
    expect(won.state.anchor).toBe(seat.id);
    expect(nearestFree(salon.anchors, seat, taken, { spot: 't1' })?.spot).toBe('t1');
  });

  it('walking to a cushion someone else just took leads to the next free one at that table', () => {
    const taken = claims([{ id: 'other', anchor: seat.id, since: 1 }]);
    const next = giveWay(seat.id, salon.anchors, taken);
    expect(next?.spot).toBe(seat.spot);
    expect(next?.id).not.toBe(seat.id);
    // Nobody holds it: keep walking to it.
    expect(giveWay(seat.id, salon.anchors, new Map())).toBeNull();
    // Every cushion at the table is taken: nothing to walk to.
    const full = claims(salon.anchors.filter((anchor) => anchor.spot === seat.spot).map((anchor, index) => ({ id: `p${index}`, anchor: anchor.id, since: 1 })));
    expect(giveWay(seat.id, salon.anchors, full)).toBeNull();
  });

  it('bends a slow walk toward an open seat, and does nothing at speed', () => {
    const seats = salon.anchors.filter((anchor) => anchor.spot === 't1');
    const beside = { x: seat.x + 1.2, z: seat.z - 0.6 };
    const pull = passPull(beside, 1.2, seats, new Map(), null);
    expect(pull.x).toBeLessThan(0);
    expect(passPull(beside, 3.2, seats, new Map(), null)).toEqual({ x: 0, z: 0 });
    expect(passPull(beside, 0.1, seats, new Map(), null)).toEqual({ x: 0, z: 0 });
  });
});

describe('movement feel', () => {
  it('accelerates to a capped speed, stops faster, turns with damping, and only bobs while walking', () => {
    let motion = still(0);
    const speeds: number[] = [];
    for (let frame = 0; frame < 60; frame += 1) {
      motion = step(motion, { x: 0, z: 1 }, 1 / 60);
      speeds.push(Math.hypot(motion.velocity.x, motion.velocity.z));
    }
    expect(speeds[0]).toBeLessThan(0.3);
    expect(Math.max(...speeds)).toBeLessThanOrEqual(WALK_SPEED + 1e-9);
    expect(speeds.at(-1)).toBeCloseTo(WALK_SPEED, 5);
    expect(motion.heading).toBeGreaterThan(1.2);
    expect(motion.heading).toBeLessThanOrEqual(Math.PI / 2 + 1e-6);
    expect(pose(motion, false).bob).toBeGreaterThanOrEqual(0);
    expect(pose(motion, true)).toEqual({ lean: 0, bob: 0 });
    let stopping = motion;
    let frames = 0;
    while (Math.hypot(stopping.velocity.x, stopping.velocity.z) > 0 && frames < 120) {
      stopping = step(stopping, { x: 0, z: 0 }, 1 / 60);
      frames += 1;
    }
    expect(frames).toBeLessThan(20);
    expect(pose(stopping, false).bob).toBe(0);
  });

  it('pushes you softly away from people inside your personal space', () => {
    expect(repulsion({ x: 0, z: 0 }, [{ x: PERSONAL_SPACE + 0.1, z: 0 }])).toEqual({ x: 0, z: 0 });
    const push = repulsion({ x: 0, z: 0 }, [{ x: 0.5, z: 0 }]);
    expect(push.x).toBeLessThan(0);
    const closer = repulsion({ x: 0, z: 0 }, [{ x: 0.2, z: 0 }]);
    expect(Math.abs(closer.x)).toBeGreaterThan(Math.abs(push.x));
  });

  it('parts two people who stand on exactly the same point', () => {
    for (const [a, b] of [['guest-1', 'guest-2'], ['3f2a', '9c41'], ['mira', 'ravi']]) {
      const here = { x: 4, z: -2 };
      const [one, two] = [a, b].map((id) => repulsion(here, [here], undefined, wayOut(id)));
      // Both leave, and not side by side in the same direction.
      expect(Math.hypot(one.x, one.z)).toBeCloseTo(Math.hypot(two.x, two.z));
      expect(Math.hypot(one.x - two.x, one.z - two.z), a + ' ' + b).toBeGreaterThan(Math.hypot(one.x, one.z) * 0.3);
    }
  });

  it('maps the joystick: a dead zone, full speed at the rim, the knob kept inside', () => {
    expect(joystickInput(3, 2)).toEqual({ x: 0, z: 0 });
    const full = joystickInput(0, -JOYSTICK_RADIUS * 2);
    expect(full.z).toBeCloseTo(-1);
    expect(full.x).toBeCloseTo(0);
    const half = joystickInput(JOYSTICK_RADIUS / 2, 0);
    expect(half.x).toBeGreaterThan(0.3);
    expect(half.x).toBeLessThan(0.6);
    const knob = joystickKnob(JOYSTICK_RADIUS * 3, 0);
    expect(knob.x).toBeCloseTo(JOYSTICK_RADIUS);
  });

  it('looks ahead while walking, eases back when you stop, and never under reduced motion', () => {
    let look = { x: 0, z: 0 };
    for (let frame = 0; frame < 120; frame += 1) look = lookAhead(look, { x: 3.2, z: 0 }, 1 / 60, false);
    expect(look.x).toBeGreaterThan(1);
    for (let frame = 0; frame < 240; frame += 1) look = lookAhead(look, { x: 0, z: 0 }, 1 / 60, false);
    expect(Math.abs(look.x)).toBeLessThan(0.05);
    expect(lookAhead({ x: 1, z: 1 }, { x: 3, z: 0 }, 1 / 60, true)).toEqual({ x: 0, z: 0 });
  });
});

describe('haptics', () => {
  it('pulses once per snap, a lighter release, a double pulse for the Join chip, never repeating at an edge', () => {
    const trigger = new HapticTrigger();
    expect(trigger.fire('snap', 'seat:t1:0', 0, true)).toBe(PATTERNS.snap);
    expect(trigger.fire('snap', 'seat:t1:0', 100, true)).toBeNull();
    expect(trigger.fire('release', 'seat:t1:0', 120, true)).toBe(8);
    expect(trigger.fire('chip', 't1', 130, true)).toEqual([10, 60, 10]);
    expect(trigger.fire('snap', 'seat:t1:1', 140, true)).toBe(12);
    expect(trigger.fire('snap', 'seat:t1:0', 1000, true)).toBe(12);
    expect(trigger.fire('snap', 'seat:t2:0', 1000, false)).toBeNull();
  });

  it('is on by default for touch devices only, off under reduced motion unless chosen', () => {
    expect(defaultSettings(true, false, null)).toEqual({ vibration: true, sound: false });
    expect(defaultSettings(false, false, null).vibration).toBe(false);
    expect(defaultSettings(true, true, null).vibration).toBe(false);
    expect(defaultSettings(true, true, { vibration: true }).vibration).toBe(true);
    expect(defaultSettings(true, false, { sound: true }).sound).toBe(true);
  });
});

describe('the camera and zoom levels', () => {
  it('names three levels by zoom, with limits', () => {
    expect(levelOf(ZOOM_MIN)).toBe('far');
    expect(levelOf(FAR_BELOW - 0.1)).toBe('far');
    expect(levelOf(FAR_BELOW)).toBe('room');
    expect(levelOf(CLOSE_AT - 0.1)).toBe('room');
    expect(levelOf(CLOSE_AT)).toBe('close');
    expect(clampZoom(1)).toBe(ZOOM_MIN);
    expect(clampZoom(999)).toBe(ZOOM_MAX);
    expect(levelWords.far).toBe('Zoomed out: whole salon');
  });

  it('defaults to medallions of at least 48px on a 390px phone and about 60px on a desktop', () => {
    expect(circlePixels(defaultZoom(390))).toBeGreaterThanOrEqual(48);
    expect(circlePixels(defaultZoom(1440))).toBeGreaterThanOrEqual(56);
    expect(circlePixels(defaultZoom(1440))).toBeLessThanOrEqual(64);
    expect(levelOf(defaultZoom(320))).toBe('room');
  });

  it('fits a focus into the safe area and centres it there, not under the chips', () => {
    const viewport = { width: 390, height: 780 };
    const insets = { top: 16, right: 68, bottom: 200, left: 16 };
    const focus = { minX: 9, maxX: 15, minZ: -7, maxZ: 1 };
    const framing = fitToInsets(viewport, insets, focus, { minimum: 10, maximum: 200, margin: 1 });
    const safeWidth = 390 - 16 - 68;
    expect((focus.maxX - focus.minX) * framing.ppu).toBeLessThanOrEqual(safeWidth + 1e-6);
    const centre = toScreenOffset({ x: 12, z: -3 }, framing.target, framing.ppu);
    expect(centre.x).toBeCloseTo((16 - 68) / 2);
    expect(centre.y).toBeCloseTo((16 - 200) / 2);
    // Every corner of the focus lands inside the safe area (flat approximation).
    for (const corner of [{ x: 9, z: -7 }, { x: 15, z: 1 }]) {
      const at = toScreenOffset(corner, framing.target, framing.ppu);
      expect(at.x + 195).toBeGreaterThanOrEqual(16 - 1e-6);
      expect(at.x + 195).toBeLessThanOrEqual(390 - 68 + 1e-6);
      expect(at.y + 390).toBeGreaterThanOrEqual(16 - 1e-6);
      expect(at.y + 390).toBeLessThanOrEqual(780 - 200 + 1e-6);
    }
    expect(safeCentreTarget(viewport, { top: 0, right: 0, bottom: 0, left: 0 }, { x: 3, z: 4 }, 50)).toEqual({ x: 3, z: 4 });
  });

  it('zooms around the cursor so the point under it stays put', () => {
    const target = { x: 0, z: 0 };
    const cursor = { x: 100, y: -60 };
    const before = { x: target.x + cursor.x / 40, z: target.z + cursor.y / (40 * Math.sin(CAMERA_TILT)) };
    const shift = zoomAround(cursor, 40, 80);
    const after = { x: target.x + shift.x + cursor.x / 80, z: target.z + shift.z + cursor.y / (80 * Math.sin(CAMERA_TILT)) };
    expect(after.x).toBeCloseTo(before.x);
    expect(after.z).toBeCloseTo(before.z);
  });
});

describe('labels and the scene descriptor', () => {
  it('keeps labels apart by priority, with a 6px gap', () => {
    const shown = declutter(
      [
        { id: 'you', x: 100, y: 100, width: 60, height: 20, priority: 0 },
        { id: 'near', x: 100 + 60 + TAG_GAP - 1, y: 100, width: 60, height: 20, priority: 10 },
        { id: 'apart', x: 100 + 60 + TAG_GAP, y: 100, width: 60, height: 20, priority: 11 },
        { id: 'table', x: 100, y: 100 + 20 + TAG_GAP + 1, width: 80, height: 20, priority: 30 },
      ],
      10,
    );
    expect([...shown].sort()).toEqual(['apart', 'table', 'you']);
    expect(declutter([{ id: 'a', x: 0, y: 0, width: 1, height: 1, priority: 0 }, { id: 'b', x: 99, y: 0, width: 1, height: 1, priority: 1 }], 1).size).toBe(1);
  });

  it('clusters four or more people at the far level and leaves smaller groups as dots', () => {
    const group = [0, 1, 2, 3].map((index) => ({ id: `p${index}`, x: index * 0.3, z: 0 }));
    const lone = [{ id: 'q', x: 10, z: 10 }, { id: 'r', x: 10.2, z: 10 }];
    const found = cluster([...group, ...lone], 1.5);
    expect(found).toHaveLength(1);
    expect(found[0].count).toBe(4);
    expect(found[0].members.sort()).toEqual(['p0', 'p1', 'p2', 'p3']);
  });

  it('never lets a count hide someone: it takes in who it covers, and steps off you', () => {
    const random = seeded(7);
    for (const ppu of [13.5, 24, 34]) {
      const touches = (a: { x: number; z: number }, b: { x: number; z: number }, pixels: number) =>
        Math.abs(a.x - b.x) * ppu < pixels && Math.abs(a.z - b.z) * ppu < pixels;
      for (let round = 0; round < 60; round += 1) {
        const people = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, x: random() * 34 - 17, z: random() * 22 - 11 }));
        const you = { x: random() * 34 - 17, z: random() * 22 - 11 };
        const found = crowds(people, [you], ppu);
        const counted = found.flatMap((entry) => entry.members);
        expect(new Set(counted).size).toBe(counted.length);
        for (const [i, entry] of found.entries()) {
          expect(entry.count).toBe(entry.members.length);
          expect(touches(entry, you, 24 + 14)).toBe(false);
          for (const other of found.slice(i + 1)) expect(touches(entry, other, 48)).toBe(false);
          for (const person of people)
            if (!counted.includes(person.id)) expect(touches(entry, person, 24 + 14)).toBe(false);
        }
      }
    }
  });

  it('draws people back to front, labels busy tables once, and shows names by level', () => {
    expect(depthOrder([{ id: 'b', z: 1 }, { id: 'a', z: 1 }, { id: 'c', z: -2 }]).map((p) => p.id)).toEqual(['c', 'a', 'b']);
    expect(groupLabel(['Kofi', 'Nia', 'Ada', 'Ben', 'Cy'])).toBe('Kofi, Nia and 3 more');
    expect(tableLabel(uno, 'far')).toBe('2 of 6');
    expect(tableLabel(uno, 'room')).toBe('Uno · 2 of 6');
    expect(tableLabel(uno, 'close')).toContain('Ada’s table');
    // A table that just finished says who won until the next round (C7's results card).
    expect(tableLabel({ ...uno, result: { winners: ['Ben'] } }, 'room')).toBe('Uno · Ben won');
    expect(tableLabel({ ...uno, result: { winners: ['Ben'] } }, 'far')).toBe('2 of 6');
    expect(tableLabel({ ...uno, result: { winners: ['Ben', 'Cy'] } }, 'close')).toBe('Uno · Ben and Cy won · Ada’s table');
    expect(resultLine({ winners: [] })).toBe('Just finished');
    expect(resultLine({ winners: ['A', 'B', 'C', 'D'] })).toBe('A, B and 2 more won');
    const seats = salon.anchors.filter((anchor) => anchor.spot === 't3');
    const people = [
      { id: 'me', name: 'Me', x: 14, z: 0, self: true },
      ...['Kofi', 'Nia', 'Ada'].map((name, index) => ({ id: name, name, x: seats[index].x, z: seats[index].z, self: false })),
      { id: 'far-away', name: 'Faraway', x: -16, z: 10, self: false },
    ].map((person) => ({ ...person, avatar: 0, frame: null, seated: !person.self && person.id !== 'far-away', lean: 0, bob: 0, speaking: false, held: null }));
    const taken = new Map(['Kofi', 'Nia', 'Ada'].map((id, index) => [seats[index].id, { id, anchor: seats[index].id, since: index }]));
    const input = { zone: salon, selfId: 'me', people, rooms: [uno], claims: taken, edge: FAR_BELOW, selectedId: null, hoverId: null, path: [] };
    const room = buildSceneSpec({ ...input, ppu: 50 });
    expect(room.level).toBe('room');
    expect(room.people.map((person) => person.id)).toEqual(depthOrder(people).map((person) => person.id));
    const t1 = room.tables.find((table) => table.spot.id === 't3')!;
    expect(t1.label).toBe('Uno · 2 of 6');
    expect(t1.group).toBe('Kofi, Nia and 1 more');
    // Sitters at a busy table give their tags to its one label; far people get none.
    const tagged = room.tags.filter((tag) => tag.kind === 'person').map((tag) => tag.id);
    expect(tagged).toEqual(['me']);
    expect(room.anchors.find((entry) => entry.anchor.id === seats[3].id)?.open).toBe(true);
    expect(room.anchors.find((entry) => entry.anchor.id === seats[0].id)?.taken).toBe(true);
    const close = buildSceneSpec({ ...input, ppu: 95 });
    expect(close.tags.filter((tag) => tag.kind === 'person')).toHaveLength(people.length);
    const far = buildSceneSpec({ ...input, ppu: 12 });
    // The whole-room view names nobody but you.
    expect(far.tags.filter((tag) => tag.kind === 'person').map((tag) => tag.id)).toEqual(['me']);
    // On a big screen the whole room fits at a closer zoom, and that is still the whole-room view.
    expect(buildSceneSpec({ ...input, ppu: 34 }).level).toBe('room');
    expect(buildSceneSpec({ ...input, ppu: 34, edge: 37 }).level).toBe('far');
    expect(far.tables.find((table) => table.spot.id === 't3')?.label).toBe('2 of 6');
  });
});

describe('presence', () => {
  it('sends at most 5 a second while moving, nothing while still, and once more on request', () => {
    const throttle = new PresenceThrottle();
    const state = (x: number) => ({ x, z: 0, seat: null, held: null });
    expect(throttle.offer(state(1), 0)).not.toBeNull();
    expect(throttle.offer(state(2), 100)).toBeNull();
    expect(throttle.offer(state(2), 200)).not.toBeNull();
    // Standing still: silent, however long (presence says who is here).
    expect(throttle.offer(state(2), 500)).toBeNull();
    expect(throttle.offer(state(2), 60_000)).toBeNull();
    // Someone new arrived: one send of where you stand.
    throttle.force();
    expect(throttle.offer(state(2), 60_100)?.x).toBe(2);
    expect(throttle.offer(state(2), 61_000)).toBeNull();
    expect(throttle.offer({ x: 2, z: 0, seat: { anchor: 'seat:t1:0', since: 1 }, held: null }, 61_300)?.seat?.anchor).toBe('seat:t1:0');
    // Picking up a drink sends once, even standing still.
    expect(throttle.offer({ x: 2, z: 0, seat: { anchor: 'seat:t1:0', since: 1 }, held: 'chai' }, 61_600)?.held).toBe('chai');
    expect(throttle.offer({ x: 2, z: 0, seat: { anchor: 'seat:t1:0', since: 1 }, held: 'chai' }, 62_000)).toBeNull();
    // The local transport keeps a heartbeat (it costs nothing there).
    const local = new PresenceThrottle(undefined, 2000);
    expect(local.offer(state(1), 0)).not.toBeNull();
    expect(local.offer(state(1), 1000)).toBeNull();
    expect(local.offer(state(1), 2100)).not.toBeNull();
  });

  it('interpolates between samples drawn in the past', () => {
    const track = new RemoteTrack(100);
    track.push({ x: 0, z: 0 }, 1000);
    track.push({ x: 1, z: 0 }, 1100);
    expect(track.sample(1150)?.x).toBeCloseTo(0.5);
    expect(track.sample(5000)?.x).toBe(1);
    expect(track.velocity(1150).x).toBeGreaterThan(0);
  });

  it('clamps positions into the zone and ignores impossible jumps', () => {
    const bounds = salon.bounds;
    expect(admitPosition(bounds, null, { x: 99, z: -99 }, 0)).toEqual({ x: bounds.maxX, z: bounds.minZ });
    const previous = { x: 0, z: 0, at: 1000 };
    expect(admitPosition(bounds, previous, { x: 0.3, z: 0 }, 1100)).toEqual({ x: 0.3, z: 0 });
    expect(admitPosition(bounds, previous, { x: 12, z: 0 }, 1100)).toBeNull();
    expect(admitPosition(bounds, previous, { x: 12, z: 0 }, 9000)).toEqual({ x: 12, z: 0 });
    expect(admitPosition(bounds, previous, { x: Number.NaN, z: 0 }, 1100)).toBeNull();
    expect(parseState({ x: 1, z: 2, seat: { anchor: 'seat:t1:0', since: 5 } })?.seat?.anchor).toBe('seat:t1:0');
    expect(parseState({ x: 1, z: 2, seat: { anchor: '<b>', since: 5 } })?.seat).toBeNull();
    expect(parseState({ x: '1', z: 2 })).toBeNull();
    expect(withinEarshot({ x: 0, z: 0 }, { x: 7, z: 0 })).toBe(true);
    expect(withinEarshot({ x: 0, z: 0 }, { x: 7.1, z: 0 })).toBe(false);
  });

  it('shows only presence keys the server confirms, never blocked people or yourself', () => {
    const server = [
      { id: 'a', name: 'Ada', avatar: 0, frame: null },
      { id: 'b', name: 'Ben', avatar: 1, frame: null },
      { id: 'me', name: 'Me', avatar: 2, frame: null },
    ];
    expect(visiblePeople(['a', 'b', 'me', 'spoof'], server, new Set(['b']), 'me').map((p) => p.name)).toEqual(['Ada']);
    expect(needsPeopleRefresh(['a', 'new'], server, 'me')).toBe(true);
    expect(needsPeopleRefresh(['a', 'me'], server, 'me')).toBe(false);
  });
});

describe('staying in a zone', () => {
  it('renews on the server’s schedule, well before the pass expires', () => {
    expect(renewDelay(120, 1300, 1000)).toBe(120000);
    expect(renewDelay(120, 1100, 1000)).toBe(40000);
    expect(renewDelay(120, 1000, 1000)).toBe(5000);
  });

  it('re-enters after a lapse, leaves on a ban or closed lounge, retries a hiccup with backoff', () => {
    expect(classifyRefusal(409)).toBe('reenter');
    expect(classifyRefusal(403)).toBe('leave');
    expect(classifyRefusal(404)).toBe('leave');
    expect(classifyRefusal(503)).toBe('retry');
    expect(classifyRefusal(null)).toBe('retry');
    const none = () => 0;
    expect([0, 1, 2, 3, 4, 5, 9].map((attempt) => backoff(attempt, none))).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000]);
    expect(backoff(0, () => 1)).toBe(1200);
  });
});

describe('moderation dialogs and listing', () => {
  it('maps a report to its request, and explains why guests cannot report', () => {
    expect(reportRequest({ reason: null, note: '' }, 'u', { zone: 'salon' })).toEqual({ error: 'Choose what happened.' });
    expect(reportRequest({ reason: 'spam', note: 'x'.repeat(501) }, 'u', { zone: 'salon' })).toHaveProperty('error');
    const messages = Array.from({ length: 25 }, (_, index) => ({ userId: 'u', body: `m${index}`, sentAt: index }));
    const sent = reportRequest({ reason: 'hate', note: '  rude  ' }, 'u', { zone: 'salon' }, messages);
    expect('request' in sent && sent.request).toMatchObject({ userId: 'u', reason: 'hate', note: 'rude', zone: 'salon' });
    expect('request' in sent && 'messages' in sent.request! ? sent.request.messages.length : 0).toBe(20);
    expect(reportRequest({ reason: 'other', note: '' }, 'u', { roomId: 'r' })).toEqual({ request: { userId: 'u', reason: 'other', note: '', roomId: 'r' } });
    expect(reportAccess(true).allowed).toBe(false);
    expect(reportAccess(true).why).toContain('Google');
    expect(reportAccess(false).allowed).toBe(true);
    expect(banMinutes('hour')).toBe(60);
    expect(banMinutes('month')).toBe(43200);
    expect(banMinutes('lifted')).toBeNull();
  });

  it('tells a banned person about the ban and when it ends', () => {
    const now = new Date(2026, 10, 29, 18, 0).getTime();
    const later = new Date(2026, 10, 29, 19, 15).getTime() / 1000;
    const tomorrow = new Date(2026, 10, 30, 9, 5).getTime() / 1000;
    expect(banNotice(later, now, 'en-GB')).toBe('A moderator banned you from the salon until 19:15 today.');
    expect(banEnds(tomorrow, now, 'en-GB')).toBe('until Monday 30 November, 9:05');
    expect(banNotice(null, now)).toBe('A moderator banned you from the salon until a moderator lifts it.');
  });

  it('says what removal does mid-match', () => {
    expect(removalEffect({ id: 'uno', botsSupported: true }, true, true)).toContain('bot takes their seat');
    expect(removalEffect({ id: 'two-truths', botsSupported: true }, true, true)).toContain('match ends');
    expect(removalEffect({ id: 'x', botsSupported: false }, true, true)).toContain('match ends');
    expect(removalEffect({ id: 'uno', botsSupported: true }, false, true)).toContain('Nothing else changes');
  });

  it('shows the listing toggle to a host while the lounge is open, enabled for Google-linked hosts', () => {
    const base = { host: true, anonymous: false, loungeOpen: true, solo: false, closed: false, listed: false };
    expect(listingControl(base)).toEqual({ shown: true, enabled: true, reason: null });
    expect(listingControl({ ...base, host: false }).shown).toBe(false);
    expect(listingControl({ ...base, solo: true }).shown).toBe(false);
    expect(listingControl({ ...base, loungeOpen: false }).shown).toBe(false);
    expect(listingControl({ ...base, anonymous: true })).toMatchObject({ enabled: false, reason: 'Link a Google account to list a room in the lounge.' });
    // A listed room can always be unlisted, even after the flag closes.
    expect(listingControl({ ...base, anonymous: true, listed: true, loungeOpen: false })).toMatchObject({ shown: true, enabled: true });
  });
});

describe('the frame governor', () => {
  it('steps down by 0.5 over 20 ms p95 and holds through a short recovery', () => {
    expect(startingRatio(3)).toBe(2);
    expect(startingRatio(0)).toBe(1);
    expect(percentile([1, 2, 3, 4, 100], 95)).toBe(100);
    const governor = new FrameGovernor(2);
    let now = 0;
    const run = (ms: number, frames: number) => {
      const results = [];
      for (let index = 0; index < frames; index += 1) {
        now += ms;
        results.push(governor.frame(now, ms));
      }
      return results.filter((result) => result !== null);
    };
    expect(run(16, 200)).toEqual([]);
    expect(run(30, 160)).toEqual([1.5, 1]);
    expect(run(10, 400)).toEqual([]);
    expect(governor.ratio).toBe(1);
    expect(run(60, 120)).toContain('slow');
  });
});

describe('layout faults: views, labels and the far level', () => {
  it('turns the view a quarter on portrait phones only, with east up and screen input following', () => {
    expect(yawFor(390, 844)).toBe(PORTRAIT_YAW);
    expect(yawFor(320, 568)).toBe(PORTRAIT_YAW);
    expect(yawFor(844, 390)).toBe(0);
    expect(yawFor(768, 1024)).toBe(0);
    const up = screenToWorld({ x: 0, z: -1 }, PORTRAIT_YAW);
    expect(up.x).toBeCloseTo(1);
    expect(up.z).toBeCloseTo(0);
    expect(screenToWorld({ x: 1, z: 0 }, PORTRAIT_YAW).z).toBeCloseTo(1);
    const view = { tilt: 1, yaw: PORTRAIT_YAW };
    const back = fromScreen(toScreenOffset({ x: 3, z: 2 }, { x: 0, z: 0 }, 40, view), 40, view);
    expect(back.x).toBeCloseTo(3);
    expect(back.z).toBeCloseTo(2);
    expect(tiltFor(60)).toBeCloseTo(CAMERA_TILT);
    expect(tiltFor(9)).toBeCloseTo(FAR_TILT);
    expect(tiltFor(9, true)).toBeCloseTo(FAR_TILT);
  });

  it('keeps your circle inside the safe area at any zoom, whatever the framing offset', () => {
    const viewport = { width: 390, height: 780 };
    const insets = { top: 68, right: 16, bottom: 160, left: 16 };
    const self = { x: 10, z: 0 };
    const radius = 30;
    for (const ppu of [10, 49, 100])
      for (const yaw of [0, PORTRAIT_YAW]) {
        const view = { tilt: CAMERA_TILT, yaw };
        const target = keepInSafeArea(viewport, insets, self, { x: -20, z: 30 }, ppu, radius, view);
        const at = toScreenOffset(self, target, ppu, view);
        expect(at.x + 195 - radius).toBeGreaterThanOrEqual(insets.left - 1e-6);
        expect(at.x + 195 + radius).toBeLessThanOrEqual(390 - insets.right + 1e-6);
        expect(at.y + 390 - radius).toBeGreaterThanOrEqual(insets.top - 1e-6);
        expect(at.y + 390 + radius).toBeLessThanOrEqual(780 - insets.bottom + 1e-6);
      }
  });

  it('starts the overview just above the zoom at which this room fits this screen', () => {
    for (const viewport of [{ width: 390, height: 784 }, { width: 1440, height: 840 }, { width: 2560, height: 1300 }]) {
      const yaw = yawFor(viewport.width, viewport.height);
      const floor = farFloor(viewport, { top: 68, right: 16, bottom: 84, left: 16 }, salon.bounds, yaw);
      const edge = farEdge(floor);
      expect(levelOf(floor, edge)).toBe('far');
      expect(levelOf(defaultZoom(viewport.width), edge)).toBe('room');
      expect(levelBlend(floor, edge).room).toBe(0);
    }
  });

  it('zooms out only as far as the whole zone fits, filling a portrait phone’s height', () => {
    const viewport = { width: 390, height: 784 };
    const insets = { top: 68, right: 16, bottom: 84, left: 16 };
    const ppu = farFloor(viewport, insets, salon.bounds, PORTRAIT_YAW);
    expect(levelOf(ppu)).toBe('far');
    const tall = (salon.bounds.maxX - salon.bounds.minX) * Math.sin(FAR_TILT) * ppu;
    expect(tall / (784 - 68 - 84)).toBeGreaterThanOrEqual(0.7);
    expect((salon.bounds.maxZ - salon.bounds.minZ) * ppu).toBeLessThanOrEqual(390 - 32);
    expect(levelOf(farFloor({ width: 1440, height: 840 }, { top: 16, right: 68, bottom: 84, left: 16 }, salon.bounds, 0))).toBe('far');
  });

  it('moves a table label before it covers a person, and keeps clusters and labels apart', () => {
    const circle = { id: 'circle:ada', x: 100, y: 200, width: 50, height: 56, priority: -100, fixed: true };
    const label = { id: 'table:t3', x: 100, y: 200, width: 120, height: 30, priority: 30, alternatives: [{ x: 100, y: 120 }] };
    const chosen = place(
      [
        circle,
        label,
        { id: 'ada', x: 100, y: 245, width: 60, height: 26, priority: 10, ignore: 'circle:ada' },
        { id: 'cluster:x', x: 100, y: 122, width: 48, height: 48, priority: 20 },
      ],
      10,
    );
    expect(chosen.get('ada')).toEqual({ x: 100, y: 245 }); // Its own circle doesn't block it.
    expect(chosen.has('cluster:x')).toBe(true);
    expect(chosen.has('table:t3')).toBe(false); // Both of its places are taken: dropped, never overlapping.
    const free = place([circle, label], 10);
    expect(free.get('table:t3')).toEqual({ x: 100, y: 120 });
    expect(free.has('circle:ada')).toBe(false); // Obstacles are not labels.
  });
});

describe('table look', () => {
  const room = (status: 'open' | 'playing'): ListedRoom => ({
    code: 'ABC123', name: 'Game night', gameId: 'uno', gameName: 'Uno', seatsTaken: 1, seatsTotal: 2, status, hostName: 'Host',
  });

  it('is free without a room, waiting while open, playing in a game', () => {
    expect(tableLook(null)).toBe('free');
    expect(tableLook(room('open'))).toBe('waiting');
    expect(tableLook(room('playing'))).toBe('playing');
  });

  it('dresses board games in wood, party games in a bright cloth, everything else in baize', () => {
    expect(clothFor('board')).toBe('board');
    expect(clothFor('azul')).toBe('board');
    expect(clothFor('party')).toBe('party');
    expect(clothFor('quiz')).toBe('party');
    expect(clothFor('shedding')).toBe('cards');
    expect(clothFor('casino')).toBe('cards');
    expect(clothFor(null)).toBe('cards');
  });

  it('lights no pool when free, a steady one while waiting, a breathing one in play (steady with reduced motion)', () => {
    expect(poolOpacity('free', 3, 0, false)).toBe(0);
    expect(poolOpacity('waiting', 3, 0, false)).toBe(poolOpacity('waiting', 5, 0, false));
    const breath = [0, 1, 2, 3].map((second) => poolOpacity('playing', second, 0, false));
    expect(Math.max(...breath) - Math.min(...breath)).toBeGreaterThan(0.05);
    for (const value of breath) expect(value).toBeGreaterThanOrEqual(0.34 - 1e-9);
    expect(poolOpacity('playing', 1, 0, true)).toBe(poolOpacity('playing', 2, 0, true));
  });
});

describe('idle life', () => {
  it('breathes gently, sways only when seated, and keeps each person on their own rhythm', () => {
    const samples = [0, 1, 2, 3].map((second) => idle('asha', second, false, false));
    for (const sample of samples) {
      expect(Math.abs(sample.breath - 1)).toBeLessThanOrEqual(0.015 + 1e-9);
      expect(sample.sway).toBe(0);
    }
    expect(new Set(samples.map((sample) => sample.breath.toFixed(4))).size).toBeGreaterThan(1);
    expect(Math.abs(idle('asha', 1, true, false).sway)).toBeLessThanOrEqual(0.035);
    expect(idle('asha', 1, false, false).breath).not.toBe(idle('bilal', 1, false, false).breath);
  });

  it('is still with reduced motion', () => {
    expect(idle('asha', 2.3, true, true)).toEqual({ breath: 1, sway: 0 });
  });
});


describe('emotes and quick lines', () => {
  it('reads only the fixed tokens as emotes and shows their action', () => {
    expect(emoteOf('/wave')?.action).toBe('waves');
    expect(emoteOf(' /TOAST ')?.label).toBe('Raise a glass');
    expect(emoteOf('/shout')).toBeNull();
    expect(emoteOf('wave')).toBeNull();
    expect(bubbleText('/clap')).toBe('claps');
    expect(bubbleText('Deal me in')).toBe('Deal me in');
  });
  it('keeps the set small and matching the server', () => {
    expect(EMOTES.map((emote) => emote.token)).toEqual(['/wave', '/cheer', '/laugh', '/clap', '/dance', '/toast', '/clink', '/photo']);
    expect(QUICK_LINES.every((line) => line.length <= 40 && !line.startsWith('/'))).toBe(true);
  });
  it('hops twice and settles, and never under reduced motion', () => {
    expect(emoteHop(EMOTE_MS / 4, false)).toBeGreaterThan(0.1);
    expect(emoteHop(EMOTE_MS / 2, false)).toBeCloseTo(0, 5);
    expect(emoteHop(EMOTE_MS, false)).toBe(0);
    expect(emoteHop(-1, false)).toBe(0);
    expect(emoteHop(EMOTE_MS / 4, true)).toBe(0);
  });
});

describe('the picture game picker', () => {
  const uno = { id: 'uno', family: 'shedding', minPlayers: 2, maxPlayers: 10 };
  const reversi = { id: 'reversi', family: 'board', minPlayers: 2, maxPlayers: 2 };
  const quiz = { id: 'quiz-night', family: 'quiz', minPlayers: 3, maxPlayers: 12 };
  const big = { id: 'big', family: 'party', minPlayers: 6, maxPlayers: 20 };
  it('offers only games whose fewest players fit the cushions, with chips for the kinds present', () => {
    expect(fittingGames([uno, reversi, quiz, big], 4).map((game) => game.id)).toEqual(['uno', 'reversi', 'quiz-night']);
    expect(kindsAvailable([uno, reversi])).toEqual(['all', 'cards', 'board']);
    expect(ofKind([uno, reversi, quiz], 'party').map((game) => game.id)).toEqual(['quiz-night']);
    expect(ofKind([uno, reversi], 'all')).toHaveLength(2);
  });
  it('starts at four seats when it can and never beyond the cushions or the game', () => {
    expect(seatRange(uno, 6)).toEqual({ least: 2, most: 6, start: 4 });
    expect(seatRange(reversi, 6)).toEqual({ least: 2, most: 2, start: 2 });
    expect(seatRange(quiz, 3)).toEqual({ least: 3, most: 3, start: 3 });
  });
  it('surprises with a different game when there is one', () => {
    expect(surprise([uno, reversi], 'uno', () => 0.99)).toBe('reversi');
    expect(surprise([uno], 'uno')).toBe('uno');
    expect(surprise([], null)).toBeNull();
  });
});

describe('tables calling for players and quick seat', () => {
  const room = (code: string, taken: number, total: number, status: ListedRoom['status'] = 'open'): ListedRoom => ({
    ...uno,
    code,
    gameName: `Game ${code}`,
    seatsTaken: taken,
    seatsTotal: total,
    status,
  });
  it('pulses only a waiting table with a free seat, and never with reduced motion', () => {
    expect(callsForPlayers(room('a', 1, 4))).toBe(true);
    expect(callsForPlayers(room('b', 4, 4))).toBe(false);
    expect(callsForPlayers(room('c', 2, 4, 'playing'))).toBe(false);
    expect(callsForPlayers(null)).toBe(false);
    const pulse = [0, 0.5, 1, 1.5].map((t) => poolOpacity('waiting', t, 0, false, true));
    expect(Math.max(...pulse) - Math.min(...pulse)).toBeGreaterThan(0.1);
    expect(poolOpacity('waiting', 0.5, 0, true, true)).toBe(0.3);
    expect(poolOpacity('waiting', 0.5, 0, false, false)).toBe(0.3);
  });
  it('picks the table that needs the fewest more players, then the nearest, never your own', () => {
    const tables = [
      { spot: { id: 'near', x: 1, z: 0 }, room: room('n', 1, 4) },
      { spot: { id: 'far', x: 9, z: 0 }, room: room('f', 3, 4) },
      { spot: { id: 'full', x: 0, z: 1 }, room: room('x', 4, 4) },
      { spot: { id: 'free', x: 0, z: 0 }, room: null },
    ];
    expect(quickSeat(tables, { x: 0, z: 0 })?.spot).toBe('far');
    expect(quickSeat(tables, { x: 0, z: 0 }, 'f')?.spot).toBe('near');
    expect(quickSeat(tables.slice(2), { x: 0, z: 0 })).toBeNull();
  });
});

describe('arrivals', () => {
  const people = (...names: string[]) => names.map((name) => ({ id: name.toLowerCase(), name }));
  it('announces only newcomers after your first reading, never you or someone hidden', () => {
    expect(arrivalsBetween(null, people('Asha', 'Ben'), 'me', new Set())).toEqual([]);
    expect(arrivalsBetween(new Set(['asha']), people('Asha', 'Ben', 'Me'), 'me', new Set())).toEqual([{ id: 'ben', name: 'Ben' }]);
    expect(arrivalsBetween(new Set(['asha']), people('Asha', 'Ben'), 'me', new Set(['ben']))).toEqual([]);
    expect(arrivalsBetween(new Set(), people('A', 'B', 'C', 'D'), 'me', new Set()).map((a) => a.name)).toEqual(['B', 'C', 'D']);
  });
});

describe("who's here", () => {
  const me = { at: { x: 0, z: 0 }, spot: 't1' };
  const entry = (name: string, x: number | null, spot: string | null = null) => ({
    id: name.toLowerCase(),
    name,
    at: x === null ? null : { x, z: 0 },
    spot,
  });

  it('puts your table first, then people within earshot, then the rest, nearest first', () => {
    const rows = whosHere([entry('Far', 20), entry('Near', 3), entry('Table', 9, 't1'), entry('Nowhere', null), entry('Closer', 2)], me);
    expect(rows.map((row) => [row.name, row.group])).toEqual([
      ['Table', 'table'],
      ['Closer', 'near'],
      ['Near', 'near'],
      ['Far', 'room'],
      ['Nowhere', 'room'],
    ]);
    expect(rows.find((row) => row.name === 'Table')!.inEarshot).toBe(false);
    expect(rows.find((row) => row.name === 'Nowhere')!.inEarshot).toBe(false);
  });

  it('has no table group when you are not seated at a table', () => {
    const rows = whosHere([entry('Seated', 3, 't1')], { at: { x: 0, z: 0 }, spot: null });
    expect(rows[0].group).toBe('near');
  });

  it('walks you to stand beside someone, not on top of them', () => {
    expect(besideOf({ x: 0, z: 0 }, { x: 10, z: 0 })).toEqual({ x: 8.8, z: 0 });
    expect(besideOf({ x: 0, z: 0 }, { x: 0.5, z: 0 })).toEqual({ x: 0, z: 0 });
  });
});

describe('the toast and the clink', () => {
  const heard = (...entries: [string, number, string | null][]) =>
    entries.map(([id, at, emote]) => [id, { at, emote }] as [string, { at: number; emote: (typeof EMOTES)[number]['id'] | null }]);

  it('keeps the clink out of the tray but lets it through as an emote', () => {
    expect(TRAY_EMOTES.map((emote) => emote.id)).not.toContain('clink');
    expect(TRAY_EMOTES).toHaveLength(6);
    expect(emoteOf('/clink')?.action).toBe('clinks a glass');
  });

  it('offers a clink with the latest toast heard, until the moment passes', () => {
    const bubbles = heard(['asha', 1000, 'toast'], ['ben', 2000, 'toast'], ['cy', 2500, 'wave']);
    expect(clinkWith(bubbles, 'me', 3000)).toEqual({ id: 'ben', until: 2000 + CLINK_MS });
    expect(clinkWith(bubbles, 'me', 2000 + CLINK_MS)).toEqual(null);
    expect(clinkWith(heard(['asha', 1000, null]), 'me', 1500)).toBeNull();
  });

  it('tells you who clinked your toast, and only clinks that answered it', () => {
    expect(clinksForYou(heard(['me', 1000, 'toast'], ['ada', 1500, 'clink'], ['ben', 500, 'clink'], ['cy', 1600, 'wave']), 'me')).toEqual([
      { id: 'ada', at: 1500 },
    ]);
    expect(clinksForYou(heard(['me', 1000, 'toast'], ['ada', 1000 + CLINK_MS, 'clink']), 'me')).toEqual([]);
    expect(clinksForYou(heard(['me', 1000, null], ['ada', 1500, 'clink']), 'me')).toEqual([]);
  });

  it('stops offering once you clinked, and never for your own toast', () => {
    expect(clinkWith(heard(['ben', 2000, 'toast'], ['me', 2500, 'clink']), 'me', 3000)).toBeNull();
    expect(clinkWith(heard(['ben', 2000, 'toast'], ['me', 1500, 'clink']), 'me', 3000)?.id).toBe('ben');
    expect(clinkWith(heard(['me', 2000, 'toast']), 'me', 2500)).toBeNull();
  });
});
