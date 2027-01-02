import { expect, it } from 'vitest';
import * as T from 'three';
import { bindPaneFrames } from './PaneFrame';
import { circuitPorts } from './FasciaCurve';
import { decodeRig } from './Rig.test-utils';
import { bindRig } from './vehicle';
import { fitWindows } from './WindowFit';
import { carById } from './model';
import { surroundRegion } from './ReplacementGlass';
import { panes } from './WindowFields';

function pane() {
  const source = new T.Group();
  const g = new T.PlaneGeometry(1, 0.4).toNonIndexed();
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const glass = new T.Mesh(g);
  glass.position.set(0, 0.9, 0.76);
  glass.rotation.x = 0.11;
  source.add(glass);
  source.updateMatrixWorld(true);
  const uv = new T.BufferAttribute(new Float32Array(6 * 3), 3);
  for (let i = 0; i < 6; i++) uv.setZ(i, 3);
  g.setAttribute('windowUV', uv);
  g.setAttribute('localCar', g.attributes.position.clone().applyMatrix4(glass.matrixWorld));
  const bind = () =>
    bindPaneFrames(source, {
      id: 'astodb9standard',
      areas: panes,
      meshes: [glass],
      frameAreas: [],
      inward: new Set(),
      bounds: [],
    });
  return { source, glass, bind };
}

it('welds the UV seam and rolls a single hidden frame along the four real edges', () => {
  const { source, glass, bind } = pane();
  const old = glass.geometry.index!.array.slice();
  expect(bind()).toEqual(['Left windows']);
  expect(source.children).toHaveLength(2);
  expect(glass.geometry.index!.array).toEqual(old);
  const frame = source.children[1] as T.Mesh;
  expect(surroundRegion(frame.name)).toBe('left');
  expect(frame.visible).toBe(false);
  const p = frame.geometry.attributes.position;
  expect(p.count).toBe(4 * 8);
  frame.updateMatrixWorld();
  for (let k = 0; k < p.count; k++) {
    const q = new T.Vector3().fromBufferAttribute(p, k);
    expect(Math.abs(Math.abs(q.x) - 0.5)).toBeLessThan(0.01);
    expect(Math.abs(Math.abs(q.y) - 0.2)).toBeLessThan(0.01);
    expect(Math.abs(q.z)).toBeLessThan(0.009);
    const world = new T.Vector3().fromBufferAttribute(frame.geometry.attributes.localCar, k);
    expect(q.applyMatrix4(frame.matrixWorld).distanceTo(world)).toBeLessThan(1e-6);
  }
  const clone = source.clone();
  clone.children[1].visible = true;
  expect(frame.visible).toBe(false);
});

it('rejects an ambiguous region, a centre-plane pane and a hidden source', () => {
  const mixed = pane();
  for (const i of [0, 3]) mixed.glass.geometry.attributes.windowUV.setZ(i, 0);
  expect(mixed.bind()).toEqual([]);
  const center = pane();
  for (let i = 0; i < 6; i++) center.glass.geometry.attributes.localCar.setZ(i, 0.1);
  expect(center.bind()).toEqual([]);
  const hidden = pane();
  hidden.glass.visible = false;
  expect(hidden.bind()).toEqual([]);
});

it('separates only GT86 window faces from seals and mirror trim', () => {
  const id = 'toyogt86standard',
    body = decodeRig(id);
  const count = (name: string) => (body.getObjectByName(name) as T.Mesh).geometry.index!.count / 3;
  expect(count('trim_7')).toBe(11524);
  bindRig(body, id);
  expect(count('trim_7')).toBe(10724);
  expect(count('glass_recovered')).toBe(800);
  const layout = fitWindows(body, carById(id));
  expect(new Set(layout.areas)).toEqual(new Set(panes));
  expect(new Set(bindPaneFrames(body, layout))).toEqual(new Set(panes));
});

it.each(['lada2111standard', 'volv240classic', 'astodb9standard'])(
  'keeps all four trim areas separate on %s',
  (id) => {
    const body = decodeRig(id);
    bindRig(body, id);
    const layout = fitWindows(body, carById(id));
    const frames = bindPaneFrames(body, layout);
    expect(new Set(frames)).toEqual(new Set(panes));
    const regions = new Set<string>();
    body.traverse((node) => {
      const key = surroundRegion(node.name);
      if (key) regions.add(key);
    });
    expect(regions).toEqual(new Set(['left', 'right', 'front', 'rear']));
  },
);

it('sizes the ports from the original nose radius and height without overlapping openings', () => {
  const flat = circuitPorts(() => 2, 1, 0.38);
  const curved = circuitPorts((t) => 2 - 0.65 * t * t, 1, 0.38);
  expect(curved.top).toBeLessThan(flat.top - 0.07);
  expect(curved.outer).toBeLessThan(flat.outer);
  for (const w of [0.62, 0.9, 1.21])
    for (const h of [0.13, 0.41, 0.64])
      for (const curve of [-0.1, 0, 0.04, 0.24, 0.93]) {
        const cut = circuitPorts((t) => 2 - curve * t * t, w, h);
        expect(cut.low - cut.bottom).toBeGreaterThan(0.075);
        expect(cut.high - cut.top).toBeGreaterThan(0.09);
        expect(cut.outer - 0.029 - cut.low).toBeGreaterThan(0.14);
        expect(cut.outer - cut.high).toBeGreaterThan(0.18);
        expect(cut.ductHeight).toBeLessThan(0.89);
      }
});

it.each(['bmw128ti', 'bmwm5e34', 'r34', 'dacduster', 'hyutucson', 'mincountryman'])(
  'rolls the four actual %s boundaries without altering either glass skin',
  (id) => {
    const body = decodeRig(id);
    bindRig(body, id);
    const layout = fitWindows(body, carById(id));
    const before = layout.meshes.map(
      (o) =>
        [o.geometry.index!.array.slice(), o.geometry.attributes.position.array.slice()] as const,
    );
    expect(new Set(bindPaneFrames(body, layout))).toEqual(new Set(panes));
    for (const [i, mesh] of layout.meshes.entries()) {
      expect(mesh.geometry.index!.array).toEqual(before[i][0]);
      expect(mesh.geometry.attributes.position.array).toEqual(before[i][1]);
    }
    const boxes = new Map<string, T.Box3[]>();
    body.traverse((node) => {
      const region = surroundRegion(node.name);
      if (!region || !(node instanceof T.Mesh)) return;
      expect(node.visible).toBe(false);
      const p = node.geometry.attributes.localCar;
      const box = new T.Box3().setFromBufferAttribute(p);
      const seen = boxes.get(region) ?? [];
      expect(
        seen.some((b) => b.min.distanceTo(box.min) < 0.035 && b.max.distanceTo(box.max) < 0.035),
      ).toBe(false);
      seen.push(box);
      boxes.set(region, seen);
      // The frame is a tube of eight samples per retained boundary vertex.
      const glass = layout.meshes.find((m) => node.name.endsWith('_' + m.name))!;
      const points = glass.geometry.attributes.localCar;
      for (let k = 0; k < p.count; k += 8) {
        // Opposite radial samples sit +8 mm and -4 mm from the pane.
        const centre = new T.Vector3()
          .fromBufferAttribute(p, k + 2)
          .lerp(new T.Vector3().fromBufferAttribute(p, k + 6), 2 / 3);
        const v = new T.Vector3();
        let best = Infinity;
        for (let j = 0; j < points.count; j++)
          best = Math.min(best, v.fromBufferAttribute(points, j).distanceToSquared(centre));
        expect(Math.sqrt(best)).toBeLessThan(0.000001);
      }
    });
    expect(boxes.size).toBe(4);
  },
);

function solid(depth: number, reversed = false) {
  const setup = pane();
  const { glass } = setup;
  const g = new T.BoxGeometry(1, 0.4, depth);
  if (reversed) {
    const a = g.index!.array;
    for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]];
  }
  const uv = new T.BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3);
  for (let i = 0; i < uv.count; i++) uv.setZ(i, 3);
  g.setAttribute('windowUV', uv);
  g.setAttribute('localCar', g.attributes.position.clone().applyMatrix4(glass.matrixWorld));
  glass.geometry = g;
  return setup;
}

it.each([true, false])('finds one outer rim on a closed pane (reversed winding %s)', (reversed) => {
  const { source, bind } = solid(0.006, reversed);
  expect(bind()).toEqual(['Left windows']);
  expect(source.children).toHaveLength(2);
  const points = (source.children[1] as T.Mesh).geometry.attributes.position;
  let front = 0;
  for (let i = 0; i < points.count; i += 8) {
    const z = (points.getZ(i + 2) + 2 * points.getZ(i + 6)) / 3;
    if (z > 0) front++;
  }
  expect(front).toBeGreaterThanOrEqual(2);
});

it('rejects a housing too thick to represent window glass', () => {
  expect(solid(0.21).bind()).toEqual([]);
});

it.each(['dacduster', 'hyutucson', 'mincountryman'])(
  'keeps both %s rear door returns on bodywork above the wheel arch',
  (id) => {
    const source = decodeRig(id);
    bindRig(source, id);
    const info = carById(id),
      { rails } = fitWindows(source, info);
    const { doors, belt, returnX } = rails!;
    expect(returnX).toBeLessThan(source.getObjectByName('wheel_rl')!.position.x - info.arch);
    for (const t of [0.1, 0.2, 0.3, 0.4, 0.45, 0.5, 0.54, 0.58, 0.63, 0.75, 0.85, 0.95]) {
      const x = T.MathUtils.lerp(returnX, doors.z, T.MathUtils.smoothstep(t, 0.01, 0.66));
      const beltY = T.MathUtils.lerp(belt.x, belt.y, (x - doors.x) / (belt.z - doors.x));
      const y = T.MathUtils.lerp(doors.w, beltY, t);
      for (const side of [-1, 1]) {
        const ray = new T.Raycaster(new T.Vector3(x, y, 4 * side), new T.Vector3(0, 0, -side));
        const hit = ray.intersectObject(source).find((h) => h.object.visible)!;
        expect(hit.object.name).toMatch(/^body_/);
        expect(side * hit.point.z).toBeGreaterThan(belt.w);
      }
    }
  },
);
