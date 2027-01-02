import { recoveredProjectors, removeInnerBowls } from './RecoveredLamps';
import * as T from 'three';
import { stockCover, stockPair, reflectorFinish } from './StockLights';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { bezelColour } from './LightGuides';
import { headlampTint } from './LampTint';
import {
  lampFrame,
  lampMask,
  projectors,
  steps,
  type ProjectorSeat,
  type ProjectorProfile,
} from './ProjectorFit';
import profiles from './projectors.json';
import type { Car } from './model';

const seats: Record<string, ProjectorProfile> = profiles;
export const inserts = ['Original', 'Crystal', 'Halo rings', 'Split arcs', 'Matrix'] as const;
export const projectorLimit = (model: string) =>
  Object.hasOwn(seats, model) ? seats[model].seats.length : 0;
export function projectorCount(c: Car) {
  const limit = projectorLimit(c.model);
  return Math.min(limit, c.lampFit.count ?? (c.lampFit.insert === 'Matrix' ? limit : 2));
}

// Reuse the real lens outline for the seal and the running light. The mask is
// owned by the shared source geometry and released when that car is evicted.
function surround(g: T.BufferGeometry, spec: ProjectorProfile) {
  const frame = lampFrame(g, spec.axis);
  const mask = frame && lampMask(frame);
  if (!mask) return;
  const { w, h, data, min } = mask;
  const map = new T.DataTexture(data, w, h, T.RGFormat);
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const uv = new T.Vector4(750 / w, 750 / h, (2 - 750 * min.x) / w, (2 - 750 * min.y) / h);
  // A flat normal per source face makes ceiling panels look fractured. Weld
  // only duplicate lens positions. Neither aperture nor sampling depth moves.
  const copy = new T.BufferGeometry();
  copy.setAttribute('position', g.attributes.position);
  copy.setIndex(g.index);
  const skin = mergeVertices(copy, 0.000001);
  skin.computeVertexNormals();
  skin.userData.shared = true;
  const release = () => {
    g.removeEventListener('dispose', release);
    masks.delete(g);
    map.dispose();
    skin.dispose();
  };
  g.addEventListener('dispose', release);
  return { map, skin, uv, u: frame.u, v: frame.v };
}
const masks = new WeakMap<T.BufferGeometry, NonNullable<ReturnType<typeof surround>>>();
function housing(g: T.BufferGeometry, spec: ProjectorProfile, c: Car, original = false) {
  const field = masks.get(g) ?? surround(g, spec);
  if (!field) return;
  masks.set(g, field);
  const shell = new T.MeshPhysicalMaterial({
    color: '#121b27',
    roughness: 0.23,
    metalness: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.135,
    side: T.DoubleSide,
    envMapIntensity: 0.42,
    emissive: headlampTint(c),
    emissiveIntensity: c.lamps ? 2.15 : 0.012,
  });
  const skyline = original && c.model === 'nissskyliner32gt-r';
  if (skyline) {
    shell.color.set('#87919c');
    shell.metalness = 0.75;
    shell.envMapIntensity = 0.76;
  }
  shell.name = 'Projector housing';
  shell.customProgramCacheKey = () => 'paired projector seal 2 ' + (original ? c.model : 'insert');
  shell.onBeforeCompile = (s) => {
    s.uniforms.projectorU = { value: field.u };
    s.uniforms.projectorV = { value: field.v };
    s.uniforms.projectorMap = { value: field.map };
    s.uniforms.projectorUV = { value: field.uv };
    s.vertexShader =
      'uniform vec3 projectorU, projectorV; varying vec2 lampPoint;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec3 lensSide=vec3(position.xy,abs(position.z));
    lampPoint=vec2(dot(lensSide,projectorU),dot(lensSide,projectorV));
  `,
      );
    s.fragmentShader =
      'uniform vec4 projectorUV; uniform sampler2D projectorMap; varying vec2 lampPoint;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 loc=lampPoint*projectorUV.xy+projectorUV.zw;
   vec2 shape=texture2D(projectorMap,loc).rg;
   float mm=shape.r*63.75;
   float aa=clamp(.5*fwidth(mm),.5,4.);
   float guide=(1.-smoothstep(2.8,2.8+aa,abs(mm-8.5)))*smoothstep(.05,.22,shape.g);
   float chrome=1.-smoothstep(.65,1.2+aa,abs(mm-3.6));
   float ribs=.5+.5*cos(1020.*lampPoint.x)*(1.-smoothstep(.001,.005,fwidth(lampPoint.x)));
   diffuseColor.rgb*=mix(.14,1.,smoothstep(1.,5.,mm));
   float reflector=smoothstep(10.,16.,mm)*(1.-smoothstep(16.,23.,mm));
   diffuseColor.rgb+=vec3(.81,.91,1.)*(.18*chrome+guide*(.25+.21*ribs)+.085*ribs*reflector);
   ${original ? reflectorFinish(c.model, spec) : ''}
   totalEmissiveRadiance*=guide;
  `,
      );
  };
  return { shell, skin: field.skin };
}

// Quarter-radius contact samples follow the change in normal across a curved
// lens. A turned section starts below the original skin, rises through the
// bezel and ends in a domed optical centre. All sockets share six draw calls.
export function fitProjectors(body: T.Group, c: Car) {
  const style = c.lampFit.insert;
  if (c.headlightStyle !== 'Stock') return;
  const original = !style || style === 'Original' || !projectorLimit(c.model);
  const profile = original ? stockPair(body, c.model) : undefined;
  const spec = original ? (profile?.spec ?? recoveredProjectors(body, c.model)) : seats[c.model];
  if (!spec) return;
  const skyline = original && c.model === 'nissskyliner32gt-r';
  const supra = original && c.model === 'toyogrsupraa90';
  const lens = body.getObjectByName(spec.lens);
  if (!(lens instanceof T.Mesh) || !lens.visible) return;
  const fitted = projectors(lens.geometry, spec);
  if (!fitted) return;
  const backing = housing(lens.geometry, spec, c, original);
  if (!backing) return;
  const tint = headlampTint(c);
  const silver = new T.MeshStandardMaterial({ color: '#ccd6e1', metalness: 0.92, roughness: 0.19 });
  const metal = new T.MeshStandardMaterial({
    color: bezelColour(c.frontBezel, c.paint),
    metalness: 0.68,
    roughness: 0.26,
  });
  const dark = new T.MeshStandardMaterial({ color: '#080b12', metalness: 0.45, roughness: 0.24 });
  const ring = new T.MeshStandardMaterial({
    color: tint.clone().multiplyScalar(0.58),
    emissive: tint,
    emissiveIntensity: c.lamps ? 2.54 : 0.024,
    metalness: 0.24,
    roughness: 0.22,
  });
  const optic = new T.MeshPhysicalMaterial({
    color: tint.clone().lerp(new T.Color('#0b2038'), 0.92),
    metalness: 0.49,
    roughness: 0.11,
    clearcoat: 1,
    clearcoatRoughness: 0.065,
    emissive: tint,
    emissiveIntensity: c.lamps ? 1.06 : 0.008,
  });
  const core = new T.MeshPhysicalMaterial({
    color: '#405772',
    roughness: 0.18,
    metalness: 0.7,
    clearcoat: 1,
    emissive: tint,
    emissiveIntensity: c.lamps ? 3.1 : 0.022,
  });
  const batches = new Map<T.Material, number[]>();
  function lathe({ centre, side, rings, aim, r }: ProjectorSeat, index: number) {
    const reflector = original && !supra && count > 1 && index === 0;
    const stretch = skyline && reflector ? 1.32 : 1;
    const matrix = style === 'Matrix' || reflector || supra;
    const point = (k: number, f: number, mm: number) => {
      const angle = (k * 2 * Math.PI) / steps;
      const a = Math.abs(Math.cos(angle)),
        b = Math.abs(Math.sin(angle));
      // A superellipse stays inside the circular clearance envelope.
      const t = 4 * f * (matrix ? 0.78 / Math.pow(a ** 5 + b ** 5, 0.2) : 1);
      const i = Math.min(3, Math.floor(t));
      const p = i ? rings[i - 1][k] : centre;
      const v = p.clone().lerp(rings[i][k], t - i);
      if (stretch !== 1) {
        const axis = new T.Vector3(aim.z, 0, -aim.x).normalize();
        v.addScaledVector(axis, v.clone().sub(centre).dot(axis) * (stretch - 1));
      }
      return v.addScaledVector(aim, 0.001 * mm * Math.min(1, r / 0.03) - (original ? 0.014 : 0));
    };
    let prev = Array.from({ length: steps }, (_, k) => point(k, 1, -1.4));
    function turn(mat: T.Material, f: number, mm: number, alternate?: (k: number) => T.Material) {
      const next = prev.map((_, k) => point(k, f, mm));
      for (let k = 0; k < steps; k++) {
        const m = alternate?.(k) ?? mat;
        if (!batches.has(m)) batches.set(m, []);
        const data = batches.get(m)!;
        const j = (k + 1) % steps;
        const [a, b] = side > 0 ? [k, j] : [j, k];
        data.push(...prev[a].toArray(), ...prev[b].toArray(), ...next[a].toArray());
        if (f) data.push(...prev[b].toArray(), ...next[b].toArray(), ...next[a].toArray());
      }
      prev = next;
    }
    turn(dark, 0.985, 2.5);
    turn(silver, 0.95, 3.3);
    turn(original && skyline ? silver : metal, 0.83, 4.7);
    if (reflector) {
      turn(metal, 0.78, 4.1);
      turn(silver, 0.64, 2.8, (k) => (k % 3 === 0 ? metal : silver));
      turn(silver, 0.35, 0.95, (k) => (k % 3 === 1 ? metal : silver));
      turn(dark, 0.25, 0.75);
      turn(silver, 0.18, 2.8);
      turn(core, 0, 4.7);
      return;
    }
    const alternate = (k: number) => {
      if (original) return k % 4 === 1 ? silver : metal;
      if (style === 'Halo rings') return ring;
      if (style === 'Split arcs') return k % 16 > 2 && k % 16 < 13 ? ring : dark;
      if (matrix) return k % 8 === 0 ? dark : ring;
      return metal;
    };
    turn(original || style === 'Crystal' ? silver : metal, 0.8, 5.05);
    turn(metal, 0.71, 4.85, alternate);
    turn(dark, 0.66, 2.3);
    turn(silver, 0.515, 4.6);
    turn(dark, 0.47, 4.7);
    turn(optic, 0.43, 6.4);
    turn(optic, 0.31, 8.3);
    turn(optic, 0.21, 9);
    turn(core, 0, 9.5);
  }
  // Keep the bank together as its size changes. A pair at opposite
  // ends of a four-pod lens leaves a large blank space in the middle.
  const count = original ? spec.seats.length : projectorCount(c);
  const order = spec.seats.map((_, i) => i).sort((i, j) => spec.seats[i][0] - spec.seats[j][0]);
  let best = -Infinity,
    start = 0;
  for (let i = 0; i <= order.length - count; i++) {
    const pods = order.slice(i, i + count).map((j) => spec.seats[j]);
    const width = pods.at(-1)![0] - pods[0][0];
    const score =
      pods.reduce((sum, p) => sum + p[2], 0) -
      0.15 * width -
      0.008 * Math.abs(2 * i + count - order.length);
    if (score > best) {
      best = score;
      start = i;
    }
  }
  for (const index of order.slice(start, start + count)) {
    lathe(fitted[index * 2], index);
    lathe(fitted[index * 2 + 1], index);
  }
  const group = new T.Group();
  group.name = 'Fitted optics';
  for (const [material, data] of batches) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(data, 3));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.name = 'Projector ' + (original ? 'Original' : style);
    mesh.userData.tab = 'Lights';
    group.add(mesh);
  }
  lens.material = backing.shell;
  lens.geometry = original ? stockCover(group, backing.skin, spec, c) : backing.skin;
  if (original) {
    removeInnerBowls(body, c.model);
    group.userData.count = count;
    for (const seat of fitted.slice(-2)) {
      const source = new T.Object3D();
      source.position.copy(seat.centre);
      source.userData.emitter = true;
      group.add(source);
    }
  }
  lens.add(group);
  return group;
}
