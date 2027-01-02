import * as T from 'three';
import { matchesCut, type Cut } from './FactorySpoiler';

// The E34 was exported with both sides of the panels modelled. From
// outside the car the inner trim otherwise occupies exactly the same
// pixels as the paint. Keep both windings, including the inner wheel
// faces. Check the original indices before any subdivision or cut.
const shell: Cut[] = [
  ['body_23', 18141, 15821, 2265206535, []],
  ['trim_24', 10956, 8408, 3052901008, []],
  ['trim_56', 3944, 3512, 1069675752, []],
];

// Run after fitting the kit. An identically coloured bumper borrows the
// shell paint, but its single sheet still needs to render on both sides.
export function faceE34Panels(source: T.Group, build: T.Group) {
  for (const cut of shell) {
    const original = source.getObjectByName(cut[0]);
    if (!(original instanceof T.Mesh) || !matchesCut(original.geometry, cut)) return false;
  }
  const copies = new Map<T.Material, T.Material>();
  build.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return;
    const m = mesh.material;
    if (!(m instanceof T.Material) || m.side !== T.DoubleSide || m.transparent) return;
    if (!/^(body|trim|interior|chrome|rim|tire|headlight|taillight)_/.test(mesh.name)) return;
    if (!source.getObjectByName(mesh.name)) return;
    let copy = copies.get(m);
    if (!copy) {
      copy = m.clone();
      copy.userData.shared = false;
      // Material.clone does not carry the clear coat and vinyl hooks.
      copy.onBeforeCompile = m.onBeforeCompile;
      copy.customProgramCacheKey = m.customProgramCacheKey;
      copy.side = T.FrontSide;
      copies.set(m, copy);
    }
    mesh.material = copy;
  });
  return true;
}
