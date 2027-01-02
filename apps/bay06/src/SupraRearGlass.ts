import * as T from 'three';

// One sheet was exported across the paint and black plastic primitives.
// Their independent Draco grids disagree by up to 0.147 mm on the seam.
// Share positions within the sheet only, keeping the original 36 faces.
export function rearSheet(
  body: T.BufferGeometry,
  trim: T.BufferGeometry,
  centre: number[],
  sides: number[],
) {
  const points: T.Vector3[] = [],
    indices: number[] = [];
  const read = (g: T.BufferGeometry, ranges: number[]) => {
    for (let r = 0; r < ranges.length; r += 2) {
      for (let i = 3 * ranges[r]; i < 3 * ranges[r + 1]; i++) {
        const point = new T.Vector3().fromBufferAttribute(g.attributes.position, g.index!.getX(i));
        if (
          point.x < 1.21 ||
          point.x > 1.82 ||
          point.y < 0.979 ||
          point.y > 1.192 ||
          Math.abs(point.z) > 0.388
        )
          return false;
        const j = points.findIndex((q) => q.distanceToSquared(point) < 0.00016 ** 2);
        indices.push(j < 0 ? points.push(point) - 1 : j);
      }
    }
    return true;
  };
  if (!read(body, centre) || !read(trim, sides) || points.length !== 38 || indices.length !== 108)
    return;
  const rear = new T.BufferGeometry().setFromPoints(points);
  rear.setIndex(indices);
  // Several edge triangles are nearly collinear. Estimate the shading
  // from the symmetric fit to all 38 samples (maximum residual 6.4 mm)
  // without projecting the vertices away from the surrounding rubber.
  const directions = points.flatMap(({ x, z }) =>
    new T.Vector3(0.261086 + 0.046848 * x - 0.039955 * z * z, 1, (0.469245 - 0.079909 * x) * z)
      .normalize()
      .toArray(),
  );
  rear.setAttribute('normal', new T.Float32BufferAttribute(directions, 3));
  rear.setAttribute('localCar', rear.attributes.position.clone());
  return rear;
}
