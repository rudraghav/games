// How a sculpture is coloured: the baked paint on each vertex and the shared flesh and cloth shader.
import * as T from 'three';
import { smoothstep, valueNoise, type Material, type Painter } from './sculpt-field';

type Rgb = [r: number, g: number, b: number];

/** Hex colours. A sculpture only needs the materials it shows. */
export type Palette = { skin: number } & Partial<
  Record<Exclude<Material, 'skin' | 'mouth' | 'socket'>, number>
>;

const TAR = 0x1a120d;
const RAW_FLESH = 0x6e1d15;
const MOUTH: Rgb = [0.035, 0.006, 0.005];

const NOISE_GLSL = `varying float vWet;
varying vec3 vRest;
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;

// Bumps the normal with weave on dry cloth and pores on skin, in rest space so it moves with the body.
const BUMP_GLSL = `#include <normal_fragment_maps>
{
  float cloth = smoothstep(.72, .9, vWet);
  float a = n3(vRest * vec3(34., 15., 34.)), b = n3(vRest * 150.);
  float hh = mix(b * .0003, a * .0055 + b * .0005, cloth) * smoothstep(.12, .5, abs(normal.z));
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
  float dt = dot(px, r1);
  vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2);
  normal = normalize(abs(dt) * normal - gr);
  diffuseColor.rgb *= mix(.86 + .28 * b, .62 + .5 * a + .22 * b, cloth);
}`;

/** The material for every sculpted surface. A model disposes its own; otherwise the caller does. */
export function createFlesh() {
  const flesh = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.02 });
  flesh.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float wetA;\nvarying float vWet;\nvarying vec3 vRest;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWet = wetA;\nvRest = position;',
      );
    shader.fragmentShader =
      NOISE_GLSL +
      shader.fragmentShader
        .replace('#include <normal_fragment_maps>', BUMP_GLSL)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vWet, .12, 1.);',
        );
  };
  return flesh;
}

function rgb(hex: number): Rgb {
  const { r, g, b } = new T.Color(hex);
  return [r, g, b];
}

const scale = (colour: Rgb, by: number): Rgb => [colour[0] * by, colour[1] * by, colour[2] * by];

const mix = (from: Rgb, to: Rgb, t: number): Rgb => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
  from[2] + (to[2] - from[2]) * t,
];

/** Mottles each material; the dead also get raw wounds and runs of tar. */
export function createPainter(palette: Palette, dead: boolean, seed: number): Painter {
  const swatches = new Map<string, Rgb>();
  for (const [material, hex] of Object.entries(palette)) swatches.set(material, rgb(hex));
  swatches.set('socket', scale(rgb(palette.skin), 0.2));
  const tar = rgb(TAR);
  const rawFlesh = rgb(RAW_FLESH);

  return (x, y, z, material) => {
    if (material === 'mouth') return [...MOUTH, 0.4];
    const swatch = swatches.get(material);
    if (!swatch) throw new Error(`The palette has no colour for ${material}`);
    const isSkin = material === 'skin';
    const blotch = valueNoise(x * 9 + seed, y * 9, z * 9);
    const speckle = valueNoise(x * 38, y * 38 + seed, z * 38);
    let colour = scale(swatch, 0.62 + blotch * 0.5 + speckle * 0.22);
    let roughness = isSkin ? 0.66 : 0.95;
    if (dead) {
      if (isSkin) {
        const wound = smoothstep(0.6, 0.74, valueNoise(x * 17 + seed, y * 15, z * 17));
        colour = mix(colour, rawFlesh, wound * 0.85);
        roughness -= wound * 0.2;
      }
      const runs = valueNoise(x * 15 + seed * 2, y * 4.5, z * 15 + seed);
      const soaked = smoothstep(0.56, 0.74, runs * 0.8 + speckle * 0.2);
      colour = mix(colour, tar, soaked * 0.82);
      roughness = roughness + (0.5 - roughness) * soaked;
    } else if (!isSkin) {
      colour = mix(colour, tar, smoothstep(0.55, 0.8, blotch) * 0.45);
    }
    return [...colour, roughness];
  };
}
