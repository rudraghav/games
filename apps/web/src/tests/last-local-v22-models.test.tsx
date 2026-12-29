import { Color, InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import { elites } from '@/games/last-local/elites';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { hurt } from '@/games/last-local/sim-model';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

function cast(family = 'Rifle') {
  const state = createArena(
    maps[0],
    guns.find((g) => g.family === family)!,
    32,
    true,
    true,
  );
  const scene = new Scene();
  const pose = createActors(scene);
  const parts = scene.children.filter((m): m is InstancedMesh => m instanceof InstancedMesh);
  const batch = (name: string) => parts.find((m) => m.name === 'Figures · ' + name)!;
  const instances = (name: string, paint?: string | number) => {
    const result: Matrix4[] = [];
    const mesh = batch(name),
      color = new Color();
    const target = paint === undefined ? undefined : new Color(paint).getHex();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getColorAt(i, color);
      if (target !== undefined && target !== color.getHex()) continue;
      const frame = new Matrix4();
      mesh.getMatrixAt(i, frame);
      result.push(frame);
    }
    return result;
  };
  const draw = (still = false) => pose(state, still);
  return { state, draw, batch, instances, parts };
}

const at = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);
const along = (m: Matrix4) => new Vector3().setFromMatrixColumn(m, 1);

it.each([0, Math.PI / 4, Math.PI / 2, Math.PI])(
  'reacts along the strike when facing %f radians without moving either pair of feet',
  (angle) => {
    const { state, draw, batch, instances } = cast();
    state.player.angle = angle;
    draw();
    const start = batch('forms').count;
    spawn(state, 'walker', { x: state.player.x + 2, y: state.player.y });
    const walker = state.enemies[0];
    walker.angle = angle;
    walker.hit = 0.11;
    hurt(state, 4, state.player, { x: state.player.x - 1, y: state.player.y });
    const body = (direction: number, still = false) => {
      state.player.impactAngle = walker.impactAngle = direction;
      const snapshot = structuredClone({ walker, player: state.player });
      draw(still);
      expect({ walker, player: state.player }).toEqual(snapshot);
      // Each pair of legs contributes the two knees and two boots before
      // the first jacket segment. Read world positions from the actual rig.
      const forms = instances('forms').map(at);
      return {
        chest: [forms[4], forms[start + 4]],
        feet: [...forms.slice(0, 4), ...forms.slice(start, start + 4)],
      };
    };
    expect(state.player.impactAngle).toBe(0);
    for (const direction of [0, Math.PI / 2]) {
      const a = body(direction),
        b = body(direction + Math.PI);
      expect(a.feet).toEqual(b.feet);
      const impulse = new Vector3(Math.cos(direction), 0, Math.sin(direction));
      for (const [i, chest] of a.chest.entries())
        expect(chest.sub(b.chest[i]).dot(impulse)).toBeGreaterThan(0.085);
    }
    expect(body(0, true)).toEqual(body(Math.PI, true));
  },
);

it.each(['guard', 'caller', 'mortar'] as const)(
  'keeps %s equipment distinct at rest, on attack and with reduced motion',
  (role) => {
    const { state, draw, instances } = cast();
    spawn(state, 'walker', state.player);
    const actor = state.enemies[0];
    actor.elite = role;
    const signal = () => instances('lights', elites[role].color);
    draw();
    expect(signal()).toHaveLength(0);
    actor.windup = elites[role].windup;
    draw();
    const start = signal();
    expect(start).toHaveLength(role === 'caller' ? 2 : 1);
    actor.windup = 0.033;
    draw();
    if (role === 'guard') {
      const shield = signal();
      // Incoming fire can turn the head without rotating the blocking arc.
      actor.impactAngle = Math.PI * 0.5;
      actor.hit = 0.1;
      draw();
      expect(signal()).toEqual(shield);
    } else {
      expect(signal()).not.toEqual(start);
    }
    draw(true);
    const fixed = signal();
    actor.windup = elites[role].windup;
    state.time += 0.3;
    draw(true);
    expect(signal()).toEqual(fixed);
    actor.windup = 0;
    draw(true);
    expect(signal()).toHaveLength(0);
  },
);

it('keeps articulated arms a constant length through a sprint and a side hit', () => {
  const { state, draw, instances, batch } = cast();
  draw();
  const first = batch('limbs').count;
  spawn(state, 'runner', state.player);
  const runner = state.enemies[0];
  runner.vx = 5.2;
  for (let i = 0; i < 32; i++) {
    state.time = i / 60;
    runner.hit = (i % 5) * 0.025;
    runner.impactAngle = (i * Math.PI) / 16;
    draw();
    const sleeves = instances('limbs').slice(first + 11);
    for (const offset of [0, 3]) {
      const upper = along(sleeves[offset]).length() / 1.159;
      const lower = along(sleeves[offset + 1]).length() / 1.126;
      expect(upper).toBeCloseTo(0.368 * 0.86, 5);
      expect(lower).toBeCloseTo(upper, 5);
    }
  }
});

it('cycles the fore-end after the report and empties the shoulder saddle with the gun', () => {
  const { state, draw, instances } = cast('Shotgun');
  const p = state.player,
    slot = p.primary!;
  p.angle = 0;
  p.lastShotAt = 0;
  p.lastShotGun = slot.gun.id;
  const pump = () => at(instances('panels', 0x91431b)[0]).x;
  slot.ammo = 3;
  draw();
  expect(instances('limbs', 0xbe2920)).toHaveLength(3);
  const report = pump();
  state.time = 0.055;
  draw();
  expect(pump()).toBeLessThan(report - 0.02);
  slot.ammo = 1;
  draw(true);
  const fixed = pump();
  expect(instances('limbs', 0xbe2920)).toHaveLength(1);
  state.time = 0.26;
  draw();
  expect(pump()).toBeCloseTo(fixed);
});

it('fits five elite rigs alongside a full wave without growing or truncating any batch', () => {
  const { state, draw, parts } = cast('Shotgun');
  const buffers = parts.map((m) => m.instanceMatrix);
  for (let i = 0; i < 125; i++) spawn(state, i < 5 ? 'walker' : 'brute', state.player);
  for (const role of ['guard', 'mortar', 'caller'] as const) {
    for (const actor of state.enemies.slice(0, 5)) {
      actor.elite = role;
      actor.champion = true;
      actor.windup = 0.2;
    }
    for (const map of maps) {
      state.map = map;
      draw();
      expect(parts).toHaveLength(11);
      for (const [i, m] of parts.entries()) {
        expect(m.instanceMatrix).toBe(buffers[i]);
        if (!m.name.endsWith('player marker')) expect(m.count).toBeLessThan(m.instanceMatrix.count);
      }
    }
  }
});

it('keeps both scarf tails joined through a lateral dash and an idle pose', () => {
  const { state, draw, instances } = cast();
  state.player.vy = 5.8;
  for (let i = 0; i < 12; i++) {
    state.time = i / 60;
    state.player.dashTime = i < 6 ? 0.09 : 0;
    draw(i === 11);
    for (const dye of [0xe54420, 0x962428]) {
      const strips = instances('panels', dye);
      expect(strips).toHaveLength(3);
      for (let j = 1; j < 3; j++) {
        const hem = new Vector3(0, 0, -0.5).applyMatrix4(strips[j - 1]);
        const seam = new Vector3(0, 0, 0.5).applyMatrix4(strips[j]);
        expect(hem.distanceTo(seam)).toBeLessThan(0.019);
        expect(hem.y).toBeGreaterThan(0);
      }
    }
  }
});
