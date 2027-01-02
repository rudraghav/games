import * as T from 'three';
import type { Triple } from './yard-kit';

// Each flame is an upright card. It turns about its base to face the player.
const FLAME_VERTEX = `
varying vec2 cardUv;
varying float flameSeed;

void main() {
  cardUv = uv;
  vec4 world = modelMatrix * vec4(0., 0., 0., 1.);
  vec3 toCamera = normalize(vec3(cameraPosition.x - world.x, 0., cameraPosition.z - world.z));
  vec3 right = vec3(toCamera.z, 0., -toCamera.x);
  vec2 size = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
  world.xyz += right * position.x * size.x + vec3(0., 1., 0.) * position.y * size.y;
  flameSeed = world.x;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FLAME_FRAGMENT = `
uniform float time;
varying vec2 cardUv;
varying float flameSeed;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}

void main() {
  vec2 p = vec2((cardUv.x - .5) * 2., cardUv.y);
  float wobble = noise(vec2(p.x * 2.2 + floor(flameSeed) * 7., p.y * 2.6 - time * 2.1)) * .6
    + noise(vec2(p.x * 5., p.y * 6. - time * 3.6)) * .4;
  float body = 1. - abs(p.x + (wobble - .5) * .75 * p.y) / (.72 * (1. - p.y * .78));
  float flame = smoothstep(0., .75, body * (1.25 - p.y) + (wobble - .55) * 1.5)
    * smoothstep(1., .55, p.y)
    * smoothstep(0., .2, p.y);
  gl_FragColor = vec4(
    mix(vec3(.9, .13, .015), vec3(2.1, 1.05, .3), flame * flame) * flame * 1.25,
    1.
  );
}
`;

const FLAMES: { at: Triple; width: number; height: number }[] = [
  { at: [-1.3, 0.5, -14], width: 5.2, height: 7.2 },
  { at: [-2.6, 1.3, -14.2], width: 3.6, height: 5 },
  { at: [0, 0.2, -13.4], width: 3.4, height: 4.2 },
  { at: [-5, 1.9, -14.6], width: 2.3, height: 3 },
  { at: [2.4, 2, -14.5], width: 2.2, height: 2.9 },
  { at: [3.6, -0.05, -12.4], width: 1.2, height: 1.5 },
  { at: [-4.2, -0.05, -11], width: 1.1, height: 1.3 },
  { at: [12.6, 2.6, 0.5], width: 1.6, height: 2 },
  { at: [-3.4, -0.05, 9.5], width: 1.4, height: 1.7 },
];

const HALOS: { at: Triple; size: number; opacity: number }[] = [
  { at: [-1.2, 3, -14], size: 18, opacity: 0.42 },
  { at: [12.4, 3, 0.5], size: 6, opacity: 0.3 },
  { at: [-3.4, 0.8, 9.5], size: 5, opacity: 0.3 },
];

// Returns the clock that drives every flame, in seconds.
export function addFires(scene: T.Scene, glow: T.Texture) {
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { time: clock },
    vertexShader: FLAME_VERTEX,
    fragmentShader: FLAME_FRAGMENT,
  });
  const card = new T.PlaneGeometry(1, 1);
  card.translate(0, 0.5, 0);
  for (const { at, width, height } of FLAMES) {
    const flame = new T.Mesh(card, material);
    flame.position.set(...at);
    flame.scale.set(width, height, 1);
    flame.userData.live = true;
    flame.frustumCulled = false;
    scene.add(flame);
  }
  for (const { at, size, opacity } of HALOS) {
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: 0xff6a1c,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity,
        fog: false,
      }),
    );
    halo.scale.setScalar(size);
    halo.position.set(...at);
    halo.userData.live = true;
    scene.add(halo);
  }
  return clock;
}
