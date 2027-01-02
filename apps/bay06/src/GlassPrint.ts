import * as T from 'three';
import type { Vehicle, Car } from './model';
import { fitWindows } from './WindowFit';
import { filmUniforms, filmHeader, filmColour } from './WindowFilm';
export { pane } from './WindowFields';
export { glazed } from './WindowFit';

export function windows(source: T.Group, info: Vehicle) {
  return fitWindows(source, info).bounds;
}

export function applyGlassPrint(
  m: T.MeshPhysicalMaterial,
  map: T.CanvasTexture | undefined,
  source: T.Group,
  info: Vehicle,
  car: Car,
) {
  const layout = fitWindows(source, info);
  const uniforms = filmUniforms(car, layout);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (map) shader.uniforms.paneInk = { value: map };
    shader.vertexShader =
      'attribute vec3 windowUV; varying vec3 sheet;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsheet=windowUV;',
      );
    shader.fragmentShader =
      'varying vec3 sheet;\n' +
      filmHeader +
      (map ? 'uniform sampler2D paneInk;\n' : '') +
      shader.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\n metalnessFactor=mix(metalnessFactor,1.,filmMetal);',
        )
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      ${filmColour}
      ${
        map
          ? `
      if(zone>=0 && zone<4 && all(lessThan(abs(sheet.xy),vec2(.498)))){
        vec4 stamp=texture2D(paneInk,vec2(coord.x,(coord.y+3.-float(zone))*.25));
        filmMetal*=1.-stamp.a;
        diffuseColor.rgb=mix(diffuseColor.rgb,stamp.rgb,stamp.a);
        diffuseColor.a=mix(diffuseColor.a,1.,stamp.a);
      }`
          : ''
      }
    `,
        );
  };
  m.customProgramCacheKey = () => (map ? 'window-film-ink-3' : 'window-film-3');
  // A reversed shell uses BackSide outside. The coating follows the
  // camera's location, independently of the exporter's winding.
  const outside = m.side,
    intensity = m.envMapIntensity;
  return (inside: boolean) => {
    if (inside === uniforms.inCabin.value) return;
    uniforms.inCabin.value = inside;
    m.side = inside ? (outside === T.FrontSide ? T.BackSide : T.FrontSide) : outside;
    m.envMapIntensity = inside ? 0.24 : intensity;
    m.needsUpdate = true;
  };
}
