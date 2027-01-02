import * as T from 'three';
import { lampFrame, projectorSeat, type ProjectorProfile } from './ProjectorFit';
import type { Car } from './model';
import { reflectorGlass, markerGlass } from './SealedLens';
import { measureLens, type Contour } from './LensSurface';
import { screenPair, lampIslands, visibleSamples } from './LampIslands';
import { lampSources } from './LampSources';
import { bindSections } from './LampSections';
import { matchesCut, splitReviewedParts, type Cut, type Partition } from './FactorySpoiler';
import { lensType } from './OpticsFit';
export { screenPair } from './LampIslands';
type End = 'front' | 'rear';
// The survey identifies candidates. Pin only the index streams selected for
// replacement. An ambiguous or changed buffer retains its original role.
type LensKey = [trim: number, positions: number, faces: number, hash: number];
export const candidates: Record<string, Partial<Record<End, LensKey>>> = {
  acurrlstandard: { front: [23, 20, 16, 417816305], rear: [24, 16, 12, 3714033812] },
  alfgiulietta: { rear: [12, 1449, 2080, 618640731] },
  audrs5: { front: [38, 214, 358, 739953418] },
  bmwb10e39: { rear: [6, 1044, 1924, 2822746704] },
  cadiseries62standard: { front: [54, 314, 572, 695179147] },
  ferrf430standard: { front: [13, 24, 12, 147211649] },
  foranglia: { rear: [22, 964, 1920, 1711276013] },
  forthunderbird: { rear: [33, 168, 328, 954272978] },
  honcivictyper: { front: [11, 1390, 2558, 2372154636] },
  hondintegrasj: { front: [8, 66, 76, 3171743529] },
  hondpreludesecondgeneration: { rear: [33, 405, 201, 261308888] },
  lada2111standard: { front: [13, 24, 16, 1062480577], rear: [11, 18, 16, 313403558] },
  ladapriora2170: { front: [18, 34, 42, 521712224] },
  masegranturismomcstradale: { front: [0, 182, 288, 286943228] },
  maz3: { front: [41, 390, 656, 3528395879], rear: [42, 686, 1200, 78003986] },
  mer300cec124: { front: [1, 52, 52, 893990959] },
  nismicrak11: { front: [32, 202, 220, 2334777793] },
  nissentrab17: { front: [20, 62, 86, 3713598746] },
  nistsurutaxi: { front: [22, 348, 296, 373925352], rear: [14, 288, 304, 1836231584] },
  pors911rwb: { front: [5, 32, 16, 3573228905] },
  toystarletkp61: { front: [0, 80, 116, 4027705666] },
  vol740: { front: [50, 18, 16, 677893141] },
  volkpassatb3: { rear: [20, 32, 26, 3425324219] },
  volv240classic: {},
};
const cache = new WeakMap<T.BufferGeometry, Contour>();
const name = (end: End) => (end === 'front' ? 'headlight_recovered' : 'taillight_recovered');
export function recoveredSurface(body: T.Group, end: End) {
  const part = body.getObjectByName(name(end));
  if (part instanceof T.Mesh && part.visible) return cache.get(part.geometry);
}
function signature([n, points, faces, hash]: LensKey): Cut {
  return ['trim_' + n, points, faces, hash, []];
}
function verified(body: T.Group, key: LensKey) {
  const cut = signature(key),
    mesh = body.getObjectByName(cut[0]);
  if (mesh instanceof T.Mesh && mesh.visible && matchesCut(mesh.geometry, cut)) return mesh;
}
function bind(body: T.Group, id: string, end: End, node: T.Mesh) {
  const contour = screenPair(body, id, end, node);
  if (!contour) return;
  node.name = name(end);
  cache.set(node.geometry, contour);
  return true;
}
// One GLB primitive can hold the front lenses, the rear lenses and the
// cabin glass together. Resolve both ends before mutating the shared mesh.
function bindIslands(body: T.Group, id: string, assigned: Set<string>) {
  const sources = lampSources[id];
  if (!sources) return;
  const splits = new Map<string, Partition>();
  const pairs: { end: End; source: T.Mesh; whole: boolean; surface: Contour }[] = [];
  for (const end of ['front', 'rear'] as const) {
    const key = sources[end];
    if (!key || assigned.has(end)) continue;
    const [node, n, total, topology, x, y, z] = key;
    const source = body.getObjectByName(node);
    if (!(source instanceof T.Mesh) || !matchesCut(source.geometry, [node, n, total, topology, []]))
      continue;
    const options = lampIslands(body, id, source, end).filter(
      ({ surface }) =>
        Math.hypot(surface.x * 1000 - x, surface.y * 1000 - y, surface.z * 1000 - z) < 8,
    );
    const matches =
      options.length < 2
        ? options
        : options.filter(({ surface, faces }) =>
            visibleSamples([source], source, faces, surface, end).every((hits) => hits === 6),
          );
    if (matches.length !== 1) continue;
    const { surface, ranges, faces } = matches[0];
    const whole = faces.length === total;
    pairs.push({ end, source, whole, surface });
    if (whole) continue;
    const job: Partition = splits.get(node) ?? [node, n, total, topology, {}];
    job[4][name(end)] = ranges;
    splits.set(node, job);
  }
  if (splits.size && !splitReviewedParts(body, [...splits.values()])) return;
  for (const { end, source, whole, surface } of pairs) {
    if (whole) source.name = name(end);
    const lens = body.getObjectByName(name(end)) as T.Mesh;
    cache.set(lens.geometry, surface);
  }
}
export function bindRecoveredLamps(body: T.Group, id: string) {
  bindOriginalPairs(body, id);
  bindSections(body, id);
}
function bindOriginalPairs(body: T.Group, id: string) {
  const spec = candidates[id];
  if (!spec && !lampSources[id]) return;
  const assigned = new Set<string>();
  body.traverse((o) => {
    const end = lensType(o.name);
    if (end) assigned.add(end);
  });
  bindIslands(body, id, assigned);
  if (!spec) return;
  for (const end of ['front', 'rear'] as const) {
    const key = spec[end];
    if (!key || assigned.has(end)) continue;
    if (end === 'front' && id === 'pors911rwb' && !bowls.every((key) => verified(body, key)))
      continue;
    const n = verified(body, key);
    if (n) bind(body, id, end, n);
  }
  // The Volvo's lamp blocks came in three materials. Both clear main
  // lenses and two amber markers share a mesh with the reversing lamps.
  if (id === 'volv240classic' && !assigned.has('front') && !assigned.has('rear')) {
    const tail = verified(body, [6, 40, 20, 3636241977]);
    if (
      !tail ||
      !splitReviewedParts(body, [
        [
          'trim_4',
          120,
          60,
          4239892637,
          { trim_104: [14, 30, 44, 60], volvo_reverse: [0, 2, 30, 32] },
        ],
        ['trim_5', 24, 12, 1180880593, { volvo_amber_rear: [0, 4, 6, 10] }],
      ])
    )
      return;
    bind(body, id, 'front', body.getObjectByName('trim_104') as T.Mesh);
    const lenses = [
      tail,
      body.getObjectByName('volvo_reverse') as T.Mesh,
      body.getObjectByName('volvo_amber_rear') as T.Mesh,
    ];
    const surface = measureLens(body, id, 'rear', lenses);
    if (surface && surface.width > 0.385 && surface.height > 0.183) {
      tail.name = name('rear');
      cache.set(tail.geometry, surface);
    }
  }
  // Preserve the long centre reflector and the B3's small corner
  // triangles when taking the actual paired cover from a shared material.
  if (
    id === 'pors911rwb' &&
    !assigned.has('rear') &&
    splitReviewedParts(body, [['trim_3', 40, 20, 137323535, { trim_103: [0, 6, 14, 20] }]])
  ) {
    if (bind(body, id, 'rear', body.getObjectByName('trim_103') as T.Mesh)) {
      body.getObjectByName('trim_3')!.name = 'rwb_reflector';
    }
  }
  if (
    id === 'volkpassatb3' &&
    !assigned.has('front') &&
    splitReviewedParts(body, [['trim_15', 50, 54, 3551145151, { trim_115: [4, 54] }]])
  )
    bind(body, id, 'front', body.getObjectByName('trim_115') as T.Mesh);
}
export function dressRecovered(body: T.Group, c: Car) {
  if (!candidates[c.model] && !lampSources[c.model]) return;
  const lens = body.getObjectByName(name('front'));
  const surface = recoveredSurface(body, 'front');
  if (lens instanceof T.Mesh && surface && c.headlightStyle === 'Stock') {
    const { width: w, height: h, z, y } = surface;
    const seats: Parameters<typeof reflectorGlass>[1] = [];
    const count = w / h > 1.6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const low = surface.point(u, 0, 0)[1],
        high = surface.point(u, 1, 0)[1];
      seats.push([
        z + (u - 0.5) * w,
        y + (low + high) / 2,
        (w / count) * 0.465,
        (high - low) * 0.46,
      ]);
    }
    lens.material = reflectorGlass(c, seats);
    lens.userData.tab = 'Lights';
  }
  if (c.model === 'pors911rwb') {
    const bar = body.getObjectByName('rwb_reflector');
    if (bar instanceof T.Mesh)
      bar.material = new T.MeshPhysicalMaterial({
        color: '#640b11',
        clearcoat: 1,
        metalness: 0.25,
        roughness: 0.18,
        side: T.DoubleSide,
      });
  }
  if (c.model === 'volv240classic') {
    for (const key of ['trim_4', 'trim_5', 'volvo_amber_rear', 'volvo_reverse']) {
      const n = body.getObjectByName(key);
      if (!(n instanceof T.Mesh) || !body.getObjectByName('volvo_reverse')) continue;
      n.material =
        key === 'volvo_reverse'
          ? new T.MeshPhysicalMaterial({ color: '#a2a9b1', clearcoat: 1, roughness: 0.16 })
          : markerGlass(c.lamps);
    }
  }
}
const bowls: LensKey[] = [
  [16, 64, 32, 793272677],
  [17, 32, 16, 747356753],
];
export function removeInnerBowls(body: T.Group, id: string) {
  if (id === 'pors911rwb') {
    for (const key of bowls) {
      const n = verified(body, key);
      if (n) n.visible = false;
    }
  }
}
export function retireRecovered(body: T.Group, id: string, node: T.Mesh) {
  if (node.name === name('front')) removeInnerBowls(body, id);
  if (node.name === name('rear') && id === 'volv240classic') {
    for (const key of ['volvo_reverse', 'volvo_amber_rear']) {
      const n = body.getObjectByName(key);
      if (n) n.visible = false;
    }
  }
  node.visible = false;
}

// Find a tangent frame from the recovered aperture and test progressively
// smaller optics on both sides. A narrow or folded panel keeps the original
// fluted lens. Do this once per source and never fit from generated parts.
const modern = new Set([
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
  // Pairs whose projector centres cleared both sides of the recovered
  // housing. Leave sealed beams on the classics and on the A8 (second
  // glass layer) and Scalo (the swept lens exceeds the mask window).
  'alfgiulietta',
  'astodb9standard',
  'audr8lmsgt3',
  'audrs7',
  'bmw30cslhommager',
  'bmw7series',
  'bmwb10e39',
  'cadcts',
  'checruze',
  'cheequinox',
  'citc1',
  'daciloganstandard',
  'dodchargersrthellcat',
  'dodgcaliberstandard',
  'ferrsp38deborah',
  'fiapuntogt',
  'honh9',
  'honintegratyperdb8',
  'jeecompass',
  'landrangeroverl322',
  'lexusc300',
  'lotemira',
  'mera45amg',
  'merglbamg',
  'nis300zxz32',
  'nisquestsl',
  'nissilvias14',
  'nisskyliner33gt-r',
  'nissylphyev',
  'nisszproto',
  'opelcalibrastandard',
  'opespeedster',
  'por911gt3r',
  'ransportsvr',
  'rolphantom',
  'tatnano',
  'toyhilux',
  'volxc90',
]);
const profiles = new WeakMap<T.BufferGeometry, ProjectorProfile | null>();
function autoProfile(geometry: T.BufferGeometry, surface: Contour) {
  const point = (u: number, v: number) => {
    const [dx, dy, dz] = surface.point(u, v, 0);
    return new T.Vector3(-surface.x - dx, surface.y + dy, surface.z + dz);
  };
  const tangent = point(0.8, 0.5).sub(point(0.2, 0.5));
  const vertical = point(0.5, 0.8).sub(point(0.5, 0.2));
  const axis = tangent.cross(vertical).normalize();
  if (axis.x > -0.32) return;
  const frame = lampFrame(geometry, axis.toArray());
  if (!frame) return;
  const seats: number[][] = [];
  for (const u of surface.width / surface.height > 1.55 ? [0.27, 0.71] : [0.5]) {
    const centre = point(u, 0.5);
    const x = centre.dot(frame.u),
      y = centre.dot(frame.v);
    const limit = Math.min(
      0.069,
      point(u, 0.9).distanceTo(point(u, 0.1)) * 0.54,
      surface.width * 0.215,
    );
    for (let r = limit; r >= 0.026; r -= 0.005) {
      if (!projectorSeat(frame, [x, y, r], 1) || !projectorSeat(frame, [x, y, r], -1)) continue;
      seats.push([x, y, r]);
      break;
    }
  }
  if (!seats.length) return;
  return {
    lens: name('front'),
    axis: axis.toArray(),
    seats,
    vertices: geometry.attributes.position.count,
    indices: geometry.index!.count,
  };
}
export function recoveredProjectors(body: T.Group, id: string) {
  if (!modern.has(id)) return;
  const mesh = body.getObjectByName(name('front'));
  if (!(mesh instanceof T.Mesh) || !mesh.visible) return;
  const geometry = mesh.geometry;
  const surface = cache.get(geometry);
  if (!surface) return;
  if (!profiles.has(geometry)) profiles.set(geometry, autoProfile(geometry, surface) ?? null);
  return profiles.get(geometry) ?? undefined;
}
