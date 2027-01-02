import { it, expect } from 'vitest';
import * as T from 'three';
import { decodeRig } from './Rig.test-utils';
import { bindRig, preparePanels } from './vehicle';
import { factory } from './model';
import { buildOptics, taillights } from './Optics';
it.each([
  ['lexulfastandard', 'trim_11'],
  ['nissskyliner32gt-r', 'trim_14'],
])('retires the complete %s tail assembly at its measured seat', (id, name) => {
  const source = decodeRig(id);
  bindRig(source, id);
  const stock = source.getObjectByName(name) as T.Mesh;
  for (const tailStyle of taillights) {
    const body = source.clone();
    const c = { ...factory(id), rearBumper: 'GT' as const, wing: 'GT' as const, tailStyle };
    preparePanels(body, c);
    const lamp = body.getObjectByName(name) as T.Mesh;
    buildOptics(body, c);
    expect(stock.visible).toBe(true);
    if (id === 'nissskyliner32gt-r')
      expect(body.children.filter((o) => o.name === 'R32 rear indicator')).toHaveLength(2);
    if (tailStyle === 'Stock') {
      expect(lamp.visible).toBe(true);
      expect(lamp.material).not.toBe(stock.material);
      continue;
    }
    expect(!lamp.parent || !lamp.visible).toBe(true);
    const groups = body.children.filter((o) => o.name === 'rear ' + tailStyle);
    expect(groups).toHaveLength(2);
    for (const side of groups) {
      expect(side.position.y).toBeCloseTo(id === 'lexulfastandard' ? 0.85 : 0.7475, 3);
      expect(side.children).toHaveLength(id === 'lexulfastandard' ? 1 : 2);
      const box = new T.Box3().setFromObject(side);
      expect(box.min.y).toBeGreaterThan(id === 'lexulfastandard' ? 0.777 : 0.63);
      expect(box.max.y).toBeLessThan(id === 'lexulfastandard' ? 0.92 : 0.855);
    }
  }
});
