'use client';
import { memo, useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ColorManagement,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MultiplyBlending,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type Material,
} from 'three';
import { ATLAS_CELL, ATLAS_CELLS, ATLAS_COLUMNS, AvatarAtlas, CENTRE_Y, DIAMETER, palette } from './avatar-atlas';
import { fitTableButton, place, TABLE_TARGET, type Placement } from './model/declutter';
import { FrameGovernor } from './model/frame-governor';
import {
  CAMERA_TILT,
  FIELD_OF_VIEW,
  WALL_MARGIN,
  clampZoom,
  distanceFor,
  keepInRoom,
  keepInSafeArea,
  levelBlend,
  levelOf,
  safeCentreTarget,
  screenAxes,
  tiltFor,
  zoomAround,
  type Insets,
  type View,
} from './model/camera';
import {
  PERSON_DIAMETER,
  TABLE_RADIUS,
  anchorAt,
  cushionColour,
  diwanObstacles,
  propCell,
  spotAt,
  type Point,
} from './model/layout';
import { dancePose } from './model/dance-pose';
import { emoteHop } from './model/emotes';
import { bubbleSpots, bubbleWords, tailOffset } from './model/bubbles';
import { TOY_REVEAL_MS } from './model/toys';
import { idle, joystickInput, joystickKnob } from './model/motion';
import type { SceneSpec } from './model/scene-spec';
import type { LoungeWorld } from './lounge-world';
import { TableDressing } from './table-dressing';
import { SalonWalls } from './salon-walls';
import { Landmark } from './landmarks';
import { destinationOf } from '@/shared/lounge-path';
import { surfaceFor, skies } from './scenery';
import { SalonNook } from './salon-nook';
import { catAt, type CatPaths, type CatPose } from './model/cat';
import { DRINK_CELL } from './model/drinks';
import { backWallMargin, type WallSide } from './model/walls';
import { lampFlicker, localHour, moodAt, type Mood } from './model/room-life';
import { STAND, lipPlacement, seatPose } from './model/sitting';
import { CLUSTER_POOL, type OverlayRegistry } from './overlay';

const ART = '/lounge';
// The salon art is shown as painted: no colour conversion anywhere on this page.
ColorManagement.enabled = false;
/** The medallion leans back this far from upright, so it reads as a circle from above. */
const MEDALLION_LEAN = CAMERA_TILT * 0.6;
/** The plane carrying a medallion: the atlas cell is wider than the circle inside it. */
const MEDALLION_PLANE = (PERSON_DIAMETER * ATLAS_CELL) / (DIAMETER + 8);
const TABLE_HEIGHT = 0.36;
/** An instance hidden without changing the count: scaled to nothing. */
const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const DIWAN_HEIGHT = 0.42;
/** The house cat's 128 px cell in world units: curled up, a little wider than a cushion. */
const CAT_SIZE = 1.5;
/** A held drink's 96 px cell in world units. */
const DRINK_SIZE = 0.5;

export type ScenePick =
  | { kind: 'person'; id: string }
  | { kind: 'table'; spot: string }
  | { kind: 'anchor'; anchor: string }
  | { kind: 'portal' }
  | { kind: 'guestbook' }
  | { kind: 'landmark' }
  | { kind: 'floor'; point: Point };

export interface SceneControls {
  /** Zoom (pixels per world unit) the camera eases to. */
  zoom: { current: number };
  /** The camera's offset from following you, in world units (zooming around a point). */
  pan: { current: Point };
  /** Screen-edge UI the camera keeps your circle clear of. */
  insets: { current: Insets };
  /** The view's turn around the vertical: a quarter turn on portrait phones. */
  yaw: { current: number };
  /** How far out zooming goes: the whole zone, fitted to the safe area. */
  floor: { current: number };
}

export interface SalonSceneProps {
  world: LoungeWorld;
  overlay: OverlayRegistry;
  controls: SceneControls;
  spec: () => SceneSpec;
  reducedMotion: boolean;
  onPick: (pick: ScenePick) => void;
  onSlow: () => void;
  onZoom: () => void;
  onJoystick: (active: { x: number; y: number; knob: { x: number; z: number } } | null) => void;
  maxDpr: number;
  adaptive: boolean;
  /** A fixed local hour for the room's mood (checks and screenshots); the clock when absent. */
  hour?: number | null;
}

const atlasVertex = /* glsl */ `
  attribute float cell;
  attribute float fade;
  uniform vec2 grid;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    float column = mod(cell, grid.x);
    float row = floor(cell / grid.x);
    vUv = (uv + vec2(column, grid.y - 1.0 - row)) / grid;
    vFade = fade;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const atlasFragment = /* glsl */ `
  uniform sampler2D map;
  uniform float opacity;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    vec4 colour = texture2D(map, vUv);
    float alpha = colour.a * opacity * vFade;
    if (alpha < 0.5) discard;
    gl_FragColor = vec4(colour.rgb, 1.0);
  }
`;

const plainVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
/** The light map as a multiplier: white leaves the floor as painted, its alpha sets how much. */
const shadeFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 window;
  uniform float strength;
  varying vec2 vUv;
  void main() {
    vec4 light = texture2D(map, window.xy + vUv * window.zw);
    float k = clamp(light.a * strength, 0.0, 1.0);
    gl_FragColor = vec4(mix(vec3(1.0), light.rgb, k), 1.0);
  }
`;

/** The same atlas, blended at its painted edges (for overlays such as the cushion fronts). */
const atlasBlendFragment = /* glsl */ `
  uniform sampler2D map;
  uniform float opacity;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    vec4 colour = texture2D(map, vUv);
    float alpha = colour.a * opacity * vFade;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(colour.rgb, alpha);
  }
`;

function atlasMaterial(map: Texture, columns: number, rows: number, blended = false) {
  return new ShaderMaterial({
    uniforms: { map: { value: map }, grid: { value: new Vector2(columns, rows) }, opacity: { value: 1 } },
    vertexShader: atlasVertex,
    fragmentShader: blended ? atlasBlendFragment : atlasFragment,
    side: DoubleSide,
    ...(blended ? { transparent: true, depthWrite: false } : {}),
  });
}

function atlasGeometry(count: number) {
  const geometry = new PlaneGeometry(1, 1);
  geometry.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(count), 1));
  geometry.setAttribute('fade', new InstancedBufferAttribute(new Float32Array(count).fill(1), 1));
  return geometry;
}

function gradient(size: number, stops: [number, string][]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const fill = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, colour] of stops) fill.addColorStop(at, colour);
  context.fillStyle = fill;
  context.fillRect(0, 0, size, size);
  return new CanvasTexture(canvas);
}

/**
 * What shows beyond the walls: a warm dusk haze, lighter toward the middle of the screen where
 * the far wall's top usually sits, so the outside never reads as a black void.
 */
function backdrop(id: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const fill = context.createLinearGradient(0, 0, 0, 256);
  for (const [at, colour] of [[0, '#1c1310'], [0.45, '#4a2d1c'], [0.7, '#33211a'], [1, '#21160f']] as const) fill.addColorStop(at, colour);
  if (id !== 'salon') {
    const [top, edge] = skies[destinationOf(id)];
    const sky = context.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, top);
    sky.addColorStop(0.5, edge);
    sky.addColorStop(1, top);
    context.fillStyle = sky;
  } else context.fillStyle = fill;
  context.fillRect(0, 0, 4, 256);
  return new CanvasTexture(canvas);
}

function ringTexture(colour: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.strokeStyle = '#fffcf7';
  context.lineWidth = 10;
  context.beginPath();
  context.arc(64, 64, 52, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = colour;
  context.lineWidth = 6;
  context.stroke();
  return new CanvasTexture(canvas);
}

/** Two tapered brass trails, each ending in a four-point glint. A single
 * instanced draw for the whole dance floor, created only on the first step. */
function danceGlints() {
  const vertices: number[] = [];
  const colours: number[] = [];
  const brass = new Color('#e7c27a');
  const light = new Color('#fff1c9');
  function vertex(angle: number, radius: number, colour: Color) {
    vertices.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
    colours.push(colour.r, colour.g, colour.b);
  }
  for (const end of [0, Math.PI]) {
    for (let i = 0; i < 12; i++) {
      const a = end + 0.21 + i * 0.092;
      const b = a + 0.092;
      const width = 0.036 * (1 - i / 12);
      const next = 0.036 * (1 - (i + 1) / 12);
      vertex(a, 0.64 - width, brass);
      vertex(a, 0.64 + width, light);
      vertex(b, 0.64 - next, brass);
      vertex(b, 0.64 - next, brass);
      vertex(a, 0.64 + width, light);
      vertex(b, 0.64 + next, light);
    }
    for (let i = 0; i < 8; i++) {
      vertex(end, 0.64, light);
      for (const j of [i, i + 1]) {
        const angle = (j * Math.PI) / 4;
        const length = j % 2 === 0 ? 0.13 : 0.053;
        vertex(end + Math.sin(angle) * length * 1.5, 0.64 + Math.cos(angle) * length, brass);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  const mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), ATLAS_CELLS);
  mesh.frustumCulled = false;
  return mesh;
}

const helper = new Object3D();
function placeFlat(mesh: InstancedMesh, index: number, x: number, y: number, z: number, width: number, depth: number, turn: number) {
  helper.position.set(x, y, z);
  helper.rotation.set(-Math.PI / 2, turn, 0, 'YXZ');
  helper.scale.set(width, depth, 1);
  helper.updateMatrix();
  mesh.setMatrixAt(index, helper.matrix);
}

function loadTexture(loader: TextureLoader, name: string) {
  return new Promise<Texture>((resolve, reject) => loader.load(`${ART}/${name}`, resolve, undefined, reject));
}

/** Everything static: floor, walls, doorway, rugs, tables, diwans, cushions, props, lamps. */
async function buildRoom(world: LoungeWorld, renderer: WebGLRenderer) {
  const loader = new TextureLoader();
  const [floor, rug, runner, straight, corner, props, teak, clothCards, clothBoard, clothParty, cardsInPlay, wallNorth, wallSide, doorway, lightmap, steam, nookArt, fire, jukebox, guestbook] = await Promise.all(
    [
      'floor-teak.webp', 'rug.webp', 'runner.webp', 'diwan-straight.webp', 'diwan-corner.webp', 'props-atlas.webp', 'teak-side.webp',
      'cloth-cards.webp', 'cloth-board.webp', 'cloth-party.webp', 'cards-in-play.webp', 'wall-north.webp', 'wall-side.webp', 'doorway-arch.webp',
      'lightmap.webp', 'steam.webp', 'fireplace-nook.webp', 'fire.webp', 'jukebox.webp', 'guestbook-stand.webp',
    ].map((name) => {
      const surface = surfaceFor(name, destinationOf(world.zone.id));
      return surface ? new CanvasTexture(surface) : loadTexture(loader, name);
    }),
  );
  const textures = [floor, rug, runner, straight, corner, props, teak, clothCards, clothBoard, clothParty, cardsInPlay, wallNorth, wallSide, doorway, lightmap, steam, nookArt, fire, jukebox, guestbook];
  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  for (const texture of textures) texture.anisotropy = anisotropy;
  const { zone } = world;
  const room = new Group();
  const width = zone.bounds.maxX - zone.bounds.minX;
  const depth = zone.bounds.maxZ - zone.bounds.minZ;
  const centreX = (zone.bounds.minX + zone.bounds.maxX) / 2;
  const centreZ = (zone.bounds.minZ + zone.bounds.maxZ) / 2;
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(item: T) => {
    disposables.push(item);
    return item;
  };
  const plane = keep(new PlaneGeometry(1, 1));

  floor.wrapS = floor.wrapT = RepeatWrapping;
  floor.repeat.set(width / 3, depth / 3);
  const floorMesh = new Mesh(plane, keep(new MeshLambertMaterial({ map: floor })));
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.scale.set(width, depth, 1);
  floorMesh.position.set(centreX, 0, centreZ);
  room.add(floorMesh);
  runner.wrapS = runner.wrapT = RepeatWrapping;
  runner.repeat.set(width / (zone.runner.maxZ - zone.runner.minZ), 1);
  const runnerMesh = new Mesh(plane, keep(new MeshLambertMaterial({ map: runner, polygonOffset: true, polygonOffsetFactor: -1 })));
  runnerMesh.rotation.x = -Math.PI / 2;
  runnerMesh.scale.set(width, zone.runner.maxZ - zone.runner.minZ, 1);
  runnerMesh.position.set(centreX, 0.002, (zone.runner.minZ + zone.runner.maxZ) / 2);
  room.add(runnerMesh);

  // Soft contact shadows under furniture, baked as one blurred decal texture.
  const shadow = keep(gradient(64, [[0, 'rgba(20,10,4,0.5)'], [0.6, 'rgba(20,10,4,0.25)'], [1, 'rgba(20,10,4,0)']]));
  const decals = new InstancedMesh(plane, keep(new MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false })), zone.spots.length + zone.diwans.length);
  zone.spots.forEach((spot, index) => placeFlat(decals, index, spot.x, 0.012, spot.z + 0.2, TABLE_RADIUS * 3.2, TABLE_RADIUS * 3, 0));
  zone.diwans.forEach((diwan, index) =>
    placeFlat(decals, zone.spots.length + index, diwan.x, 0.012, diwan.z, diwan.width * 1.15, diwan.depth * 1.5, 0),
  );
  decals.renderOrder = 2;

  const rugs = new InstancedMesh(plane, keep(new MeshLambertMaterial({ map: rug, polygonOffset: true, polygonOffsetFactor: -2 })), zone.spots.length);
  zone.spots.forEach((spot, index) => placeFlat(rugs, index, spot.x, 0.004, spot.z, zone.rugSize, zone.rugSize, 0));

  // Codex's painted light over the whole floor: warm pools at the tables and lamps, darker
  // corners. It multiplies what is under it (floor, runner, rugs, shadows), drawn before the
  // tables' own light pools so a table calling for players still glows.
  const shade = keep(
    new ShaderMaterial({
      uniforms: {
        map: { value: lightmap },
        window: { value: new Vector4(4 / 256, 1 - 172 / 176, 248 / 256, 168 / 176) },
        strength: { value: 1 },
      },
      vertexShader: plainVertex,
      fragmentShader: shadeFragment,
      transparent: true,
      depthWrite: false,
      blending: MultiplyBlending,
      premultipliedAlpha: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
  );
  const shadeMesh = new Mesh(plane, shade);
  shadeMesh.rotation.x = -Math.PI / 2;
  shadeMesh.scale.set(width, depth, 1);
  shadeMesh.position.set(centreX, 0.02, centreZ);
  shadeMesh.renderOrder = 2.5;
  room.add(shadeMesh);

  const teakSide = keep(new MeshLambertMaterial({ map: teak, color: new Color('#c9a27a') }));
  // Low teak tables: a short round drum with the painted table on top.
  const drum = keep(new CylinderGeometry(TABLE_RADIUS * 0.98, TABLE_RADIUS * 0.92, TABLE_HEIGHT, 28, 1, true));
  const tables = new InstancedMesh(drum, teakSide, zone.spots.length);
  zone.spots.forEach((spot, index) => {
    helper.position.set(spot.x, TABLE_HEIGHT / 2, spot.z);
    helper.rotation.set(0, 0, 0);
    helper.scale.set(1, 1, 1);
    helper.updateMatrix();
    tables.setMatrixAt(index, helper.matrix);
  });

  // Diwans: shallow boxes over their footprints, teak sides, the painted seat on top.
  // Only the diwans' footprints: the hearth and the jukebox are painted, with no box under them.
  const rects = zone.diwans.flatMap(diwanObstacles).filter((obstacle) => obstacle.kind === 'rect');
  const box = keep(new BoxGeometry(1, 1, 1));
  const diwanBoxes = new InstancedMesh(box, keep(new MeshLambertMaterial({ color: new Color('#5b3a24'), map: teak })), rects.length);
  rects.forEach((obstacle, index) => {
    const { rect } = obstacle as { rect: { minX: number; maxX: number; minZ: number; maxZ: number } };
    helper.position.set((rect.minX + rect.maxX) / 2, DIWAN_HEIGHT / 2 - 0.01, (rect.minZ + rect.maxZ) / 2);
    helper.rotation.set(0, 0, 0);
    helper.scale.set(rect.maxX - rect.minX - 0.04, DIWAN_HEIGHT, rect.maxZ - rect.minZ - 0.04);
    helper.updateMatrix();
    diwanBoxes.setMatrixAt(index, helper.matrix);
  });
  const seatTop = (map: Texture, kind: 'straight' | 'corner') => {
    const list = zone.diwans.filter((diwan) => diwan.kind === kind);
    const mesh = new InstancedMesh(plane, keep(new MeshLambertMaterial({ map, transparent: true, alphaTest: 0.4 })), list.length);
    list.forEach((diwan, index) => placeFlat(mesh, index, diwan.x, DIWAN_HEIGHT + 0.005, diwan.z, diwan.width, diwan.depth, diwan.turn));
    return mesh;
  };

  // Cushions: soft puffs in the cushion's colour with its painted top.
  const cushionProps = zone.props.filter((prop) => prop.kind.startsWith('cushion'));
  const puff = keep(new SphereGeometry(0.5, 18, 8));
  const puffs = new InstancedMesh(puff, keep(new MeshLambertMaterial()), cushionProps.length);
  cushionProps.forEach((prop, index) => {
    helper.position.set(prop.x, 0.07, prop.z);
    helper.rotation.set(0, prop.turn, 0);
    helper.scale.set(prop.size * 0.86, 0.28, prop.size * 0.86);
    helper.updateMatrix();
    puffs.setMatrixAt(index, helper.matrix);
    puffs.setColorAt(index, new Color(cushionColour[prop.kind]));
  });
  // Props from the atlas: cushion tops, table tops, trays, dates, lamps.
  const propGeometry = keep(atlasGeometry(zone.props.length));
  const propMesh = new InstancedMesh(propGeometry, keep(atlasMaterial(props, 4, 2)), zone.props.length);
  const cells = propGeometry.getAttribute('cell') as InstancedBufferAttribute;
  zone.props.forEach((prop, index) => {
    const y = prop.kind.startsWith('cushion')
      ? 0.155
      : prop.kind === 'table'
        ? TABLE_HEIGHT + 0.002
        : prop.kind === 'lamp'
          ? 0.02
          : prop.x === 0 || Math.abs(prop.x) === 12
            ? TABLE_HEIGHT + 0.012
            : DIWAN_HEIGHT + 0.012;
    placeFlat(propMesh, index, prop.x, y, prop.z, prop.size * (prop.kind.startsWith('cushion') ? 0.82 : 1), prop.size * (prop.kind.startsWith('cushion') ? 0.82 : 1), prop.turn);
    (cells.array as Float32Array)[index] = propCell[prop.kind];
  });
  cells.needsUpdate = true;
  // Each table's tea tray or dates, which step aside while cards are out.
  const hidden = new Matrix4().makeScale(0, 0, 0);
  const centres = new Map(
    zone.spots.map((spot) => {
      const index = zone.props.findIndex((prop) => (prop.kind === 'tray' || prop.kind === 'dates') && prop.x === spot.x && prop.z === spot.z);
      const matrix = new Matrix4();
      if (index >= 0) propMesh.getMatrixAt(index, matrix);
      return [spot.id, { index, matrix }] as const;
    }),
  );

  // Painted walls on three sides; the one nearest the camera is a low rim so it never hides
  // the room. The east wall's carved doorway shows the lit passage beyond.
  const walls = new SalonWalls(zone, { north: wallNorth, side: wallSide, door: doorway, teak });
  walls.setNearSide('south');
  room.add(walls.group);
  const { portal } = zone;
  const glow = keep(gradient(128, [[0, 'rgba(255,214,140,0.9)'], [1, 'rgba(255,214,140,0)']]));
  const spill = new Mesh(plane, keep(new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.5 })));
  spill.rotation.x = -Math.PI / 2;
  spill.scale.set(5, portal.width * 1.4, 1);
  spill.position.set(zone.bounds.maxX - 1, 0.015, portal.z);
  spill.renderOrder = 3;
  room.add(spill);

  // The fireplace nook at the north wall, and the jukebox and the guestbook's stand on either side
  // of the east door (house-party B5, B6, B8).
  const nook = new SalonNook(zone, { nook: nookArt, fire, jukebox, guestbook, glow });
  room.add(nook.group);

  // Lamps glow as sprites, not lights; each its own material, so each flickers on its own.
  const lamps = zone.lamps.map((lamp) => {
    const material = keep(new SpriteMaterial({ map: glow, color: new Color('#ffc978'), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.55 }));
    const sprite = new Sprite(material);
    sprite.position.set(lamp.x, 0.9, lamp.z);
    sprite.scale.set(2.6, 2.6, 1);
    sprite.renderOrder = 8;
    room.add(sprite);
    return material;
  });
  const tableSize = zone.props.find((prop) => prop.kind === 'table')?.size ?? TABLE_RADIUS * 2.15;
  // The tea trays (not the dates), for the steam over their pots.
  const trays = zone.spots.flatMap((spot) => {
    const tray = zone.props.find((prop) => prop.kind === 'tray' && prop.x === spot.x && prop.z === spot.z);
    return tray ? [{ spot: spot.id, x: tray.x, z: tray.z, size: tray.size, turn: tray.turn }] : [];
  });
  const dressing = new TableDressing(
    zone.spots,
    { cloths: { cards: clothCards, board: clothBoard, party: clothParty }, cards: cardsInPlay, glow, steam },
    { table: tableSize, height: TABLE_HEIGHT, rug: zone.rugSize },
    (spot, shown) => {
      const centre = centres.get(spot);
      if (!centre || centre.index < 0) return;
      propMesh.setMatrixAt(centre.index, shown ? centre.matrix : hidden);
      propMesh.instanceMatrix.needsUpdate = true;
    },
    trays,
  );
  room.add(decals, rugs, tables, diwanBoxes, seatTop(straight, 'straight'), seatTop(corner, 'corner'), puffs, propMesh, dressing.group);
  for (const mesh of [decals, rugs, tables, diwanBoxes, puffs, propMesh]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.needsUpdate = true;
  }
  if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  return {
    room,
    setNearSide: (near: WallSide) => walls.setNearSide(near),
    walls,
    nook,
    lamps,
    shade,
    dressing,
    textureBytes: 0,
    dispose() {
      for (const item of disposables) item.dispose();
      dressing.dispose();
      walls.dispose();
      nook.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}

interface TagState {
  transform: string;
  shown: boolean;
  z: number;
}

/**
 * The salon drawn with three.js from the scene descriptor: a perspective camera tilted 55°
 * with a narrow field of view, furniture with height, standing medallions on small bases with
 * contact shadows, warm light and lamp glow. People are three instanced draws (medallions,
 * bases, shadows), plus dots at far zoom. Imperative on purpose: it runs in the frame loop,
 * outside React. Reads only `SceneSpec` and the world's position for the camera.
 */
class SalonRenderer {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  private readonly people: InstancedMesh;
  private glints?: ReturnType<typeof danceGlints>;
  private readonly bases: InstancedMesh;
  private readonly shadows: InstancedMesh;
  private readonly dots: InstancedMesh;
  /** A dark rim under each far-zoom dot, so people never read as cushions. */
  private readonly dotRims: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly pathDots: InstancedMesh;
  /** Codex's painted cushion fronts, drawn over the lower edge of each sitter's circle. */
  private readonly lips: InstancedMesh;
  private readonly lipTexture: Texture;
  /** The house cat (B5): one painted sprite, wherever the clock says it is. */
  private readonly landmark: Landmark | null;
  private readonly cat: InstancedMesh;
  private readonly catTexture: Texture;
  private readonly catPaths: CatPaths = new Map();
  private catPose: CatPose | null = null;
  /** What people hold from the tray (B7), drawn at their side. */
  private readonly drinks: InstancedMesh;
  private readonly drinksTexture: Texture;
  private readonly selfRing: Mesh;
  private readonly atlas = new AvatarAtlas();
  private readonly atlasTexture: CanvasTexture;
  private readonly cells = new Map<string, number>();
  private readonly drawn = new Map<string, string>();
  private atlasReady = false;
  private disposed = false;
  private room: Awaited<ReturnType<typeof buildRoom>> | null = null;
  private readonly governor: FrameGovernor;
  private last = 0;
  private frameId = 0;
  private readonly target = new Vector3();
  private ppu: number;
  private readonly tagState = new Map<string, TagState>();
  private order: { id: string; x: number; z: number; self: boolean }[] = [];
  private lastSpec: SceneSpec | null = null;
  private resizeObserver: ResizeObserver;
  private size = { width: 1, height: 1 };
  private glowUntil = 0;
  private nearSide: WallSide = 'south';
  /** Arrivals already greeted by the doorway's curtains; -1 until the room is built. */
  private arrivalsSeen = -1;
  private readonly ambient: AmbientLight;
  private readonly sun: DirectionalLight;
  private mood: Mood = moodAt(16);
  /** When the mood was last read from the clock (it changes over hours, so once a minute). */
  private moodAt = -Infinity;
  /** People's circles on screen this frame, for labels to keep clear of (and for checks). */
  circles: { id: string; left: number; top: number; right: number; bottom: number }[] = [];

  /** The scene's latest props, without rebuilding the renderer. */
  get props() {
    return this.read();
  }
  constructor(
    private readonly host: HTMLElement,
    private readonly read: () => SalonSceneProps,
  ) {
    const props = read();
    this.governor = new FrameGovernor(Math.min(window.devicePixelRatio || 1, props.maxDpr), props.adaptive);
    // Multisampling costs fill rate; at 2x and above the edges are fine without it.
    this.renderer = new WebGLRenderer({ antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.setPixelRatio(this.governor.ratio);
    this.renderer.domElement.className = 'lounge-canvas';
    host.prepend(this.renderer.domElement);
    const id = props.world.zone.id;
    this.scene.background = backdrop(id);
    this.landmark = id === 'salon' ? null : new Landmark(this.scene, id);
    this.camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 600);
    this.ppu = props.controls.zoom.current;
    // three's lights are physical: a Lambert surface under intensity π shows its texture as painted.
    // The mood (by the viewer's local hour) sets both, the lamps and the floor's shade.
    this.ambient = new AmbientLight(new Color('#fff1dc'), Math.PI * 0.72);
    this.sun = new DirectionalLight(new Color('#ffd9a8'), Math.PI * 0.42);
    this.sun.position.set(-6, 14, 5);
    this.scene.add(this.ambient, this.sun);

    this.atlasTexture = new CanvasTexture(this.atlas.canvas);
    this.atlasTexture.anisotropy = 4;
    this.people = new InstancedMesh(atlasGeometry(ATLAS_CELLS), atlasMaterial(this.atlasTexture, ATLAS_COLUMNS, ATLAS_COLUMNS), ATLAS_CELLS);
    this.bases = new InstancedMesh(new CylinderGeometry(0.3, 0.34, STAND, 20), new MeshLambertMaterial({ color: new Color('#8a6a3c') }), ATLAS_CELLS);
    const shadowTexture = gradient(64, [[0, 'rgba(20,10,4,0.6)'], [1, 'rgba(20,10,4,0)']]);
    this.shadows = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }), ATLAS_CELLS);
    this.dots = new InstancedMesh(new CircleGeometry(0.42, 20), new MeshBasicMaterial({ transparent: true }), ATLAS_CELLS);
    this.dotRims = new InstancedMesh(new CircleGeometry(0.52, 20), new MeshBasicMaterial({ transparent: true }), ATLAS_CELLS);
    this.rings = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: ringTexture('#e7c27a'), transparent: true, depthWrite: false }), 96);
    this.pathDots = new InstancedMesh(new CircleGeometry(0.07, 10), new MeshBasicMaterial({ color: new Color('#fffcf7'), transparent: true, opacity: 0.85, depthWrite: false }), 120);
    this.selfRing = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: ringTexture('#4d6550'), transparent: true, depthWrite: false }));
    this.selfRing.rotation.x = -Math.PI / 2;
    this.selfRing.scale.set(1.2, 1.2, 1);
    this.lipTexture = new TextureLoader().load(`${ART}/cushion-lips.webp`);
    this.lips = new InstancedMesh(atlasGeometry(ATLAS_CELLS), atlasMaterial(this.lipTexture, 4, 1, true), ATLAS_CELLS);
    this.catTexture = new TextureLoader().load(`${ART}/cat.webp`);
    this.cat = new InstancedMesh(atlasGeometry(1), atlasMaterial(this.catTexture, 3, 2, true), 1);
    this.drinksTexture = new TextureLoader().load(`${ART}/drinks.webp`);
    this.drinks = new InstancedMesh(atlasGeometry(ATLAS_CELLS), atlasMaterial(this.drinksTexture, 4, 1, true), ATLAS_CELLS);
    for (const mesh of [this.people, this.bases, this.shadows, this.dots, this.dotRims, this.rings, this.pathDots, this.lips, this.cat, this.drinks]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    this.cat.visible = !this.landmark;
    this.scene.add(this.lips, this.cat, this.drinks);
    this.shadows.renderOrder = 4;
    this.rings.renderOrder = 5;
    this.pathDots.renderOrder = 5;
    this.selfRing.renderOrder = 5;
    this.dotRims.renderOrder = 6;
    this.dots.renderOrder = 7;
    this.scene.add(this.shadows, this.rings, this.pathDots, this.selfRing, this.bases, this.people, this.dotRims, this.dots);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.frameCamera();
    void buildRoom(props.world, this.renderer).then((room) => {
      if (this.disposed) return room.dispose();
      this.room = room;
      this.scene.add(room.room);
    });
    void this.atlas.load(`${ART}/portraits.webp`).then(() => {
      if (this.disposed) return;
      this.atlasReady = true;
      this.drawn.clear();
    });
    this.loop = this.loop.bind(this);
    this.frameId = requestAnimationFrame(this.loop);
  }

  private resize() {
    const box = this.host.getBoundingClientRect();
    this.size = { width: Math.max(1, box.width), height: Math.max(1, box.height) };
    this.renderer.setSize(this.size.width, this.size.height, false);
    this.renderer.domElement.style.width = `${this.size.width}px`;
    this.renderer.domElement.style.height = `${this.size.height}px`;
    this.camera.aspect = this.size.width / this.size.height;
    this.camera.updateProjectionMatrix();
  }

  /** The camera target that keeps you in the safe area above the chips, plus pan and look-ahead. */
  /** How the camera looks now: tilting down as you zoom out, turned a quarter on portrait phones. */
  view(): View {
    return { tilt: tiltFor(this.ppu, this.props.reducedMotion), yaw: this.props.controls.yaw.current };
  }

  private follow(): Vector3 {
    const { world, controls } = this.props;
    const view = this.view();
    const at = { x: world.position.x + world.look.x, z: world.position.z + world.look.z };
    const centre = safeCentreTarget(this.size, controls.insets.current, at, this.ppu, view);
    const pan = controls.pan.current;
    const { bounds } = world.zone;
    // At every level your own circle (and its tag) stays inside the safe area, whatever the
    // framing's offset: after a zoom or Fit it is never under the header, the dock, the
    // controls or the minimap.
    // The medallion stands above your feet: keep its centre (about 0.9 units up) inside.
    const lift = 0.9 / Math.tan(view.tilt);
    const standing = { x: world.position.x - Math.sin(view.yaw) * lift, z: world.position.z - Math.cos(view.yaw) * lift };
    // Stop at the walls first, so the screen is not spent on the dark outside (a third of a
    // desktop screen by the door, before); then your circle's safe area still wins.
    const halfAcross = this.size.width / 2 / this.ppu;
    const halfDown = this.size.height / 2 / (this.ppu * Math.sin(view.tilt));
    const turned = Math.abs(Math.sin(view.yaw)) > 0.5;
    // The wall at the top of the screen is painted: the camera may look far enough past it
    // to show it whole (north on a wide screen, east on a turned phone).
    const back = backWallMargin(this.room?.walls.height ?? 0, view.tilt);
    const near = keepInSafeArea(
      this.size,
      controls.insets.current,
      standing,
      {
        x: keepInRoom(centre.x + pan.x, bounds.minX, bounds.maxX, turned ? halfDown : halfAcross, turned ? { low: WALL_MARGIN, high: back } : undefined),
        z: keepInRoom(centre.z + pan.z, bounds.minZ, bounds.maxZ, turned ? halfAcross : halfDown, turned ? undefined : { low: back, high: WALL_MARGIN }),
      },
      this.ppu,
      this.ppu * 0.75 + 16,
      view,
    );
    // Zoomed out the view is the map: the whole zone, centred in the safe area.
    const whole = safeCentreTarget(
      this.size,
      controls.insets.current,
      { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 },
      this.ppu,
      view,
    );
    // Only when the whole zone fits; otherwise you stay in view, as at the other levels.
    const inset = controls.insets.current;
    const across = Math.abs(Math.sin(view.yaw)) > 0.5 ? bounds.maxZ - bounds.minZ : bounds.maxX - bounds.minX;
    const fits = across * this.ppu <= this.size.width - inset.left - inset.right;
    const k = !fits ? 1 : this.props.reducedMotion ? (levelOf(this.ppu) === 'far' ? 0 : 1) : levelBlend(this.ppu).room;
    return new Vector3(whole.x + (near.x - whole.x) * k, 0, whole.z + (near.z - whole.z) * k);
  }

  frameCamera() {
    this.ppu = this.props.controls.zoom.current;
    this.target.copy(this.follow());
    this.placeCamera();
  }

  private placeCamera() {
    const distance = distanceFor(this.ppu, this.size.height);
    const { tilt, yaw } = this.view();
    // The camera sits on the near side: screen down points toward it.
    const direction = new Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
    this.camera.position.copy(this.target).addScaledVector(direction, distance);
    const near: WallSide = Math.abs(yaw) > 0.5 ? (Math.sin(yaw) < 0 ? 'west' : 'east') : 'south';
    if (this.room && this.nearSide !== near) {
      this.room.setNearSide(near);
      this.nearSide = near;
    }
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  private loop(now: number) {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.loop);
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
    const frameMs = this.last ? now - this.last : 16;
    this.last = now;
    this.frame(now, dt);
    const governed = this.governor.frame(now, frameMs);
    if (governed === 'slow') this.props.onSlow();
    else if (typeof governed === 'number') {
      this.renderer.setPixelRatio(governed);
      this.resize();
    }
    const stats = (window as unknown as { __lounge?: Record<string, unknown> }).__lounge;
    if (stats) {
      stats.fps = this.governor.perSecond;
      stats.drawCalls = this.renderer.info.render.calls;
      stats.ratio = this.governor.ratio;
      stats.ppu = this.ppu;
      // For measurements and browser checks: the latest descriptor and screen projection.
      stats.spec = this.lastSpec;
      stats.circles = this.circles;
      // How many sitters show a cushion front, and how many circles stand on a stand.
      stats.cushionFronts = this.lips.count;
      stats.cat = this.catPose;
      // Whether the guestbook's stand shows its lit page (B8).
      stats.guestbookLit = this.room?.nook.guestbookLit ?? null;
      // Where the cat is at any moment, for checks (pure: the clock and the room).
      stats.catAt ??= (time: number) =>
        catAt(time, this.props.world.zone, this.props.world.grid, { reducedMotion: false, occupied: new Set(), paths: new Map() });
      stats.drinksHeld = this.drinks.count;
      stats.insets = this.props.controls.insets.current;
      stats.project ??= (x: number, y: number, z: number) => this.project(x, y, z);
    }
  }

  private frame(now: number, dt: number) {
    const { world, reducedMotion, controls } = this.props;
    world.tick(now, dt, reducedMotion);
    // Zoom eases (none with reduced motion); the level readout follows.
    const wanted = controls.zoom.current;
    const before = levelOf(this.ppu);
    this.ppu = reducedMotion || Math.abs(wanted - this.ppu) < 0.05 ? wanted : this.ppu + (wanted - this.ppu) * (1 - Math.exp(-dt * 10));
    if (levelOf(this.ppu) !== before) this.props.onZoom();
    const goal = this.follow();
    if (reducedMotion) this.target.copy(goal);
    else this.target.lerp(goal, 1 - Math.exp(-dt * 6));
    this.placeCamera();
    const spec = this.props.spec();
    this.lastSpec = spec;
    this.drawPeople(spec, now);
    if (this.landmark) this.landmark.update(now / 1000, reducedMotion, spec.landmarkActive);
    else this.drawCat(spec);
    this.drawAnchors(spec, now);
    this.room?.dressing.update(spec.tables, now, reducedMotion);
    if (this.room) {
      // Someone came in (or you just did): the doorway's curtains stir.
      if (world.arrived !== this.arrivalsSeen) {
        this.arrivalsSeen = world.arrived;
        this.room.walls.sway(now);
      }
      this.room.walls.update(now, reducedMotion);
      this.room.dressing.steam(now, reducedMotion, spec.level !== 'far');
      this.room.nook.update(now, reducedMotion, this.mood.lamps);
      this.room.nook.lightGuestbook(spec.guestbookLit);
      this.light(now, reducedMotion);
    }
    this.drawPath(spec, now);
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay(spec, now);
  }

  /** The mood of the hour (read once a minute) and the lamps' flicker (every frame). */
  private light(now: number, reducedMotion: boolean) {
    const room = this.room!;
    if (now - this.moodAt > 60000) {
      this.moodAt = now;
      const forced = this.props.hour;
      this.mood = moodAt(forced ?? localHour(new Date()));
      const { mood } = this;
      this.ambient.intensity = Math.PI * mood.ambient;
      this.ambient.color.setRGB(...mood.ambientColour);
      this.sun.intensity = Math.PI * mood.sun;
      (room.shade.uniforms.strength as { value: number }).value = mood.shade;
      // The doorway's painting is not lit by the scene; give it about what the east wall gets.
      room.walls.setLight(Math.min(1, mood.ambient + mood.sun * 0.37) * 0.98);
    }
    const seconds = now / 1000;
    room.lamps.forEach((material, index) => {
      material.opacity = this.mood.lamps * lampFlicker(seconds, index, reducedMotion);
    });
  }

  private cellFor(person: SceneSpec['people'][number]) {
    let cell = this.cells.get(person.id);
    if (cell === undefined) {
      const used = new Set(this.cells.values());
      cell = -1;
      for (let index = 0; index < ATLAS_CELLS; index += 1) if (!used.has(index)) {
        cell = index;
        break;
      }
      if (cell < 0) return -1;
      this.cells.set(person.id, cell);
    }
    const key = `${person.name}|${person.avatar}|${person.frame}`;
    if (this.atlasReady && this.drawn.get(person.id) !== key) {
      this.atlas.draw(cell, { name: person.name, avatar: person.avatar, picture: null, frame: person.frame });
      this.atlasTexture.needsUpdate = true;
      this.drawn.set(person.id, key);
    }
    return cell;
  }

  /**
   * The house cat where the clock puts it (`model/cat.ts`): asleep on a cushion or in its bed,
   * or walking, facing the way it goes on screen. Leans back like the circles; hidden far out.
   */
  private drawCat(spec: SceneSpec) {
    const { world, reducedMotion } = this.props;
    const far = reducedMotion ? (spec.level === 'far' ? 0 : 1) : spec.blend.room;
    const occupied = new Set(spec.anchors.filter((entry) => entry.taken).map((entry) => entry.anchor.id));
    const cat = catAt(Date.now(), world.zone, world.grid, { reducedMotion, occupied, paths: this.catPaths });
    this.catPose = cat;
    const yaw = this.props.controls.yaw.current;
    const { right } = screenAxes(yaw);
    // Codex painted it walking right; going left on screen, it is mirrored about its pin.
    const facing = cat.mode === 'walk' && cat.dx * right.x + cat.dz * right.z < 0 ? -1 : 1;
    // Its pin is 8 px above the lower edge of its 128 px cell; on a table's cushion it lies on top.
    const rise = CAT_SIZE / 2 - (8 / 128) * CAT_SIZE;
    const floor = cat.mode === 'sleep' && cat.spot.startsWith('seat:') ? 0.16 : 0.01;
    helper.position.set(
      cat.x - Math.sin(yaw) * rise * Math.sin(MEDALLION_LEAN),
      floor + rise * Math.cos(MEDALLION_LEAN),
      cat.z - Math.cos(yaw) * rise * Math.sin(MEDALLION_LEAN),
    );
    helper.rotation.set(-MEDALLION_LEAN, yaw, 0, 'YXZ');
    helper.scale.set(CAT_SIZE * facing, CAT_SIZE, 1);
    helper.updateMatrix();
    this.cat.setMatrixAt(0, helper.matrix);
    ((this.cat.geometry.getAttribute('cell') as InstancedBufferAttribute).array as Float32Array)[0] = cat.frame;
    ((this.cat.geometry.getAttribute('fade') as InstancedBufferAttribute).array as Float32Array)[0] = far;
    this.cat.count = far > 0.02 ? 1 : 0;
    this.cat.instanceMatrix.needsUpdate = true;
    this.cat.geometry.getAttribute('cell').needsUpdate = true;
    this.cat.geometry.getAttribute('fade').needsUpdate = true;
  }

  private drawPeople(spec: SceneSpec, now: number) {
    const { reducedMotion } = this.props;
    const far = reducedMotion ? (spec.level === 'far' ? 0 : 1) : spec.blend.room;
    const closeScale = 1 + 0.18 * (reducedMotion ? (spec.level === 'close' ? 1 : 0) : spec.blend.close);
    const cellArray = (this.people.geometry.getAttribute('cell') as InstancedBufferAttribute).array as Float32Array;
    const fadeArray = (this.people.geometry.getAttribute('fade') as InstancedBufferAttribute).array as Float32Array;
    const lipCells = (this.lips.geometry.getAttribute('cell') as InstancedBufferAttribute).array as Float32Array;
    const lipFades = (this.lips.geometry.getAttribute('fade') as InstancedBufferAttribute).array as Float32Array;
    const drinkCells = (this.drinks.geometry.getAttribute('cell') as InstancedBufferAttribute).array as Float32Array;
    const drinkFades = (this.drinks.geometry.getAttribute('fade') as InstancedBufferAttribute).array as Float32Array;
    const seen = new Set<string>();
    let count = 0;
    let dots = 0;
    let lips = 0;
    let drinks = 0;
    let glints = 0;
    const beat = reducedMotion ? 0 : this.props.world.danceBeat(now);
    const yaw = this.props.controls.yaw.current;
    const { right, down } = screenAxes(yaw);
    this.order = [];
    for (const person of spec.people) {
      seen.add(person.id);
      const cell = this.cellFor(person);
      if (cell < 0) continue;
      this.order.push({ id: person.id, x: person.x, z: person.z, self: person.self });
      const settle = person.self && now < this.glowUntil ? 1 - (this.glowUntil - now) / 400 : 1;
      // An emote (wave, cheer…) or a toy makes the person hop twice; nothing with reduced motion.
      const emote = this.props.world.bubbles.get(person.id);
      const hop = emote?.emote || emote?.toy ? emoteHop(now - emote.at, reducedMotion) : 0;
      // Sitting reads as sitting: on a cushion the circle loses its stand, sinks into the
      // cushion and leans a little toward the table; the cushion's painted front covers its edge.
      const pose = seatPose(this.props.world.zone, person, yaw);
      const step = !person.clustered && this.props.world.danceStep(person.id);
      const dance = step ? dancePose(step, beat, person.seated, reducedMotion) : null;
      const x = person.x + pose.shift.x + right.x * (dance?.side ?? 0);
      const z = person.z + pose.shift.z + right.z * (dance?.side ?? 0);
      const lift = pose.bottom + person.bob + hop + (dance?.rise ?? 0) + (MEDALLION_PLANE * closeScale) / 2 * Math.cos(MEDALLION_LEAN) - (settle < 1 ? (1 - settle) * 0.08 : 0);
      helper.position.set(x, lift, z);
      // Lean back toward the camera, turned with the view, then lean into turns.
      const life = idle(person.id, now / 1000, person.seated, reducedMotion);
      helper.rotation.set(-MEDALLION_LEAN, yaw + (dance?.turn ?? 0), person.lean + life.sway + pose.roll + (dance?.lean ?? 0), 'YXZ');
      helper.scale.setScalar(MEDALLION_PLANE * closeScale * life.breath);
      helper.updateMatrix();
      this.people.setMatrixAt(count, helper.matrix);
      cellArray[count] = cell;
      fadeArray[count] = person.clustered ? 0 : far;
      if (dance) {
        if (!this.glints) {
          this.glints = danceGlints();
          this.scene.add(this.glints);
        }
        // Centre on the portrait inside the atlas cell. At far zoom mark the
        // floor dot instead. The glints move independently of the guest's face.
        const dot = far < 0.5;
        if (dot) helper.position.set(person.x, 0.034, person.z);
        else helper.translateY(((ATLAS_CELL / 2 - CENTRE_Y) / ATLAS_CELL) * helper.scale.y);
        helper.rotation.set(dot ? -Math.PI / 2 : -MEDALLION_LEAN, yaw, dance.ornament, 'YXZ');
        helper.scale.setScalar((dot ? 1 : closeScale * (person.frame ? 1.12 : 1)) * dance.size);
        helper.updateMatrix();
        this.glints.setMatrixAt(glints++, helper.matrix);
      }
      if (pose.stand) {
        helper.position.set(person.x, STAND / 2, person.z);
        helper.rotation.set(0, 0, 0);
        helper.scale.set(closeScale, 1, closeScale);
        helper.updateMatrix();
        this.bases.setMatrixAt(count, helper.matrix);
      } else this.bases.setMatrixAt(count, HIDDEN);
      if (pose.cushion && pose.lip !== null && !person.clustered) {
        const lip = lipPlacement(pose.cushion, yaw);
        // The sheet's cells keep a 4 px gutter around the painted 120 × 56 px front. It leans
        // back like the circles, standing on its lower edge.
        const height = lip.height * (64 / 56);
        const back = (height / 2) * Math.sin(MEDALLION_LEAN);
        helper.position.set(lip.x - Math.sin(yaw) * back, lip.y + (height / 2) * Math.cos(MEDALLION_LEAN), lip.z - Math.cos(yaw) * back);
        helper.rotation.set(-MEDALLION_LEAN, yaw, 0, 'YXZ');
        helper.scale.set(lip.width * (128 / 120), height, 1);
        helper.updateMatrix();
        this.lips.setMatrixAt(lips, helper.matrix);
        lipCells[lips] = pose.lip;
        lipFades[lips] = far;
        lips += 1;
      }
      // Something from the tray in hand (B7): at the circle's right, a little low, leaning back
      // like the circle and just in front of it.
      if (person.held && !person.clustered) {
        const size = DRINK_SIZE * closeScale;
        helper.position.set(
          x + right.x * 0.62 + down.x * 0.08,
          lift - 0.2,
          z + right.z * 0.62 + down.z * 0.08,
        );
        helper.rotation.set(-MEDALLION_LEAN, yaw, 0, 'YXZ');
        helper.scale.set(size, size, 1);
        helper.updateMatrix();
        this.drinks.setMatrixAt(drinks, helper.matrix);
        drinkCells[drinks] = DRINK_CELL[person.held];
        drinkFades[drinks] = far;
        drinks += 1;
      }
      const shadow = 1 - (dance?.rise ?? 0) * 0.8;
      placeFlat(this.shadows, count, person.x, 0.014, person.z + 0.05, 1.1 * shadow, 0.9 * shadow, 0);
      if (far < 1 && !person.clustered) {
        // A light disc with a dark rim: the reverse of a cushion (dark, saturated), so people
        // read as people at a glance. Yours has a sage rim and a white middle.
        placeFlat(this.dotRims, dots, person.x, 0.028, person.z, 1, 1, 0);
        this.dotRims.setColorAt(dots, new Color(person.self ? '#4d6550' : '#2a1a10'));
        placeFlat(this.dots, dots, person.x, 0.03, person.z, 1, 1, 0);
        this.dots.setColorAt(dots, new Color(person.self ? '#fffcf7' : palette[person.avatar % 4][0]));
        dots += 1;
      }
      count += 1;
    }
    for (const id of [...this.cells.keys()]) if (!seen.has(id)) {
      this.cells.delete(id);
      this.drawn.delete(id);
    }
    if (this.glints) {
      this.glints.count = glints;
      if (glints) this.glints.instanceMatrix.needsUpdate = true;
    }
    this.people.count = far > 0.02 ? count : 0;
    this.bases.count = far > 0.02 ? count : 0;
    this.lips.count = far > 0.02 ? lips : 0;
    this.lips.instanceMatrix.needsUpdate = true;
    this.lips.geometry.getAttribute('cell').needsUpdate = true;
    this.lips.geometry.getAttribute('fade').needsUpdate = true;
    this.drinks.count = far > 0.02 ? drinks : 0;
    this.drinks.instanceMatrix.needsUpdate = true;
    this.drinks.geometry.getAttribute('cell').needsUpdate = true;
    this.drinks.geometry.getAttribute('fade').needsUpdate = true;
    this.shadows.count = count;
    this.dots.count = dots;
    this.dotRims.count = dots;
    (this.dots.material as MeshBasicMaterial).opacity = 1 - far;
    (this.dotRims.material as MeshBasicMaterial).opacity = 1 - far;
    for (const mesh of [this.people, this.bases, this.shadows, this.dots, this.dotRims]) mesh.instanceMatrix.needsUpdate = true;
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
    if (this.dotRims.instanceColor) this.dotRims.instanceColor.needsUpdate = true;
    this.people.geometry.getAttribute('cell').needsUpdate = true;
    this.people.geometry.getAttribute('fade').needsUpdate = true;
    const self = spec.people.find((person) => person.self);
    this.selfRing.visible = Boolean(self) && far > 0.5;
    if (self) this.selfRing.position.set(self.x, 0.016, self.z);
  }

  /** Rings on anchors: yours glows when you settle; open seats at listed tables show faintly. */
  glow(now: number) {
    this.glowUntil = now + 400;
  }

  private drawAnchors(spec: SceneSpec, now: number) {
    let count = 0;
    const glowing = now < this.glowUntil;
    for (const entry of spec.anchors) {
      if (!(entry.mine || entry.open) || count >= 96) continue;
      // On a cushion your pose shows you are seated: your ring glows as you settle, then goes.
      if (entry.mine && !glowing && entry.anchor.kind === 'seat') continue;
      const size = entry.mine ? (glowing ? 1.35 + (this.glowUntil - now) / 1000 : 1.3) : 1.1;
      placeFlat(this.rings, count, entry.anchor.x, 0.3, entry.anchor.z, size, size, 0);
      // Yours glows; a free seat at a waiting table is warm gold, an invitation to sit.
      this.rings.setColorAt(count, new Color(entry.mine ? '#ffffff' : '#f6e3b0'));
      count += 1;
    }
    this.rings.count = spec.level === 'far' ? 0 : count;
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }

  /** A dotted line along a tap-to-walk path; it marches unless motion is reduced. */
  private drawPath(spec: SceneSpec, now: number) {
    const { world, reducedMotion } = this.props;
    const points = [world.position, ...spec.path];
    let count = 0;
    const spacing = 0.45;
    const offset = reducedMotion ? 0 : ((now / 1000) * 0.9) % spacing;
    for (let index = 1; index < points.length && count < 120; index += 1) {
      const a = points[index - 1];
      const b = points[index];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let along = index === 1 ? 0.5 + offset : offset; along < length && count < 120; along += spacing) {
        const k = along / length;
        placeFlat(this.pathDots, count, a.x + (b.x - a.x) * k, 0.02, a.z + (b.z - a.z) * k, 1, 1, 0);
        count += 1;
      }
    }
    this.pathDots.count = count;
    (this.pathDots.material as MeshBasicMaterial).opacity = reducedMotion ? 0.45 : 0.85;
    this.pathDots.instanceMatrix.needsUpdate = true;
  }

  /** Project a world point to CSS pixels in the canvas. */
  project(x: number, y: number, z: number) {
    const point = new Vector3(x, y, z).project(this.camera);
    return {
      x: ((point.x + 1) / 2) * this.size.width,
      y: ((1 - point.y) / 2) * this.size.height,
      visible: point.z < 1 && Math.abs(point.x) < 1.15 && Math.abs(point.y) < 1.15,
      depth: point.z,
    };
  }

  /** Place the HTML name tags, bubbles, table labels and crowd counts, decluttered. */
  private drawOverlay(spec: SceneSpec, now: number) {
    const { overlay, world } = this.props;
    const write = (key: string, element: HTMLElement, x: number, y: number, shown: boolean, z: number, anchor: 'top' | 'bottom' = 'top') => {
      const transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, ${anchor === 'bottom' ? '-100%' : '0'})`;
      // A roster refresh can replace a button at the same spot.
      const previous = shown && !element.style.transform ? undefined : this.tagState.get(key);
      if (!previous || previous.shown !== shown) element.dataset.shown = shown ? 'true' : 'false';
      if (shown && previous?.transform !== transform) element.style.transform = transform;
      if (shown && previous?.z !== z) element.style.zIndex = String(z);
      this.tagState.set(key, { transform: shown ? transform : (previous?.transform ?? ''), shown, z });
    };
    const closeScale = spec.level === 'close' ? 1.18 : 1;
    const boxes: Placement[] = [];
    const places = new Map<string, { x: number; y: number; top: number; z: number }>();
    const rank = new Map(spec.people.map((person, index) => [person.id, index + 10]));
    const far = spec.level === 'far';
    this.circles = [];
    for (const person of spec.people) {
      const foot = this.project(person.x, 0, person.z + 0.32);
      const head = this.project(person.x, STAND + MEDALLION_PLANE * closeScale * 0.95, person.z);
      if (!foot.visible) continue;
      places.set(person.id, { x: foot.x, y: foot.y + 4, top: head.y, z: rank.get(person.id) ?? 10 });
      if (person.clustered) continue;
      // The circle (or, far out, the dot) as an obstacle no label may cover.
      const base = this.project(person.x, 0, person.z);
      const size = far ? Math.max(6, this.ppu * 0.84) : Math.max(8, base.y - head.y);
      const centre = { x: base.x, y: far ? base.y : (base.y + head.y) / 2 };
      const width = far ? size : size * 0.9;
      const circle = { id: person.id, left: centre.x - width / 2, top: centre.y - size / 2, right: centre.x + width / 2, bottom: centre.y + size / 2 };
      this.circles.push(circle);
      boxes.push({ id: `circle:${person.id}`, x: centre.x, y: centre.y, width, height: size, priority: -100, fixed: true });
    }
    for (const tag of spec.tags) {
      if (tag.kind === 'person') {
        const place = places.get(tag.id);
        const element = overlay.tags.get(tag.id);
        if (!place || !element) continue;
        // Nothing but your own tag sits under the chips, the chat or the zoom controls.
        if (tag.priority !== 0 && !this.clear(place.x, place.y + 12, 26)) continue;
        boxes.push({ id: tag.id, x: place.x, y: place.y + 12, width: element.offsetWidth || 72, height: 26, priority: tag.priority, ignore: `circle:${tag.id}` });
      } else if (tag.kind === 'table') {
        const spotId = tag.id.slice(6);
        const table = spec.tables.find((entry) => entry.spot.id === spotId);
        const element = overlay.tables.get(spotId);
        if (!table || !element) continue;
        const text = table.group ? `${table.label ?? ''}${table.label ? ' · ' : ''}${table.group}` : (table.label ?? '');
        if (element.textContent !== text) element.textContent = text;
        if ((element.dataset.busy === 'true') !== table.busy) element.dataset.busy = table.busy ? 'true' : 'false';
        element.dataset.level = spec.level;
        // Under the rug first (its near side on screen), then above it, then beside it: a
        // label moves before it hides a person.
        const half = world.zone.rugSize / 2 - 0.2;
        const interactive = element.tagName === 'BUTTON';
        const width = element.offsetWidth || 120;
        const edges = [
          { x: table.spot.x, z: table.spot.z + half },
          { x: table.spot.x, z: table.spot.z - half },
          { x: table.spot.x + half, z: table.spot.z },
          { x: table.spot.x - half, z: table.spot.z },
        ]
          .map((edge) => this.project(edge.x, TABLE_HEIGHT, edge.z))
          .flatMap((at) => {
            if (!at.visible) return [];
            if (!interactive) return this.clear(at.x, at.y, 30) && at.y > 20 ? [at] : [];
            const safe = fitTableButton(at, width, this.size, this.props.controls.insets.current);
            return safe ? [safe] : [];
          });
        const bySide = [...edges].sort((a, b) => b.y - a.y);
        const order = [bySide[0], bySide[bySide.length - 1], ...bySide.slice(1, -1)].filter(Boolean);
        if (!order.length) continue;
        boxes.push({
          id: tag.id,
          x: order[0].x,
          y: order[0].y,
          width,
          height: interactive ? TABLE_TARGET : 30,
          priority: tag.priority,
          alternatives: order.slice(1).map((at) => ({ x: at.x, y: at.y })),
        });
      }
    }
    const clusterAt = new Map<string, { x: number; y: number }>();
    spec.clusters.slice(0, CLUSTER_POOL).forEach((entry) => {
      const at = this.project(entry.x, 0, entry.z);
      if (!at.visible) return;
      clusterAt.set(entry.id, at);
      boxes.push({ id: entry.id, x: at.x, y: at.y, width: 48, height: 48, priority: 20, ignore: 'none' });
    });
    // Bubbles first (at most six); everything else keeps clear of them.
    const names = new Map(spec.people.map((person) => [person.id, person]));
    const bubbleBoxes: Placement[] = [];
    for (const person of spec.people) {
      const bubble = world.bubbles.get(person.id);
      const place = places.get(person.id);
      if (!bubble || !place || spec.level === 'far') continue;
      const element = overlay.bubbles.get(person.id);
      const width = element?.offsetWidth || 180;
      const height = element?.offsetHeight || 40;
      const [first, ...alternatives] = bubbleSpots(place.x, place.top - 10 - height / 2, width, height, this.size.width, place.y + 38 + height / 2);
      bubbleBoxes.push({ id: `bubble:${person.id}`, ...first, width, height, priority: person.self ? -1 : 0, alternatives, ignore: `circle:${person.id}` });
    }
    // First the spots that cover nobody's circle and no other bubble; a bubble with no such
    // spot still shows over its speaker when it overlaps no bubble already placed.
    const spaced = place([...boxes.filter((box) => box.fixed), ...bubbleBoxes], 6);
    const settled = bubbleBoxes.filter((box) => spaced.has(box.id)).map((box) => ({ ...box, ...spaced.get(box.id)!, alternatives: undefined, ignore: undefined }));
    const crowded = place(
      [...settled.map((box) => ({ ...box, fixed: true })), ...bubbleBoxes.filter((box) => !spaced.has(box.id)).map((box) => ({ ...box, alternatives: undefined, ignore: undefined }))],
      Math.max(0, 6 - settled.length),
    );
    const bubbleAt = new Map([...spaced, ...crowded]);
    const shownBubbles = new Set(bubbleAt.keys());
    const maxTags = spec.level === 'close' ? 60 : Math.min(24, Math.max(10, Math.floor((this.size.width * this.size.height) / 45000)));
    const chosen = place(
      [...bubbleBoxes.filter((box) => shownBubbles.has(box.id)).map((box) => ({ ...box, ...bubbleAt.get(box.id)!, alternatives: undefined, ignore: undefined, priority: -5 })), ...boxes],
      maxTags + shownBubbles.size,
    );
    const shown = new Set(chosen.keys());
    for (const [id, at] of chosen) if (id.startsWith('table:')) places.set(id, { x: at.x, y: at.y - 15, top: at.y, z: 5 });
    for (const [id, element] of overlay.tags) {
      const place = places.get(id);
      const person = spec.people.find((entry) => entry.id === id);
      const show = Boolean(place && shown.has(id));
      if (person && (element.dataset.seated === 'true') !== (person.seated && spec.level === 'close'))
        element.dataset.seated = person.seated && spec.level === 'close' ? 'true' : 'false';
      write(`tag:${id}`, element, place?.x ?? 0, place?.y ?? 0, show, (place?.z ?? 0) + 100);
    }
    for (const [spotId, element] of overlay.tables) {
      const place = places.get(`table:${spotId}`);
      write(`table:${spotId}`, element, place?.x ?? 0, place?.y ?? 0, Boolean(place && shown.has(`table:${spotId}`)), 50);
    }
    for (const [id, element] of overlay.bubbles) {
      const place = places.get(id);
      const bubble = world.bubbles.get(id);
      const show = Boolean(place && bubble && bubble.until > now && shownBubbles.has(`bubble:${id}`));
      const at = bubbleAt.get(`bubble:${id}`);
      const bubbleX = at?.x ?? place?.x ?? 0;
      if (show) {
        const speaker = names.get(id);
        const words = element.firstElementChild as HTMLElement;
        const text = bubbleWords(bubble!, speaker && !speaker.self ? speaker.name : null, now);
        if (words.textContent !== text) words.textContent = text;
        // A toy's result lands after a beat: mark it so the words can pop once.
        const revealed = bubble!.toy ? (now - bubble!.at >= TOY_REVEAL_MS ? 'true' : 'false') : null;
        if ((element.getAttribute('data-revealed') ?? null) !== revealed) {
          if (revealed) element.setAttribute('data-revealed', revealed);
          else element.removeAttribute('data-revealed');
        }
        // Under the speaker the tail points up.
        const below = at && place && at.y > place.y ? 'true' : null;
        if ((element.getAttribute('data-below') ?? null) !== below) {
          if (below) element.setAttribute('data-below', below);
          else element.removeAttribute('data-below');
        }
        // Wherever the bubble was put, its tail still points at the speaker.
        const tail = `${Math.round(tailOffset(place!.x, bubbleX, element.offsetWidth || 180))}px`;
        if (element.style.getPropertyValue('--tail') !== tail) element.style.setProperty('--tail', tail);
      }
      if (show && (element.getAttribute('data-emote') ?? null) !== bubble!.emote) {
        if (bubble!.emote) element.setAttribute('data-emote', bubble!.emote);
        else element.removeAttribute('data-emote');
      }
      const toy = bubble?.toy?.kind ?? null;
      if (show && (element.getAttribute('data-toy') ?? null) !== toy) {
        if (toy) element.setAttribute('data-toy', toy);
        else element.removeAttribute('data-toy');
      }
      // The painted coin shows the side it landed on once the result is revealed.
      const face = bubble?.toy?.kind === 'flip' ? bubble.toy.side : null;
      if (show && (element.getAttribute('data-toy-face') ?? null) !== face) {
        if (face) element.setAttribute('data-toy-face', face);
        else element.removeAttribute('data-toy-face');
      }
      write(`bubble:${id}`, element, bubbleX, at ? at.y + (element.offsetHeight || 40) / 2 : (place?.top ?? 0) - 10, show, 300, 'bottom');
    }
    overlay.clusters.forEach((element, index) => {
      const entry = spec.clusters[index];
      const at = entry ? clusterAt.get(entry.id) : undefined;
      const show = Boolean(entry && at && shown.has(entry.id));
      if (show && element.textContent !== String(entry!.count)) element.textContent = String(entry!.count);
      write(`cluster:${index}`, element, at?.x ?? 0, (at?.y ?? 0) - 24, show, 60);
    });
    this.drawEdgeChip(spec);
  }

  /** Whether a label centred here stays clear of the dock (bottom) and the zoom controls (right). */
  private clear(x: number, y: number, height: number) {
    const inset = this.props.controls.insets.current;
    return y + height / 2 <= this.size.height - inset.bottom && x <= this.size.width - inset.right + 20;
  }

  /** Someone near you but off screen: a chip on the side they are on. */
  private drawEdgeChip(spec: SceneSpec) {
    const element = this.props.overlay.edge;
    if (!element) return;
    const self = spec.people.find((person) => person.self);
    let best: { name: string; x: number; y: number; distance: number } | null = null;
    if (self && spec.level !== 'far') {
      for (const person of spec.people) {
        if (person.self) continue;
        const distance = Math.hypot(person.x - self.x, person.z - self.z);
        if (distance > 7 || (best && distance >= best.distance)) continue;
        const at = this.project(person.x, 0.5, person.z);
        // Only someone truly off screen; a circle under a control is still in view.
        const inside = at.x > 0 && at.x < this.size.width && at.y > 0 && at.y < this.size.height;
        if (!inside) best = { name: person.name, x: at.x, y: at.y, distance };
      }
    }
    const state = this.tagState.get('edge');
    if (!best) {
      if (state?.shown !== false) element.dataset.shown = 'false';
      this.tagState.set('edge', { transform: '', shown: false, z: 0 });
      return;
    }
    const inset = this.props.controls.insets.current;
    const x = Math.max(inset.left + 60, Math.min(this.size.width - inset.right - 60, best.x));
    const y = Math.max(inset.top + 16, Math.min(this.size.height - inset.bottom - 40, best.y));
    const side = best.x < 0 ? '←' : best.x > this.size.width ? '→' : best.y < 0 ? '↑' : '↓';
    const text = `${side} ${best.name} nearby`;
    if (element.textContent !== text) element.textContent = text;
    element.dataset.shown = 'true';
    element.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, 0)`;
    this.tagState.set('edge', { transform: '', shown: true, z: 0 });
  }

  /** What a tap at this point in the canvas means. */
  pick(clientX: number, clientY: number): ScenePick | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best: { id: string; distance: number } | null = null;
    const reach = Math.max(24, (this.ppu * PERSON_DIAMETER) / 2);
    for (const person of this.order) {
      if (person.self) continue;
      const at = this.project(person.x, STAND + MEDALLION_PLANE / 2, person.z);
      const distance = Math.hypot(at.x - x, at.y - y);
      if (distance < reach && (!best || distance < best.distance)) best = { id: person.id, distance };
    }
    if (best) return { kind: 'person', id: best.id };
    if (this.landmark) {
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
      if (this.landmark.hit(ray)) return { kind: 'landmark' };
    }
    const point = this.floorPoint(x, y);
    if (!point) return null;
    const { zone } = this.props.world;
    const anchor = anchorAt(zone, point, 0.6);
    if (anchor) return { kind: 'anchor', anchor: anchor.id };
    const spot = spotAt(zone, point);
    if (spot && Math.hypot(point.x - spot.x, point.z - spot.z) < TABLE_RADIUS + 0.3) return { kind: 'table', spot: spot.id };
    // The guestbook's stand, just south of the door; a tap on its painting lands behind it.
    if (point.x > zone.bounds.maxX - 1.4 && Math.abs(point.z - zone.guestbook.z) < 0.9) return { kind: 'guestbook' };
    const { portal } = zone;
    if (point.x > portal.x - 2.2 && Math.abs(point.z - portal.z) < portal.width / 2) return { kind: 'portal' };
    return { kind: 'floor', point };
  }

  floorPoint(x: number, y: number) {
    const raycaster = new Raycaster();
    raycaster.setFromCamera(new Vector2((x / this.size.width) * 2 - 1, -(y / this.size.height) * 2 + 1), this.camera);
    const hit = new Vector3();
    return raycaster.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), hit) ? { x: hit.x, z: hit.z } : null;
  }

  /** Zoom by a factor around a screen point (cursor or pinch), clamped to the limits. */
  zoomAt(factor: number, clientX?: number, clientY?: number) {
    const { controls } = this.props;
    const from = controls.zoom.current;
    const to = Math.max(controls.floor.current, clampZoom(from * factor));
    if (clientX !== undefined && clientY !== undefined) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const shift = zoomAround({ x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 }, from, to, this.view());
      controls.pan.current = { x: controls.pan.current.x + shift.x, z: controls.pan.current.z + shift.z };
    }
    controls.zoom.current = to;
  }

  stats() {
    return { spec: this.lastSpec, ratio: this.governor.ratio };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    this.landmark?.dispose();
    this.room?.dispose();
    if (this.scene.background instanceof CanvasTexture) this.scene.background.dispose();
    for (const mesh of [this.people, this.bases, this.shadows, this.dots, this.dotRims, this.rings, this.pathDots, this.selfRing, this.lips, this.cat, this.drinks]) {
      mesh.geometry.dispose();
      const material = mesh.material as Material & { map?: Texture | null };
      material.map?.dispose();
      material.dispose();
    }
    this.glints?.geometry.dispose();
    this.glints?.material.dispose();
    this.glints?.dispose();
    this.atlasTexture.dispose();
    this.lipTexture.dispose();
    this.catTexture.dispose();
    this.drinksTexture.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/** Tap to walk or pick, drag for the joystick (touch), pinch and wheel to zoom. */
function attachInput(element: HTMLElement, renderer: SalonRenderer) {
  const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; at: number; type: string }>();
  let pinch: { distance: number } | null = null;
  let stick: { id: number; x: number; y: number } | null = null;
  const props = () => renderer.props;
  function down(event: PointerEvent) {
    element.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, at: performance.now(), type: event.pointerType });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y) };
      if (stick) endStick();
    }
  }
  function endStick() {
    stick = null;
    props().world.joystick = { x: 0, z: 0 };
    props().onJoystick(null);
  }
  function move(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      renderer.zoomAt(distance / Math.max(1, pinch.distance), (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch.distance = distance;
      return;
    }
    // Press and drag on a touch screen: a joystick appears under the thumb.
    const dx = pointer.x - pointer.startX;
    const dy = pointer.y - pointer.startY;
    if (!stick && pointer.type !== 'mouse' && Math.hypot(dx, dy) > 12) {
      stick = { id: event.pointerId, x: pointer.startX, y: pointer.startY };
    }
    if (stick && stick.id === event.pointerId) {
      props().world.joystick = joystickInput(dx, dy);
      const rect = element.getBoundingClientRect();
      props().onJoystick({ x: stick.x - rect.left, y: stick.y - rect.top, knob: joystickKnob(dx, dy) });
    }
  }
  function up(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (pinch) {
      if (pointers.size === 0) pinch = null;
      return;
    }
    if (stick && stick.id === event.pointerId) {
      endStick();
      return;
    }
    if (!pointer) return;
    const moved = Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY);
    if (moved < 10 && performance.now() - pointer.at < 600) {
      const picked = renderer.pick(event.clientX, event.clientY);
      if (picked) props().onPick(picked);
    }
  }
  function cancel(event: PointerEvent) {
    pointers.delete(event.pointerId);
    if (stick?.id === event.pointerId) endStick();
    if (pointers.size === 0) pinch = null;
  }
  // A plain wheel (or a trackpad pinch, which arrives as a wheel with Ctrl) zooms around the
  // cursor. The map never pans by dragging: the camera follows you.
  function wheel(event: WheelEvent) {
    event.preventDefault();
    renderer.zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), event.clientX, event.clientY);
  }
  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', cancel);
  element.addEventListener('wheel', wheel, { passive: false });
  return () => {
    element.removeEventListener('pointerdown', down);
    element.removeEventListener('pointermove', move);
    element.removeEventListener('pointerup', up);
    element.removeEventListener('pointercancel', cancel);
    element.removeEventListener('wheel', wheel);
  };
}

export interface SceneHandle {
  zoomAt(factor: number, clientX?: number, clientY?: number): void;
  frameCamera(): void;
  glow(): void;
  floorPoint(x: number, y: number): Point | null;
}

function SalonScene(props: SalonSceneProps & { onReady: (handle: SceneHandle | null) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const instance = new SalonRenderer(element, () => latest.current);
    const { onReady } = latest.current;
    onReady({
      zoomAt: (factor, x, y) => instance.zoomAt(factor, x, y),
      frameCamera: () => instance.frameCamera(),
      glow: () => instance.glow(performance.now()),
      floorPoint: (x, y) => instance.floorPoint(x, y),
    });
    const detach = attachInput(element, instance);
    return () => {
      detach();
      instance.dispose();
      onReady(null);
    };
  }, []);
  return <div ref={host} className="lounge-scene" />;
}

/** Re-rendered only when its callbacks change, never by the page's twice-a-second refresh. */
export default memo(SalonScene);
