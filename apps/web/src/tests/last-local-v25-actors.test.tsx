import { Color, InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { guns } from '@/games/last-local/weapons';

function stage() {
  const state = createArena(maps[0], guns[0], 224, true, true);
  const scene = new Scene();
  const draw = createActors(scene);
  const batches = scene.children.filter((m): m is InstancedMesh => m instanceof InstancedMesh);
  draw(state, true);
  const solo = batches.map((m) => m.count);
  const poses = () =>
    batches.map((m, i) => m.instanceMatrix.array.slice(solo[i] * 16, m.count * 16));
  function painted(group: string, paint: number) {
    const batch = batches.find((m) => m.name.endsWith(group))!;
    const color = new Color();
    const matrices: Matrix4[] = [];
    for (let i = 0; i < batch.count; i++) {
      batch.getColorAt(i, color);
      if (color.getHex() !== paint) continue;
      const matrix = new Matrix4();
      batch.getMatrixAt(i, matrix);
      matrices.push(matrix);
    }
    return matrices;
  }
  return { state, draw, poses, painted };
}

it('keeps the operator visor forward and the stripe visible above it for every bearing', () => {
  const { state, draw, painted } = stage();
  for (let i = 0; i < 8; i++) {
    const angle = (state.player.angle = (i * Math.PI) / 4);
    draw(state, true);
    const visor = new Vector3().setFromMatrixPosition(painted('lights', 0x89eaf3)[0]);
    const stripe = painted('lights', 0xfff1c1);
    expect(stripe).toHaveLength(3);
    const crown = new Vector3().setFromMatrixPosition(stripe[1]);
    expect(crown.y).toBeGreaterThan(visor.y);
    expect(visor.sub(crown).dot(new Vector3(Math.cos(angle), 0, Math.sin(angle)))).toBeGreaterThan(
      0.18,
    );
  }
});

it('holds a chilled runner in a fixed pose, then resumes locomotion on thaw', () => {
  const { state, draw, poses } = stage();
  spawn(state, 'runner', state.player);
  const runner = state.enemies[0];
  runner.vx = 4;
  runner.frozen = 0.8;
  draw(state);
  const ice = poses();
  state.time += 0.07;
  draw(state);
  expect(poses()).toEqual(ice);
  runner.frozen = 0;
  state.time += 0.07;
  draw(state);
  expect(poses()).not.toEqual(ice);
});

it('distinguishes incoming charges and acid shots even with distant detail enabled', () => {
  const { state, draw, painted } = stage();
  for (const kind of ['charger', 'spitter'] as const)
    spawn(state, kind, { x: state.player.x + 7, y: state.player.y });
  const [charger, spitter] = state.enemies;
  draw(state, false, undefined, true);
  const sacs = () => painted('lights', 0xa2ee4d);
  const horns = () =>
    painted('spines', 0xffc477).filter(
      (m) => new Vector3().setFromMatrixColumn(m, 1).length() > 0.6,
    );
  const raised = horns();
  expect(raised).toHaveLength(2);
  const idle = sacs();
  expect(idle).toHaveLength(2);
  charger.windup = spitter.windup = 0.04;
  draw(state, false, undefined, true);
  expect(horns()).not.toEqual(raised);
  expect(sacs()[0].determinant()).toBeGreaterThan(2 * idle[0].determinant());
  draw(state, true, undefined, true);
  const fixed = horns();
  charger.windup = 0.49;
  draw(state, true, undefined, true);
  expect(horns()).toEqual(fixed);
});
