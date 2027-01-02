import { expect, it } from 'vitest';
import * as T from 'three';
import { panelShade } from './PanelShade';

// Two planes on one panel. A shelf above its centre blocks vertical sky
// only over the recessed row. No material, atlas or browser is needed.
it('dims a nearby recess without changing its lip or leaving a shadow when cut', () => {
  const panel = new T.PlaneGeometry(1, 1, 4, 4);
  const p = panel.attributes.position;
  const points = new T.Float32BufferAttribute(
    [...p.array, -0.18, -0.18, 0.09, 0.18, -0.18, 0.09, 0.18, 0.18, 0.09, -0.18, 0.18, 0.09],
    3,
  );
  const g = new T.BufferGeometry()
    .setAttribute('position', points)
    .setIndex([...panel.index!.array, 25, 26, 27, 25, 27, 28]);
  g.computeVertexNormals();
  const shade = panelShade(g);
  expect(panelShade(g)).toBe(shade);
  expect(shade.getX(12)).toBeGreaterThan(0.7);
  // At x = -25 cm one diagonal ray still meets the 18 cm shelf
  // 9 cm ahead. The outer lip at -50 cm is clear on all axes.
  expect(shade.getX(11)).toBeCloseTo(Math.SQRT1_2 / (1 + Math.SQRT2));
  expect(shade.getX(10)).toBe(0);
  expect(shade.getX(25)).toBe(0);
  const cut = g.clone().setIndex([...panel.index!.array]);
  expect(panelShade(cut).getX(12)).toBe(0);
  expect(shade.getX(12)).toBeGreaterThan(0.7);
});

it('keeps a slanted, UV-free sheet free of self-shadowing', () => {
  const panel = new T.PlaneGeometry(3.6, 1.8, 32, 16).rotateY(0.45).rotateX(1.12);
  panel.deleteAttribute('uv');
  expect(Math.max(...panelShade(panel).array)).toBe(0);
});
