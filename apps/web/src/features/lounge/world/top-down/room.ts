import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MirroredRepeatWrapping,
  Object3D,
  PlaneGeometry,
  RepeatWrapping,
  Shape,
  ShaderMaterial,
  ShapeGeometry,
  TextureLoader,
  Vector2,
  Vector4,
  type Material,
  type Texture,
} from 'three';
import type { LoungeWorld } from '../lounge-world';
import { paintedColour } from '../salon-colour';
import { rollBall, scuttle, type Ball, type Pushed } from '../model/top-down-play';
import { isTopDown, within, type Ground, type Item, type Line, type TopDownPlan } from '../model/top-down';
import type { Point, Rect } from '../model/layout';
import { sheets } from './art';
import { buildEvening, halo } from './evening';
import { buildSnow, buildTracks } from './tracks';

/**
 * Draws a room seen from straight above, from its plan: what lies around it, areas of painted
 * ground, walls, painted objects with their shadows, and whatever hangs over people's heads.
 * Everything shows in its painted colour, with no lamps to work out, so a phone draws it easily.
 */
const ART = '/lounge-top-down';
/** How many units of floor one repeat of a ground covers. */
const span: Record<Ground, number> = { sand: 9, grass: 7, deck: 4.2, stone: 6.4, snow: 9, ice: 10, cobble: 5 };
/** How strongly a trodden path shows. */
const WORN = 0.2;
/** The dark edge a ground throws on what it lies on. Snow's is blue. */
const edge: Partial<Record<Ground, string>> = { snow: '#6f83b5', ice: '#6f83b5' };
/** Where the sun is: every shadow falls down and to the right on screen. */
const SUN = { right: 0.42, down: 0.62 };

const vertex = /* glsl */ `
  attribute vec4 cell;
  attribute float shown;
  varying vec2 vUv;
  varying vec2 at;
  varying float vShown;
  void main() {
    vUv = cell.xy + uv * cell.zw;
    vShown = shown;
    vec4 world = instanceMatrix * vec4(position, 1.0);
    at = world.xz;
    gl_Position = projectionMatrix * modelViewMatrix * world;
  }
`;
const paint = /* glsl */ `
  uniform sampler2D map;
  #ifdef EVENING
  uniform sampler2D night;
  uniform vec4 region;
  #endif
  varying vec2 vUv;
  varying vec2 at;
  varying float vShown;
  void main() {
    vec4 colour = texture2D(map, vUv, -0.6);
    #ifdef EVENING
    vec2 lit = (at - region.xy) / region.zw;
    colour.rgb *= texture2D(night, vec2(lit.x, 1.0 - lit.y)).rgb;
    #endif
    gl_FragColor = vec4(colour.rgb, colour.a * vShown);
    if (gl_FragColor.a < 0.01) discard;
  }
`;
/** The same shape again, in one dark colour and out of focus. */
const shade = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying float vShown;
  void main() {
    float alpha = texture2D(map, vUv, 2.2).a * 0.3 * vShown;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(0.13, 0.1, 0.16, alpha);
  }
`;
const waterVertex = /* glsl */ `
  varying vec2 at;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    at = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
/** Calm water: one colour, and thin moving lines of light. */
const waterPaint = /* glsl */ `
  uniform vec3 deep;
  uniform vec3 light;
  uniform float time;
  uniform float size;
  uniform float strength;
  varying vec2 at;
  float lines(vec2 p, float t) {
    p += 0.55 * vec2(sin(p.y * 1.1 + t), cos(p.x * 1.3 - t * 0.8));
    p += 0.35 * vec2(sin(p.y * 2.3 - t * 0.7), cos(p.x * 2.1 + t));
    float a = abs(sin(p.x) + sin(p.y));
    return smoothstep(0.24, 0.0, a);
  }
  void main() {
    vec2 p = at * size;
    float glint = lines(p, time * 0.5) * 0.7 + lines(p * 1.7 + 4.0, -time * 0.4) * 0.4;
    float swell = 0.5 + 0.5 * sin(at.x * 0.16 + at.y * 0.23 + time * 0.2);
    gl_FragColor = vec4(mix(deep, light, clamp(glint * strength + swell * 0.12, 0.0, 1.0)), 1.0);
  }
`;
const shoreVertex = /* glsl */ `
  attribute float across;
  attribute float along;
  varying float vAcross;
  varying float vAlong;
  void main() {
    vAcross = across;
    vAlong = along;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
/** Shallow water, paler toward the sand, and two lines of foam that come and go. */
const shorePaint = /* glsl */ `
  uniform float time;
  varying float vAcross;
  varying float vAlong;
  void main() {
    float wave = 0.09 + 0.05 * sin(time * 0.7) + 0.022 * sin(vAlong * 0.9 + time * 0.5) + 0.014 * sin(vAlong * 2.3 - time * 0.4);
    float first = smoothstep(0.03, 0.0, abs(vAcross - wave));
    float inside = smoothstep(wave, wave - 0.02, vAcross);
    float further = 0.34 + 0.05 * sin(time * 0.55 + 1.4) + 0.03 * sin(vAlong * 0.6 - time * 0.3);
    float second = smoothstep(0.018, 0.0, abs(vAcross - further)) * 0.55 * (0.5 + 0.5 * sin(vAlong * 1.4));
    float shallow = pow(1.0 - vAcross, 1.5) * 0.85;
    vec3 colour = mix(vec3(0.6, 0.9, 0.86), vec3(1.0, 0.99, 0.95), clamp(first + second + inside * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(colour, clamp(max(shallow, max(first, second)), 0.0, 1.0));
  }
`;

const ringVertex = /* glsl */ `
  attribute float age;
  varying vec2 at;
  varying float vAge;
  void main() {
    at = uv * 2.0 - 1.0;
    vAge = age;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const ringPaint = /* glsl */ `
  varying vec2 at;
  varying float vAge;
  void main() {
    float ring = smoothstep(0.09, 0.0, abs(length(at) - 0.36 - 0.55 * vAge));
    gl_FragColor = vec4(1.0, 1.0, 1.0, ring * (1.0 - vAge) * 0.85);
  }
`;
/** What it is like to push each loose thing. */
const loose: Record<string, Pushed> = {
  ball: {},
  boulder: { radius: 0.95, drag: 2, kick: 3.6 },
  tube: { radius: 0.85, drag: 1, kick: 4.6 },
  car: { radius: 0.95, drag: 1.4, kick: 5 },
  puck: { radius: 0.4, drag: 0.35, kick: 6 },
};
/** Which car someone drives: always the same one, whoever is looking. */
const cars = ['car-coral', 'car-teal', 'car-mustard'];
const carOf = (id: string) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 997, 7) % cars.length;
const DRIVERS = 24;
/** How many people can ripple at once, and the size of the fireworks. */
const RIPPLES = 24;
const BURSTS = 9;
const SPARKS = 26;

const helper = new Object3D();
const flat = -Math.PI / 2;

function shapeOf(points: Line) {
  // The plane is laid down after: screen up is north, so depth is turned over here.
  return new Shape(points.map(([x, z]) => new Vector2(x, -z)));
}

function outward(points: Line) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[(i + 1) % points.length];
    area += ax * bz - bx * az;
  }
  const side = area > 0 ? 1 : -1;
  return points.map((_, i) => {
    const [ax, az] = points[(i + points.length - 1) % points.length];
    const [bx, bz] = points[(i + 1) % points.length];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    return [((bz - az) / length) * side, (-(bx - ax) / length) * side] as const;
  });
}

/** A band that follows the edge of a shape, from `from` to `to` units outside it. */
function band(points: Line, from: number, to: number) {
  const out = outward(points);
  const position: number[] = [];
  const across: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  let run = 0;
  for (let i = 0; i <= points.length; i++) {
    const k = i % points.length;
    const [x, z] = points[k];
    const [nx, nz] = out[k];
    if (i) {
      const [px, pz] = points[i - 1];
      run += Math.hypot(x - px, z - pz);
    }
    position.push(x + nx * from, -(z + nz * from), 0, x + nx * to, -(z + nz * to), 0);
    across.push(0, 1);
    along.push(run, run);
    if (i) {
      const a = i * 2 - 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  // Stretch the length to a whole number of waves, so the foam meets itself where the line closes.
  const wave = 20 * Math.PI;
  const stretch = (Math.max(1, Math.round(run / wave)) * wave) / run;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('across', new Float32BufferAttribute(across, 1));
  geometry.setAttribute('along', new Float32BufferAttribute(along.map((length) => length * stretch), 1));
  geometry.setIndex(index);
  return geometry;
}

/** A soft edge: one colour that fades out across a band. */
function fadeMaterial(colour: string, strength: number, inward: boolean) {
  return new ShaderMaterial({
    uniforms: { colour: { value: paintedColour(colour) }, strength: { value: strength }, inward: { value: inward ? 1 : 0 } },
    vertexShader: shoreVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 colour;
      uniform float strength;
      uniform float inward;
      varying float vAcross;
      varying float vAlong;
      void main() {
        float k = mix(1.0 - vAcross, vAcross, inward);
        gl_FragColor = vec4(colour, k * k * strength);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
}

export async function buildTopDown(world: LoungeWorld, plan: TopDownPlan, anisotropy: number, facing: () => number) {
  const loader = new TextureLoader();
  const load = (name: string) =>
    new Promise<Texture>((resolve, reject) => loader.load(`${ART}/${name}.webp`, resolve, undefined, reject));
  const beyond = plan.beyond === 'sea' ? null : plan.beyond;
  const grounds = [...new Set([...plan.areas.map((area) => area.ground), ...(beyond ? [beyond.ground] : [])])];
  const id = isTopDown(world.zone.id) ? world.zone.id : 'beach';
  const [{ sheet, props }, art, ...painted] = await Promise.all([sheets[id](), load(id), ...grounds.map(load)]);
  const maps = new Map(grounds.map((ground, i) => [ground, painted[i]]));
  for (const map of [art, ...painted]) map.anisotropy = anisotropy;
  for (const [ground, map] of maps) {
    map.wrapS = MirroredRepeatWrapping;
    map.wrapT = ground === 'deck' ? RepeatWrapping : MirroredRepeatWrapping;
  }

  const room = new Group();
  const disposables: { dispose(): void }[] = [art, ...painted];
  const keep = <T extends { dispose(): void }>(item: T) => {
    disposables.push(item);
    return item;
  };
  /** Lay flat things on each other in the order they are given. */
  let layer = 0;
  const lay = (geometry: BufferGeometry, material: Material, order = -20 + layer * 0.01) => {
    // Ground never hides anything by depth. Each piece simply covers the ones laid before it.
    material.transparent = true;
    material.depthWrite = false;
    const mesh = new Mesh(keep(geometry), keep(material));
    mesh.rotation.x = flat;
    mesh.position.y = -0.3 + layer++ * 0.002;
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    room.add(mesh);
    return mesh;
  };
  const clocks: { value: number }[] = [];
  const clock = () => {
    const time = { value: 0 };
    clocks.push(time);
    return time;
  };
  const water = (deep: string, light: string, size: number, strength: number) =>
    new ShaderMaterial({
      uniforms: { deep: { value: paintedColour(deep) }, light: { value: paintedColour(light) }, time: clock(), size: { value: size }, strength: { value: strength } },
      vertexShader: waterVertex,
      fragmentShader: waterPaint,
    });

  const ground = (geometry: BufferGeometry, kind: Ground, tint = kind === 'grass' ? '#dff0dc' : '#ffffff') => {
    const uv = geometry.getAttribute('uv');
    const at = geometry.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / span[kind], at.getY(i) / span[kind]);
    lay(geometry, new MeshBasicMaterial({ map: maps.get(kind)!, color: paintedColour(tint) }));
  };

  // ---- What lies around the room: the sea and its shore, or more of the same ground
  if (beyond) ground(new PlaneGeometry(320, 320), beyond.ground, beyond.tint);
  else lay(new PlaneGeometry(320, 320), water('#2f9fae', '#7fd3d2', 0.42, 0.34));
  if (plan.coast)
    lay(
      band(plan.coast, -0.35, 5),
      new ShaderMaterial({ uniforms: { time: clock() }, vertexShader: shoreVertex, fragmentShader: shorePaint, transparent: true, depthWrite: false, side: DoubleSide }),
    );

  // ---- Ground. All borders of one kind go down before the ground that covers where they cross.
  for (let from = 0; from < plan.areas.length; ) {
    let to = from;
    while (to < plan.areas.length && plan.areas[to].ground === plan.areas[from].ground && plan.areas[to].tint === plan.areas[from].tint && !plan.areas[to].worn === !plan.areas[from].worn) to++;
    const areas = plan.areas.slice(from, to);
    if (areas[0].worn) {
      for (const { points, worn } of areas) {
        lay(new ShapeGeometry(shapeOf(points)), new MeshBasicMaterial({ color: paintedColour(worn!), opacity: WORN }));
        lay(band(points, 0, 1.5), fadeMaterial(worn!, WORN, false));
      }
      from = to;
      continue;
    }
    if (areas[0].ground !== 'sand') for (const { points } of areas) lay(band(points, 0, 0.7), fadeMaterial(edge[areas[0].ground] ?? '#3a2a1c', 0.3, false));
    for (const { points, rim } of areas)
      if (rim) lay(band(points, -0.05, rim.width), new MeshBasicMaterial({ color: paintedColour(rim.colour), side: DoubleSide }));
    for (const { points, ground: kind, tint } of areas) {
      ground(new ShapeGeometry(shapeOf(points)), kind, tint);
      if (kind === 'sand') lay(band(points, -1.5, 0), fadeMaterial('#c89a63', 0.5, true));
      if (kind === 'grass') lay(band(points, -1.1, 0), fadeMaterial('#3f6d2c', 0.35, true));
      if (kind === 'ice') lay(band(points, -1.6, 0), fadeMaterial('#ffffff', 0.7, true));
    }
    from = to;
  }

  // ---- Pools
  for (const { points, painted: drawn } of plan.pools) {
    if (drawn) continue;
    lay(band(points, 0, 0.62), new MeshBasicMaterial({ color: paintedColour('#fff6e4'), side: DoubleSide }));
    lay(new ShapeGeometry(shapeOf(points)), water('#38bccb', '#d5fbf6', 1.15, 0.6));
    lay(band(points, -0.7, 0), fadeMaterial('#12677c', 0.55, true));
  }

  // ---- The dance floor
  let tiles: InstancedMesh | null = null;
  if (plan.dance) {
    const { rect, tile } = plan.dance;
    const columns = Math.round((rect.maxX - rect.minX) / tile);
    const rows = Math.round((rect.maxZ - rect.minZ) / tile);
    lay(new ShapeGeometry(shapeOf([[rect.minX - 0.2, rect.minZ - 0.2], [rect.maxX + 0.2, rect.minZ - 0.2], [rect.maxX + 0.2, rect.maxZ + 0.2], [rect.minX - 0.2, rect.maxZ + 0.2]])), new MeshBasicMaterial({ color: paintedColour('#3b3350'), side: DoubleSide }));
    tiles = new InstancedMesh(keep(new PlaneGeometry(tile * 0.93, tile * 0.93)), keep(new MeshBasicMaterial({ transparent: true, depthWrite: false })), columns * rows);
    for (let i = 0; i < columns * rows; i++) {
      helper.position.set(rect.minX + ((i % columns) + 0.5) * tile, -0.3 + layer * 0.002, rect.minZ + (Math.floor(i / columns) + 0.5) * tile);
      helper.rotation.set(flat, 0, 0);
      helper.scale.set(1, 1, 1);
      helper.updateMatrix();
      tiles.setMatrixAt(i, helper.matrix);
      tiles.setColorAt(i, new Color());
    }
    layer++;
    tiles.renderOrder = -20 + layer * 0.01;
    tiles.frustumCulled = false;
    tiles.userData.columns = columns;
    room.add(keep(tiles));
  }

  // ---- Walls, from above: their shadow, then their top
  const wallShade = new MeshBasicMaterial({ color: paintedColour('#2c1d14'), opacity: 0.2, side: DoubleSide });
  const wallShadow = lay(new BufferGeometry(), wallShade);
  const shadeWalls = (yaw: number) => {
    const d = 0.75;
    const x = (Math.cos(yaw) * SUN.right + Math.sin(yaw) * SUN.down) * d;
    const z = (Math.cos(yaw) * SUN.down - Math.sin(yaw) * SUN.right) * d;
    wallShadow.geometry.dispose();
    wallShadow.geometry = keep(new ShapeGeometry(plan.walls.map((rect) => shapeOf(swept(rect, x, z)))));
  };
  for (const rect of plan.walls) {
    const top: Line = [[rect.minX, rect.minZ], [rect.maxX, rect.minZ], [rect.maxX, rect.maxZ], [rect.minX, rect.maxZ]];
    lay(new ShapeGeometry(shapeOf(top)), new MeshBasicMaterial({ color: paintedColour('#fbf1df'), side: DoubleSide }));
    lay(band(top, -0.07, 0), new MeshBasicMaterial({ color: paintedColour('#d9c3a0'), side: DoubleSide }));
  }

  // ---- Evening, footprints and snow
  const evening = plan.evening
    ? buildEvening(plan.evening, plan.items.find((item) => item.live === 'tree') ?? null, keep)
    : null;
  if (evening) room.add(evening.room);
  const soft = plan.areas[0].ground === 'sand' || plan.areas[0].ground === 'snow';
  const tracks = soft ? buildTracks(plan.areas, keep) : null;
  if (tracks) room.add(tracks.room);
  const snow = plan.snowfall ? buildSnow(keep) : null;
  if (snow) room.add(snow.room);

  // ---- Painted objects
  const finds = plan.finds.map((find, i): Item => ({ ...find, size: 0.72, upright: true, lift: 0.04, turn: i * 0.9, live: 'find' }));
  const under = [...plan.items.filter((item) => !item.over), ...finds];
  const over = plan.items.filter((item) => item.over);
  const sprites = (items: readonly Item[], shadow: boolean, order: number, height: number) => {
    const geometry = keep(new PlaneGeometry(1, 1));
    const cells = new Float32Array(items.length * 4);
    items.forEach((item, i) => {
      const [x, y, w, h] = props[item.art];
      cells.set([x / sheet.width, 1 - (y + h) / sheet.height, w / sheet.width, h / sheet.height], i * 4);
    });
    geometry.setAttribute('cell', new InstancedBufferAttribute(cells, 4));
    const shown = new InstancedBufferAttribute(new Float32Array(items.length).fill(1), 1);
    geometry.setAttribute('shown', shown);
    // Night falls on the ground as one layer. What is above that layer has to darken itself.
    const above = !shadow && height > 1 && evening;
    const material = keep(new ShaderMaterial({ defines: above ? { EVENING: '' } : {}, uniforms: { map: { value: art }, night: { value: evening?.picture ?? null }, region: { value: evening?.region ?? new Vector4() } }, vertexShader: vertex, fragmentShader: shadow ? shade : paint, transparent: true, depthWrite: false, side: DoubleSide }));
    const mesh = keep(new InstancedMesh(geometry, material, items.length));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    room.add(mesh);
    return { items, mesh, shown, shadow, height };
  };
  type Layer = ReturnType<typeof sprites>;
  const layers: Layer[] = [
    sprites(under, true, 1, 0.012),
    sprites(under, false, 1.1, 0.016),
    // A crown's shadow falls on people too. The crown itself is above everybody.
    sprites(over, true, 8, 0.5),
    sprites(over, false, 9, 2.2),
  ];
  // One car of each colour for everyone who might be driving at once. Unused ones have no size.
  const rink = world.zone.surfaces?.find((surface) => surface.kind === 'rink');
  const fleet = rink
    ? cars.flatMap((car) => Array.from({ length: DRIVERS }, (): Item => ({ art: car, x: 0, z: 0, size: 1.75, lift: 0.26 })))
    : [];
  const driven = rink ? [sprites(fleet, true, 1.52, 0.032), sprites(fleet, false, 1.54, 0.034)] : [];
  const headings = new Map<string, number>();
  const place = ({ items, mesh, shadow, height }: Layer, i: number, x: number, z: number, scale: number, turn: number, yaw: number) => {
    const item = items[i];
    const [, , w, h] = props[item.art];
    const lift = shadow ? (item.lift ?? 0.15) : 0;
    helper.position.set(
      x + (Math.cos(yaw) * SUN.right + Math.sin(yaw) * SUN.down) * lift,
      height,
      z + (Math.cos(yaw) * SUN.down - Math.sin(yaw) * SUN.right) * lift,
    );
    helper.rotation.set(flat, (item.upright ? yaw : 0) - turn, 0, 'YXZ');
    helper.scale.set(item.size * scale, ((item.size * h) / w) * scale, 1);
    helper.updateMatrix();
    mesh.setMatrixAt(i, helper.matrix);
  };
  const layAll = (yaw: number) => {
    for (const entry of layers) {
      entry.items.forEach((item, i) => place(entry, i, item.x, item.z, 1, item.turn ?? 0, yaw));
      entry.mesh.instanceMatrix.needsUpdate = true;
    }
  };

  // ---- Ripples round whoever is in the water
  const ripples = keep(new InstancedMesh(keep(new PlaneGeometry(1, 1)), keep(new ShaderMaterial({ uniforms: {}, vertexShader: ringVertex, fragmentShader: ringPaint, transparent: true, depthWrite: false })), RIPPLES * 2));
  ripples.geometry.setAttribute('age', new InstancedBufferAttribute(new Float32Array(RIPPLES * 2), 1));
  ripples.frustumCulled = false;
  ripples.renderOrder = 1.3;
  room.add(ripples);
  const wet = (x: number, z: number) => plan.pools.some((pool) => within(pool.points, x, z)) || (!!plan.coast && !within(plan.coast, x, z));
  const dry = plan.areas.filter((area) => area.ground === 'deck');

  // ---- Fireworks, when every find is found
  const sparks = keep(new InstancedMesh(keep(new PlaneGeometry(1, 1)), keep(new MeshBasicMaterial({ map: keep(halo('255,255,255')), transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending })), BURSTS * SPARKS));
  sparks.frustumCulled = false;
  sparks.renderOrder = 11;
  sparks.count = 0;
  for (let i = 0; i < BURSTS * SPARKS; i++) sparks.setColorAt(i, new Color());
  room.add(sparks);
  /** Up to three displays at once: every find found, a goal, and the ones someone sets off. */
  const shows: (Point & { at: number; bursts: number; wide: number })[] = [];
  const fireworks = (at: number, where: Point, bursts: number, wide: number) => {
    shows.push({ at, x: where.x, z: where.z, bursts, wide });
    if (shows.length > 3) shows.shift();
  };
  const landmark = { x: 0, z: 0.5 };
  let wasActive = false;

  // ---- The light of each fire
  const glow = keep(halo());
  const fires = plan.items.filter((item) => item.live === 'fire').map((fire) => {
    const material = keep(new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.4 }));
    const light = new Mesh(keep(new PlaneGeometry(1, 1)), material);
    light.rotation.x = flat;
    light.position.set(fire.x, 0.02, fire.z);
    light.renderOrder = 1.6;
    room.add(light);
    return { light, material, size: Math.min(15, fire.size * 5), grows: Math.hypot(fire.x - landmark.x, fire.z - landmark.z) < 1 };
  });

  // ---- What moves
  const liveUnder = under.flatMap((item, i) => (item.live ? [{ item, i }] : []));
  const ice = world.zone.surfaces?.find((surface) => surface.kind === 'ice');
  const shapes: Record<string, Line | undefined> = {
    car: rink?.kind === 'rink' ? rink.points : undefined,
    puck: ice?.kind === 'ice' ? ice.points : undefined,
  };
  const pushed = new Map<number, { ball: Ball; how: Pushed; solid: boolean }>();
  for (const { item, i } of liveUnder)
    if (item.live! in loose)
      pushed.set(i, {
        ball: { x: item.x, z: item.z, vx: 0, vz: 0, roll: 0 },
        how: { ...loose[item.live!], inside: shapes[item.live!] },
        solid: item.live === 'car',
      });
  let scoredAt = -Infinity;
  const rides = new Map(
    liveUnder.flatMap(({ item, i }) => {
      if (item.live !== 'ride') return [];
      const ride = world.zone.surfaces?.find((s) => s.kind === 'ride' && Math.hypot(s.x - item.x, s.z - item.z) < 0.1);
      return ride?.kind === 'ride' ? [[i, ride.speed] as const] : [];
    }),
  );
  const crabs = new Map(liveUnder.filter(({ item }) => item.live === 'crab').map(({ item, i }) => [i, { x: item.x, z: item.z }]));
  const found = new Set<number>();
  let yawDrawn = NaN;
  let last = 0;
  const colour = new Color();
  const party = ['#f07b62', '#2f9c98', '#f2bd4c', '#fff0d6', '#8d7ae0'].map(paintedColour);

  return {
    room,
    found,
    celebrate(seconds: number) {
      fireworks(seconds, world.position, BURSTS, 6);
    },
    /** How much bigger someone looks at the top of a bounce. */
    bounce(at: { x: number; z: number }, seconds: number, reduced: boolean) {
      if (reduced || !plan.springs.some((s) => Math.hypot(at.x - s.x, at.z - s.z) < s.r)) return 1;
      return 1 + 0.42 * Math.abs(Math.sin(seconds * 4.4 + at.x));
    },
    update(now: number, seconds: number, reduced: boolean, active: boolean) {
      const yaw = facing();
      const dt = last ? Math.min(0.05, seconds - last) : 0;
      last = seconds;
      const t = reduced ? 0 : seconds;
      for (const time of clocks) time.value = t;
      if (yaw !== yawDrawn) {
        yawDrawn = yaw;
        layAll(yaw);
        shadeWalls(yaw);
      }
      const people = world.people(now);
      const self = world.position;
      for (const [i, thing] of pushed) {
        const others = thing.solid ? [...pushed].flatMap(([k, other]) => (k !== i && other.solid ? [other.ball] : [])) : [];
        // Parked cars also shove each other along.
        thing.ball = rollBall(thing.ball, [...people, ...others.map(({ x, z }) => ({ x, z }))], world.zone, dt, thing.how);
        if (under[i].live === 'puck' && seconds - scoredAt > 1.4) {
          if (plan.goals?.some((g) => thing.ball.x > g.minX && thing.ball.x < g.maxX && thing.ball.z > g.minZ && thing.ball.z < g.maxZ)) {
            scoredAt = seconds;
            fireworks(seconds, thing.ball, 2, 1.5);
          } else if (scoredAt > 0) {
            // Back to the middle for the next round.
            scoredAt = -Infinity;
            thing.ball = { x: under[i].x, z: under[i].z, vx: 0, vz: 0, roll: 0 };
          }
        }
      }
      for (const [i, at] of crabs) if (!reduced) crabs.set(i, scuttle(at, under[i], people, seconds, dt));
      const beat = reduced ? 0 : (seconds * 1.8) % 1;
      for (const entry of layers.slice(0, 2)) {
        for (const { item, i } of liveUnder) {
          let { x, z } = item;
          let turn = item.turn ?? 0;
          let scale = 1;
          let shown = 1;
          if (item.live === 'fire') scale = 1 + (reduced ? 0 : 0.018 * Math.sin(t * 9) + 0.012 * Math.sin(t * 14.3)) + (active && !evening ? 0.24 : 0);
          else if (item.live === 'ride') turn += t * (rides.get(i) ?? 0);
          else if (item.live === 'sway') turn += Math.sin(t * 0.9 + i) * 0.07;
          else if (item.live === 'float') {
            x += Math.sin(t * 0.35 + i) * 0.35;
            z += Math.cos(t * 0.28 + i * 2) * 0.28;
            turn += Math.sin(t * 0.22 + i) * 0.4;
          } else if (item.live === 'speaker') scale = 1 + (reduced ? 0 : 0.05 * Math.exp(-beat * 6));
          else if (item.live === 'boat' || item.live === 'swan') {
            z += Math.sin(t * 0.8 + i) * 0.08;
            turn += Math.sin(t * 0.6 + i) * 0.05;
          } else if (item.live === 'turtle') {
            // Slowly round the point and back, always facing the way it swims.
            const way = t * 0.12;
            x += Math.sin(way) * 9;
            z += Math.cos(way * 2) * 0.9;
            const dx = Math.cos(way) * 9;
            const dz = -Math.sin(way * 2) * 1.8;
            turn = Math.atan2(dx, -dz);
          } else if (item.live === 'crab') ({ x, z } = crabs.get(i)!);
          else if (pushed.has(i)) {
            const { ball } = pushed.get(i)!;
            ({ x, z } = ball);
            turn += ball.roll * (item.live === 'puck' ? 0.4 : 1);
            // A rolled snowball gathers snow.
            if (item.live === 'boulder') scale = Math.min(1.3, 1 + Math.abs(ball.roll) * 0.015);
          } else if (item.live === 'find') {
            const k = i - (under.length - finds.length);
            if (!found.has(k) && Math.hypot(self.x - item.x, self.z - item.z) < 1.5) found.add(k);
            shown = found.has(k) ? 0 : 1;
            scale = 1 + (reduced ? 0 : 0.07 * Math.sin(t * 3 + i));
          }
          place(entry, i, x, z, scale, turn, yaw);
          entry.shown.array[i] = shown;
        }
        entry.mesh.instanceMatrix.needsUpdate = true;
        entry.shown.needsUpdate = true;
      }
      // See yourself under a palm or a parasol.
      for (const entry of layers.slice(2)) {
        entry.items.forEach((item, i) => {
          // Whoever is under it can be seen, not only you.
          const near = people.some((person) => Math.hypot(person.x - item.x, person.z - item.z) < item.size / 2 + 0.3);
          const wanted = near ? (entry.shadow ? 0.4 : 0.28) : 1;
          const had = entry.shown.array[i];
          entry.shown.array[i] = reduced ? wanted : had + (wanted - had) * Math.min(1, dt * 8);
          const sway = reduced || !['palm', 'tree', 'pine'].includes(item.art) ? 0 : Math.sin(t * 0.6 + i * 1.7) * 0.035;
          place(entry, i, item.x, item.z, 1, (item.turn ?? 0) + sway, yaw);
        });
        entry.mesh.instanceMatrix.needsUpdate = true;
        entry.shown.needsUpdate = true;
      }
      for (const { light, material, size, grows } of fires) {
        const lit = active && grows;
        const wide = size + (reduced ? 0 : Math.sin(t * 7) * 0.4 + Math.sin(t * 11) * 0.25) + (lit ? (evening ? 5 : 3) : 0);
        light.scale.set(wide, wide, 1);
        // By day the same light would wash the ground out.
        material.opacity = (lit ? 0.62 : 0.36) * (evening ? 1 : 0.5);
      }
      evening?.update(seconds, reduced, active);
      tracks?.update(people, seconds, reduced);
      snow?.update(seconds, reduced);
      if (rink?.kind === 'rink') {
        const used = cars.map(() => 0);
        const seats: { slot: number; x: number; z: number; turn: number }[] = [];
        for (const person of people) {
          if (!within(rink.points, person.x, person.z)) continue;
          const { x: vx, z: vz } = person.velocity;
          if (Math.hypot(vx, vz) > 0.3) headings.set(person.id, Math.atan2(vz, vx) - Math.PI / 2);
          const car = carOf(person.id);
          if (used[car] >= DRIVERS) continue;
          seats.push({ slot: car * DRIVERS + used[car]++, x: person.x, z: person.z, turn: headings.get(person.id) ?? 0 });
        }
        for (const entry of driven) {
          helper.scale.setScalar(0);
          helper.updateMatrix();
          for (let i = 0; i < fleet.length; i++) entry.mesh.setMatrixAt(i, helper.matrix);
          for (const { slot, x, z, turn } of seats) place(entry, slot, x, z, 1, turn, yaw);
          entry.mesh.instanceMatrix.needsUpdate = true;
        }
      }
      if (tiles) {
        const { columns } = tiles.userData as { columns: number };
        const step = reduced ? 0 : Math.floor(seconds * 0.9);
        const fresh = reduced ? 1 : Math.min(1, ((seconds * 0.9) % 1) * 3);
        for (let i = 0; i < tiles.count; i++) {
          const c = i % columns;
          const r = Math.floor(i / columns);
          const pick = (n: number) => party[Math.abs(c * 2 + r * 3 + n * (1 + ((c + r) % 3))) % party.length];
          tiles.setColorAt(i, colour.copy(pick(step - 1)).lerp(pick(step), fresh));
        }
        tiles.instanceColor!.needsUpdate = true;
      }
      let rings = 0;
      const ages = ripples.geometry.getAttribute('age') as InstancedBufferAttribute;
      for (const { x, z } of people) {
        if (reduced || rings >= RIPPLES * 2 || !wet(x, z) || dry.some((area) => within(area.points, x, z))) continue;
        for (const half of [0, 0.5]) {
          // Everyone's rings keep their own time.
          const age = (seconds * 0.55 + half + Math.abs(x) * 0.13) % 1;
          helper.position.set(x, 0.02, z);
          helper.rotation.set(flat, 0, 0);
          helper.scale.setScalar(3.4);
          helper.updateMatrix();
          ripples.setMatrixAt(rings, helper.matrix);
          ages.array[rings++] = age;
        }
      }
      ripples.count = rings;
      ripples.instanceMatrix.needsUpdate = true;
      ages.needsUpdate = true;

      // Someone set off the fireworks. Everybody here sees them over the middle.
      if (active && !wasActive && rides.size) fireworks(seconds, landmark, BURSTS, 6.5);
      wasActive = active;
      let lit = 0;
      for (const show of shows)
        for (let b = 0; b < show.bursts && !reduced; b++) {
          const age = (seconds - show.at - b * 0.42) / 1.5;
          if (age <= 0 || age >= 1 || lit + SPARKS > BURSTS * SPARKS) continue;
          const cx = show.x + Math.sin(b * 2.4) * show.wide;
          const cz = show.z + Math.cos(b * 3.7) * show.wide * 0.85;
          const out = (show.wide > 3 ? 4.6 : 2.4) * (1 - (1 - age) ** 3);
          for (let k = 0; k < SPARKS; k++) {
            const turn = (k / SPARKS) * Math.PI * 2 + b;
            const reach = out * (k % 2 ? 1 : 0.62);
            helper.position.set(cx + Math.cos(turn) * reach, 3, cz + Math.sin(turn) * reach);
            helper.rotation.set(flat, 0, 0);
            helper.scale.setScalar(0.95 * (1 - age) + 0.12);
            helper.updateMatrix();
            sparks.setMatrixAt(lit, helper.matrix);
            sparks.setColorAt(lit++, colour.copy(party[(b + (k % 2)) % party.length]).multiplyScalar(1.3 - age));
          }
        }
      sparks.count = lit;
      sparks.instanceMatrix.needsUpdate = true;
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
    },
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}

/** The ground a wall darkens: its own outline, dragged along by the sun. */
function swept({ minX, minZ, maxX, maxZ }: Rect, x: number, z: number): Line {
  const corners = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]].flatMap(([a, b]) => [[a, b], [a + x, b + z]] as const);
  // The hull of both outlines, by Andrew's chain.
  const sorted = corners.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (points: typeof sorted) => {
    const line: (readonly [number, number])[] = [];
    for (const p of points) {
      while (line.length > 1) {
        const [a, b] = [line[line.length - 2], line[line.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        line.pop();
      }
      line.push(p);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}
