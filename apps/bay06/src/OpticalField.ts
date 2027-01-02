// Work in texel centres. Callers leave an unpainted one-pixel perimeter.
// A union avoids dark lines where two triangles share an edge.
export function fillLensTriangle(
  field: Float32Array,
  base: number,
  row: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
) {
  for (let y = Math.ceil(Math.min(ay, by, cy)); y < Math.max(ay, by, cy); y++) {
    const ab = ay > y !== by > y,
      bc = by > y !== cy > y;
    const cut = ab && bc ? 0 : cx + ((ax - cx) * (y - cy)) / (ay - cy);
    const x0 = ab ? ax + ((bx - ax) * (y - ay)) / (by - ay) : cut;
    const x1 = bc ? bx + ((cx - bx) * (y - by)) / (cy - by) : cut;
    const left = Math.ceil(Math.min(x0, x1)),
      right = Math.floor(Math.max(x0, x1));
    if (left <= right) field.fill(64, base + y * row + left, base + y * row + right + 1);
  }
}

// Distance to the nearest edge in quarter millimetres and depth below
// the local top edge. Each tile can have its own physical aspect ratio.
export function lensDistances(
  field: Float32Array,
  data: Uint8Array,
  start: number,
  row: number,
  tileHeight: number,
  dx: number,
  dy: number,
) {
  const pixels = row * tileHeight,
    diagonal = Math.hypot(dx, dy);
  for (let i = start + row; i < start + pixels - row; i++) {
    if (field[i])
      field[i] = Math.min(
        field[i],
        field[i - 1] + dx,
        field[i - row] + dy,
        field[i - row - 1] + diagonal,
        field[i - row + 1] + diagonal,
      );
  }
  const top = new Int32Array(row);
  for (let y = tileHeight - 2; y > 0; y--)
    for (let x = row - 2; x > 0; x--) {
      const i = start + y * row + x;
      if (!field[i]) continue;
      if (!top[x]) top[x] = y;
      const mm = Math.min(
        field[i],
        field[i + 1] + dx,
        field[i + row] + dy,
        field[i + row - 1] + diagonal,
        field[i + row + 1] + diagonal,
      );
      field[i] = mm;
      data[i * 2] = Math.min(255, Math.round(mm * 4));
      data[i * 2 + 1] = Math.round(((top[x] - y) * 255) / (tileHeight - 3));
    }
}
