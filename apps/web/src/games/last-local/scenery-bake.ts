import { Color, DataTexture, Mesh, MeshBasicMaterial, type Scene } from 'three';
import type { districtLight } from './district-light';
import { tilt } from './world';

const texels = 36;
const elevation = Math.sqrt(1 - tilt * tilt) / tilt;
type Frame = { x: number; y: number; w: number; h: number };
const stage: Frame = { x: -2, y: -8, w: 44, h: 40 };

/**
 * Once per arena, bake the indexed Kit models for browsers without WebGL.
 * Local vertices are already in world space. Sky, sun and ground colours are
 * sampled per vertex, then interpolated over the orthographic projection.
 * Textured floor meshes are separate layers, so a shutter can open without
 * rebuilding a frame. Frame coordinates are edges, with north at the top.
 */
export function bake(
  scene: Scene,
  light: ReturnType<typeof districtLight>,
  tightRect: Frame = stage,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const { x, y, w, h } = tightRect;
  const width = (canvas.width = Math.ceil(w * texels)),
    height = (canvas.height = Math.ceil(h * texels));
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(width, height);
  const depth = new Float32Array(width * height).fill(-Infinity);
  const direction = light.direction;
  const sky = light.sky.clone().multiplyScalar(light.fill / Math.PI);
  const ambient = light.bounce.clone().multiplyScalar(light.fill / Math.PI);
  const sun = light.key.clone().multiplyScalar(light.daylight / Math.PI);
  const rgb = new Color();
  for (const mesh of scene.children) {
    if (!(mesh instanceof Mesh) || !mesh.visible) continue;
    const { position: p, normal: n, color, uv } = mesh.geometry.attributes;
    const ids = mesh.geometry.index?.array;
    const unlit = mesh.material instanceof MeshBasicMaterial;
    if (!p || (!unlit && !n) || !color || !ids) continue;
    const atlas = uv && mesh.material.map instanceof DataTexture ? mesh.material.map.image : null;
    const verts = new Float32Array(p.count * 6);
    for (let i = 0; i < p.count; i++) {
      const base = i * 6;
      const vx = p.getX(i),
        vy = p.getY(i),
        vz = p.getZ(i);
      verts[base] = ((vx - x) * width) / w;
      verts[base + 1] = ((vz - vy * elevation - y) * height) / h;
      // At a fixed projected point, higher vertices are always nearer.
      verts[base + 2] = vy;
      if (unlit) rgb.copy(mesh.material.color);
      else {
        const a = n.getX(i),
          b = n.getY(i),
          c = n.getZ(i);
        const cosine = Math.max(0, direction.x * a + direction.y * b + direction.z * c);
        rgb.copy(ambient).lerp(sky, b * 0.5 + 0.5);
        rgb.r += sun.r * cosine;
        rgb.g += sun.g * cosine;
        rgb.b += sun.b * cosine;
      }
      rgb.r *= color.getX(i);
      rgb.g *= color.getY(i);
      rgb.b *= color.getZ(i);
      rgb.convertLinearToSRGB();
      verts[base + 3] = rgb.r * 255;
      verts[base + 4] = rgb.g * 255;
      verts[base + 5] = rgb.b * 255;
    }
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i] * 6,
        b = ids[i + 1] * 6,
        c = ids[i + 2] * 6;
      const ax = verts[a],
        ay = verts[a + 1],
        bx = verts[b],
        by = verts[b + 1],
        cx = verts[c],
        cy = verts[c + 1];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      // Projecting north to the top reverses the winding.
      if (area >= -0.00001) continue;
      const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      const maxX = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)));
      const maxY = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)));
      const axel = atlas ? uv.getX(ids[i]) * atlas.width : 0;
      const ayel = atlas ? uv.getY(ids[i]) * atlas.height : 0;
      const bxel = atlas ? uv.getX(ids[i + 1]) * atlas.width : 0;
      const byel = atlas ? uv.getY(ids[i + 1]) * atlas.height : 0;
      const cxel = atlas ? uv.getX(ids[i + 2]) * atlas.width : 0;
      const cyel = atlas ? uv.getY(ids[i + 2]) * atlas.height : 0;
      const uX = (cy - ay) / area,
        uY = (ax - cx) / area,
        vX = (ay - by) / area,
        vY = (bx - ax) / area;
      for (let row = minY; row <= maxY; row++) {
        let u = (minX + 0.5 - ax) * uX + (row + 0.5 - ay) * uY;
        let v = (minX + 0.5 - ax) * vX + (row + 0.5 - ay) * vY;
        for (let col = minX; col <= maxX; col++, u += uX, v += vX) {
          const s = 1 - u - v;
          if (u < -0.000001 || v < -0.000001 || s < -0.000001) continue;
          const d = s * verts[a + 2] + u * verts[b + 2] + v * verts[c + 2];
          const index = row * width + col;
          if (d < depth[index]) continue;
          depth[index] = d;
          // The interpolated base is already in sRGB. Approximate linear
          // reflectance with a square root for this one-time software pass.
          const texel = atlas
            ? 4 *
              (Math.floor(s * axel + u * bxel + v * cxel) +
                atlas.width * Math.floor(s * ayel + u * byel + v * cyel))
            : 0;
          for (let j = 3; j < 6; j++) {
            pixels.data[index * 4 + j - 3] =
              (s * verts[a + j] + u * verts[b + j] + v * verts[c + j]) *
              (atlas ? Math.sqrt(atlas.data[texel + j - 3] / 255) : 1);
          }
          pixels.data[index * 4 + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
