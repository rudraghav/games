import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyKit, cars, factory, kits, readCar } from './model';
import { entryId, variants } from './specs';
import { findCars } from './Picker';
import { faces } from './BodyCounts';

it('lists only reviewed models, with a rendered body and credits for every one', () => {
  const credits = ['models', 'fleet', 'studies', 'benchmark', 'scans'].flatMap((list) =>
    JSON.parse(
      readFileSync(new URL('../public/cars/' + list + '.json', import.meta.url), 'utf8'),
    ).cars.map((item: { id: string }) => item.id),
  );
  const ids = cars.map((c) => c.id).sort();
  expect(ids).toHaveLength(549);
  expect(ids).toEqual(credits.sort());
  expect(ids).toEqual(Object.keys(faces).sort());
  expect(variants).toHaveLength(709);
  expect(variants.every((s) => ids.includes(s.base))).toBe(true);
  expect(new Set(findCars({}).map((row) => row.id)).size).toBe(1258);
});

it('restores the selected car and trim after each quick kit', () => {
  for (const { id, c } of findCars({})) {
    const initial = factory(id);
    for (const kit of kits) {
      const saved = readCar(JSON.parse(JSON.stringify(applyKit(initial, kit))));
      expect(entryId(saved), id + ' ' + kit).toBe(id);
      expect(saved.model).toBe(c.id);
    }
  }
}, 30000);
