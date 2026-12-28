import { describe, expect, it, vi } from 'vitest';
import { GuestFigures } from './guest-figures';
import { EMOTE_MS } from './model/emotes';
import type { SpecPerson } from './model/scene-spec';

const guest: SpecPerson = {
  id: 'mira',
  name: 'Mira',
  avatar: 1,
  frame: null,
  self: false,
  lean: 0,
  bob: 0,
  x: 0,
  z: 0,
  speaking: false,
  seated: false,
  clustered: false,
  held: null,
};
type Pose = Parameters<GuestFigures['add']>[1];
const idle: Pose = {
  x: 0,
  y: 0,
  z: 0,
  scale: 1,
  lean: 0,
  yaw: 0,
  tilt: 0.36,
  now: 100,
  seated: false,
  still: false,
  detail: true,
  elapsed: 0,
  beat: 0,
};

function draw(figures: GuestFigures, pose: Partial<Pose> = {}, who: Partial<SpecPerson> = {}) {
  // Keep the root at the origin to compare gait independently of translation.
  const person = { ...guest, ...who };
  figures.begin();
  figures.add(person, { ...idle, ...pose });
  figures.finish(new Set([person.id]));
  const { mesh, face, hand } = figures;
  return {
    matrices: mesh.instanceMatrix.array.slice(0, mesh.count * 16),
    face: face.clone(),
    hand: hand.clone(),
    count: mesh.count,
  };
}

describe('Lounge guest models', () => {
  it('fits all 64 slots in one batch and shrinks both uploads when the crowd leaves', () => {
    const figures = new GuestFigures(64);
    const { mesh } = figures;
    const ids = new Set<string>();
    for (let i = 0; i < 64; i++) {
      const id = 'test-' + i;
      ids.add(id);
      const before = mesh.count;
      figures.add(
        { ...guest, id, avatar: i % 4, speaking: true },
        { ...idle, step: 'sway', beat: i * 0.1 },
      );
      expect(mesh.count - before).toBeGreaterThan(0);
      expect(mesh.count - before).toBeLessThanOrEqual(64);
    }
    figures.finish(ids);
    expect(mesh.count).toBeLessThanOrEqual(mesh.instanceMatrix.count);
    const checkUploads = () => {
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
        expect(attr.array.every(Number.isFinite)).toBe(true);
        expect(attr.updateRanges).toEqual([{ start: 0, count: mesh.count * attr.itemSize }]);
      }
    };
    checkUploads();
    const normal = draw(figures);
    checkUploads();
    expect(draw(figures, { detail: false }).count).toBeLessThan(normal.count);
    checkUploads();
    figures.begin();
    figures.finish(new Set());
    expect(mesh.count).toBe(0);
    figures.dispose();
  });

  it('refreshes appearance when the displayed profile changes in place', () => {
    const figures = new GuestFigures(1);
    const colours = (who: Partial<SpecPerson>) => {
      draw(figures, {}, who);
      return figures.mesh.instanceColor!.array.slice(0, figures.mesh.count * 3);
    };
    const original = colours({});
    expect(colours({})).toEqual(original);
    expect(colours({ name: 'Nisha' })).not.toEqual(original);
    expect(colours({})).toEqual(original);
    expect(colours({ avatar: 2 })).not.toEqual(original);
    figures.dispose();
  });

  it('releases the instances, geometry and material together', () => {
    const figures = new GuestFigures(1);
    const { mesh } = figures;
    const disposals = [
      vi.spyOn(mesh, 'dispose'),
      vi.spyOn(mesh.material, 'dispose'),
      vi.spyOn(mesh.geometry, 'dispose'),
    ];
    figures.dispose();
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce();
  });

  it('lowers the seated guest onto a cushion and keeps the drink attached during a toast', () => {
    const figures = new GuestFigures(1);
    const standing = draw(figures);
    const seat = { seated: true, y: 0.165 };
    const drinking = { seated: true, held: 'chai' as const };
    const seated = draw(figures, seat, drinking);
    expect(seated.face.y).toBeLessThan(standing.face.y - 0.1);
    const cheers = draw(figures, { ...seat, gesture: 'toast', elapsed: EMOTE_MS / 2 }, drinking);
    expect(cheers.hand.y).toBeGreaterThan(seated.hand.y + 0.2);
    expect(cheers.face).toEqual(seated.face);
    figures.dispose();
  });

  it('animates gestures and dance steps but suppresses both under reduced motion', () => {
    const figures = new GuestFigures(1);
    const rest = draw(figures);
    for (const step of ['spin', 'sway', 'bounce'] as const) {
      expect(draw(figures, { step, beat: 0.5 }).matrices).not.toEqual(rest.matrices);
      expect(draw(figures, { step, beat: 0.5, still: true })).toEqual(rest);
    }
    const wave = { gesture: 'wave' as const, elapsed: EMOTE_MS / 2 };
    expect(draw(figures, wave).matrices).not.toEqual(rest.matrices);
    expect(draw(figures, { ...wave, still: true })).toEqual(rest);
    expect(draw(figures, { ...wave, elapsed: EMOTE_MS + 1 })).toEqual(rest);
    figures.dispose();
  });

  it('walks only with motion and resets after teleports, long gaps or departures', () => {
    const figures = new GuestFigures(1);
    const rest = draw(figures);
    expect(draw(figures, { now: 133 })).toEqual(rest);
    expect(draw(figures, { now: 166 }, { x: 0.09 }).matrices).not.toEqual(rest.matrices);
    expect(draw(figures, { now: 199 }, { x: 8 })).toEqual(rest);
    draw(figures, { now: 232 }, { x: 8.09 });
    expect(draw(figures, { now: 900 }, { x: 8.18 })).toEqual(rest);
    draw(figures, { now: 933 }, { x: 8.27 });
    figures.begin();
    figures.finish(new Set());
    expect(draw(figures, { now: 966 }, { x: 8.36 })).toEqual(rest);
    expect(draw(figures, { now: 999, still: true }, { x: 8.45 })).toEqual(rest);
    figures.dispose();
  });
});
