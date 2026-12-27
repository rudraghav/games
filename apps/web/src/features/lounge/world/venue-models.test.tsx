import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Group, Mesh, Raycaster, Vector3 } from 'three';
import { layoutFor } from './model/destinations';
import { stops } from './model/venues';
import { buildVenue } from './venue-models';
import VenuePlan from './VenuePlan';

afterEach(() => {
  vi.unstubAllGlobals();
});
it.each(['dunes', 'frat'] as const)(
  'renders and targets every %s stop in both representations',
  (zone) => {
    const layout = layoutFor(zone);
    const plan = renderToStaticMarkup(
      <VenuePlan zone={zone} layout={layout} self={layout.spawn} onStop={() => {}} />,
    );
    expect(plan).not.toMatch(/NaN|Infinity/);
    const noop = () => {};
    const c = {
      translate: noop,
      scale: noop,
      save: noop,
      restore: noop,
      arc: noop,
      beginPath: noop,
      stroke: noop,
      strokeRect: noop,
      fillText: noop,
      fillRect: noop,
      createRadialGradient: () => ({ addColorStop: noop }),
    };
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => c }) });
    const room = new Group();
    const scene = buildVenue(zone, room, layout.spots);
    scene.update(5, false, true);
    scene.update(6, true, false);
    room.updateMatrixWorld(true);
    expect(room.children.length).toBeLessThanOrEqual(8);
    for (const stop of stops[zone]) {
      expect(plan).toContain('Visit ' + stop.name);
      // Aim at a tent roof. The gap between the two tents is covered by floor picking.
      const x = stop.id === 'camp' ? stop.x + 1.63 : stop.x;
      const ray = new Raycaster(new Vector3(x, 12, stop.z), new Vector3(0, -1, 0));
      expect(scene.hit(ray)?.id).toBe(stop.id);
    }
    const release = vi.fn();
    for (const mesh of room.children) {
      if (!(mesh instanceof Mesh)) throw new Error('Expected a venue mesh');
      mesh.geometry.computeBoundingSphere();
      expect(mesh.geometry.boundingSphere.radius).toBeLessThan(30);
      mesh.geometry.addEventListener('dispose', release);
    }
    scene.dispose();
    expect(release).toHaveBeenCalledTimes(room.children.length);
  },
);
