import { surveyedHardware } from './SurveyedHardware';
import * as T from 'three';
import type { Car } from './model';
import { headlampTint } from './LampTint';

// Lens centres and semiaxes in the original model's lateral/vertical plane.
// Several stacked lenses share one mesh. Keep the actual curved glass, its
// silhouette and its bezels. Shade the reflector behind each moulded lens.
type Lens = [z: number, height: number, horizontal: number, vertical: number];
const seats: Record<string, Record<string, Lens[]>> = {
  // The C126 cover wraps around the outer corner. Its lower inboard
  // edge starts at 473 mm and the upper edge starts at 524 mm.
  merc560secclassic: {
    headlight_12: [
      [0.551, 0.718, 0.057, 0.09],
      [0.687, 0.717, 0.079, 0.09],
    ],
  },
  nisssilvias13: {
    headlight_lenses: [
      [0.37675, 0.5715, 0.09175, 0.0535],
      [0.56025, 0.5715, 0.09175, 0.0535],
    ],
  },
  fiapanda: { headlight_lenses: [[0.478, 0.67, 0.103, 0.084]] },
  cheblazerk5: { headlight_lenses: [[0.7656, 1.012, 0.0827, 0.0827]] },
  dmi131: {
    headlight_lenses: [
      [0.376, 0.652, 0.071, 0.071],
      [0.529, 0.652, 0.068, 0.068],
    ],
    headlight_fog_131: [[0.4915, 0.481, 0.0805, 0.021]],
  },
  dmi325i: {
    headlight_lenses: [
      [0.4145, 0.62, 0.0555, 0.055],
      [0.554, 0.621, 0.055, 0.055],
    ],
    headlight_fog: [[0.6, 0.307, 0.09, 0.037]],
  },
  dmiallroad: {
    headlight_lenses: [
      [0.501, 0.792, 0.063, 0.063],
      [0.625, 0.79, 0.063, 0.063],
    ],
    headlight_fog_allroad: [[0.634, 0.476, 0.048, 0.048]],
  },
  c162vette: {
    headlight_lenses: [
      [0.641, 0.7045, 0.081, 0.0795],
      [0.8165, 0.7025, 0.0745, 0.0785],
    ],
    headlight_fog: [[0.5475, 0.25, 0.0335, 0.035]],
  },
  dmi93: {
    headlight_lenses: [[0.553, 0.686, 0.182, 0.074]],
    headlight_fog: [[0.653, 0.3695, 0.088, 0.0425]],
  },
  dmiv40: {
    headlight_lenses: [[0.597, 0.6465, 0.197, 0.0685]],
    headlight_fog_v40: [[0.6395, 0.3405, 0.0675, 0.0515]],
  },
  dmimini: {
    headlight_lenses: [[0.623, 0.6715, 0.105, 0.1135]],
    headlight_fog_mini: [
      [0.585, 0.3115, 0.029, 0.0285],
      [0.595, 0.4565, 0.044, 0.0425],
    ],
  },
  cityrs: { headlight_lenses: [[0.627, 0.7585, 0.197, 0.1035]] },
  mitsfusocanter: {
    headlight_pair: [
      [0.424, 0.573, 0.0605, 0.0605],
      [0.5725, 0.573, 0.0605, 0.061],
    ],
  },
  multim25: { headlight_lenses: [[0.434, 1.0455, 0.116, 0.1165]] },
  ulster31: { headlight_lenses: [[0.265, 0.7265, 0.082, 0.0815]] },
  dmiboxster: { headlight_lenses: [[0.528, 0.671, 0.17, 0.098]] },
  dmixlr: {
    headlight_lenses: [[0.734, 0.696, 0.106, 0.111]],
    headlight_fog_xlr: [[0.717, 0.3485, 0.086, 0.0645]],
  },
  mercw123: {
    headlight_lenses: [
      [0.417, 0.677, 0.066, 0.066],
      [0.584, 0.677, 0.087, 0.087],
    ],
  },
  dmi360: {
    headlight_lenses: [
      [0.572, 0.6065, 0.056, 0.0625],
      [0.7035, 0.623, 0.0475, 0.053],
      [0.781, 0.663, 0.011, 0.011],
    ],
  },
  dmivectra: {
    headlight_lenses: [[0.5925, 0.707, 0.1775, 0.109]],
    headlight_fog_vectra: [[0.6865, 0.352, 0.0585, 0.047]],
  },
  bulldog80: {
    headlight_lenses: [
      [0, 0.56, 0.089, 0.051],
      [0.1925, 0.56, 0.089, 0.051],
      [0.385, 0.56, 0.089, 0.051],
    ],
  },
  dmifx45: {
    headlight_lenses: [[0.75, 0.862, 0.19, 0.101]],
    headlight_fog_fx45: [[0.6435, 0.3925, 0.0695, 0.0495]],
  },
  dmiarnage: {
    headlight_lenses: [
      [0.492, 0.701, 0.09, 0.089],
      [0.699, 0.703, 0.077, 0.078],
    ],
    headlight_fog_arnage: [[0.8, 0.3185, 0.039, 0.0385]],
  },
  dmi280: {
    headlight_lenses: [
      [0.6795, 0.6715, 0.0765, 0.0765],
      [0.6795, 0.56, 0.0765, 0.035],
    ],
  },
  dmils430: {
    headlight_lenses: [
      [0.737, 0.802, 0.07, 0.07],
      [0.5915, 0.7615, 0.0525, 0.0525],
      [0.757, 0.7105, 0.079, 0.0265],
    ],
    headlight_fog_ls430: [[0.7285, 0.399, 0.1185, 0.039]],
  },
  i421: { headlight_lenses: [[0.711, 0.6945, 0.182, 0.0705]] },
  dmifairmont: { headlight_lenses: [[0.62, 0.684, 0.118, 0.076]] },
  dmiz360: { headlight_lenses: [[0.513, 0.541, 0.088, 0.0935]] },
  dmismart: {
    headlight_lenses: [
      [0.4755, 0.784, 0.1355, 0.086],
      [0.3325, 0.5435, 0.0245, 0.0245],
    ],
  },
  dmi355: {
    headlight_lenses: [
      [0.4555, 0.3165, 0.0315, 0.0345],
      [0.594, 0.396, 0.116, 0.022],
    ],
  },
  dmicity: {
    headlight_lenses: [[0.5685, 0.6785, 0.0805, 0.0795]],
    headlight_fog: [[0.61, 0.3445, 0.052, 0.0525]],
  },
  dmioctavia: { headlight_lenses: [[0.5065, 0.703, 0.1635, 0.06]] },
  dmicrx: { headlight_lenses: [[0.4965, 0.625, 0.1765, 0.054]] },
  dmiizh: {
    headlight_lenses: [
      [0.545, 0.684, 0.093, 0.094],
      [0.7, 0.6845, 0.0415, 0.0945],
    ],
  },
  esteem98: { headlight_lenses: [[0.524, 0.6165, 0.243, 0.0605]] },
  dmis800: {
    headlight_lenses: [[0.564, 0.648, 0.062, 0.062]],
    headlight_small: [[0.559, 0.561, 0.032, 0.032]],
  },
  dmit360: {
    headlight_lenses: [
      [0.453, 0.7855, 0.073, 0.0725],
      [0.447, 0.4955, 0.029, 0.0445],
    ],
  },
  dmismx: { headlight_lenses: [[0.5655, 0.8995, 0.1065, 0.0655]] },
  capri3: {
    headlight_lenses: [
      [0.6515, 0.5695, 0.0635, 0.0635],
      [0.4775, 0.5695, 0.0665, 0.0665],
    ],
  },
  fi500f: { headlight_lenses: [[0.4155, 0.5725, 0.0785, 0.0785]] },
  tr4: { headlight_lenses: [[0.412, 0.6275, 0.095, 0.0965]] },
  dminevada: { headlight_lenses: [[0.4945, 0.719, 0.1825, 0.064]] },
  dmimcf1: {
    headlight_lenses: [
      [0.6835, 0.5805, 0.0805, 0.0805],
      [0.5245, 0.5785, 0.0605, 0.0605],
    ],
  },
  dmia2: {
    headlight_lenses: [
      [0.627, 0.7825, 0.064, 0.0645],
      [0.694, 0.779, 0.055, 0.055],
      [0.739, 0.769, 0.038, 0.038],
    ],
    headlight_fog_a2: [[0.409, 0.338, 0.044, 0.044]],
  },
  chv76: { headlight_lenses: [[0.574, 0.658, 0.083, 0.081]] },
  maz6gg: { headlight_lenses: [[0.585, 0.6715, 0.227, 0.0575]] },
  dmiescort: { headlight_lenses: [[0.523, 0.6425, 0.125, 0.0775]] },
  dmim20: { headlight_lenses: [[0.6125, 0.8275, 0.0945, 0.0975]] },
  dmifx4: { headlight_lenses: [[0.738, 0.854, 0.119, 0.119]] },
  dmi850: { headlight_lenses: [[0.665, 0.5785, 0.213, 0.0495]] },
  imp63: {
    headlight_lenses: [
      [0.5935, 0.6915, 0.0715, 0.0715],
      [0.82, 0.6915, 0.072, 0.0715],
    ],
  },
  twizy: { headlight_lenses: [[0.236, 0.795, 0.054, 0.055]] },
  dmitalon: {
    headlight_lenses: [
      [0.741, 0.5575, 0.088, 0.0355],
      [0.2875, 0.552, 0.1235, 0.036],
    ],
    headlight_fog_talon: [[0.517, 0.2915, 0.077, 0.0335]],
  },
  dmiprobe: { headlight_lenses: [[0.605, 0.437, 0.162, 0.032]] },
  arinomad: {
    headlight_roof: [
      [0.3425, 1.286, 0.0845, 0.091],
      [0.1415, 1.316, 0.0845, 0.091],
    ],
    headlight_lenses: [
      [0.3725, 0.5465, 0.0535, 0.0535],
      [0.4735, 0.546, 0.0475, 0.048],
      [0.558, 0.546, 0.036, 0.036],
    ],
  },
  dmif1: { headlight_lenses: [[0.463, 0.818, 0.107, 0.106]] },
  dmipack: {
    headlight_lenses: [
      [0.4745, 0.964, 0.133, 0.1315],
      [0.81, 1.042, 0.037, 0.036],
    ],
  },
  dmi2cv: { headlight_lenses: [[0.45, 0.812, 0.084, 0.083]] },
  dmi206cc: {
    headlight_lenses: [
      [0.576, 0.691, 0.237, 0.102],
      [0.74, 0.402, 0.036, 0.046],
    ],
  },
  dkwmonza: { headlight_lenses: [[0.5475, 0.49, 0.0765, 0.076]] },
  dmilebaron: {
    headlight_lenses: [
      [0.5125, 0.6385, 0.0805, 0.0505],
      [0.723, 0.6385, 0.08, 0.0505],
      [0.836, 0.642, 0.022, 0.062],
    ],
  },
  fair55: {
    headlight_lenses: [
      [0.7535, 0.411, 0.0975, 0.098],
      [0.7635, 0.6945, 0.0485, 0.0485],
    ],
  },
  dmi928: {
    headlight_lenses: [
      [0.5425, 0.7005, 0.0995, 0.0485],
      [0.493, 0.5385, 0.075, 0.0345],
      [0.6265, 0.5385, 0.0365, 0.0345],
      [0.3165, 0.5385, 0.0765, 0.0345],
    ],
  },
  dmijetta: { headlight_lenses: [[0.5035, 0.6495, 0.1475, 0.0635]] },
  dmitorino: {
    headlight_lenses: [
      [0.6095, 0.7235, 0.0725, 0.0725],
      [0.775, 0.72, 0.07, 0.07],
    ],
  },
  dmicoronet: {
    headlight_lenses: [
      [0.5055, 0.6675, 0.1085, 0.1085],
      [0.745, 0.663, 0.11, 0.11],
    ],
  },
  dmimatador: {
    headlight_lenses: [
      [0.579, 0.708, 0.063, 0.063],
      [0.748, 0.7115, 0.062, 0.0625],
    ],
  },
  honds2000standard: { headlight_s2000: [[0.554, 0.642, 0.147, 0.074]] },
  dmi3000gt: { headlight_lenses: [[0.585, 0.657, 0.16, 0.079]] },
  tatapunch: {
    headlight_21: [
      [0.627, 0.745, 0.131, 0.099],
      [0.676, 0.409, 0.044, 0.044],
      [0.547, 0.93, 0.174, 0.043],
    ],
  },
  mahroxx: {
    headlight_21: [
      [0.465, 0.958, 0.099, 0.099],
      [0.669, 0.596, 0.042, 0.042],
      [0.708, 0.91, 0.041, 0.01],
    ],
  },
  mahthar3custom: {
    headlight_16: [
      [0.564, 1.072, 0.105, 0.1],
      [0.845, 0.669, 0.057, 0.057],
    ],
  },
  cmu000223: {
    headlight_30: [
      [0.632, 0.814, 0.15, 0.05],
      [0.631, 0.631, 0.147, 0.041],
    ],
  },
  por907lh: {
    headlight_lenses: [
      [0.586, 0.389, 0.081, 0.08],
      [0.582, 0.553, 0.062, 0.062],
    ],
  },
  biz5300: { headlight_lenses: [[0.661, 0.572, 0.073, 0.065]] },
  chap2d: {
    headlight_lenses: [
      [0.524, 0.428, 0.06, 0.058],
      [0.671, 0.447, 0.063, 0.06],
    ],
  },
  forp69: { headlight_lenses: [[0.555, 0.472, 0.083, 0.084]] },
  alfa33: {
    headlight_projector: [
      [0.511, 0.3278, 0.0724, 0.0724],
      [0.597, 0.474, 0.061, 0.061],
      [0.627, 0.354, 0.0228, 0.0251],
    ],
  },
  xkss: {
    headlight_projector: [
      [0.6445, 0.6002, 0.0887, 0.0885],
      [0.4718, 0.479, 0.0272, 0.0272],
      [0.6466, 0.4752, 0.0137, 0.0137],
    ],
  },
  eld73: {
    headlight_lenses: [
      [0.5496, 0.6643, 0.06, 0.06],
      [0.7102, 0.6643, 0.06, 0.06],
    ],
  },
  must65: {
    headlight_lenses: [[0.7097, 0.662, 0.0821, 0.0821]],
    headlight_fog: [[0.4064, 0.6776, 0.0515, 0.0513]],
  },
  duessj: {
    headlight_projector: [
      [0.4152, 1.0418, 0.1257, 0.1257],
      [0.1745, 0.7381, 0.0776, 0.0776],
      [0, 0.9306, 0.0523, 0.0523],
    ],
  },
  starlight: { headlight_lenses: [[0.6368, 0.80335, 0.07195, 0.07195]] },
  fer599gto: { headlight_7: [[0.729, 0.5944, 0.05, 0.0497]] },
  km420: { headlight_lenses: [[0.5003, 0.9033, 0.0851, 0.0851]] },
  mustang05gt: {
    headlight_19: [
      [0.7297, 0.6546, 0.09, 0.0846],
      [0.4, 0.6587, 0.079, 0.078],
    ],
  },
  wrangleryj: { headlight_lenses: [[0.3759, 0.983, 0.0978, 0.065]] },
  fer550: {
    headlight_projector: [[0.6407, 0.5945, 0.0311, 0.0311]],
    headlight_lenses_maranello: [[0.7465, 0.6221, 0.0488, 0.0442]],
    headlight_fog_maranello: [[0.5062, 0.357, 0.0688, 0.0466]],
  },
};
export function stockOptic(model: string, mesh: string) {
  return (
    surveyedHardware(model)?.lenses?.[mesh] ??
    (Object.hasOwn(seats, model) ? seats[model][mesh] : undefined)
  );
}
export function reflectorGlass(c: Car, lenses: Lens[], localRectangle = false) {
  const colour = headlampTint(c);
  const mat = new T.MeshPhysicalMaterial({
    color: c.lensTint === 'Clear' ? new T.Color('#cdd3dc') : colour,
    clearcoat: 1,
    clearcoatRoughness: 0.075,
    roughness: 0.184,
    metalness: 0.76,
    emissive: colour,
    emissiveIntensity: c.lamps ? 1 : 0,
    side: T.DoubleSide,
  });
  mat.name = 'Fluted sealed beam';
  mat.customProgramCacheKey = () => (localRectangle ? 'local rectangular beam' : 'sealed lens 1');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.opticSeats = {
      value: [0, 1, 2].map((i) => new T.Vector4(...(lenses[i] ?? lenses[0]))),
    };
    // These openings are offset laterally from the rig's origin.
    shader.uniforms.opticCenter = {
      value:
        c.model === 'cheblazerk5'
          ? 0.0014
          : c.model === 'mitsfusocanter'
            ? 0.036
            : c.model === 'bulldog80'
              ? -0.001
              : c.model === 'km420'
                ? -0.00885
                : c.model === 'mustang05gt'
                  ? 0.002
                  : 0,
    };
    shader.uniforms.squareLens = {
      value:
        localRectangle ||
        [
          'volv240classic',
          'vol740',
          'volkpassatb3',
          'mer300cec124',
          'wrangleryj',
          'cmu000223',
          'bulldog80',
          'fiapanda',
          'nisssilvias13',
          'merc560secclassic',
        ].includes(c.model)
          ? 1
          : 0,
    };
    shader.uniforms.lensLean = {
      value: c.model === 'merc560secclassic' && !localRectangle ? 0.26 : 0,
    };
    shader.vertexShader =
      'uniform float opticCenter; uniform float lensLean; varying vec2 reflectorPoint;varying vec3 lensU; varying vec3 lensV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    reflectorPoint=vec2(${localRectangle ? 'position.z' : 'abs(position.z-opticCenter)'},position.y);
    reflectorPoint.x -= lensLean * (position.y - .718) * (1. - smoothstep(.51,.78,reflectorPoint.x));
    lensU=normalize(normalMatrix*vec3(0.,0.,${localRectangle ? '1.' : 'position.z<0.?-1.:1.'}));
    lensV=normalize(normalMatrix*vec3(0.,1.,0.));
   `,
      );
    shader.fragmentShader =
      `
    varying vec2 reflectorPoint;varying vec3 lensU; varying vec3 lensV;
    uniform vec4 opticSeats[3];
    uniform float squareLens;
   ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec2 p=(reflectorPoint-opticSeats[0].xy)/opticSeats[0].zw;
    for (int i=1;i<3;i++) {
      vec2 q=(reflectorPoint-opticSeats[i].xy)/opticSeats[i].zw;
      if (dot(q,q)<dot(p,p)) p=q;
    }
    float r=length(p);
    float rim=mix(r,max(abs(p.x),abs(p.y)),squareLens);
    // Prismatic ribs have a finer pitch in the lower spreading section.
    // Fade individual ridges when they are smaller than a screen pixel.
    float fine=1.-smoothstep(.025,.115,fwidth(p.x));
    float ribs=sin(p.x*84. + 1.25*step(.0,p.y))*fine;
    float grooves=cos(p.y*53.)*fine;
    float cup=.29+.27*cos(12.*p.y+2.2*ribs)+.14*grooves;
    float bead=smoothstep(.87,.896,rim)*(1.-smoothstep(.933,.954,rim));
    float hood=1.-smoothstep(.131,.19,r);
    float band=1.-smoothstep(.83,.86,rim);
    float radial=.5+.5*sin(atan(p.y,p.x+.00001)*36.)*fine;
    float silver=.21+.38*ribs*ribs+.29*radial+cup;
    diffuseColor.rgb*=mix(.082+bead,silver,band)*(1.-.76*hood);
    float hot=exp(-r*r*19.);
    float beamValue=band*(.21+5.8*hot+.74*silver*silver+.25*grooves)+.095*bead;
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    // Facet normals reflect the room as the camera moves. Leave the
    // smooth outer clearcoat normal intact for a continuous highlight.

    vec3 bend=lensU*(.135*ribs-.54*p.x)+lensV*(.065*grooves-.47*p.y);
    normal=normalize(normal+bend*band);
   `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
    #include <emissivemap_fragment>
    totalEmissiveRadiance*=max(0.,beamValue);
   `,
        );
  };
  return mat;
}

// Glass prisms are moulded across both the front and the curved return.
// Use car coordinates so the divisions survive the source's one-texel UVs.
export function markerGlass(lit: boolean) {
  const mat = new T.MeshPhysicalMaterial({
    color: '#db650b',
    metalness: 0.48,
    roughness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    side: T.DoubleSide,
    emissive: '#ff7008',
    emissiveIntensity: lit ? 0.88 : 0.038,
  });
  mat.name = 'Amber corner glass';
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 markerUv;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      markerUv = vec2(abs(position.z) + position.x,position.y);
    `,
      );
    s.fragmentShader =
      'varying vec2 markerUv;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 groove=markerUv*vec2(295.,348.);
      vec2 flute = sin(groove)*(1.-smoothstep(vec2(1.6),vec2(3.4),fwidth(groove)));
      float bands=.62+.20*cos(87.*markerUv.y)+.18*flute.y+.19*flute.x;
      diffuseColor.rgb*=max(.1,bands);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      normal=normalize(normal+vec3(.12*flute.x,.17*flute.y,0.));
    `,
        );
  };
  return mat;
}
