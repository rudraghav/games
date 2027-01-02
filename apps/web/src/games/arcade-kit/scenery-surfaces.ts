import { DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';

// Each tile is a full face, not a world-space pattern. The same brass clasp,
// window or awning can rotate with its stall and still catch its own edge.
// A four-texel bleed around each tile protects the smaller mip levels.
export const surfaces = {
  plain: 0,
  timber: 1,
  limestone: 2,
  steel: 3,
  brocade: 4,
  water: 5,
  lacquer: 6,
  brass: 7,
  grille: 8,
  marble: 9,
  canvas: 10,
  glass: 11,
  tile: 12,
  shingle: 13,
  wicker: 14,
  scale: 15,
} as const;
export type Surface = keyof typeof surfaces;
export const neutral = 204;
const size = 256;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const fract = (n: number) => n - Math.floor(n);
const ridge = (n: number) => clamp(1 - Math.abs(n));
const seam = (n: number) => Math.abs(fract(n + 0.5) - 0.5);

// Linear albedo. Dark joints sit next to a narrow bright bevel and the
// reflected skylight on the glass is deliberately cooler than its frame.
function texel(tile: number, u: number, v: number) {
  const edge = Math.min(u, v, 1 - u, 1 - v);
  switch (tile) {
    case surfaces.timber: {
      const course = Math.floor(v * 5);
      const knot = Math.hypot((u - 0.33 - 0.22 * Math.sin(course * 5)) * 2, v * 5 - course - 0.57);
      const grain = v * 86 + 2 * Math.sin(8 * u + course) + 4 * ridge(knot);
      if (seam(5 * v) < 0.05 || seam(0.8 * u + course * 0.47 + 0.37) < 0.01) return 100;
      return (
        189 +
        21 * Math.sin(grain) +
        14 * Math.sin(grain * 2.6) +
        13 * Math.cos(course * 7) -
        80 * ridge(knot * 5)
      );
    }
    case surfaces.limestone: {
      const row = Math.floor(v * 4),
        x = u * 3 + 0.5 * (row % 2);
      if (seam(x) < 0.032 || seam(v * 4) < 0.047) return 128;
      const variation = Math.sin(7.7 * Math.floor(x) + 17 * row);
      return (
        192 +
        21 * variation +
        36 * ridge((fract(v * 4) - 0.91) * 14) +
        8 * Math.sin((u + v) * 31 + variation)
      );
    }
    case surfaces.steel: {
      const bolt = Math.hypot(Math.abs(u - 0.5) - 0.405, Math.abs(v - 0.5) - 0.38);
      if (bolt < 0.035) return bolt < 0.018 ? 245 : 98;
      const fold = Math.min(edge, Math.abs(u - 0.5));
      return 177 + 43 * v - 86 * ridge(fold * 44) + 39 * ridge((fold - 0.04) * 48);
    }
    case surfaces.brocade: {
      if (edge < 0.082) return edge < 0.026 || edge > 0.059 ? 251 : 93;
      const x = seam(5 * u),
        y = seam(3 * v);
      const petal = Math.hypot(x - 0.18, y - 0.18);
      return 147 + 89 * ridge((petal - 0.17) * 12) + 35 * ridge((x + y - 0.5) * 11);
    }
    case surfaces.water: {
      const x = u * 5 + 0.23 * Math.sin(13 * v + u * 4),
        y = v * 5 + 0.24 * Math.cos(x * 3 + v * 7);
      const caustic = ridge((Math.sin(x * 4) + Math.cos(y * 4)) * 2.5);
      return 158 + 24 * Math.sin(x + y * 2) + 82 * caustic - 91 * ridge(edge * 12);
    }
    case surfaces.lacquer:
      return 153 + 60 * v + 47 * ridge((u - 0.44 * v - 0.23) * 4) + 44 * ridge((edge - 0.03) * 32);
    case surfaces.brass:
      return (
        176 +
        32 * Math.sin(11 * v - 2 * u) +
        63 * ridge((u + 0.37 * v - 0.72) * 6) +
        42 * ridge(edge * 32)
      );
    case surfaces.grille: {
      const x = seam(10 * u + 0.5 * Math.floor(8 * v)),
        y = seam(v * 8 + 0.5);
      const r = Math.hypot(x, y);
      return edge < 0.06 ? 216 : r < 0.31 ? 78 : 188 + 51 * ridge((r - 0.37) * 10);
    }
    case surfaces.marble: {
      const vein =
        u * 2 - v + 0.13 * Math.sin(v * 11 + Math.cos(u * 10)) + 0.045 * Math.cos(u * 28);
      return (
        214 -
        79 * ridge(seam(vein) * 25) -
        34 * ridge(seam(vein * 1.2 + 0.06) * 18) +
        11 * Math.sin(vein * 9)
      );
    }
    case surfaces.canvas:
      return edge < 0.04
        ? 136
        : 198 + 29 * Math.sin(u * 7) + 19 * Math.cos(u * 15 + v * 1.3) + 11 * Math.sin(v * 96);
    case surfaces.glass: {
      const light = u - v * 0.44;
      return (
        108 +
        83 * v +
        109 * ridge((light - 0.12) * 7) +
        77 * ridge((light - 0.34) * 21) +
        47 * ridge(edge * 38)
      );
    }
    case surfaces.tile: {
      const x = seam(u * 6),
        y = seam(v * 4);
      return x < 0.061 || y < 0.05
        ? 113
        : 204 +
            26 * Math.cos(Math.floor(u * 6) + Math.floor(v * 4) * 5) +
            24 * ridge((y - 0.1) * 11);
    }
    case surfaces.shingle: {
      const x = seam(5 * u + 0.5 * Math.floor(v * 4)),
        y = fract(v * 4) - 0.67 * x * x;
      return y < 0.04 || x < 0.045 ? 126 : 219 - y * 51 + 39 * ridge((y - 0.09) * 9);
    }
    case surfaces.wicker: {
      const a = (u + v) * 6,
        b = (v - u) * 6;
      const fibre = (Math.floor(a) + Math.floor(b)) % 2 ? a : b;
      return 132 + 106 * ridge((fract(fibre) - 0.5) * 1.9);
    }
    case surfaces.scale: {
      const arc = Math.hypot(seam(u * 4 + 0.5 * Math.floor(v * 3)), fract(v * 3) - 0.56);
      return 146 + 99 * ridge(seam(arc * 4) * 3.6);
    }
    default:
      return neutral;
  }
}

let pixels: Uint8Array<ArrayBuffer> | undefined;
export function surfaceAtlas() {
  if (!pixels) {
    pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const tile = (x >> 6) + 4 * (y >> 6);
        const u = clamp(((x % 64) - 3.5) / 56),
          v = clamp(((y % 64) - 3.5) / 56);
        const value = Math.min(255, Math.round(texel(tile, u, v)));
        const base = (y * size + x) * 4;
        pixels[base] = tile === surfaces.water || tile === surfaces.glass ? value * 0.87 : value;
        pixels[base + 1] = value;
        pixels[base + 2] =
          tile === surfaces.timber || tile === surfaces.brass ? value * 0.87 : value;
        pixels[base + 3] = 255;
      }
  }
  const atlas = new DataTexture(pixels, size, size);
  atlas.name = 'District surfaces';
  atlas.generateMipmaps = true;
  atlas.magFilter = LinearFilter;
  atlas.minFilter = LinearMipmapLinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}
