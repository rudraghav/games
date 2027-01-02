import * as T from 'three';
import { profiles, slots, type ProfileSlot } from './Profiles';
import type { Car } from './model';

type PanelFile = {
  version: number;
  model: string;
  panels: Record<
    ProfileSlot,
    {
      mesh: string;
      count: number;
      check: number[][];
      forms: Record<string, [number, number]>;
    }
  >;
};
const changes = new WeakMap<T.BufferGeometry, Map<string, Int16Array>>();
function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Incompatible panel data');
}

// Header + sparse rows of seven signed 16-bit values. Bind changes only to
// validated source buffers, never to cloned scene graphs or to another car.
export function registerPanels(scene: T.Group, bytes: ArrayBuffer) {
  const size = new DataView(bytes).getUint32(0, true);
  const file = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size))) as PanelFile;
  check(file.version === 1 && file.model === 'bmw1m');
  for (const slot of slots) {
    const panel = file.panels[slot];
    const mesh = scene.getObjectByName(panel.mesh);
    check(mesh instanceof T.Mesh);
    const g = mesh.geometry as T.BufferGeometry;
    const p = g.attributes.position;
    check(p.count === panel.count);
    // The index ordering is part of the Draco rig contract. Check fiducials
    // against the actual browser decoder before accepting this revision.
    for (const [i, x, y, z] of panel.check)
      check(Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z) < 0.0001);
    const map = new Map<string, Int16Array>();
    for (const name of profiles[slot]) {
      const [start, count] = panel.forms[name];
      check(count > 0 && count <= panel.count);
      const view = new Int16Array(bytes, 4 + size + start * 2, count * 7);
      for (let j = 0; j < view.length; j += 7)
        check(view[j] >= 0 && view[j] < p.count && (!j || view[j] > view[j - 7]));
      map.set(name, view);
    }
    changes.set(g, map);
  }
}

export function installPanels(body: T.Group, car: Car) {
  if (car.model !== 'bmw1m') return;
  for (const slot of slots) {
    const { name, amount } = car.forms[slot];
    if (!name || !amount || car[slot] !== 'Stock') continue;
    body.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const rows = changes.get(obj.geometry)?.get(name);
      if (!rows) return;
      // Displace the actual vertices used by raycasting, shadows, cutouts and
      // surface fits. Stock and other copies keep sharing their original buffers.
      const g: T.BufferGeometry = obj.geometry.clone();
      g.userData = { ...g.userData, shared: false };
      const { position: p, normal: n } = g.attributes;
      const move = amount / 100 / 100000,
        tilt = amount / 100 / 15000;
      const normal = new T.Vector3();
      for (let j = 0; j < rows.length; j += 7) {
        const i = rows[j];
        p.setXYZ(
          i,
          p.getX(i) + move * rows[j + 1],
          p.getY(i) + move * rows[j + 2],
          p.getZ(i) + move * rows[j + 3],
        );
        normal
          .set(
            n.getX(i) + tilt * rows[j + 4],
            n.getY(i) + tilt * rows[j + 5],
            n.getZ(i) + tilt * rows[j + 6],
          )
          .normalize();
        n.setXYZ(i, normal.x, normal.y, normal.z);
      }
      g.setAttribute('localCar', p.clone());
      g.computeBoundingBox();
      g.computeBoundingSphere();
      obj.geometry = g;
    });
  }
}
