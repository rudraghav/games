import { expect, it } from 'vitest';
import * as T from 'three';
import { decodeRig } from './Rig.test-utils';
import { bindRig, panelFor } from './vehicle';
import { fitWindows } from './WindowFit';
import { doorBodies } from './DoorFit';
import { paintMat } from './Finish';
import { carById, factory } from './model';

it.each(Object.entries(doorBodies))(
  'follows the painted %s returns without crossing the wheels',
  (model, [name, count]) => {
    const body = decodeRig(model);
    bindRig(body, model);
    const handle = body.getObjectByName(name) as T.Mesh;
    const index = handle.geometry.index;
    const { rails } = fitWindows(body, carById(model));
    expect(rails?.single).toBe(count === 1);
    const { doors: d, belt: b, returnX: r } = rails!;
    // Sample between the runtime checks. Follow both sides of the body
    // independently, including the region most likely to enter an arch.
    const ray = new T.Raycaster();
    for (const t of [0.19, 0.47, 0.82]) {
      const x = T.MathUtils.lerp(r, d.z, T.MathUtils.smoothstep(t, 0.01, 0.66));
      const top = T.MathUtils.lerp(b.x, b.y, (x - d.x) / (b.z - d.x));
      const y = T.MathUtils.lerp(d.w, top, t);
      for (const side of [-1, 1]) {
        ray.set(new T.Vector3(x, y, side * 4), new T.Vector3(0, 0, -side));
        const hits = ray.intersectObject(body).filter((h) => h.object.visible);
        expect(hits[0].object.name).not.toMatch(/^(tire|rim|wheel)/);
        const paint = hits.find(
          (h) =>
            h.object instanceof T.Mesh &&
            h.object.name.startsWith('body') &&
            panelFor(h.object, model) === 'Body',
        );
        expect((paint?.point.z ?? 0) * side).toBeGreaterThan(b.w);
      }
    }
    expect(handle.geometry.index).toBe(index);
  },
);

it.each([
  ['toyogt86standard', false],
  ['nisskyliner33gt-r', false],
  ['mitlancerevolutionx', true],
  ['dacduster', true],
] as const)('sends the actual %s opening count to the paint shader', (model, divider) => {
  const body = decodeRig(model);
  bindRig(body, model);
  const { rails } = fitWindows(body, carById(model));
  const car = factory(model);
  const material = paintMat(car, car.paint, 'Body', undefined, undefined, rails);
  const shader = {
    vertexShader: '',
    fragmentShader: '#include <opaque_fragment>',
    uniforms: {},
  } as Parameters<typeof material.onBeforeCompile>[0];
  material.onBeforeCompile(shader, {} as T.WebGLRenderer);
  expect(shader.uniforms.hasDivider.value).toBe(divider);
  expect(shader.uniforms.doorCuts.value).toBe(rails!.doors);
  expect(shader.fragmentShader).toContain('hasDivider?');
  material.dispose();
});

it('rejects missing panels or pulls, displaced pulls, tyres in the seam, and unreviewed bodies', () => {
  const id = 'toyogt86standard',
    info = carById(id);
  for (const change of ['hidden', 'moved', 'tyre', 'one side', 'unreviewed']) {
    const body = decodeRig(id);
    bindRig(body, id);
    const handle = body.getObjectByName(doorBodies[id][0])!;
    if (change === 'hidden') handle.visible = false;
    if (change === 'moved') handle.position.z += 0.16;
    if (change === 'tyre') body.getObjectByName('wheel_rr')!.position.x = 0.32;
    if (change === 'one side')
      body.traverse((n) => {
        if (!(n instanceof T.Mesh) || !n.name.startsWith('body')) return;
        const p = n.geometry.attributes.localCar;
        for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, 0);
      });
    body.updateMatrixWorld(true);
    expect(
      fitWindows(body, change === 'unreviewed' ? { ...info, id: 'unregistered' } : info).rails,
      change,
    ).toBeUndefined();
  }
});
