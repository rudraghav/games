import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { layoutFor } from './model/destinations';
import { venueRatio } from './model/frame-governor';
import { isFree } from './model/navigation';
import { addArchitecture, Masonry } from './venue-architecture';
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
      rotate: noop,
      transform: noop,
      moveTo: noop,
      lineTo: noop,
      closePath: noop,
      fill: noop,
      createLinearGradient: () => ({ addColorStop: noop }),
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
    let bytes = 0;
    const release = vi.fn();
    const releaseTexture = vi.fn();
    for (const mesh of room.children) {
      if (!(mesh instanceof Mesh)) throw new Error('Expected a venue mesh');
      const { geometry, material } = mesh;
      bytes += geometry.index.array.byteLength;
      for (const attr of Object.keys(geometry.attributes)) {
        bytes += geometry.getAttribute(attr).array.byteLength;
      }
      if (material.map) {
        expect([material.map.image.width, material.map.image.height]).toEqual([1440, 960]);
        material.map.addEventListener('dispose', releaseTexture);
      }
      mesh.geometry.computeBoundingSphere();
      expect(mesh.geometry.boundingSphere.radius).toBeLessThan(30);
      mesh.geometry.addEventListener('dispose', release);
    }
    // Keep the courtyard under the original 867 KiB, even with the colonnades.
    expect(bytes).toBeLessThan((zone === 'dunes' ? 867 : 456) * 1024);
    scene.dispose();
    expect(releaseTexture).toHaveBeenCalledOnce();
    expect(release).toHaveBeenCalledTimes(room.children.length);
  },
);

it.each(['dunes', 'frat'] as const)(
  'keeps %s architectural relief clear of walkable paths',
  (zone) => {
    const layout = layoutFor(zone);
    const art = new Masonry();
    addArchitecture(art, zone);
    const geometry = art.bake();
    const position = geometry.getAttribute('position');
    const colour = geometry.getAttribute('color');
    expect(colour.count).toBe(position.count);
    expect(colour.normalized).toBe(true);
    expect(colour.array).toBeInstanceOf(Uint8Array);
    const intrusions = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        z = position.getZ(i);
      if (position.getY(i) <= 1.5 && isFree(layout, { x, z })) intrusions.push({ x, z });
    }
    expect(intrusions).toEqual([]);
    // The portal is a break in the east wall for the whole width of the runner.
    const shell = new Mesh(geometry, new MeshBasicMaterial());
    for (const offset of [-1.3, 0, 1.3]) {
      const ray = new Raycaster(
        new Vector3(16, 0.26, layout.portal.z + offset),
        new Vector3(1, 0, 0),
      );
      expect(ray.intersectObject(shell)).toHaveLength(0);
    }
    geometry.dispose();
    shell.material.dispose();
  },
);

it('caps venue render targets after resizing without reducing small portrait views', () => {
  for (const [width, height] of [
    [3840, 2160],
    [1440, 900],
    [8192, 230],
    [230, 8192],
    [390, 844],
  ]) {
    const ratio = venueRatio(width, height, 2);
    expect(Math.floor(width * ratio) * Math.floor(height * ratio)).toBeLessThanOrEqual(2400000);
    expect(Math.max(width, height) * ratio).toBeLessThanOrEqual(4096);
    expect(venueRatio(width, height, 1)).toBeLessThanOrEqual(1);
  }
  expect(venueRatio(390, 844, 2)).toBe(2);
});
