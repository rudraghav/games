// The renderer and the passes that finish each frame.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { adaptiveScale } from '../arcade-kit/frame-budget';
import { freeRenderer } from '../arcade-kit/free-scene';

const vertexShader = `varying vec2 v;
void main() {
  v = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// One bad pixel would spread over the whole screen in the glow, so bad values stop here.
const cleanShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse;
varying vec2 v;
float safe(float x) { return (x >= 0.0 && x < 1e4) ? min(x, 40.0) : 0.0; }
void main() {
  vec3 c = texture2D(tDiffuse, v).rgb;
  gl_FragColor = vec4(safe(c.r), safe(c.g), safe(c.b), 1.0);
}`,
};

// Darker corners, a little contrast and grain. Colour drains and the edges redden near death.
const gradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    hurt: { value: 0 },
    low: { value: 0 },
    time: { value: 0 },
  },
  vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse;
uniform float hurt, low, time;
varying vec2 v;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
void main() {
  vec3 c = texture2D(tDiffuse, v).rgb;
  float away = length((v - 0.5) * vec2(1.1, 1.0));
  c *= 1.0 - smoothstep(0.38, 0.82, away) * 0.55;
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
  float grey = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, vec3(grey), low * 0.55);
  float edge = smoothstep(0.22, 0.72, away);
  c = mix(c, vec3(0.3, 0.012, 0.008), edge * clamp(hurt * 0.75 + low * 0.5, 0.0, 0.85));
  c += (grain(v * 937.0 + fract(time)) - 0.5) * 0.025;
  gl_FragColor = vec4(c, 1.0);
}`,
};

export type Mood = {
  /** 1 just after a blow, fading to 0. */
  hurt: number;
  /** How close to death, 0 to 1. */
  low: number;
  time: number;
};

export function createPicture(
  canvas: HTMLCanvasElement,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  small: boolean,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const composer = new EffectComposer(
    renderer,
    new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: small ? 0 : 4 }),
  );
  const glow = new UnrealBloomPass(new T.Vector2(8, 8), 0.3, 0.5, 1);
  const grade = new ShaderPass(gradeShader);
  const passes = [
    new RenderPass(scene, camera),
    new ShaderPass(cleanShader),
    glow,
    new OutputPass(),
    grade,
  ];
  for (const pass of passes) composer.addPass(pass);
  const sharpness = adaptiveScale([1, 0.87, 0.75, 0.65, 0.55]);

  /** Fits the canvas. Returns how many pixels one metre covers at one metre away. */
  function resize() {
    const width = canvas.clientWidth || 1,
      height = canvas.clientHeight || 1;
    const scale = Math.min(devicePixelRatio || 1, small ? 0.9 : 1.25) * sharpness.scale;
    composer.setPixelRatio(scale);
    composer.setSize(width, height);
    renderer.setPixelRatio(scale);
    renderer.setSize(width, height, false);
    glow.setSize((width * scale) / 2, (height * scale) / 2);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    return (height * scale) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }
  return {
    resize,
    /** Counts one frame. True when the sharpness should change: call resize. */
    sample: sharpness.sample,
    draw(dt: number, mood: Mood) {
      Object.assign(grade.uniforms.hurt, { value: mood.hurt });
      Object.assign(grade.uniforms.low, { value: mood.low });
      Object.assign(grade.uniforms.time, { value: mood.time });
      composer.render(dt);
    },
    dispose() {
      for (const pass of passes) pass.dispose();
      composer.dispose();
      freeRenderer(renderer);
    },
  };
}
