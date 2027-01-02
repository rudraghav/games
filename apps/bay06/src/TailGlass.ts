import * as T from 'three';
import { fillLensTriangle, lensDistances } from './OpticalField';

type Field = { map: T.DataTexture; uv: T.Vector4; rear: number; maxDepth: number };
const fields = new WeakMap<T.BufferGeometry, Field | null>();

// Fold a small amount of depth into the lateral axis, so the ribs and
// edge shading continue around the quarter panel. Project the triangle
// union rather than using one ellipse for two sides and a centre lamp.
function project(g: T.BufferGeometry): Field | null {
  const pos = g.attributes.position,
    ix = g.index;
  const count = ix?.count ?? pos?.count;
  if (!pos || !count || count % 3 || count > 240000) return null;
  let rear = -Infinity,
    front = Infinity,
    bottom = Infinity,
    top = -Infinity;
  for (let i = 0; i < count; i++) {
    const j = ix ? ix.getX(i) : i;
    const x = pos.getX(j),
      y = pos.getY(j);
    rear = Math.max(rear, x);
    front = Math.min(front, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
  }
  const rise = top - bottom;
  // Only profile upright, rear-mounted lens panels in vehicle coordinates.
  if (!(
    front > 0.22 &&
    rear < 6.5 &&
    rear - front < 0.96 &&
    bottom > 0.1 &&
    top < 3.9 &&
    rise >= 0.014 &&
    rise < 0.98
  ))
    return null;
  const u = (i: number) => pos.getZ(i) * (1 + 0.52 * (rear - pos.getX(i)));
  let left = Infinity,
    right = -Infinity;
  for (let i = 0; i < count; i++) {
    const z = u(ix ? ix.getX(i) : i);
    left = Math.min(left, z);
    right = Math.max(right, z);
  }
  const span = right - left;
  if (!(span >= 0.022 && span < 3.95)) return null;
  const w = T.MathUtils.clamp(Math.ceil(span * 600) + 4, 36, 1024);
  const h = T.MathUtils.clamp(Math.ceil(rise * 720) + 4, 20, 256);
  const px = (i: number) => 1.5 + ((u(i) - left) * (w - 3)) / span;
  const py = (i: number) => 1.5 + ((pos.getY(i) - bottom) * (h - 3)) / rise;
  const field = new Float32Array(w * h);
  for (let i = 0; i < count; i += 3) {
    const a = ix ? ix.getX(i) : i,
      b = ix ? ix.getX(i + 1) : i + 1,
      c = ix ? ix.getX(i + 2) : i + 2;
    fillLensTriangle(field, 0, w, px(a), py(a), px(b), py(b), px(c), py(c));
  }
  const data = new Uint8Array(w * h * 2);
  lensDistances(field, data, 0, w, h, (span * 1000) / (w - 3), (rise * 1000) / (h - 3));
  let maxDepth = 0,
    covered = 0;
  for (let i = 0; i < data.length; i += 2) {
    if (data[i]) covered++;
    maxDepth = Math.max(maxDepth, data[i] / 4);
  }
  if (maxDepth < 5 || covered < 50) return null;
  const map = new T.DataTexture(data, w, h, T.RGFormat);
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  // A projected fragment at a lattice point must land on its texel centre.
  const sx = (w - 3) / (span * w),
    sy = (h - 3) / (rise * h);
  const uv = new T.Vector4(sx, sy, 2 / w - left * sx, 2 / h - bottom * sy);
  return { map, uv, rear, maxDepth };
}

export function tailField(geometry: T.BufferGeometry) {
  if (fields.has(geometry)) return fields.get(geometry);
  const field = project(geometry);
  fields.set(geometry, field);
  if (field) {
    const release = () => {
      geometry.removeEventListener('dispose', release);
      fields.delete(geometry);
      field.map.dispose();
    };
    geometry.addEventListener('dispose', release);
  }
  return field;
}

// Only apply to the reviewed materials that reached the original red-lamp
// branch after role binding. Reject painted, mixed and textured buffers.
export function tailRole(id: string, name: string, source: T.Material, geometry: T.BufferGeometry) {
  if (name === 'taillight_recovered' || name === 'taillight_section') return 'red';
  if (id === 'r34') {
    if (name === 'taillight_rear_light_glassset_37' && geometry.attributes.position.count === 5775)
      return 'red';
    if (
      name === 'taillight_rear_light_glassset_37.001' &&
      geometry.attributes.position.count === 1436
    )
      return 'amber';
    if (
      name === 'taillight_rear_light_glassset_001_40' &&
      geometry.attributes.position.count === 827
    )
      return 'fog';
    if (
      name === 'taillight_rear_light_glassset_001_40.001' &&
      geometry.attributes.position.count === 801
    )
      return 'reverse';
    return;
  }
  if (id === 'fiapanda' && name === 'indicator_rear') return 'amber';
  if (
    (id === 'fiapanda' && /^taillight_(upper|lower)$/.test(name)) ||
    (id === 'cheblazerk5' && /^taillight_(left|right)$/.test(name))
  )
    return 'red';
  if (
    !/^taillight_(?:\d+|rear\d*|cover|upper|lower|high|stop|centre|lens|lenses|reflectors?)$/.test(
      name,
    )
  )
    return;
  if (
    !(source instanceof T.MeshStandardMaterial) ||
    source.name !== 'taillight' ||
    source.map ||
    source.transparent ||
    source.vertexColors ||
    geometry.attributes.color
  )
    return;
  const { r, g, b } = source.color;
  if (r < 0.2 || r < 4 * Math.max(g, b)) return;
  return 'red';
}

export function tailGlass(id: string, node: T.Mesh, lit: boolean) {
  if (Array.isArray(node.material) || !node.visible) return;
  const role = tailRole(id, node.name, node.material, node.geometry);
  if (!role) return;
  const field = tailField(node.geometry);
  if (!field) return;
  const reverse = role === 'reverse',
    amber = role === 'amber';
  const glass = new T.MeshPhysicalMaterial({
    color: reverse ? '#c8cdd0' : amber ? '#ec7c25' : '#ce1020',
    metalness: 0.31,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.105,
    side: T.DoubleSide,
    envMapIntensity: 0.88,
    emissive: '#ff0710',
    emissiveIntensity: lit && role === 'red' ? 0.79 : 0,
  });
  glass.name = 'Prismatic tail lens';
  glass.customProgramCacheKey = () => 'tail facets 1';
  glass.onBeforeCompile = (s) => {
    s.uniforms.tailUV = { value: field.uv };
    s.uniforms.tailDepth = { value: field.rear };
    s.uniforms.tailMask = { value: field.map };
    s.uniforms.tailRadius = { value: field.maxDepth };
    s.vertexShader =
      'uniform float tailDepth; varying vec2 tailLocal;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      tailLocal=vec2(position.z*(1.+.52*(tailDepth-position.x)),position.y);
    `,
      );
    s.fragmentShader =
      'varying vec2 tailLocal; uniform vec4 tailUV; uniform sampler2D tailMask; uniform float tailRadius;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 shell=texture2D(tailMask,tailLocal*tailUV.xy+tailUV.zw).rg;
      float mm=shell.r*63.75;
      float fade=smoothstep(0.3,min(5.2,tailRadius*.55),mm);
      vec2 cells=tailLocal*vec2(237.,281.);
      vec2 fw=fwidth(cells);
      float aa=1.-smoothstep(.22,.77,max(fw.x,fw.y));
      vec2 waves=cos(6.2831853*cells);
      float prisms=.5+.21*aa*(waves.x+waves.y);
      float rib=.5+.5*cos(0.79*mm)*(1.-smoothstep(1.,4.,fwidth(mm)));
      float rim=exp(-.35*abs(mm-4.8));
      float core=smoothstep(.01,.9,mm/min(tailRadius,43.));
      float facets=(.15+.50*prisms+.26*rib+.43*core+.21*rim);
      diffuseColor.rgb*=mix(.105,facets,fade);
      diffuseColor.rgb+=vec3(.07,.035,.021)*aa*pow(prisms,6.)*fade;
      totalEmissiveRadiance *= fade*(.08+.82*core+.47*rib+.57*prisms+.17*rim);
    `,
      );
  };
  return glass;
}
