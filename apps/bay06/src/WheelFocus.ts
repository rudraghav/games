import * as T from 'three';

// Anchor the view on the actual loaded wheel. Overall car length says
// little about front overhang, particularly on vans and open-wheel cars.
export function wheelCamera(body: T.Group, aspect: number, fov: number, rear = false) {
  const a = body.getObjectByName(rear ? 'wheel_rl' : 'wheel_fl'),
    b = body.getObjectByName(rear ? 'wheel_rr' : 'wheel_fr');
  if (!a || !b) return;
  const wheel = a.position.z > b.position.z ? a : b;
  const target = wheel.getWorldPosition(new T.Vector3());
  const floor = body.parent?.getWorldPosition(new T.Vector3()).y ?? 0;
  const r = target.y - floor;
  if (!Number.isFinite(r) || r < 0.08) return;
  const forward = new T.Vector3(rear ? 0.38 : -0.38, 0.113, 1).transformDirection(body.matrixWorld);
  const d = r * (1.48 / (Math.tan(T.MathUtils.degToRad(fov / 2)) * Math.min(1, aspect)) + 0.36);
  target.y += r * 0.107;
  return { target, eye: target.clone().addScaledVector(forward, d) };
}
