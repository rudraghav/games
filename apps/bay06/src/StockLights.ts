import * as T from 'three';
import { matchesCut, type Cut } from './FactorySpoiler';
import type { ProjectorProfile } from './ProjectorFit';
import type { Car } from './model';
import { headlampTint } from './LampTint';

// Profiles in the lens tangent plane, from the inside to the outboard edge.
// The paired shell may be labelled as generic trim. Accept only the measured
// topologies and let the projector solver check both skins at every radius.
type Pair = ProjectorProfile & { cut: Cut };
function pair(cut: Cut, axis: number[], seats: number[][]): Pair {
  return { lens: cut[0], vertices: cut[1], indices: cut[2] * 3, cut, axis, seats };
}
const pairs: Record<string, Pair> = {
  lexulfastandard: pair(
    ['trim_10', 30, 14, 1898220969, [0, 14]],
    [-0.555, 0.755, 0.348],
    [
      [-0.554, -1.06, 0.054],
      [-0.414, -1.013, 0.067],
    ],
  ),
  'nissskyliner32gt-r': pair(
    ['trim_2', 16, 8, 2685613082, [0, 8]],
    [-0.864, 0.265, 0.43],
    [
      [-0.55, 0.03, 0.048],
      [-0.393, 0.03, 0.05],
    ],
  ),
  toyogrsupraa90: pair(
    ['headlight_12', 87, 47, 3076098586, [0, 47]],
    [-0.72483, 0.44314, 0.52749],
    [
      [-0.658, -0.276, 0.04],
      [-0.562, -0.26, 0.042],
      [-0.466, -0.253, 0.042],
    ],
  ),
};
export function stockPair(body: T.Group, id: string) {
  const spec = pairs[id];
  if (!spec) return;
  const lens = body.getObjectByName(spec.lens);
  if (lens instanceof T.Mesh && lens.visible && matchesCut(lens.geometry, spec.cut))
    return { lens, spec };
}

// Recess the projector bank and make a continuous return between the
// original clear skin and the bucket, including on swept triangular lenses.
export function stockCover(group: T.Group, skin: T.BufferGeometry, spec: ProjectorProfile, c: Car) {
  const tint = headlampTint(c);
  const cover = new T.MeshPhysicalMaterial({
    color: c.lensTint === 'Clear' ? '#8ba7c7' : tint,
    clearcoat: 1,
    clearcoatRoughness: 0.065,
    metalness: 0.19,
    roughness: 0.092,
    transparent: true,
    depthWrite: false,
    opacity: c.lensTint === 'Smoke' ? 0.42 : c.lensTint === 'Clear' ? 0.145 : 0.28,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  const glass = new T.Mesh(skin, cover);
  glass.name = 'Original headlamp cover';
  glass.userData.tab = 'Lights';
  glass.renderOrder = 1;
  group.add(glass);
  const axis = new T.Vector3().fromArray(spec.axis).normalize();
  const bed = skin.clone();
  bed.userData = { shared: false };
  const p = bed.attributes.position;
  const pos = skin.attributes.position;
  const index = skin.index!;
  const edges = new Map<number, [number, number]>();
  for (let i = 0; i < index.count; i++) {
    const a = index.getX(i),
      b = index.getX(i % 3 === 2 ? i - 2 : i + 1);
    const key = Math.min(a, b) * pos.count + Math.max(a, b);
    if (edges.has(key)) edges.delete(key);
    else edges.set(key, [a, b]);
  }
  for (let i = 0; i < pos.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(pos, i);
    const sign = Math.sign(v.z);
    v.z *= sign;
    v.addScaledVector(axis, -0.014);
    p.setXYZ(i, v.x, v.y, v.z * sign);
  }
  const wall: number[] = [];
  for (const [a, b] of edges.values()) {
    const x = new T.Vector3().fromBufferAttribute(pos, a),
      y = new T.Vector3().fromBufferAttribute(pos, b);
    const m = new T.Vector3().fromBufferAttribute(p, a),
      n = new T.Vector3().fromBufferAttribute(p, b);
    for (const v of [x, y, n, n, m, x]) wall.push(v.x, v.y, v.z);
  }
  const returns = new T.BufferGeometry().setAttribute(
    'position',
    new T.Float32BufferAttribute(wall, 3),
  );
  returns.computeVertexNormals();
  const surround = new T.Mesh(
    returns,
    new T.MeshStandardMaterial({
      color: '#121820',
      roughness: 0.24,
      metalness: 0.52,
      side: T.DoubleSide,
    }),
  );
  surround.name = 'Lens return';
  surround.userData.tab = 'Lights';
  group.add(surround);
  return bed;
}

export function stockCorner(body: T.Group, c: Car) {
  if (c.model !== 'nissskyliner32gt-r') return;
  const corner = body.getObjectByName('trim_3');
  if (
    !(corner instanceof T.Mesh) ||
    !matchesCut(corner.geometry, ['trim_3', 30, 14, 1376557924, [0, 14]])
  )
    return;
  const amber = new T.MeshPhysicalMaterial({
    color: '#ef6a0d',
    metalness: 0.28,
    roughness: 0.19,
    clearcoat: 1,
    clearcoatRoughness: 0.09,
    emissive: '#ff5f00',
    emissiveIntensity: c.lamps ? 0.55 : 0.07,
    side: T.DoubleSide,
  });
  amber.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 corner;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      corner=vec2(position.x+abs(position.z),position.y);
    `,
      );
    s.fragmentShader =
      'varying vec2 corner;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 ridge=.5+.5*cos(corner*vec2(485.,810.));
      float band=1.-smoothstep(.006,.011,abs(corner.y-.607));
      diffuseColor.rgb*=.49+.38*ridge.x+.23*ridge.y+.36*band;
      diffuseColor.rgb*=smoothstep(.555,.566,corner.y)*(1.-smoothstep(.657,.669,corner.y));
    `,
      );
  };
  corner.material = amber;
  corner.userData.tab = 'Lights';
}

// Draw the chrome returns and shadow at the same tangent coordinates
// as the actual buckets. Filter the narrow flutes on distant views.
export function reflectorFinish(id: string, spec: ProjectorProfile) {
  const wells = spec.seats
    .map(([x, y, r]) => `length((lampPoint-vec2(${x},${y}))*vec2(.86,1.))/${r}`)
    .reduce((a, b) => `min(${a},${b})`);
  const common = `
   float flute=.5+.5*cos(lampPoint.x*575.)*(1.-smoothstep(.002,.007,fwidth(lampPoint.x)));
   float grid=.5+.5*cos(lampPoint.y*755.)*(1.-smoothstep(.002,.006,fwidth(lampPoint.y)));
   float border=smoothstep(2.,10.,mm);
   float well=${wells};
   float shadow=smoothstep(1.,1.57,well);
   float cowl=(1.-smoothstep(.06,.17,abs(well-1.27)))*border;
   diffuseColor.rgb*=.37+.22*flute+.13*grid;
   diffuseColor.rgb*=mix(.2,1.,shadow);
   diffuseColor.rgb+=cowl*vec3(.11,.13,.15)*(.25+.75*flute);
 `;
  if (id === 'nissskyliner32gt-r')
    return (
      common +
      `
   diffuseColor.rgb+=border*shadow*vec3(.3,.34,.4)*(.25+.54*flute+.21*grid);
   guide=0.;
 `
    );
  if (id === 'toyogrsupraa90')
    return (
      common +
      `
   float tip=smoothstep(-.399,-.315,lampPoint.x)*(1.-smoothstep(.07,.15,shape.g));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.31,.025)*(.68+.28*flute),tip*border);
   diffuseColor.rgb+=vec3(.68,.78,.89)*guide;
 `
    );
  if (spec.lens === 'headlight_recovered')
    return (
      common +
      `
   diffuseColor.rgb+=shadow*border*vec3(.1,.13,.16)*(.12+.5*flute+.33*grid);
   guide*=.3;
  `
    );
  return (
    common +
    `
   float lip=(1.-smoothstep(2.,5.+aa,abs(mm-14.)))*smoothstep(.2,.32,shape.g);
   diffuseColor.rgb+=border*vec3(.16,.18,.205)*(.22+.38*flute+.4*grid)
     *(1.-smoothstep(-.62,-.54,lampPoint.x));
   diffuseColor.rgb+=vec3(.48,.56,.64)*lip;
   guide=.35*lip;
 `
  );
}
