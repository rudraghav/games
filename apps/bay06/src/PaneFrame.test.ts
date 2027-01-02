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
