import {
  AdditiveBlending,
  Color,
  Quaternion,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  type PerspectiveCamera,
  PlaneGeometry,
  type Texture,
  Vector3,
} from 'three';
import type { Destination } from '@/shared/lounge-path';
import type { Point } from './model/layout';
import { houseHeight } from './model/house';
import { lampFlicker } from './model/room-life';
import { isVenue, stops } from './model/venues';
import { paintedColour } from './salon-colour';
import { skies } from './scenery';

/** Candle light in the garden. Its own pale green sky would turn the lanterns lime. */
const lampInk: Partial<Record<Destination, string>> = { garden: '#ff9d4a' };

// One additive batch for lanterns and their spill. The glow follows the camera
// while reflected light stays fixed to wood, stone or turf.
export function roomLights(id: Destination, lamps: Point[], glow: Texture) {
  const fixtures = lamps.map((p) => ({
    ...p,
    y: (id === 'frat' ? houseHeight(p.x, p.z) : 0) + 0.9,
    size: 2.6,
    ink: paintedColour(lampInk[id] ?? skies[id][2]),
    kind: 'lamp',
  }));
  if (isVenue(id)) {
    for (const s of stops[id]) {
      const fire = s.id === 'camp' || s.id === 'firepit',
        stage = s.id === 'palace' || s.id === 'canopy' || s.id === 'dancefloor';
      if (!fire && !stage) continue;
      const x = fire ? s.x : s.id === 'dancefloor' ? 12.25 : s.approach.x,
        z = fire ? s.z : s.id === 'palace' ? -5.25 : s.approach.z;
      if (fire)
        fixtures.push({ x, z, y: 0.88, size: 3.6, ink: paintedColour('#ff7836'), kind: 'fire' });
      fixtures.push({
        x,
        z,
        y: stage ? 0.156 : 0.052,
        size: fire ? 6.1 : 5.7,
        ink: paintedColour(fire ? '#ff8538' : s.id === 'palace' ? '#ffc36f' : '#58c7ee'),
        kind: fire ? 'ember' : 'stage',
      });
    }
  }
  const mesh = new InstancedMesh(
    new PlaneGeometry(),
    new MeshBasicMaterial({
      map: glow,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
    fixtures.length,
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  const helper = new Object3D(),
    col = new Color();
  const nearer = new Vector3();
  const previousView = new Quaternion();
  let last = -1,
    prevActive = false,
    prevLight = 0;
  function update(
    camera: PerspectiveCamera,
    time: number,
    still: boolean,
    active: boolean,
    light: number,
  ) {
    const frame = still ? -2 : Math.floor(time * 30);
    const moved = !previousView.equals(camera.quaternion);
    if (moved) previousView.copy(camera.quaternion);
    if (last === frame && !moved && prevActive === active && prevLight === light) return;
    const initial = last === -1;
    last = frame;
    prevActive = active;
    prevLight = light;
    const t = still ? 0 : time;
    for (let i = fixtures.length - 1; i >= 0; i--) {
      const f = fixtures[i];
      if (initial || moved) {
        helper.position.set(f.x, f.y, f.z);
        if (f.kind === 'ember' || f.kind === 'stage') helper.rotation.set(-Math.PI / 2, 0, 0);
        else {
          helper.quaternion.copy(camera.quaternion);
          // Bring the glow toward the camera, clear of the floor and wall that used to cut it off.
          helper.position.add(nearer.set(0, 0, f.size * 0.56).applyQuaternion(camera.quaternion));
        }
        helper.scale.set(f.size, f.size, 1);
        helper.updateMatrix();
        mesh.setMatrixAt(i, helper.matrix);
      }
      let v = light * lampFlicker(t, i, still);
      if (f.kind === 'stage')
        v = (active ? 0.43 : 0.2) * (1 + (still ? 0 : 0.26 * Math.cos(t * 5 + i)));
      if (f.kind === 'ember' || f.kind === 'fire')
        v =
          (f.kind === 'fire' ? 0.38 : 0.48) *
          (active ? 1.3 : 1) *
          (1 + (still ? 0 : 0.13 * Math.sin(6 * t) + 0.09 * Math.sin(t * 11)));
      mesh.setColorAt(i, col.copy(f.ink).multiplyScalar(v));
    }
    if (moved || initial) mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return {
    mesh,
    update,
    dispose() {
      mesh.dispose();
      mesh.material.dispose();
      mesh.geometry.dispose();
    },
  };
}
