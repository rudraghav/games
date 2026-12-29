import { Color, InstancedMesh, Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createActors } from '@/games/last-local/actors';
import { maps } from '@/games/last-local/maps';
import { spawn } from '@/games/last-local/sim-horde';
import { createArena } from '@/games/last-local/simulation';
import { quiet } from '@/games/last-local/threat-roles';
import { guns } from '@/games/last-local/weapons';
import { tilt } from '@/games/last-local/world';

function stage(family = 'Rifle') {
  const gun = guns.find((g) => g.family === family)!;
  const state = createArena(maps[0], gun, 224, true, true);
  const scene = new Scene();
  const pose = createActors(scene);
  const parts = (group: string, paint: number) => {
    const mesh = scene.getObjectByName('Figures · ' + group) as InstancedMesh;
    const result: Matrix4[] = [];
    const color = new Color();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getColorAt(i, color);
      if (color.getHex() !== paint) continue;
      const matrix = new Matrix4();
      mesh.getMatrixAt(i, matrix);
      result.push(matrix);
    }
    return result;
  };
  return { state, pose, scene, gun, parts };
}

const at = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);

// Cast from the real orthographic camera elevation through the centre of
// each detail. This catches visors hidden behind their own shell or rim.
it('keeps a pair of cool highlights exposed on the helmet through a full turn under fire', () => {
  const camera = new Vector3(0, tilt, Math.sqrt(1 - tilt * tilt));
  for (let i = 0; i < 8; i++) {
    const { state, pose, scene, parts } = stage();
    state.player.hit = 0.2;
    state.player.angle = (i * Math.PI) / 4;
    pose(state);
    const exposed = parts('lights', 0x51e7ff).filter((m) => {
      const ray = new Raycaster(at(m).addScaledVector(camera, 8), camera.clone().negate());
      const first = ray.intersectObjects(scene.children, false)[0];
      if (!(first?.object instanceof InstancedMesh) || first.instanceId === undefined) return false;
      const color = new Color();
      first.object.getColorAt(first.instanceId, color);
      return color.getHex() === 0x51e7ff;
    });
    expect(exposed.length, 'bearing ' + i).toBeGreaterThanOrEqual(2);
  }
});

it.each(['Revolver', 'Rifle', 'LMG', 'Pistol'])(
  'maintains contact with the %s feed and holds the trigger during a reload',
  (family) => {
    const { state, pose, parts, gun } = stage(family);
    const player = state.player;
    player.angle = 0.62;
    pose(state);
    const [trigger, support] = parts('forms', 0x333950).map(at);
    const anchor = () =>
      at(
        parts('panels', 0x171823).find(
          (m) => Math.abs(new Vector3().setFromMatrixColumn(m, 1).length() - 0.21) < 0.001,
        )!,
      );
    const span = trigger.distanceTo(anchor());
    player.reload = gun.reload / 2;
    pose(state);
    const [held, moved] = parts('forms', 0x333950).map(at);
    expect(held.distanceTo(anchor())).toBeCloseTo(span, 4);
    expect(moved.distanceTo(support)).toBeGreaterThan(0.13);
    const feed =
      family === 'Revolver'
        ? parts('limbs', 0x6c4a39)
        : family === 'LMG'
          ? parts('limbs', 0x171823)
          : parts('panels', family === 'Pistol' ? 0x8392a5 : 0x171823);
    expect(Math.min(...feed.map((m) => moved.distanceTo(at(m))))).toBeLessThan(0.113);
  },
);

it('opens the jaw at contact, stops on freeze and drops secondary details at range', () => {
  const { state, pose, parts } = stage();
  const p = state.player;
  spawn(state, 'walker', { x: p.x, y: p.y - 3 });
  const enemy = state.enemies[0];
  const worn = new Color(0x301429).lerp(new Color(quiet.color), quiet.share).getHex();
  const mouth = () => parts('panels', worn);
  const opening = () => new Vector3().setFromMatrixColumn(mouth()[0], 1).length();
  pose(state);
  const idle = opening();
  enemy.y = p.y - enemy.radius - p.radius;
  const snapshot = structuredClone(enemy);
  const samples = [];
  for (let i = 0; i < 16; i++) {
    state.time = i / 16;
    pose(state);
    samples.push(opening());
  }
  expect(Math.max(...samples)).toBeGreaterThan(idle * 1.8);
  expect(Math.min(...samples)).toBeLessThan(idle * 1.2);
  expect(enemy).toEqual(snapshot);
  enemy.frozen = 1;
  pose(state);
  const frozen = parts('lights', 0xff2844);
  expect(frozen).toHaveLength(2);
  state.time += 0.2;
  p.x += 2;
  pose(state);
  expect(parts('lights', 0xff2844)).toEqual(frozen);
  enemy.frozen = 0;
  enemy.y = p.y - 7;
  pose(state, false, undefined, true);
  expect(mouth()).toHaveLength(0);
  expect(parts('lights', 0xff2844)).toHaveLength(2);
});
