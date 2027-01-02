import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  TextureLoader,
  Vector3,
  Vector4,
  type Texture,
} from 'three';
import type { Point, Rect } from './model/layout';
import { paintedColour } from './salon-colour';

/**
 * The floor of a room that has its own plan: paths, planting and water in one draw. The painted
 * canvas is the ground, and the bed of any water. The water itself lies below the floor. For each
 * pixel the shader follows the view down to the water line, so a bank or a deck shows its face,
 * then on to the bed, so fish and stones sit under the surface and move as the camera does.
 */
export interface GroundOptions {
  bounds: Rect;
  canvas: HTMLCanvasElement;
  /** Light and shadow baked for this room, multiplied over the ground (half-range: 0.5 is 1). */
  light?: string;
  water?: {
    /** Metres to the bank, negative in the water. */
    shore: (x: number, z: number) => number;
    /** Metres inside anything standing over the water, negative off it. */
    deck: (x: number, z: number) => number;
    /** Whether that thing is stone rather than timber. */
    stone: (x: number, z: number) => boolean;
    deep: string;
    glow: { x: number; y: number; z: number; r: number };
    lamps: readonly Point[];
    /** Water in the direction of +z faster than this line is a stream. */
    stream: number;
    fish: readonly { coat: string; mark: string }[];
  };
}

/** A canvas for the whole floor, three by two like the room, and smaller on a phone. */
export function groundCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = window.innerWidth < 800 ? 1536 : 2048;
  canvas.height = Math.round((canvas.width * 2) / 3);
  return canvas;
}

const vertexShader = /* glsl */ `
  varying vec3 at;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    at = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const plain = /* glsl */ `
  uniform sampler2D ground;
  uniform sampler2D light;
  uniform vec4 area;
  varying vec3 at;
  vec2 uvOf(vec2 p) { return vec2((p.x - area.x) / area.z, 1.0 - (p.y - area.y) / area.w); }
  vec3 lit(vec2 p) { return texture2D(light, uvOf(p)).rgb * 2.0; }
`;

const water = /* glsl */ `
  uniform sampler2D mask;
  uniform float time;
  uniform float feed;
  uniform float stream;
  uniform vec3 deep;
  uniform vec4 glow;
  uniform vec3 lamps[LAMPS];
  uniform vec4 fish[FISH];
  uniform vec3 coat[FISH];
  uniform vec3 mark[FISH];
  const float DROP = 0.24;

  // Metres to the bank (negative in water) and metres inside the decking (negative off it).
  // The third number is 1 where that is stone.
  vec3 field(vec2 p) { return (texture2D(mask, uvOf(p)).rgb - vec3(0.5, 0.5, 0.0)) * vec3(4.0, 4.0, 1.0); }

  // The slope of the surface. Slow crossing swells, quicker water in the stream, and rings that
  // spread from the pool while the fish feed.
  vec2 ripple(vec2 p) {
    vec2 n = 0.013 * vec2(cos(p.x * 2.3 + p.y * 1.1 + time * 0.9), sin(p.y * 2.9 - p.x * 0.7 + time * 0.8));
    n += 0.008 * vec2(sin(p.x * 6.1 - p.y * 3.7 - time * 1.5), cos(p.y * 7.3 + p.x * 2.9 + time * 1.3));
    float run = smoothstep(stream + 1.6, stream - 0.6, p.y);
    n += run * 0.035 * vec2(sin(p.x * 11.0 + 2.0 * sin(p.y * 1.7)), sin(p.y * 5.0 - time * 4.2 + 2.0 * sin(p.x * 4.0)));
    vec2 d = p - glow.xz;
    float far = max(length(d), 0.05);
    n += feed * 0.06 * (d / far) * sin(far * 8.0 - time * 5.0) * exp(-far * 0.45);
    return n;
  }

  vec3 pondAt(vec2 q, vec2 slope, vec3 view, float pixel) {
    vec3 edge = field(q);
    vec2 n = ripple(q);
    float depth = clamp(0.12 - edge.x * 0.62, 0.1, 1.05);
    vec2 bed = q + slope * depth * 0.72 + n * 2.4;
    vec3 colour = texture2D(ground, uvOf(bed)).rgb * (0.35 + 0.65 * lit(q));
    // The bank carries on below the surface.
    colour *= 1.0 - 0.55 * smoothstep(-0.15, 0.25, field(bed).x);
    // Moving light on shallow stones.
    float net = sin(bed.x * 5.2 + 1.7 * sin(bed.y * 3.1 + time * 0.7)) + sin(bed.y * 5.9 + 1.7 * sin(bed.x * 2.7 - time * 0.6));
    colour += vec3(0.10, 0.17, 0.15) * smoothstep(1.35, 2.0, abs(net)) * exp(-depth * 2.2);
    colour = mix(deep, colour, exp(-depth * vec3(2.5, 1.35, 1.15)));

    // Fish swim a hand below the surface, over their own soft shadow.
    vec2 swim = q + slope * 0.16 + n * 1.6;
    for (int i = 0; i < FISH; i++) {
      vec4 f = fish[i];
      vec2 d = swim - f.xy;
      if (dot(d, d) > 0.7) continue;
      float c = cos(f.z), s = sin(f.z);
      vec2 l = vec2(c * d.x + s * d.y, c * d.y - s * d.x) / 0.46;
      vec2 u = l - vec2(-0.12, 0.3);
      colour *= 1.0 - 0.38 * smoothstep(1.25, 0.2, length(u * vec2(1.0, 3.2)));
      l.y += 0.11 * sin(f.w + l.x * 2.6) * (0.55 - l.x * 0.5);
      float body = length(vec2(l.x * (l.x > 0.0 ? 1.28 : 0.94), l.y * 3.7));
      vec2 t = vec2(l.x + 1.02, abs(l.y));
      float tail = max(abs(t.x) * 2.7 - 0.72, (t.y - 0.05 + t.x * 0.62) * 6.0);
      vec2 w = vec2(l.x - 0.3, abs(l.y) - 0.29);
      float fin = length(vec2(w.x * 1.7 + w.y * 1.6, w.y * 3.6 - w.x * 0.4)) * 2.2;
      float soft = max(pixel * 5.0, 0.04);
      vec3 paint = mix(coat[i], mark[i], smoothstep(0.1, 0.25, sin(l.x * 6.5 + float(i) * 1.9) * 0.6 + sin(l.y * 9.0 + float(i)) * 0.4 - 0.12));
      paint *= 1.12 - 1.35 * l.y * l.y * 3.0;
      colour = mix(colour, coat[i] * 0.72 + 0.08, 0.72 * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, min(tail + 0.75, fin))));
      colour = mix(colour, paint, 0.94 * (1.0 - smoothstep(1.0 - soft, 1.0 + soft * 1.5, body)));
    }

    // Shade under the decking and along its lee side.
    colour *= 1.0 - 0.62 * smoothstep(-0.75, 0.15, field(q + vec2(-0.3, 0.32)).y);

    // What the surface reflects: a dim sky, the moon and the lanterns.
    vec3 up = reflect(view, normalize(vec3(-n.x, 1.0, -n.y)));
    vec3 from = vec3(q.x, -DROP, q.y);
    float sheen = 0.5 + 0.5 * sin(q.x * 0.9 + q.y * 1.6 + 1.4 * sin(q.x * 0.5 + time * 0.12) + time * 0.1);
    colour += vec3(0.030, 0.075, 0.095) * (0.55 + 0.65 * sheen);
    vec3 to = glow.xyz - from;
    float along = dot(to, up);
    float miss = sqrt(max(dot(to, to) - along * along, 0.0)) / glow.w;
    float open = smoothstep(0.15, -0.1, field(q - vec2(0.0, 0.05)).y);
    colour += open * vec3(1.0, 0.90, 0.66) * (0.52 * smoothstep(1.12, 0.7, miss) + 0.26 * exp(-miss * 1.1)) * (1.0 + 0.25 * feed);
    for (int i = 0; i < LAMPS; i++) {
      vec3 at = lamps[i] - from;
      float a = dot(at, up);
      float m = max(dot(at, at) - a * a, 0.0);
      if (m < 2.5) colour += vec3(1.0, 0.72, 0.36) * (0.75 * exp(-m * 26.0) + 0.16 * exp(-m * 3.2));
    }
    // A wet line where the water meets the bank.
    colour += vec3(0.20, 0.30, 0.27) * smoothstep(0.085, 0.02, abs(edge.x + 0.05 + 0.02 * sin(q.x * 7.0 + q.y * 5.0 + time * 0.8)));
    return colour;
  }
`;

const fragment = (wet: boolean) => /* glsl */ `
  ${plain}
  ${wet ? water : ''}
  void main() {
    vec2 p = at.xz;
    vec3 colour = texture2D(ground, uvOf(p)).rgb * lit(p);
    ${
      wet
        ? `
    vec3 here = field(p);
    float high = max(here.x, here.y);
    float pixel = length(fwidth(p));
    float soft = max(pixel, 0.004);
    float land = smoothstep(-soft, soft, high);
    if (land < 1.0) {
      vec3 view = normalize(at - cameraPosition);
      vec2 slope = view.xz / -view.y;
      vec2 q = p + slope * DROP;
      vec3 there = field(q);
      float low = max(there.x, there.y);
      vec3 below;
      if (low > 0.0) {
        // The view meets the side of the bank or the deck before it reaches the water.
        float fall = clamp(high / (high - low), 0.0, 1.0);
        vec3 side = there.y < there.x ? vec3(0.20, 0.27, 0.25) : mix(vec3(0.34, 0.22, 0.16), vec3(0.30, 0.37, 0.36), step(0.5, there.z));
        below = side * (0.35 + 0.65 * lit(p)) * mix(0.42, 1.0, fall);
        below *= 0.86 + 0.14 * step(0.12, fract((p.x + p.y) * 2.3));
      } else below = pondAt(q, slope, view, pixel);
      colour = mix(below, colour, land);
    }`
        : ''
    }
    gl_FragColor = vec4(colour, 1.0);
  }
`;

function maskOf(bounds: Rect, { shore, deck, stone }: NonNullable<GroundOptions['water']>) {
  const cell = 0.125;
  const w = Math.round((bounds.maxX - bounds.minX) / cell);
  const h = Math.round((bounds.maxZ - bounds.minZ) / cell);
  const data = new Uint8Array(w * h * 4);
  const pack = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v / 4 + 0.5)));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = bounds.minX + (i + 0.5) * cell;
      // The first row of a data texture is its lower edge: the south side.
      const z = bounds.maxZ - (j + 0.5) * cell;
      const at = (j * w + i) * 4;
      data[at] = pack(shore(x, z));
      data[at + 1] = pack(deck(x, z));
      data[at + 2] = stone(x, z) ? 255 : 0;
      data[at + 3] = 255;
    }
  const mask = new DataTexture(data, w, h, RGBAFormat);
  mask.magFilter = mask.minFilter = LinearFilter;
  mask.needsUpdate = true;
  return mask;
}

const vector = (hex: string) => {
  const { r, g, b } = paintedColour(hex);
  return new Vector3(r, g, b);
};

export class RoomGround {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly textures: Texture[] = [];
  private disposed = false;

  constructor({ bounds, canvas, light, water: wet }: GroundOptions) {
    const width = bounds.maxX - bounds.minX;
    const depth = bounds.maxZ - bounds.minZ;
    const ground = new CanvasTexture(canvas);
    ground.anisotropy = 4;
    // Even light until the baked one arrives, and for good if it cannot be fetched.
    const even = new DataTexture(new Uint8Array([122, 128, 134, 255]), 1, 1);
    even.needsUpdate = true;
    this.textures.push(ground, even);
    const uniforms: ShaderMaterial['uniforms'] = {
      ground: { value: ground },
      light: { value: even },
      area: { value: new Vector4(bounds.minX, bounds.minZ, width, depth) },
    };
    if (wet) {
      const mask = maskOf(bounds, wet);
      this.textures.push(mask);
      const { x, y, z, r } = wet.glow;
      Object.assign(uniforms, {
        mask: { value: mask },
        time: { value: 0 },
        feed: { value: 0 },
        stream: { value: wet.stream },
        deep: { value: vector(wet.deep) },
        glow: { value: new Vector4(x, y, z, r) },
        lamps: { value: wet.lamps.map((p) => new Vector3(p.x, 0.86, p.z)) },
        fish: { value: wet.fish.map(() => new Vector4()) },
        coat: { value: wet.fish.map((f) => vector(f.coat)) },
        mark: { value: wet.fish.map((f) => vector(f.mark)) },
      });
    }
    this.mesh = new Mesh(
      new PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        uniforms,
        defines: wet ? { LAMPS: wet.lamps.length, FISH: wet.fish.length } : {},
        vertexShader,
        fragmentShader: fragment(!!wet),
        // Over the shared tiles and under the shared contact shadows and door light. A slope
        // offset would lift distant ground above those, and streak them.
        polygonOffset: true,
        polygonOffsetFactor: 0,
        polygonOffsetUnits: -2,
      }),
    );
    this.mesh.position.set((bounds.minX + bounds.maxX) / 2, 0.003, (bounds.minZ + bounds.maxZ) / 2);
    if (light)
      new TextureLoader().load(
        light,
        (texture) => {
          if (this.disposed) return texture.dispose();
          this.textures.push(texture);
          this.mesh.material.uniforms.light.value = texture;
        },
        undefined,
        () => {},
      );
  }

  update(
    seconds: number,
    feed: number,
    fishAt: (index: number) => { x: number; z: number; heading: number },
  ) {
    const { uniforms } = this.mesh.material;
    if (!uniforms.fish) return;
    uniforms.time.value = seconds;
    uniforms.feed.value = feed;
    (uniforms.fish.value as Vector4[]).forEach((fish, i) => {
      const { x, z, heading } = fishAt(i);
      fish.set(x, z, heading, seconds * (4.2 + 0.3 * i + 3 * feed) + i * 2);
    });
  }

  dispose() {
    this.disposed = true;
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    for (const texture of this.textures) texture.dispose();
  }
}
