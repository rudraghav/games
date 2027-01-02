import * as THREE from 'three';

export const lightRigs = ['Original', 'Showroom', 'Softbox', 'Strip lights'] as const;
export type LightRig = (typeof lightRigs)[number];

// A linear HDR light field for the specular lobe and the diffuse sky.
// The black flags between the banks stay dark so a bend in the metal
// reads as a moving highlight. The room itself remains fully modelled.
function band(x: number, centre: number, half: number, feather: number) {
  return 1 - THREE.MathUtils.smoothstep(Math.abs(x - centre), half - feather, half + feather);
}

export function studioSky(rig: 'Softbox' | 'Strip lights') {
  const width = 1024,
    height = width / 2,
    strips = rig === 'Strip lights';
  const data = new Uint16Array(4 * width * height);
  // Longitude follows Three's equirectUv convention, with the front of
  // the car looking along -X. Match the poles and wrap the meridian.
  const sides = new Float32Array(width),
    head = new Float32Array(width),
    tail = new Float32Array(width),
    left = new Float32Array(width);
  for (let i = 0; i < width; i++) {
    const a = ((i + 0.5) / width - 0.5) * Math.PI * 2;
    const face = Math.abs(a);
    sides[i] = band(face, 1.56, 1.02, 0.1);
    head[i] = band(face, Math.PI, 0.45, 0.075);
    tail[i] = band(face, 0, 0.41, 0.06);
    left[i] = THREE.MathUtils.smoothstep(a, -0.46, 0.46);
  }
  const half = THREE.DataUtils.toHalfFloat;
  let n = 0;
  for (let j = 0; j < height; j++) {
    const y = Math.sin(((j + 0.5) / height - 0.5) * Math.PI);
    // A neutral floor bounce fades to a dark ribbon just below the horizon.
    const base =
      0.026 +
      0.23 * THREE.MathUtils.smoothstep(-y, 0.02, 0.49) +
      0.135 * THREE.MathUtils.smoothstep(y, 0.15, 0.74);
    const top = strips
      ? 4.3 * band(y, 0.895, 0.033, 0.017) + 1.6 * band(y, 1, 0.043, 0.023)
      : 2.2 * THREE.MathUtils.smoothstep(y, 0.755, 0.99);
    const header = (strips ? 9.8 : 3.9) * band(y, 0.42, strips ? 0.04 : 0.14, 0.032);
    const rim = (strips ? 7.4 : 4.5) * band(y, 0.16, strips ? 0.04 : 0.12, 0.022);
    const bank = strips
      ? 6.8 * band(y, 0.065, 0.026, 0.01) +
        3.1 * band(y, 0.17, 0.014, 0.006) +
        4.2 * band(y, 0.58, 0.042, 0.02)
      : 2.45 * band(y, 0.22, 0.24, 0.065) * (1.25 - y * 2) + 2.95 * band(y, 0.625, 0.084, 0.048);
    for (let i = 0; i < width; i++) {
      const key = head[i] * header + tail[i] * rim;
      const side = sides[i] * bank,
        warm = side * left[i],
        cool = side - warm;
      data[n++] = half(base + top + key + warm + cool * 0.69);
      data[n++] = half(base + top + key * 0.93 + warm * 0.93 + cool * 0.84);
      data[n++] = half(base * 1.06 + top + key * 0.85 + warm * 0.84 + cool);
      data[n++] = 0x3c00;
    }
  }
  const sky = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  sky.name = rig;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.colorSpace = THREE.LinearSRGBColorSpace;
  sky.magFilter = THREE.LinearFilter;
  sky.minFilter = THREE.LinearFilter;
  sky.wrapS = THREE.RepeatWrapping;
  sky.needsUpdate = true;
  return sky;
}

// Keep the photographed sources (doors, windows, rafters) in the car's
// reflections. Superimpose two rows of strip lights in linear space before
// pre-filtering so the same lights spread naturally across rough finishes.
export function showroomSky(source: THREE.Texture) {
  if (!(source instanceof THREE.DataTexture) || source.type !== THREE.HalfFloatType)
    throw new Error('Showroom lighting requires a linear half-float panorama');
  const sky = studioSky('Strip lights');
  const { data, width, height } = sky.image;
  const image = source.image;
  if (!data || !image.data || image.width !== width || image.height !== height)
    throw new Error('Showroom lighting requires a 1024 by 512 panorama');
  const { fromHalfFloat: read, toHalfFloat: write } = THREE.DataUtils;
  for (let y = 0; y < height; y++) {
    const offset = ((source.flipY ? height - 1 - y : y) - y) * width * 4;
    for (let i = y * width * 4; i < (y + 1) * width * 4; i += 4) {
      for (let c = i; c < i + 3; c++) {
        const radiance = read(image.data[c + offset]);
        data[c] = write(radiance * 0.62 + read(data[c]) * 0.66);
      }
    }
  }
  sky.name = 'Showroom';
  return sky;
}
