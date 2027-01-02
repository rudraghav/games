import * as T from 'three';
import { fillLensTriangle, lensDistances } from './OpticalField';
import type { WindowLayout } from './WindowFit';

// One atlas shared by the stock comparison, every paint edit and any
// other instance of this model. Red is distance from the rubber seal in
// millimetres. Green is the depth below the local top edge of the pane.
export const tileWidth = 512,
  tileHeight = 224;
const pixels = tileWidth * tileHeight;
const cache = new WeakMap<WindowLayout, T.DataTexture>();
export function windowMask(layout: WindowLayout) {
  const previous = cache.get(layout);
  if (previous) return previous;
  const data = new Uint8Array(4 * pixels * 2);
  const field = new Float32Array(pixels * 4);
  const row = tileWidth;
  const px = (v: number) => 1.5 + (v + 0.5) * (tileWidth - 3);
  const py = (v: number) => 1.5 + (v + 0.5) * (tileHeight - 3);
  // Fill the original projected triangles. Scanning the silhouette as a
  // union keeps the dot border off shared edges and mirrored centre seams.
  for (const m of layout.meshes) {
    const uv = m.geometry.attributes.windowUV,
      index = m.geometry.index;
    const get = (i: number) => (index ? index.getX(i) : i);
    for (let i = 0; i < (index?.count ?? uv.count); i += 3) {
      const a = get(i),
        b = get(i + 1),
        c = get(i + 2);
      const zone = uv.getZ(a) - 1;
      if (zone < 0) continue;
      const ax = px(uv.getX(a)),
        bx = px(uv.getX(b)),
        cx = px(uv.getX(c));
      const ay = py(uv.getY(a)),
        by = py(uv.getY(b)),
        cy = py(uv.getY(c));
      const base = zone * pixels;
      fillLensTriangle(field, base, row, ax, ay, bx, by, cx, cy);
    }
  }
  // Two distance passes, with unequal physical spacing for each axis.
  layout.bounds.forEach((b, zone) => {
    if (!b.z) return;
    const start = zone * pixels;
    const dx = 1000 / ((tileWidth - 3) * b.z),
      dy = 1000 / ((tileHeight - 3) * b.w);
    lensDistances(field, data, start, row, tileHeight, dx, dy);
  });
  const texture = new T.DataTexture(data, tileWidth, tileHeight * 4, T.RGFormat);
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  cache.set(layout, texture);
  return texture;
}
export function releaseWindowMask(layout: WindowLayout) {
  cache.get(layout)?.dispose();
  cache.delete(layout);
}
