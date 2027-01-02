import * as T from 'three';

// Sections through the painted R34 shoulders at 509 and 611 mm. Each row
// gives the distance from the origin in mm, first at 38 mm intervals from
// the centreline to 760 mm, then at 10 mm intervals around the corner.
const nose = [
  2299, 2298, 2298, 2297, 2296, 2294, 2293, 2291, 2288, 2284, 2265, 2242, 2225, 2208, 2191, 2174,
  2156, 2135, 2113, 2089, 2063, 2055, 2045, 2033, 2017, 1998, 1979, 1959, 1938, 1917, 1895, 1873,
  1850, 1827, 1803,
];
const tail = [
  2298, 2298, 2297, 2296, 2295, 2294, 2292, 2290, 2288, 2284, 2279, 2274, 2269, 2264, 2259, 2252,
  2243, 2234, 2224, 2211, 2191, 2185, 2176, 2148, 2103, 2054, 1998, 1942, 1885, 1825, 1755, 1705,
];
const frontHardware = [
  'trim_front_lip_53',
  'trim_cube_001_72',
  'trim_cube_001_72.001',
  'trim_grill_3_60',
  'trim_grill_4_61',
  'trim_grill_4_61.001',
  'headlight_front_light_glass_38',
];
const rearHardware = [
  'trim_rear_bumper_46',
  'taillight_rear_light_glassset_001_40',
  'taillight_rear_light_glassset_001_40.001',
];

// Called on the working clone after the untouched body has been measured.
// Lower indicator lenses and auxiliary grilles belong to the old bumper.
// Keep the upper grille, emblem, chassis and primary lights.
export function r34Bumper(body: T.Group, front: boolean) {
  const panel = body.getObjectByName(front ? 'body_front_bumper_52' : 'body_rear_kit_45');
  if (!(panel instanceof T.Mesh)) return;
  for (const name of front ? frontHardware : rearHardware) {
    const piece = body.getObjectByName(name);
    if (!(piece instanceof T.Mesh) || !piece.visible) continue;
    piece.visible = false;
    piece.userData.removedTriangles =
      (piece.geometry.index?.count ?? piece.geometry.attributes.position.count) / 3;
  }
  const top = front ? 0.509 : 0.611;
  const edge = front ? 0.897 : 0.866;
  const profile = front ? nose : tail;
  return {
    top,
    edge,
    back: front ? 1.783 : 1.681,
    cut: front ? 0.501 : 0.599,
    surface(u: number, v: number, bow: number, d: number, low: number): [number, number, number] {
      const t = Math.min(Math.abs(u), 1),
        span = t * edge;
      const last = front ? 0.89 : 0.86;
      const slot =
        span < 0.76
          ? span / 0.038
          : span < last
            ? 20 + (span - 0.76) / 0.01
            : profile.length - 2 + (span - last) / (edge - last);
      const k = Math.min(profile.length - 2, Math.floor(slot));
      const seat = T.MathUtils.lerp(profile[k], profile[k + 1], slot - k) / 1000;
      // A shallow top flange locates on the stock paint. Roll the lower
      // corner towards the wheel opening instead of extending the duct
      // depth across the side panel. The source is 1.41 mm off centre.
      const flare = 1 - T.MathUtils.smoothstep(v, 0.51, 1);
      const wrap = T.MathUtils.smoothstep(t, 0.81, 1);
      const extension = flare * bow * (1 - wrap);
      const x = seat + 0.0015 + extension + d;
      const y = T.MathUtils.lerp(low, top, v);
      const inset = front ? 0.009 : 0.035;
      const z = 0.00141 + u * (edge - inset * wrap * (1 - T.MathUtils.smoothstep(v, 0.13, 0.92)));
      return [front ? -x : x, y, z];
    },
  };
}
