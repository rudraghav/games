import * as T from 'three';

export const brakeRotors = [
  'Drilled',
  'Plain',
  'Slotted',
  'J-hook',
  'Drilled and slotted',
  'Wave',
  'Carbon ceramic',
] as const;
type Rotor = (typeof brakeRotors)[number];

const tau = Math.PI * 2;
type Row = [radius: number, depth: number, tint?: number];
const radial = (r: number, a: number) => new T.Vector2(r * Math.cos(a), r * Math.sin(a));

// Batch by finish, including bevels, bores, pins and vane edges. XY is
// relative to the rim radius, Z is wheel-local depth in metres.
class Casting {
  positions: number[] = [];
  indices: number[] = [];
  colors: number[] = [];

  point(p: T.Vector2, z: number, tint = 1) {
    this.positions.push(p.x, p.y, z);
    this.colors.push(tint, tint, tint);
    return this.colors.length / 3 - 1;
  }

  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d);
  }

  // Sweep a radial section around the hub, or around one of the fasteners.
  turn(rows: Row[], steps = 64, offset = new T.Vector2()) {
    const base = this.positions.length / 3;
    for (let i = 0; i < steps; i++) {
      const angle = (tau * i) / steps;
      for (const [r, z, tint] of rows) this.point(radial(r, angle).add(offset), z, tint);
      const a = base + i * rows.length,
        b = base + ((i + 1) % steps) * rows.length;
      for (let j = 1; j < rows.length; j++) this.quad(a + j - 1, a + j, b + j, b + j - 1);
    }
  }

  put(parent: T.Group, name: string, color: string, metalness: number, roughness: number) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const mat = new T.MeshStandardMaterial({ color, metalness, roughness, vertexColors: true });
    if (name === 'Friction ring') {
      // Pad wear is concentric about the hub. Fade fine grooves when
      // projected below a pixel to avoid sparkle on distant wheels.
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec2 brakeUV;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nbrakeUV=position.xy;',
          );
        shader.fragmentShader =
          'varying vec2 brakeUV;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          float track=length(brakeUV);
          float detail=1.0-smoothstep(0.002,0.009,fwidth(track));
          float wear=0.76+0.09*sin(105.0*track)+detail*(0.14*sin(track*340.0)+0.09*cos(track*617.0));
          diffuseColor.rgb*=wear;`,
          );
      };
    }
    const mesh = new T.Mesh(g, mat);
    mesh.name = name;
    mesh.userData.tab = 'Wheels';
    parent.add(mesh);
  }
}

// Cut one sector and repeat its indexed faces. Round bores have a deep
// cylindrical wall. The hooks and slots have a shallow recessed floor.
function frictionRing(
  steel: Casting,
  graphite: Casting,
  style: Rotor,
  inner: number,
  outer: number,
  z: number,
) {
  const ceramic = style === 'Carbon ceramic',
    wave = style === 'Wave';
  const sectors = style === 'Drilled' ? 18 : ceramic ? 20 : 12;
  const angle = tau / sectors;
  const arc = wave ? 8 : Math.ceil(72 / sectors);
  const outline: T.Vector2[] = [],
    cuts: T.Vector2[][] = [];
  for (let i = 0; i <= arc; i++) {
    const depth = wave ? 0.019 * (1 + Math.cos((tau * i) / arc)) : 0;
    outline.push(radial(outer - 0.009 - depth, angle * (i / arc - 0.5)));
  }
  for (let i = arc; i >= 0; i--) outline.push(radial(inner, angle * (i / arc - 0.5)));
  const at = (f: number) => T.MathUtils.lerp(inner, outer, f);
  const drill = (f: number, a: number, r: number) => {
    const center = radial(at(f), angle * a);
    cuts.push(Array.from({ length: 8 }, (_, i) => radial(r, (tau * i) / 8).add(center)));
  };
  if (style === 'Drilled' || ceramic || wave) {
    drill(0.23, -0.23, 0.016);
    drill(0.49, -0.08, 0.016);
    drill(0.77, 0.16, 0.016);
    if (ceramic) drill(0.65, 0.36, 0.012);
  }
  if (style === 'Drilled and slotted') {
    drill(0.3, -0.3, 0.016);
    drill(0.69, -0.18, 0.016);
  }
  const drillCount = cuts.length;
  if (style === 'Slotted' || style === 'Drilled and slotted' || style === 'J-hook') {
    const hook = style === 'J-hook';
    const path = hook
      ? [
          [0.22, -0.06],
          [0.17, -0.14],
          [0.16, -0.25],
          [0.21, -0.3],
          [0.28, -0.28],
          [0.23, -0.23],
          [0.24, -0.16],
          [0.35, -0.09],
          [0.9, 0.06],
          [0.92, 0.12],
          [0.89, 0.14],
          [0.34, -0.02],
        ]
      : [
          [0.12, -0.085],
          [0.1, -0.05],
          [0.12, -0.015],
          [0.53, 0.094],
          [0.87, 0.26],
          [0.91, 0.246],
          [0.91, 0.196],
          [0.56, 0.026],
        ];
    cuts.push(path.map(([f, a]) => radial(at(f), angle * a)));
  }
  const triangles = T.ShapeUtils.triangulateShape(outline, cuts);
  const floor = cuts.length > drillCount ? T.ShapeUtils.triangulateShape(cuts[drillCount], []) : [];
  const points = outline.concat(...cuts);
  const origin = new T.Vector2();
  for (let i = 0; i < sectors; i++) {
    const rotate = (p: T.Vector2) => p.clone().rotateAround(origin, angle * i);
    const base = steel.positions.length / 3;
    for (const p of points) steel.point(rotate(p), z);
    for (const [a, b, c] of triangles) steel.indices.push(base + a, base + b, base + c);
    for (const [index, cut] of cuts.entries()) {
      const hole = index < drillCount;
      const bottom = z - (hole ? 0.011 : 0.0024);
      const base = graphite.positions.length / 3;
      for (const p of cut) {
        const q = rotate(p);
        graphite.point(q, z, 0.55);
        graphite.point(q, bottom, 0.12);
      }
      // Viewed from the open end of the recess, wall normals point inwards.
      const clockwise = T.ShapeUtils.isClockWise(cut);
      for (let j = 0; j < cut.length; j++) {
        const a = base + 2 * j,
          b = base + 2 * ((j + 1) % cut.length);
        if (clockwise) graphite.quad(a, a + 1, b + 1, b);
        else graphite.quad(a, b, b + 1, a + 1);
      }
      if (!hole)
        for (const [a, b, c] of floor)
          graphite.indices.push(base + 2 * a + 1, base + 2 * b + 1, base + 2 * c + 1);
    }
    // Two plates with a ventilated edge and 36-48 radial bridges.
    for (let j = 0; j <= arc; j++) {
      const p = rotate(outline[j]);
      // The unworn outer lip stands proud of the swept braking track.
      const base = steel.point(p, z, 0.58);
      const edge = p.clone().setLength(p.length() + 0.009);
      steel.point(p.clone().lerp(edge, 0.55), z + 0.00055, 1.27);
      steel.point(edge, z - 0.0005, 0.93);
      steel.point(edge, z - 0.005, 0.53);
      steel.point(edge, z - 0.012, 0.47);
      steel.point(edge, z - 0.017, 0.41);
      if (j) {
        for (const k of [0, 1, 2, 4]) {
          const a = base + k;
          steel.quad(a - 6, a - 5, a + 1, a);
        }
      }
      if (j < arc && j % 2 === 0) {
        const depth = edge.length() - 0.006;
        const a = graphite.point(p.clone().setLength(depth), z - 0.005, 1.45);
        graphite.point(p.clone().setLength(depth), z - 0.012, 1.45);
        const q = p.clone().rotateAround(origin, 0.038).setLength(depth);
        graphite.point(q, z - 0.012, 1.45);
        graphite.point(q, z - 0.005, 1.45);
        graphite.quad(a, a + 1, a + 2, a + 3);
      }
    }
  }
}

function fastener(alloy: Casting, at: T.Vector2, r: number, z: number) {
  const first = alloy.positions.length / 3;
  alloy.turn(
    [
      [0.38 * r, z, 0.04],
      [0.4 * r, z + 0.002, 0.15],
      [0.82 * r, z + 0.002],
      [r, z + 0.001],
      [r, z - 0.001, 0.4],
    ],
    6,
    at,
  );
  // Recessed hex socket with a dark floor, including over painted metal.
  for (let i = 1; i < 5; i++) alloy.indices.push(first, first + 5 * i, first + 5 * (i + 1));
}

// A single curved C section wraps around the disc, leaving the friction
// track free between the two jaws. Scallops follow the piston housings.
function caliper(
  enamel: Casting,
  alloy: Casting,
  graphite: Casting,
  outer: number,
  z: number,
  rear: boolean,
) {
  const angle = rear ? Math.PI - 0.19 : 0.19;
  const span = rear ? 0.48 : 0.565;
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = (2 * i) / steps - 1,
      a = angle + span * t;
    const end = T.MathUtils.smoothstep(Math.abs(t), 0.75, 1);
    const rib = 0.5 + 0.5 * Math.cos(Math.PI * t * (rear ? 4 : 6));
    const lo = outer - 0.242 + 0.059 * end - 0.021 * rib;
    // Leave the visible friction pad just shy of the swept face.
    if (i > 0 && i < steps) {
      const p = graphite.point(radial(lo - 0.014, a), z + 0.0004, 0.4);
      graphite.point(radial(lo - 0.014, a), z + 0.0028, 0.74);
      graphite.point(radial(lo + 0.026, a), z + 0.0028, 0.58);
      if (i > 1) {
        graphite.quad(p - 3, p - 2, p + 1, p);
        graphite.quad(p - 2, p - 1, p + 2, p + 1);
      }
    }
    const hi = outer + 0.094 - 0.041 * end;
    const top = z + 0.0195 - 0.005 * end;
    const section: Row[] = [
      [lo, z + 0.004, 0.56],
      [lo, top - 0.005, 0.78],
      [lo + 0.021, top - 0.001],
      [lo + 0.046, top],
      [outer - 0.049, top],
      [outer - 0.028, top - 0.001],
      [outer - 0.011, top - 0.004],
      [hi - 0.017, top - 0.004, 0.94],
      [hi, top - 0.008, 0.75],
      [hi, z - 0.022, 0.55],
      [hi - 0.019, z - 0.027, 0.48],
      [lo + 0.025, z - 0.027, 0.43],
      [lo, z - 0.025, 0.36],
      [lo, z - 0.019, 0.41],
      [outer + 0.017, z - 0.019, 0.45],
      [outer + 0.017, z + 0.002, 0.52],
      [lo + 0.012, z + 0.002, 0.48],
    ];
    const n = section.length,
      base = enamel.positions.length / 3;
    for (const [r, depth, tint] of section) enamel.point(radial(r, a), depth, tint);
    if (i)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        enamel.quad(base - n + j, base - n + k, base + k, base + j);
      }
    if (i === 0 || i === steps) {
      const cap = section.map(([r, h]) => new T.Vector2(r, h));
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(cap, []))
        enamel.indices.push(base + a, base + (i ? c : b), base + (i ? b : c));
    }
  }
  for (const s of [-1, 1]) {
    fastener(alloy, radial(outer - 0.132, angle + span * 0.72 * s), 0.021, z + 0.0195);
    fastener(alloy, radial(outer + 0.012, angle + span * 0.46 * s), 0.017, z + 0.0155);
  }
  // Raised, unbranded machining marks in the centre of the casting.
  for (const d of [-0.095, 0, 0.095]) {
    const a = angle + d;
    const j = alloy.point(radial(outer - 0.182, a), z + 0.0202);
    alloy.point(radial(outer - 0.076, a + 0.04), z + 0.0202);
    alloy.point(radial(outer - 0.076, a + 0.083), z + 0.0202);
    alloy.point(radial(outer - 0.182, a + 0.043), z + 0.0202);
    alloy.quad(j, j + 1, j + 2, j + 3);
  }
}

export function buildBrakeKit(
  mount: T.Group,
  radius: number,
  sign: number,
  rear: boolean,
  paint: string,
  style: Rotor = 'Drilled',
) {
  const kit = new T.Group();
  kit.name = 'Brake kit';
  kit.scale.set(sign * radius, radius, 1);
  mount.add(kit);
  const graphite = new Casting(),
    steel = new Casting(),
    alloy = new Casting(),
    enamel = new Casting();
  const outer = rear ? 0.698 : 0.764,
    inner = rear ? 0.37 : 0.414;
  // The deepest swept cast extends inward by .052 radii. The legacy
  // rectangular spokes have a fixed back lip plus an axial tilt.
  const z = -Math.max(0.019, radius * 0.062) - 0.022;
  frictionRing(steel, graphite, style, inner, outer, z);
  // Dish behind the vent slots closes the barrel. Keep a small air gap
  // between the rotor and the backing plate even on the widest casts.
  graphite.turn([
    [0.04, z - 0.029, 0.35],
    [0.83, z - 0.029, 0.36],
    [0.908, -0.066, 0.56],
  ]);
  graphite.turn([
    [0.035, -0.022],
    [inner - 0.134, -0.022],
    [inner - 0.091, z + 0.004],
    [inner - 0.021, z + 0.004],
    [inner, z + 0.002],
    [inner, z - 0.017, 0.5],
  ]);
  alloy.turn([
    [inner - 0.016, z + 0.004],
    [inner - 0.007, z + 0.005],
    [inner, z + 0.002],
  ]);
  for (let i = 0; i < 10; i++)
    fastener(alloy, radial(inner - 0.053, (tau * i) / 10), 0.018, z + 0.004);
  caliper(enamel, alloy, graphite, outer, z, rear);
  const ceramic = style === 'Carbon ceramic';
  steel.put(
    kit,
    'Friction ring',
    ceramic ? '#696862' : '#918f89',
    ceramic ? 0.31 : 0.79,
    ceramic ? 0.66 : 0.39,
  );
  graphite.put(kit, 'Rotor hat and vents', '#47494e', 0.68, 0.5);
  alloy.put(kit, 'Floating fasteners', '#d9dcdf', 0.86, 0.26);
  enamel.put(kit, 'Brake caliper', paint, 0.32, 0.24);
  return kit;
}
