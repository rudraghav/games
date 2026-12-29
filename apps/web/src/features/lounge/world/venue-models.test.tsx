import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AdditiveBlending,
  BufferAttribute,
  DynamicDrawUsage,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  Matrix4,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from 'three';
import { layoutFor } from './model/destinations';
import { venueRatio } from './model/frame-governor';
import { isFree } from './model/navigation';
import { addArchitecture, Masonry } from './venue-architecture';
import { campTents, stops } from './model/venues';
import { cupPose, wind } from './venue-motion';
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
      clip: noop,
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
    const beams = room.children.flatMap((mesh) =>
      mesh instanceof Mesh && mesh.material.blending === AdditiveBlending
        ? [mesh.material.color.getHexString(LinearSRGBColorSpace)]
        : [],
    );
    expect(beams.sort()).toEqual(zone === 'dunes' ? ['58ffe2', 'ffc063'] : []);
    if (zone === 'dunes') {
      const ray = new Raycaster(new Vector3(0, 1, -5.41), new Vector3(0, -1, 0));
      const hit = ray.intersectObjects(room.children, false)[0];
      // Foot rings are just above the ground texture. Raised scenery used
      // to obscure both the ring and the projected path on the carpet.
      expect(hit.point.y).toBeLessThan(0.028);
      expect(hit.point.y).toBeGreaterThan(0);
      for (const beam of room.children) {
        if (!(beam instanceof Mesh) || beam.material.blending !== AdditiveBlending) continue;
        const color = beam.geometry.getAttribute('color');
        expect(color.itemSize).toBe(4);
        expect(color.getW(0)).toBeCloseTo(1);
        expect(color.getW(color.count - 1)).toBeCloseTo(0);
      }
    }
    for (const stop of stops[zone]) {
      expect(plan).toContain('Look at ' + stop.name);
      const ray = new Raycaster(new Vector3(stop.x, 12, stop.z), new Vector3(0, -1, 0));
      expect(scene.hit(ray)?.id).toBe(stop.id);
      // The camp's fire and both of its tents are one place to visit.
      for (const { x, z } of stop.id === 'camp' ? campTents : [])
        expect(
          scene.hit(new Raycaster(new Vector3(x + 0.3, 12, z), new Vector3(0, -1, 0)))?.id,
        ).toBe('camp');
    }
    const poses = room.children.flatMap((mesh) => {
      if (!(mesh instanceof Mesh)) return [];
      const position = mesh.geometry.getAttribute('position');
      return position instanceof BufferAttribute && position.usage === DynamicDrawUsage
        ? [position]
        : [];
    });
    expect(poses).toHaveLength(5);
    const version = () => poses.map((p) => p.version);
    const held = version();
    const freeze = poses.map((p) => p.array.slice());
    scene.update(188, true, false);
    expect(version()).toEqual(held);
    scene.update(188.4, false, false);
    const playing = version();
    scene.update(188.405, false, false);
    expect(version()).toEqual(playing);
    let movingBytes = 0;
    for (const [i, p] of poses.entries()) {
      expect(p.updateRanges).toHaveLength(1);
      const { start, count } = p.updateRanges[0];
      movingBytes += count * 4;
      expect(p.array.some((v, j) => v !== freeze[i][j])).toBe(true);
      expect(
        p.array.every(
          (v, j) => Number.isFinite(v) && ((j >= start && j < start + count) || v === freeze[i][j]),
        ),
      ).toBe(true);
    }
    // A landmark action changes the fixtures even with movement disabled.
    scene.update(189, true, true);
    expect(poses[0].array.some((v, j) => v !== freeze[0][j])).toBe(true);
    scene.update(190, true, false);
    for (const [i, p] of poses.entries())
      expect(p.array.every((v, j) => v === freeze[i][j])).toBe(true);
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
    // Include the CPU copy of the moving rest positions. The house's limit rose from 456 KiB for
    // its fire seats, chairs and flames, when round pictures replaced the guests' modelled bodies.
    expect(bytes + movingBytes).toBeLessThan((zone === 'dunes' ? 867 : 560) * 1024);
    const finalVersion = version();
    scene.dispose();
    scene.update(192, false, true);
    expect(version()).toEqual(finalVersion);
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

it('keeps alternating cup flips inside the table and rests each rim between throws', () => {
  const cups = [-1, 1].flatMap((side) => [0, 1, 2].map((i) => ({ side, pose: cupPose(side, i) })));
  const matrix = new Matrix4();
  let peak = 0;
  for (let frame = 0; frame <= 320; frame++) {
    let airborne = 0;
    for (const { side, pose } of cups) {
      pose(matrix.identity(), frame / 30, false);
      const [, lift, depth] = matrix.elements.slice(12, 15);
      if (lift > 0.0001) airborne++;
      peak = Math.max(peak, lift);
      expect(Math.abs(depth + side * 0.71)).toBeLessThanOrEqual(0.71);
    }
    expect(airborne).toBeLessThanOrEqual(1);
  }
  expect(peak).toBeGreaterThan(0.85);
});

it('keeps the pennant edge above visitors even during a rally', () => {
  const matrix = new Matrix4();
  const pose = wind(1, 8, false);
  for (const active of [false, true])
    for (let i = 0; i < 150; i++) {
      pose(matrix.identity(), i / 30, active);
      const tip = new Vector3(0, -0.9, 0).applyMatrix4(matrix);
      expect(tip.y + 2.81).toBeGreaterThan(1.9);
      expect(tip.z).toBeGreaterThan(0);
    }
});
