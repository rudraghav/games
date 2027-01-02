import * as T from 'three';
import { removeReviewedParts, type Cut } from './FactorySpoiler';
import { roundTail, type DrawLamp } from './RoundTail';
import type { Car } from './model';
import { sedanLens, turnedReflector } from './YarisLights';

// The decoded model has three independent bowls behind a single curved
// clear panel on each side. Do not operate on similarly named generic lights.
const upper = [
  ['headlight_front_light_glass_36', 516, 596],
  ['headlight_main_001_41', 3782, 4832],
  ['headlight_main_001_41.001', 362, 436],
  ['headlight_main_001_41.002', 156, 148],
  ['headlight_main_002_42', 718, 1148],
] as const;

function original(body: T.Group, name: string, vertices: number, faces: number) {
  const node = body.getObjectByName(name);
  if (
    node instanceof T.Mesh &&
    node.geometry.attributes.position?.count === vertices &&
    node.geometry.index?.count === faces * 3 &&
    node.visible
  )
    return node;
}

function finish(color: T.ColorRepresentation, metalness: number, roughness: number) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide });
}

// The small amber mouldings use the existing swept lens shape. Model a
// prismatic grid in local millimetres, with a dark perimeter and a warm
// centre. Fade the fine optics as they approach pixel size.
function amber(lit: boolean) {
  const lens = finish('#f69a37', 0.33, 0.21);
  lens.emissive.set('#ff770e');
  lens.emissiveIntensity = lit ? 0.38 : 0.035;
  lens.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 lensPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlensPoint = position * 1000.;',
      );
    shader.fragmentShader =
      'varying vec3 lensPoint;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float flank = step(-1500., lensPoint.x);
      vec2 d = mix(vec2(abs(lensPoint.z - 1.425) - 637.7, lensPoint.y - 453.45),
                   vec2(lensPoint.x + 897.3, lensPoint.y - 676.55), flank);
      vec2 uvLens = d / mix(vec2(62.,40.), vec2(35.,17.), flank);
      float edgeLens = max(abs(uvLens.x), abs(uvLens.y));
      float falloff = 1. - smoothstep(0.06, 1.21, length(uvLens));
      vec2 pitch = d / mix(vec2(5., 4.), vec2(3., 2.5), flank);
      vec2 facet = abs(fract(pitch) - 0.5);
      float ridge = (1. - smoothstep(0.18,0.49,facet.x)) * (1. - smoothstep(0.27,0.49,facet.y));
      ridge = mix(ridge, 0.47, smoothstep(0.22,0.83, max(fwidth(pitch.x),fwidth(pitch.y))));
      float rim = 1. - smoothstep(0.83,0.98,edgeLens);
      diffuseColor.rgb = mix(vec3(0.014,0.011,0.01),
        mix(vec3(0.39,0.045,0.002), vec3(1.,0.48,0.055), ridge * 0.68 + falloff * 0.50),rim);
      totalEmissiveRadiance *= rim * (0.12 + falloff * (0.7 + ridge));
      `,
      );
  };
  return lens;
}

// Match the seal to the two open boundaries of the curved clear moulding.
// EdgesGeometry welds normals split at creases. The 179° threshold leaves
// just the two 48-segment perimeters on this source.
function liner(body: T.Group, cover: T.Mesh, stock: boolean) {
  const edges = new T.EdgesGeometry(cover.geometry, 179);
  const p = edges.attributes.position;
  const vertices: number[] = [],
    indices: number[] = [];
  const depth = stock ? 0.198 : 0.043;
  if (p.count === 192) {
    for (let i = 0; i < p.count; i += 2) {
      const first = vertices.length / 3;
      for (const j of [i, i + 1]) {
        const x = p.getX(j),
          y = p.getY(j),
          z = p.getZ(j);
        const dy = (0.628 - y) * 0.071;
        const dz = (0.001425 + Math.sign(z) * 0.589 - z) * 0.026;
        vertices.push(x, y, z, x + 0.002, y + dy, z + dz, x + depth + 0.001, y + dy, z + dz);
      }
      for (const k of [first, first + 1]) indices.push(k, k + 1, k + 3, k + 3, k + 1, k + 4);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const wall = new T.Mesh(g, finish('#0d1118', 0.16, 0.37));
    wall.name = 'Skyline headlight seal';
    wall.userData.tab = 'Lights';
    body.add(wall);
  }
  edges.dispose();
  const bucket = new T.Mesh(cover.geometry, finish('#0a0d11', 0.12, 0.58));
  bucket.name = 'Skyline headlight recess';
  bucket.position.x = depth;
  bucket.userData.tab = 'Lights';
  body.add(bucket);
}

function hardware(body: T.Group, c: Car, tint: T.Color) {
  const metal = finish('#d7e0ed', 0.86, 0.17);
  metal.vertexColors = true;
  metal.envMapIntensity = 0.68;
  metal.emissive.copy(tint);
  metal.emissiveIntensity = c.lamps ? 0.76 : 0;
  const socket = finish('#242935', 0.56, 0.29);
  const focus = finish('#334358', 0.67, 0.11);
  focus.emissive.copy(tint);
  focus.emissiveIntensity = c.lamps ? 4.2 : 0.025;
  const running = finish('#8e98a1', 0.57, 0.19);
  running.emissive.copy(tint);
  running.emissiveIntensity = c.lamps ? 0.91 : 0.015;
  const group = new T.Group();
  group.name = 'Skyline optics';
  // Fit behind the upper skin. The third, outboard cup faces the wing.
  // The source centre plane lies 1.43 mm to the right of the origin.
  for (const side of [1, -1]) {
    const housing = new T.Group();
    housing.name = 'front Stock';
    group.add(housing);
    for (const [x, y, z, r, sweep] of [
      [-2112, 612, 476, 40, 0.18],
      [-2018, 620, 603, 46, 0.24],
      [-1950, 624, 719, 31, 0.37],
    ]) {
      const ring = (
        name: string,
        mat: T.Material,
        profile: Parameters<typeof turnedReflector>[2],
      ) => {
        const g = turnedReflector([x, y, z, 0.06, sweep], side, profile);
        const node = new T.Mesh(g, mat);
        node.position.z = 0.001425;
        node.name = name;
        node.userData.tab = 'Lights';
        housing.add(node);
      };
      ring('Skyline sleeve', socket, [
        [r + 3, 23, 1],
        [r + 3, 0, 1],
        [r + 1, -1.5, 1],
        [r - 3, 0, 1],
      ]);
      ring('Skyline reflector', metal, [
        [r + 1, 0, 0.35],
        [r, -2, 0.85],
        [r - 2, -2.6, 1],
        [r - 3, -1.8, 0.5],
        [r - 4, 2, 0.3],
        [r - 5, 2, 0.95],
        [r - 6, 0, 1],
        [r * 0.67, 8, 0.7],
        [r * 0.54, 10, 0.4],
        [r * 0.47, 8, 0.16],
        [r * 0.44, 6, 0.95],
        [r * 0.39, 6, 1],
      ]);
      ring('Skyline optic', z > 700 ? running : focus, [
        [r * 0.41, 7, 1],
        [r * 0.38, 5, 1],
        [r * 0.29, 2.6, 1],
        [r * 0.16, 1, 1],
        [0, 0.5, 1],
      ]);
    }
  }
  body.add(group);
}

// Run after lamp-seat measurements, while the source still has its full
// indices. Return complete assemblies so the generic partial cutter skips them.
export function skylineLights(body: T.Group, c: Car) {
  const retired = new Set<T.Mesh>();
  const marker = original(body, 'headlight_front_light_glass_38', 160, 144);
  const repeat = original(body, 'trim_indicators_39', 120, 132);
  const orange = amber(c.lamps);
  if (repeat) {
    repeat.material = orange;
    repeat.userData.tab = 'Lights';
  }
  if (marker) {
    if (c.fogStyle !== 'Off') {
      marker.visible = false;
      retired.add(marker);
    } else marker.material = orange;
  }
  const parts = upper
    .map(([name, v, f]) => original(body, name, v, f))
    .filter((m): m is T.Mesh => !!m);
  if (parts.length !== upper.length) return retired;
  const [cover, cups, base, rings, panes] = parts;
  liner(body, cover, c.headlightStyle === 'Stock');
  if (c.headlightStyle !== 'Stock') {
    for (const part of parts) {
      part.visible = false;
      retired.add(part);
    }
    return retired;
  }
  const { glass, tint } = sedanLens(cover, c);
  if (c.lensTint === 'Clear') glass.color.set('#314055');
  glass.opacity = c.lensTint === 'Clear' ? 0.25 : 0.39;
  glass.envMapIntensity = 0.85;
  cover.material = glass;
  cups.material = finish('#303642', 0.67, 0.29);
  rings.material = finish('#a7afb8', 0.86, 0.19);
  base.material = finish('#15191e', 0.22, 0.44);
  const inner = finish('#333c4a', 0.68, 0.27);
  inner.envMapIntensity = 0.41;
  inner.emissive.copy(tint);
  inner.emissiveIntensity = c.lamps ? 0.14 : 0;
  panes.material = inner;
  hardware(body, c, tint);
  return retired;
}

// The centre stop lamp shares the red cover mesh. Each of these ranges
// belongs to a side lens. Keep the remaining 724 centre triangles and both
// lower bumper lamps. Validate both index streams before changing either.
const rearCuts: Cut[] = [
  [
    'taillight_rear_light_glassset_37',
    5775,
    7316,
    80243203,
    [580, 628, 668, 684, 700, 784, 812, 1052, 1076, 1611, 1647, 7316],
  ],
  ['taillight_rear_light_glassset_37.001', 1436, 1600, 425313039, [0, 1600]],
];

// The two openings have different diameters and different slopes. These
// stations were sampled at the quarter-panel lip at 45° intervals.
const bowls = [
  [2.205, 0.816, 0.435, 0.136, 0.155, 0.215],
  [2.163, 0.84, 0.623, 0.202, 0.281, 0.212],
] as const;

export function replaceSkylineTail(body: T.Group, c: Car, draw?: DrawLamp) {
  if (c.model !== 'r34' || c.tailStyle === 'Stock' || !removeReviewedParts(body, rearCuts))
    return false;
  return roundTail(
    body,
    c,
    'Skyline',
    new T.Vector3(2.184, 0.828, 0.529),
    0.001425,
    0.089,
    bowls,
    draw,
  );
}
