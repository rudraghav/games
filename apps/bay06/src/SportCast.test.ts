import { it, expect } from 'vitest';
import * as T from 'three';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { factory, carById } from './model';
import { fitWheel, rubberEnvelope } from './TyreContact';
import { sportAxle } from './SportCast';
import { fitWindows } from './WindowFit';
import { recoveredGlass } from './RecoveredGlass';
import { roadPattern } from './FactoryWheel';

it.each([
  ['nissskyliner32gt-r', 'Five star'],
  ['lexulfastandard', 'Track'],
  ['toyogrsupraa90', 'A90'],
  ['forranger', 'Chisel'],
  ['lada2111standard', 'Steelie'],
  ['pors911rwb', 'Five star'],
])('seats four complete casts and preserves original and player choices on %s', (id, style) => {
  const src = decodeRig(id);
  bindRig(src, id);
  const original = factory(id);
  for (const mode of ['factory', 'custom', 'original']) {
    const car = { ...original };
    const body = src.clone();
    if (mode === 'custom') {
      car.wheel = 'Web';
      car.tyreTread = 'Rain';
      car.camber = 5;
      car.steer = 25;
    }
    if (mode === 'original') car.wheelDetail = 'Original';
    preparePanels(body, car);
    const saved = JSON.stringify(car);
    for (const pos of ['fl', 'fr', 'rl', 'rr']) {
      const w = body.getObjectByName('wheel_' + pos)!;
      const parts = [...w.children];
      expect(!!sportAxle(w, car), pos).toBe(mode !== 'original');
      fitWheel(w, car, carById(id).arch, 1);
      expect(JSON.stringify(car)).toBe(saved);
      if (mode === 'original') {
        expect(parts.every((p) => p.visible)).toBe(true);
        continue;
      }
      expect(parts.every((p) => !p.visible)).toBe(true);
      const face = w.getObjectByName((mode === 'factory' ? style : 'Web') + ' face');
      expect(face).toBeInstanceOf(T.InstancedMesh);
      expect(w.getObjectByName('Brake kit')).toBeDefined();
      expect(
        w.getObjectByName((mode === 'factory' ? roadPattern(id) : 'Rain') + ' carcass'),
      ).toBeDefined();
      expect(rubberEnvelope(w)!.floor).toBeCloseTo(0, 5);
    }
  }
});

it.each([
  'bmwb10e39',
  'forranger',
  'lada2111standard',
  'pors911rwb',
  'toyogt86standard',
  'volkpassatb3',
  'volv240classic',
])('projects independent panes on recovered %s trim', (id) => {
  const source = decodeRig(id);
  expect(recoveredGlass(id)).toBe(true);
  bindRig(source, id);
  const glass = source.getObjectByName('glass_recovered') as T.Mesh;
  expect(glass).toBeDefined();
  const layout = fitWindows(source, carById(id));
  expect(layout.bounds.every((b) => b.z > 0 && b.w > 0)).toBe(true);
  const uv = glass.geometry.attributes.windowUV;
  expect(new Set(Array.from({ length: uv.count }, (_, i) => uv.getZ(i)))).toEqual(
    // The Volvo has an additional eight horizontal sunroof triangles.
    // They remain glazed, outside all four window decal regions.
    new Set(id === 'volv240classic' ? [0, 1, 2, 3, 4] : [1, 2, 3, 4]),
  );
});
