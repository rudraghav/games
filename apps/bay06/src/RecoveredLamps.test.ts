import * as T from 'three';
import { it, expect } from 'vitest';
import { decodeRig } from './Rig.test-utils';
import {
  bindRecoveredLamps,
  candidates,
  recoveredSurface,
  recoveredProjectors,
} from './RecoveredLamps';
import { bindRig, preparePanels } from './vehicle';
import { buildOptics, headlights, taillights } from './Optics';
import { lampFrame } from './ProjectorFit';
import { fitProjectors } from './Projector';
import { factory } from './model';
import { tailGlass } from './TailGlass';
const split = ['volv240classic', 'pors911rwb', 'volkpassatb3'];
const projectors = [
  'acurrlstandard',
  'audrs5',
  'ferrf430standard',
  'honcivictyper',
  'lada2111standard',
  'ladapriora2170',
  'masegranturismomcstradale',
  'maz3',
  'nissentrab17',
  'pors911rwb',
];
it.each(Object.keys(candidates))('fits and retires measured lens pairs on %s', (id) => {
  const source = decodeRig(id);
  bindRig(source, id);
  const spec = candidates[id];

  const stock = source.clone();
  buildOptics(stock, factory(id));
  const body = source.clone();
  const car = {
    ...factory(id),
    rearBumper: 'GT' as const,
    frontBumper: 'Circuit' as const,
    headlightStyle: 'Matrix LED' as const,
    tailStyle: 'Edge line' as const,
  };
  preparePanels(body, car);
  buildOptics(body, car);
  for (const end of ['front', 'rear'] as const) {
    if (!spec[end] && !split.includes(id)) continue;
    const name = end === 'front' ? 'headlight_recovered' : 'taillight_recovered';
    const mesh = stock.getObjectByName(name) as T.Mesh;
    expect(mesh?.visible).toBe(true);
    if (end === 'rear') expect(tailGlass(id, mesh, false)).toBeDefined();
    else expect(mesh.material).toHaveProperty('name', 'Fluted sealed beam');
    expect(source.getObjectByName(name)?.visible).toBe(true);
    expect(body.getObjectByName(name)?.visible).toBe(false);
    if (end === 'front') {
      const profile = recoveredProjectors(stock, id);
      const original = mesh.geometry;
      const group = fitProjectors(stock, factory(id));
      expect(!!profile).toBe(projectors.includes(id));
      if (profile) {
        expect(group?.userData.count).toBe(profile.seats.length);
        const frame = lampFrame(original, profile.axis)!;
        const v = new T.Vector3();
        let closest = Infinity;
        for (const part of group!.children) {
          if (!(part instanceof T.Mesh) || part.name !== 'Projector Original') continue;
          const p = part.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i);
            const side = Math.sign(v.z);
            v.z *= side;
            const skin = frame.project(v.dot(frame.u), v.dot(frame.v), side);
            if (!skin) throw Error('Emitter outside cover ' + id);
            skin.z *= side;
            closest = Math.min(closest, skin.sub(v).dot(frame.d));
          }
        }
        expect(closest).toBeGreaterThan(0.001);
        expect(Number.isFinite(closest)).toBe(true);
      }
    }
    const aperture = recoveredSurface(source, end)!;
    if (id === 'volv240classic' && end === 'rear') {
      expect(aperture.width).toBeGreaterThan(0.39);
      expect(aperture.height).toBeGreaterThan(0.18);
      for (const name of ['volvo_amber_rear', 'volvo_reverse'])
        expect(body.getObjectByName(name)?.visible).toBe(false);
      expect(body.getObjectByName('trim_5')?.visible).toBe(true);
    }
    if (id === 'pors911rwb' && end === 'front') {
      for (const name of ['trim_16', 'trim_17'])
        expect(body.getObjectByName(name)?.visible).toBe(false);
      expect(body.getObjectByName('rwb_reflector')?.visible).toBe(true);
    }
    const groups = body.children.filter((o) => o.userData.lamp === end);
    // The Giulietta has separate tailgate and quarter-panel lenses.
    expect(groups).toHaveLength(id === 'alfgiulietta' && end === 'rear' ? 2 : 1);
    for (const group of groups) expect(group.userData.seat).toBe('measured');
  }
});

it.each([...split, 'lada2111standard'])(
  'retains a single measured assembly through all 15 front and rear choices on %s',
  (id) => {
    const source = decodeRig(id);
    bindRig(source, id);
    for (let i = 1; i < headlights.length; i++) {
      const body = source.clone();
      buildOptics(body, {
        ...factory(id),
        headlightStyle: headlights[i],
        tailStyle: taillights[i],
      });
      for (const kind of ['front', 'rear']) {
        const banks = body.children.filter(
          (o) => o.name.startsWith(kind + ' ') && o.userData.seat === 'measured',
        );
        expect(banks).toHaveLength(2);
      }
      for (const key of ['headlight_recovered', 'taillight_recovered']) {
        expect(body.getObjectByName(key)?.visible).toBe(false);
        expect(source.getObjectByName(key)?.visible).toBe(true);
      }
    }
  },
);
it('rejects new topology and respects existing lamp roles before binding generic trim', () => {
  const id = 'lada2111standard';
  const body = decodeRig(id);
  const mesh = body.getObjectByName('trim_13') as T.Mesh;
  const index = mesh.geometry.index!;
  index.setX(0, index.getX(1));
  const original = new T.Group();
  original.name = 'taillight_original';
  body.add(original);
  bindRecoveredLamps(body, id);
  expect(mesh.name).toBe('trim_13');
  expect(body.getObjectByName('trim_11')).toBeDefined();
  expect(recoveredSurface(body, 'rear')).toBeUndefined();
});
