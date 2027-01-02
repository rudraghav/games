import { BufferAttribute, Mesh, type BufferGeometry, type Group } from 'three';
import { patchSignature } from './ArchParts';

// The S-10 has open edges within each painted pressing. The two banks
// have different decimation along the same bend. Join corresponding edge
// vertices along each tear, using the original outward shading normals.
// These indices never cross the shut line between bonnet and wing.
// prettier-ignore
const stitches = [
  // Bonnet centre crease
  49533, 49535, 49534, 49536, 49535, 49533, 49533, 49536, 49532,
  49537, 49536, 49532, 49531, 49537, 49532, 49531, 49537, 49538,
  49531, 49538, 49530, 49530, 49538, 49529, 49529, 49538, 49539,
  49528, 49539, 49529, 49528, 49539, 49540, 49527, 49540, 49528,
  49527, 49540, 49541, 49542, 49541, 49543, 49543, 49541, 49556,
  49543, 49556, 49544, 49544, 49556, 49555, 49545, 49555, 49544,
  49545, 49555, 49554, 49546, 49554, 49545, 49546, 49554, 49547,
  49548, 49552, 49547, 49548, 49552, 49549, 49551, 49552, 49549,
  49549, 49551, 49550,
  // Left wing tip
  46069, 46070, 46068, 46068, 46070, 46071, 46068, 46071, 46072,
  46068, 46072, 46067, 46067, 46072, 46073, 46066, 46073, 46067,
  46066, 46073, 46065,
  // Left shoulder and scuttle
  46062, 46063, 46064, 46061, 46064, 46062, 46061, 46064, 46060,
  46060, 46064, 46065, 46060, 46065, 46059, 46059, 46065, 46075,
  46059, 46075, 46058, 46058, 46075, 46077, 46057, 46077, 46058,
  46057, 46077, 46093, 46056, 46093, 46057, 46056, 46093, 46042,
  46055, 46042, 46056, 46055, 46042, 46043, 46054, 46043, 46055,
  46044, 46043, 46054, 46053, 46044, 46054, 46047, 46046, 46053,
  46052, 46047, 46053, 46052, 46047, 46048, 46052, 46048, 46051,
  46051, 46048, 46049, 46050, 46049, 46051,
  // Right wing tip
  44349, 44352, 44350, 44349, 44352, 44348, 44348, 44352, 44353,
  44348, 44353, 44347, 44346, 44353, 44347,
  // Right shoulder and scuttle
  44359, 44358, 44357, 44357, 44359, 44356, 44355, 44359, 44356,
  44361, 44346, 44360, 44345, 44346, 44361, 44361, 44345, 44362,
  44362, 44345, 44363, 44344, 44345, 44363, 44363, 44344, 44364,
  44364, 44344, 44391, 44364, 44391, 44392, 44364, 44392, 44365,
  44365, 44392, 44378, 44365, 44378, 44377, 44365, 44377, 44366,
  44376, 44377, 44366, 44366, 44376, 44367, 44367, 44376, 44375,
  44367, 44375, 44374, 44367, 44374, 44368, 44373, 44374, 44368,
  44368, 44373, 44369, 44369, 44373, 44370, 44372, 44373, 44370,
  44371, 44372, 44370,
];

export function fitS10Panels(body: Group, id: string): boolean {
  if (id !== 'ches-10') return false;
  const shell = body.getObjectByName('body_1');
  if (!(shell instanceof Mesh)) return false;
  const source: BufferGeometry = shell.geometry;
  if (
    source.attributes.position?.count !== 49564 ||
    source.index?.count !== 96335 * 3 ||
    source.groups.length ||
    patchSignature(shell, shell) !== 3193865686
  )
    return false;

  // Attach the faces to the original painted sheet before the loader
  // captures localCar coordinates. Bonnet edits cut this same sheet.
  const geometry = source.clone();
  const index = new Uint16Array(source.index.count + stitches.length);
  index.set(source.index.array);
  index.set(stitches, source.index.count);
  geometry.setIndex(new BufferAttribute(index, 1));
  shell.geometry = geometry;
  return true;
}
