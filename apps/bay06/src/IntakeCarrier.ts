// Mount above the expedition rack or across the sides of an open utility
// body. Coordinates measured from the closed GLBs, in local metres.
//       front, rear, right rail, left rail, rail height
type Rails = readonly [number, number, number, number, number];
const rails: Partial<Record<string, Rails>> = {
  // Top of the removable airbox cradle. Four braces meet the cam
  // covers at y=.569, clear of the exposed exhaust collectors.
  honra300f1: [0.786, 1.33, -0.241, 0.241, 0.908],
  // The 312's roll hoop ends at x=.5245, the rear shoes begin at
  // x=1.09. Keep the saddle above the .7975 m collector crowns.
  ferr312f1: [0.536, 1.08, -0.232, 0.232, 0.84],
  cmu000222: [-0.098, 0.872, -0.415, 0.415, 2.155],
  patrol: [0.202, 1.012, -0.518, 0.518, 1.933],
  defender: [-0.46, 0.44, -0.45, 0.45, 2.186],
  cmu000892: [0.798, 1.346, -0.775, 0.705, 1.125],
  cmu000905: [1.134, 1.443, -0.674, 0.674, 0.927],
  cmu000899: [1.304, 1.85, -0.822, 0.822, 1.058],
  wilmbjeep: [0.809, 1.364, -0.51, 0.522, 1.094],
  // The YJ has no rear deck. Both front stays crest at 1.730 m
  // under the padded sleeves. The clamps return to the metal at ±625 mm.
  wrangleryj: [0.015, 0.65, -0.619, 0.619, 1.745],
};
export function intakeCarrier(id: string, requested: number) {
  const support = rails[id];
  if (!support) return;
  const [front, back, right, left, height] = support;
  const length = Math.min(requested, back - front - 0.05);
  const start = (front + back - length) / 2;
  const top = height + 0.021;
  return {
    front,
    back,
    right,
    left,
    height,
    start,
    length,
    kind:
      id === 'honra300f1' || id === 'ferr312f1'
        ? 'airbox cradle'
        : id === 'defender' || id === 'patrol' || id === 'cmu000222' || id === 'wrangleryj'
          ? 'rack mount'
          : 'rear crossbar',
    sample: (x: number, z: number) =>
      x >= front && x <= back && z >= right && z <= left ? top : 0,
  };
}
