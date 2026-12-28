import { expect, it, vi } from 'vitest';
import { Matrix4, Raycaster, Texture, Vector3 } from 'three';
import { furnish } from './destination-furniture';
import { layoutFor } from './model/destinations';
import { houseHeight } from './model/house';
import { TableDressing } from './table-dressing';

const table = 0.36;
const rooms = ['salon', 'terrace', 'garden', 'reef', 'stars'] as const;

it.each(rooms)(
  'grounds every %s seat, lamp and playing surface in the two furniture batches',
  (id) => {
    const zone = layoutFor(id);
    const furniture = furnish(id, zone, table);
    const { fixtures, centres } = furniture;
    const heightAt = (x: number, z: number) => {
      const ray = new Raycaster(new Vector3(x, 5, z), new Vector3(0, -1, 0));
      return ray.intersectObject(fixtures, false)[0]?.point.y;
    };
    for (const spot of zone.spots) {
      expect(heightAt(spot.x, spot.z)).toBeCloseTo(table, 2);
      for (const seat of spot.seats) {
        const y = heightAt(seat.x, seat.z);
        expect(y).toBeGreaterThan(0.12);
        expect(y).toBeLessThan(0.35);
      }
    }
    for (const lamp of zone.lamps) expect(heightAt(lamp.x, lamp.z)).toBeGreaterThan(0.8);
    const release = vi.fn();
    let bytes = 0;
    for (const { geometry } of [fixtures, centres]) {
      geometry.addEventListener('dispose', release);
      const color = geometry.getAttribute('color');
      expect(color.normalized).toBe(true);
      expect(geometry.getAttribute('position').array.every(Number.isFinite)).toBe(true);
      bytes +=
        (geometry.index?.array.byteLength ?? 0) +
        Object.values(geometry.attributes).reduce((n, a) => n + a.array.byteLength, 0);
    }
    expect(bytes).toBeLessThan(1800 * 1024);
    const first = new Matrix4();
    const read = () => centres.getMatrixAt(0, first);
    read();
    const previous = first.clone();
    furniture.setCentre(zone.spots[0].id, false);
    read();
    expect(first.determinant()).toBe(0);
    furniture.setCentre(zone.spots[0].id, true);
    read();
    expect(first.equals(previous)).toBe(true);
    furniture.dispose();
    expect(release).toHaveBeenCalledTimes(2);
  },
);

it('lifts the cards, cloth and light pool to the correct floor of the house', () => {
  const zone = layoutFor('frat');
  const image = new Texture();
  const dressing = new TableDressing(
    zone.spots,
    {
      cloths: { cards: image, board: image, party: image },
      cards: image,
      glow: image,
      steam: image,
    },
    { table: 2.45, height: table, rug: zone.rugSize },
    () => {},
    [],
    (p) => houseHeight(p.x, p.z),
  );
  dressing.update(
    zone.spots.map((spot) => ({
      spot,
      room: { gameId: 'uno', status: 'playing' as const, seatsTaken: 2, seatsTotal: 4 },
      seatedNames: [],
      label: null,
      group: null,
      busy: false,
    })),
    0,
    true,
  );
  const floors = new Set<number>();
  zone.spots.forEach((spot, index) => {
    const floor = houseHeight(spot.x, spot.z);
    floors.add(floor);
    [table + 0.006, table + 0.01, 0.03].forEach((y, j) => {
      const mesh = dressing.group.children[index * 3 + j];
      expect(mesh.visible).toBe(true);
      expect(mesh.position.y).toBeCloseTo(floor + y);
    });
  });
  expect(floors.size).toBe(2);
  dressing.dispose();
  image.dispose();
});
