import * as T from 'three';

// Keep the mirror out of its own image. The visible layer is unchanged for
// picking, shadows, and the normal draw. Floor decals and helpers stay on it.
export const reflectedLayer = 1;

export function mirrorCamera(
  source: T.PerspectiveCamera,
  mirror: T.PerspectiveCamera,
  plane: number,
) {
  source.updateMatrixWorld();
  const direction = source.getWorldDirection(new T.Vector3());
  mirror.position.setFromMatrixPosition(source.matrixWorld);
  mirror.position.y = 2 * plane - mirror.position.y;
  direction.y *= -1;
  mirror.up.setFromMatrixColumn(source.matrixWorld, 1);
  mirror.up.y *= -1;
  mirror.lookAt(direction.add(mirror.position));
  mirror.updateMatrixWorld();
  mirror.projectionMatrix.copy(source.projectionMatrix);
  mirror.projectionMatrixInverse.copy(source.projectionMatrixInverse);
  mirror.layers.set(reflectedLayer);
}

export function captureSize(width: number, height: number) {
  const scale = Math.min(0.75, 1024 / Math.max(1, width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))] as const;
}

const projection = `
varying vec4 floorClip;
varying vec3 floorSite;
`;

const bounce = `
// Restrict the image to the horizontal part of the studio cyclorama.
if (reflectance > 0.0 && floorClip.w > 0.0 && floorSite.y < .018) {
  vec2 ndc = floorClip.xy / floorClip.w;
  vec2 at = ndc * .5 + .5;
  if (all(lessThan(abs(ndc), vec2(1.)))) {
    // The distance between a point on the body and its virtual image grows
    // with height. Keep the tyre contact sharp even on a satin finish.
    float zMirror = texture2D(floorDepth,at).x;
    vec4 hit = fromMirror * vec4(ndc,zMirror*2.-1.,1.);
    float rise = clamp(hit.y / hit.w - floorSite.y,0.,1.5);
    float spread = zMirror >= .999999 ? .6 : rise;
    float blur = log2(1. + glossSpread * (1.5 + spread * 28.) / max(floorClip.w,1.));
    vec4 image = textureLod(floorImage, at, blur);
    vec3 eye = normalize(cameraPosition - floorSite);
    float glancing = pow(1. - abs(eye.y), 3.);
    float coating = reflectance * (.64 + .36 * glancing) * (1. - smoothstep(0.,.018,floorSite.y));
    // Render targets are linear, with transparent black behind the car.
    // Colours are already weighted by coverage, including partially lit glass.
    outgoingLight = outgoingLight * (1. - coating * image.a) + image.rgb * coating;
  }
}
`;

export class FloorReflection {
  private readonly mirror = new T.PerspectiveCamera();
  private readonly buffer: T.WebGLRenderTarget;
  private readonly size = new T.Vector2();
  private readonly clear = new T.Color();
  private readonly project = new T.Matrix4();
  private readonly inverse = new T.Matrix4();
  private readonly strength = { value: 0 };
  private readonly spread = { value: 0 };

  constructor() {
    this.buffer = new T.WebGLRenderTarget(1, 1, {
      // Bound isolated specular peaks before mip filtering. Clipping after
      // the lookup lets a single hot pixel light an entire square of floor.
      // The direct view of the paint and hardware retains its HDR lighting.
      type: T.UnsignedByteType,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
  }

  coat(material: T.MeshStandardMaterial) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        floorImage: { value: this.buffer.texture },
        floorDepth: { value: this.buffer.depthTexture },
        toMirror: { value: this.project },
        fromMirror: { value: this.inverse },
        reflectance: this.strength,
        glossSpread: this.spread,
      });
      shader.vertexShader =
        projection +
        'uniform mat4 toMirror;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
        vec4 floorPoint = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          floorPoint = instanceMatrix * floorPoint;
        #endif
        floorSite = (modelMatrix * floorPoint).xyz;
        floorClip = toMirror * vec4(floorSite,1.);`,
        );
      shader.fragmentShader =
        projection +
        `
        uniform sampler2D floorImage;
        uniform sampler2D floorDepth;
        uniform mat4 fromMirror;
        uniform float reflectance;
        uniform float glossSpread;
      ` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          bounce + '\n#include <opaque_fragment>',
        );
    };
    return material;
  }

  capture(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    plane: number,
    reflection: number,
    blur: number,
  ) {
    this.strength.value = 0;
    if (reflection <= 0 || camera.position.y <= plane + 0.015) return;
    mirrorCamera(camera, this.mirror, plane);
    this.project.multiplyMatrices(this.mirror.projectionMatrix, this.mirror.matrixWorldInverse);
    this.inverse.copy(this.project).invert();
    renderer.getDrawingBufferSize(this.size);
    this.buffer.setSize(...captureSize(this.size.x, this.size.y));
    this.spread.value = ((blur / 100) ** 2 * this.buffer.height) / 100;
    const previous = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    const sky = scene.background;
    const shadows = renderer.shadowMap.enabled;
    try {
      scene.background = null;
      renderer.shadowMap.enabled = false;
      renderer.setClearColor(0, 0);
      // Each target has its own full viewport/scissor. Restore the canvas
      // target to recover the correct half of a before/after comparison.
      renderer.setRenderTarget(this.buffer);
      renderer.render(scene, this.mirror);
      this.strength.value = reflection / 100;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(this.clear, alpha);
      scene.background = sky;
      renderer.shadowMap.enabled = shadows;
    }
  }

  dispose() {
    this.buffer.dispose();
  }
}
