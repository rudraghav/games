import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Car } from './model';
import { matchesCut, removeReviewedParts, type Cut } from './FactorySpoiler';
import { roundTail, type DrawLamp } from './RoundTail';

const skyline: Cut = ['trim_14', 288, 176, 2197718855, [0, 176]];
// Four 48-face dishes share one primitive with the 22-face centre brake strip.
const r33: Cut = ['trim_42', 156, 214, 3566521914, [0, 188, 210, 214]];
const lexus: Cut = ['trim_11', 40, 20, 4222891237, [0, 20]];

// Dedicated but unlabelled lamps. Keep the factory shell for stock,
// including the full return around the LFA's rear quarter.
export function rearPair(body: T.Group, c: Car) {
  const cut =
    c.model === 'nisskyliner33gt-r'
      ? r33
      : c.model === 'nissskyliner32gt-r'
        ? skyline
        : c.model === 'lexulfastandard'
          ? lexus
          : undefined;
  if (!cut) return;
  const node = body.getObjectByName(cut[0]);
  if (!(node instanceof T.Mesh) || !node.visible || !matchesCut(node.geometry, cut)) return;
  if (cut === r33) {
    // Verify both lateral offsets and source depths independently of the
    // index signature. Reject a shifted or re-exported assembly.
    node.updateWorldMatrix(true, false);
    const inverse = body.matrixWorld.clone().invert();
    for (const side of [-1, 1])
      for (const [x, y, z] of [
        [2.229, 0.839, 0.448],
        [2.192, 0.837, 0.617],
      ]) {
        const ray = new T.Raycaster(new T.Vector3(4, y, z * side), new T.Vector3(-1, 0, 0));
        ray.ray.applyMatrix4(body.matrixWorld);
        const hit = ray.intersectObject(node, false)[0];
        if (!hit || Math.abs(hit.point.applyMatrix4(inverse).x - x) > 0.003) return;
      }
  }
  return { node, cut };
}
export function rearCastings(body: T.Group, c: Car) {
  const pair = rearPair(body, c);
  if (!pair) return;
  const { node, cut } = pair;
  if (cut === skyline) skylineMarkers(body, c);
  if (c.tailStyle !== 'Stock') return node;
  const lens = new T.MeshPhysicalMaterial({
    color: '#970919',
    metalness: 0.25,
    roughness: 0.21,
    clearcoat: 1,
    clearcoatRoughness: 0.085,
    side: T.DoubleSide,
    emissive: '#ff0918',
    emissiveIntensity: c.lamps ? 2.25 : 0.09,
  });
  lens.customProgramCacheKey = () => 'original tail ' + c.model;
  lens.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 rearPoint;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nrearPoint=vec2(abs(position.z),position.y);',
      );
    const rounds = `
      ${
        cut === r33
          ? `vec2 localLens=rearPoint-(rearPoint.x<.53 ? vec2(.448,.839) : vec2(.617,.837));
      float radius=rearPoint.y>.98 ? .74 : length(localLens*vec2(rearPoint.x<.53 ? 1. : 1.04,1.))/.069;`
          : `vec2 localLens=rearPoint-vec2(rearPoint.x < .535 ? .425 : .6465,.7476);
      float radius=length(localLens)/.0745;`
      }
      float ridge=.5+.5*cos(radius*112.)*(1.-smoothstep(.015,.055,fwidth(radius)));
      float rim=1.-smoothstep(.89,.975,radius);
      float ring=smoothstep(.41,.53,radius)*rim;
      diffuseColor.rgb=mix(vec3(.008,.008,.012),vec3(.25,.002,.004)+
        vec3(.51,.014,.018)*(.15*ridge+.85*ring),rim);
      totalEmissiveRadiance*=.16*rim+ring*(.65+.35*ridge);
    `;
    const bank = `
      float outboard=smoothstep(.706,.73,rearPoint.x);
      vec2 row=(rearPoint-vec2(.456,.804))/vec2(.029,.032);
      vec2 facet=fract(row)-.5;
      float core=1.-smoothstep(.17,.47,length(facet));
      float edge=smoothstep(.794,.811,rearPoint.y)*(1.-smoothstep(.882,.9,rearPoint.y));
      float ribs=.5+.5*cos(rearPoint.x*482.)*(1.-smoothstep(.003,.01,fwidth(rearPoint.x)));
      vec3 lamp=mix(vec3(.8,.003,.005),vec3(1.,.22,.012),outboard);
      diffuseColor.rgb=mix(vec3(.024,.008,.009),lamp*(.25+.56*core+.18*ribs),edge);
      totalEmissiveRadiance*=edge*(.16+1.3*core)*(1.-.87*outboard);
    `;
    s.fragmentShader =
      'varying vec2 rearPoint;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' + (cut === lexus ? bank : rounds),
      );
  };
  node.material = lens;
  node.userData.tab = 'Lights';
}

// The two rectangular indicators remain between the four round lamps.
function skylineMarkers(body: T.Group, c: Car) {
  const frame = new T.MeshStandardMaterial({ color: '#12151c', roughness: 0.36 });
  const amber = new T.MeshPhysicalMaterial({
    color: '#702712',
    clearcoat: 1,
    roughness: 0.15,
    metalness: 0.32,
    emissive: '#fa5c09',
    emissiveIntensity: c.lamps ? 0.26 : 0.018,
  });
  const seal = new RoundedBoxGeometry(0.014, 0.078, 0.051, 2, 0.005);
  const glass = new RoundedBoxGeometry(0.007, 0.066, 0.041, 2, 0.003);
  for (const side of [-1, 1]) {
    const light = new T.Mesh(seal, frame);
    light.name = 'R32 rear indicator';
    light.userData.tab = 'Lights';
    light.position.set(2.179, 0.7475, 0.5356 * side);
    light.rotation.set(0, -side * 0.079, 0.113, 'YXZ');
    const cover = new T.Mesh(glass, amber);
    cover.position.x = 0.008;
    cover.userData.tab = 'Lights';
    light.add(cover);
    body.add(light);
  }
}

export function r32Banks(body: T.Group, c: Car, source: T.Mesh, draw: DrawLamp) {
  // The original buffer holds four red discs, including their rear walls.
  // Each outboard cup leans farther into the sloping quarter than its inner mate.
  source.removeFromParent();
  return roundTail(
    body,
    c,
    'R32',
    new T.Vector3(2.18, 0.7475, 0.5356),
    0,
    0.075,
    [
      [2.189, 0.7475, 0.4248, 0.149, 0.08, 0.114],
      [2.172, 0.7475, 0.6465, 0.149, 0.126, 0.141],
    ],
    draw,
  );
}

export function r33Banks(body: T.Group, c: Car, source: T.Mesh | undefined, draw: DrawLamp) {
  if (c.model !== 'nisskyliner33gt-r') return false;
  // When the pinned geometry changes, retain the original assembly without
  // drawing a fallback strip over the rectangular indicators below it.
  if (!source || !removeReviewedParts(body, [r33])) return true;
  return roundTail(
    body,
    c,
    'R33',
    new T.Vector3(2.2045, 0.838, 0.5325),
    0,
    0.071,
    [
      [2.223, 0.839, 0.448, 0.14, 0.118, 0.165],
      [2.186, 0.837, 0.617, 0.14, 0.273, 0.169],
    ],
    draw,
  );
}
