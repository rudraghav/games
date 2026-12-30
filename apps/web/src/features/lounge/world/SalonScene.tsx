'use client';
import { memo, useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  type Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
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
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type Material,
} from 'three';
import { personPhoto } from '@/shared/person-photos';
import { LiveFaces } from './live-faces';
import { RoomNames } from './room-names';
import { ATLAS_CELL, ATLAS_CELLS, ATLAS_COLUMNS, AvatarAtlas, CENTRE_Y, DIAMETER } from './avatar-atlas';
import { fitTableButton, place, TABLE_TARGET, type Placement } from './model/declutter';
import { FrameGovernor, venueRatio } from './model/frame-governor';
import {
  CAMERA_TILT,
  FIELD_OF_VIEW,
  WALL_MARGIN,
  clampZoom,
  defaultZoom,
  distanceFor,
  farEdge,
  keepInRoom,
  keepInSafeArea,
  levelBlend,
  levelOf,
  safeCentreTarget,
  screenAxes,
  tiltFor,
  wholeRoom,
  zoomAround,
  type Insets,
  type View,
} from './model/camera';
import { centre, landmarkRadius } from './model/destinations';
import {
  PERSON_DIAMETER,
  TABLE_RADIUS,
  anchorAt,
  inFrontOf,
  spotAt,
  type Point,
} from './model/layout';
import { dancePose } from './model/dance-pose';
import { emoteHop } from './model/emotes';
import { bubbleSpots, tailOffset } from './model/bubbles';
import { prepareLabels, positionBubbles, syncAttribute } from './overlay-content';
import { idle } from './model/motion';
import { attachInput } from './map-input';
import { mapContext, ownMapSurface } from './map-surface';
import type { SceneSpec } from './model/scene-spec';
import type { LoungeWorld } from './lounge-world';
import { PartyLights } from './party-lights';
import { TableDressing } from './table-dressing';
import { SalonWalls } from './salon-walls';
import { paintedColour } from './salon-colour';
import { isVenue, atStop, type Stop } from './model/venues';
import { around, isTopDown } from './model/top-down';
import { Landmark } from './landmarks';
import { houseHeight, houseFloorRay } from './model/house';
import { arcadeCabinet } from './arcade-cabinet';
import { destinationOf } from '@/shared/lounge-path';
import { surfaceFor, skies } from './scenery';
import { SalonNook } from './salon-nook';
import { catAt, type CatPaths, type CatPose } from './model/cat';
import { DRINK_CELL } from './model/drinks';
import { backWallMargin, type WallSide } from './model/walls';
import { roomLights } from './lounge-light';
import { localHour, moodAt, type Mood } from './model/room-life';
import { STAND, discPlacement, lipPlacement, seatPose } from './model/sitting';
import { CLUSTER_POOL, type OverlayRegistry } from './overlay';

const ART = '/lounge';
/** The house cat, cushion fronts and held drinks lean back this far from upright. */
const MEDALLION_LEAN = CAMERA_TILT * 0.6;
/** Everyone is their picture: one round disc a little wider than the space they take on the floor. */
const DISC = PERSON_DIAMETER * 1.14;
/** The plane carrying a picture: the atlas cell is wider than the circle inside it. */
const DISC_PLANE = (DISC * ATLAS_CELL) / (DIAMETER + 8);
/** The circle sits a little below the middle of its cell. */
const DISC_RISE = (CENTRE_Y - ATLAS_CELL / 2) / ATLAS_CELL;
/** The smallest a face gets on screen, in pixels across, however far out the view is. */
const facePixels = (ppu: number) => Math.max(20, Math.min(27, 14 + ppu * 0.75));
const TABLE_HEIGHT = 0.36;
/** The house cat's 128 px cell in world units: curled up, a little wider than a cushion. */
const CAT_SIZE = 1.5;
/** A held drink's 96 px cell in world units. */
const DRINK_SIZE = 0.46;

export type ScenePick =
  | { kind: 'person'; id: string }
  | { kind: 'table'; spot: string }
  | { kind: 'anchor'; anchor: string }
  | { kind: 'portal' }
  | { kind: 'guestbook' }
  | { kind: 'landmark' }
  /** A named place in a room seen from above. */
  | { kind: 'spot'; id: string; at: Point }
  /** Someone else's conversation at a private party, by its host. */
  | { kind: 'circle'; host: string }
  | { kind: 'floor'; point: Point };

export interface SceneControls {
  /** Zoom (pixels per world unit) the camera eases to. */
  zoom: { current: number };
  /** The camera's offset from following you, in world units (zooming around a point). */
  pan: { current: Point };
  /** Screen-edge UI the camera keeps your circle clear of. */
  insets: { current: Insets };
  /** The free area of the whole-room view, where it differs. */
  overview?: { current: Insets };
  /** Buttons that float over the map. Labels keep clear of each one. */
  corner?: { current: HTMLElement | null };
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
  /** Cameras to show in place of pictures, by person. */
  faces?: ReadonlyMap<string, MediaStream>;
  onStop?: (station: Stop) => void;
  onPick: (pick: ScenePick) => void;
  onArcade?: () => void;
  onSlow: () => void;
  onUnavailable?: () => void;
  onZoom: () => void;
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
  const brass = paintedColour('#e7c27a');
  const light = paintedColour('#fff1c9');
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
async function buildRoom(world: LoungeWorld, anisotropy: number, facing: () => number) {
  if (isTopDown(world.zone.id)) return (await import('./top-down')).buildFlatRoom(world, anisotropy, facing);
  return buildUprightRoom(world, anisotropy);
}

async function buildUprightRoom(world: LoungeWorld, anisotropy: number) {
  const loader = new TextureLoader();
  // Venue furniture and ground are baked separately. Skip the salon-only atlases.
  const id = destinationOf(world.zone.id);
  const bespoke = isVenue(id);
  const surfaceY = ({ x, z }: Point) => id === 'frat' ? houseHeight(x, z) : 0;
  const blank = new Texture();
  const unused = new Set(['rug.webp','runner.webp','lightmap.webp','fireplace-nook.webp','fire.webp','jukebox.webp','guestbook-stand.webp']);
  const [floor, rug, runner, teak, clothCards, clothBoard, clothParty, cardsInPlay, wallNorth, wallSide, doorway, lightmap, steam, nookArt, fire, jukebox, guestbook] = await Promise.all(
    [
      'floor-teak.webp', 'rug.webp', 'runner.webp', 'teak-side.webp',
      'cloth-cards.webp', 'cloth-board.webp', 'cloth-party.webp', 'cards-in-play.webp', 'wall-north.webp', 'wall-side.webp', 'doorway-arch.webp',
      'lightmap.webp', 'steam.webp', 'fireplace-nook.webp', 'fire.webp', 'jukebox.webp', 'guestbook-stand.webp',
    ].map((name) => {
      if (bespoke && unused.has(name)) return blank;
      if (id !== 'salon' && (name === 'fireplace-nook.webp' || name === 'fire.webp')) return blank;
      if (id !== 'salon' && id !== 'terrace' && name === 'steam.webp') return blank;
      const surface = surfaceFor(name, id);
      return surface ? new CanvasTexture(surface) : loadTexture(loader, name);
    }),
  );
  const textures = [floor, rug, runner, teak, clothCards, clothBoard, clothParty, cardsInPlay, wallNorth, wallSide, doorway, lightmap, steam, nookArt, fire, jukebox, guestbook];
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
  // Soft contact shadows under furniture, baked as one blurred decal texture.
  const shadow = keep(gradient(64, [[0, 'rgba(20,10,4,0.5)'], [0.6, 'rgba(20,10,4,0.25)'], [1, 'rgba(20,10,4,0)']]));
  const shadows = [
    ...zone.spots.map(p => ({ ...p, w: TABLE_RADIUS * 3.2, d: TABLE_RADIUS * 3, gap: 0.18 })),
    ...zone.diwans.map(p => ({ ...p, w: p.width * 1.15, d: p.depth * 1.5, gap: 0.06 })),
    ...zone.spots.flatMap(spot => spot.seats.map(p => ({ ...p, w: 1.53, d: 1.32, gap: 0.096 }))),
    ...zone.lamps.map(p => ({ ...p, w: 1.07, d: 0.97, gap: 0.08 })),
  ];
  const decals = new InstancedMesh(plane, keep(new MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false })), shadows.length);
  shadows.forEach((p, i) => placeFlat(decals, i, p.x + 0.037, surfaceY(p) + 0.026, p.z + p.gap, p.w, p.d, 0));
  decals.renderOrder = 2;

  decals.frustumCulled = false;
  keep(decals);
  let shade: ShaderMaterial | null = null;
  if (!bespoke) {
    runner.wrapS = runner.wrapT = RepeatWrapping;
    runner.repeat.set(width / (zone.runner.maxZ - zone.runner.minZ), 1);
    const runnerMesh = new Mesh(plane, keep(new MeshLambertMaterial({ map: runner, polygonOffset: true, polygonOffsetFactor: -1 })));
    runnerMesh.rotation.x = -Math.PI / 2;
    runnerMesh.scale.set(width, zone.runner.maxZ - zone.runner.minZ, 1);
    runnerMesh.position.set(centreX, 0.002, (zone.runner.minZ + zone.runner.maxZ) / 2);
    room.add(runnerMesh);

    // Match the footprint of the circular woven inlays, leaving the surrounding floor exposed.
    const mat = id === 'salon' ? plane : keep(new CircleGeometry(0.5, 64));
    const rugs = keep(new InstancedMesh(mat, keep(new MeshLambertMaterial({ map: rug, polygonOffset: true, polygonOffsetFactor: -2 })), zone.spots.length));
    zone.spots.forEach((spot, index) => placeFlat(rugs, index, spot.x, 0.004, spot.z, zone.rugSize, zone.rugSize, 0));

    // Codex's painted light over the whole floor: warm pools at the tables and lamps, darker
    // corners. It multiplies what is under it (floor, runner, rugs, shadows), drawn before the
    // tables' own light pools so a table calling for players still glows.
    shade = keep(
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

    rugs.frustumCulled = false;
    room.add(rugs);
  }

  const furniture = isVenue(id) ? null : (await import('./destination-furniture')).furnish(id, zone, TABLE_HEIGHT);
  if (furniture) room.add(furniture.fixtures, furniture.centres);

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
  const nook = bespoke ? null : new SalonNook(zone, { nook: nookArt, fire, jukebox, guestbook, glow });
  if (nook) room.add(nook.group);
  const venue = bespoke ? (await import('./venue-models')).buildVenue(id, room, zone.spots) : null;
  const lamps = keep(roomLights(id, zone.lamps, glow));
  room.add(lamps.mesh);
  const tableSize = zone.props.find((prop) => prop.kind === 'table')?.size ?? TABLE_RADIUS * 2.15;
  // Steam follows the rotating tea services in the salon and on the terrace.
  const trays = (id === 'salon' || id === 'terrace' ? zone.spots : []).flatMap((spot) => {
    const tray = zone.props.find((prop) => prop.kind === 'tray' && prop.x === spot.x && prop.z === spot.z);
    return tray ? [{ spot: spot.id, x: tray.x, z: tray.z, size: tray.size, turn: tray.turn }] : [];
  });
  const dressing = new TableDressing(
    zone.spots,
    { cloths: { cards: clothCards, board: clothBoard, party: clothParty }, cards: cardsInPlay, glow, steam },
    { table: tableSize, height: TABLE_HEIGHT, rug: zone.rugSize },
    (spot, shown) => furniture?.setCentre(spot, shown),
    trays,
    surfaceY,
  );
  room.add(decals, dressing.group);
  return {
    room,
    venue,
    setNearSide: (near: WallSide) => walls.setNearSide(near),
    walls,
    nook,
    lamps,
    shade,
    dressing,
    dispose() {
      for (const item of disposables) item.dispose();
      venue?.dispose();
      furniture?.dispose();
      dressing.dispose();
      walls.dispose();
      nook?.dispose();
      for (const texture of new Set(textures)) texture.dispose();
    },
  };
}

interface TagState {
  x: number;
  y: number;
  z?: number;
}

/**
 * The salon drawn with three.js from the scene descriptor: a perspective camera tilted 55°
 * with projected guest labels and warm lamps. People are round pictures on small brass stands:
 * pictures, stands and shadows each share one instanced draw, and the overview keeps the faces. The
 * frame loop runs outside React.
 */
class SalonRenderer {
  readonly renderer: WebGLRenderer;
  private readonly releaseMap: () => void;
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  private readonly people: InstancedMesh;
  private glints?: ReturnType<typeof danceGlints>;
  private readonly bases: InstancedMesh;
  private readonly shadows: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly pathDots: InstancedMesh;
  /** Codex's painted cushion fronts, drawn over the lower edge of each sitter's circle. */
  private readonly lips: InstancedMesh | null;
  private readonly lipTexture: Texture | null;
  /** The house cat (B5): one painted sprite, wherever the clock says it is. */
  private readonly landmark: Landmark | null;
  private readonly cat: InstancedMesh | null;
  private readonly catTexture: Texture | null;
  private readonly catPaths: CatPaths = new Map();
  private catPose: CatPose | null = null;
  /** What people hold from the tray (B7), drawn at their side. */
  private readonly drinks: InstancedMesh;
  private readonly drinksTexture: Texture;
  private readonly selfRing: Mesh;
  private readonly atlas = new AvatarAtlas();
  private readonly atlasTexture: CanvasTexture;
  private readonly faces: LiveFaces;
  private readonly cells = new Map<string, number>();
  private readonly drawn = new Map<string, string>();
  private atlasReady = false;
  private disposed = false;
  private arcade: ReturnType<typeof arcadeCabinet> | null = null;
  /** A private party's rings and halves; the lounge itself never makes one. */
  private lights: PartyLights | null = null;
  private room: Awaited<ReturnType<typeof buildRoom>> | null = null;
  private names: RoomNames | null = null;
  private readonly governor: FrameGovernor;
  private last = 0;
  private frameId = 0;
  private readonly target = new Vector3();
  private ppu: number;
  private readonly tagState = new WeakMap<HTMLElement, TagState | null>();
  private readonly crowdTargets: { x: number; y: number; centre: Point }[] = [];
  private inspecting: { centre: Point; walkRevision: number } | null = null;
  private readonly bodies = new Map<string, {
    x: number; top: number; foot: number; width: number; self: boolean; seated: boolean;
    /** The picture's centre, once it is drawn. */
    head?: { x: number; y: number };
  }>();
  private lastSpec: SceneSpec | null = null;
  private resizeObserver: ResizeObserver;
  private size = { width: 0, height: 0 };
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
    const venue = isVenue(props.world.zone.id);
    const dpr = Math.min(window.devicePixelRatio || 1, props.maxDpr);
    this.governor = new FrameGovernor(dpr, props.adaptive);
    const canvas = document.createElement('canvas');
    const context = mapContext(canvas, window.devicePixelRatio || 1, venue ? 'default' : 'high-performance');
    try {
      this.renderer = new WebGLRenderer({ canvas, context, alpha: false });
    } catch (cause) {
      if (!context.isContextLost()) context.getExtension('WEBGL_lose_context')?.loseContext();
      throw new Error('WebGL renderer unavailable', { cause });
    }
    this.releaseMap = ownMapSurface(this.renderer, () => (this.props.onUnavailable ?? this.props.onSlow)());
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.domElement.className = 'lounge-canvas';
    host.prepend(this.renderer.domElement);
    const id = props.world.zone.id;
    const above = isTopDown(id);
    this.scene.background = isTopDown(id) ? paintedColour(around[id]) : backdrop(id);
    this.landmark = id === 'salon' || above ? null : new Landmark(this.scene, id);
    this.camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 600);
    this.ppu = props.controls.zoom.current;
    // three's lights are physical: a Lambert surface under intensity π shows its texture as painted.
    // The mood (by the viewer's local hour) sets both, the lamps and the floor's shade.
    this.ambient = new AmbientLight(paintedColour('#fff1dc'), Math.PI * 0.72);
    this.sun = new DirectionalLight(paintedColour('#ffd9a8'), Math.PI * 0.42);
    this.sun.position.set(-6, 14, 5);
    this.scene.add(this.ambient, this.sun);

    this.atlasTexture = new CanvasTexture(this.atlas.canvas);
    this.atlasTexture.anisotropy = 4;
    this.people = new InstancedMesh(atlasGeometry(ATLAS_CELLS), atlasMaterial(this.atlasTexture, ATLAS_COLUMNS, ATLAS_COLUMNS), ATLAS_CELLS);
    this.bases = new InstancedMesh(new CylinderGeometry(0.27, 0.32, STAND, 20), new MeshLambertMaterial({ color: paintedColour('#8a6a3c') }), ATLAS_CELLS);
    const shadowTexture = gradient(64, [[0, 'rgba(20,10,4,0.6)'], [1, 'rgba(20,10,4,0)']]);
    this.shadows = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }), ATLAS_CELLS);
    this.rings = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: ringTexture('#e7c27a'), transparent: true, depthWrite: false }), 96);
    this.pathDots = new InstancedMesh(new CircleGeometry(0.07, 10), new MeshBasicMaterial({ color: paintedColour('#fffcf7'), transparent: true, opacity: 0.85, depthWrite: false }), 120);
    this.selfRing = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: ringTexture('#4d6550'), transparent: true, depthWrite: false }));
    this.selfRing.rotation.x = -Math.PI / 2;
    this.selfRing.scale.setScalar(above ? 1.62 : 1.2);
    this.lipTexture = id === 'salon' ? new TextureLoader().load(`${ART}/cushion-lips.webp`) : null;
    this.lips = this.lipTexture && new InstancedMesh(atlasGeometry(ATLAS_CELLS), atlasMaterial(this.lipTexture, 4, 1, true), ATLAS_CELLS);
    this.catTexture = id === 'salon' ? new TextureLoader().load(`${ART}/cat.webp`) : null;
    this.cat = this.catTexture && new InstancedMesh(atlasGeometry(1), atlasMaterial(this.catTexture, 3, 2, true), 1);
    this.drinksTexture = new TextureLoader().load(`${ART}/drinks.webp`);
    this.drinks = new InstancedMesh(atlasGeometry(ATLAS_CELLS), atlasMaterial(this.drinksTexture, 4, 1, true), ATLAS_CELLS);
    for (const mesh of [this.people, this.bases, this.shadows, this.rings, this.pathDots, this.lips, this.cat, this.drinks]) {
      if (!mesh) continue;
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    if (this.lips && this.cat) this.scene.add(this.lips, this.cat);
    this.scene.add(this.drinks);
    // Answers written on a party's floor lie over the scenery (1); people stand on top of both.
    this.bases.renderOrder = 2;
    this.people.renderOrder = 2;
    this.shadows.renderOrder = 4;
    this.rings.renderOrder = 5;
    this.pathDots.renderOrder = 5;
    this.selfRing.renderOrder = 5;
    this.scene.add(this.shadows, this.rings, this.pathDots, this.selfRing, this.bases, this.people);

    const live = new Group();
    live.renderOrder = 2;
    this.scene.add(live);
    this.faces = new LiveFaces(live, (map) => new InstancedMesh(atlasGeometry(1), atlasMaterial(map, 1, 1), 1));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.frameCamera();
    // The user can retire this context while room textures are still loading.
    const anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    void buildRoom(props.world, anisotropy, () => this.view().yaw).then((room) => {
      if (this.disposed) return room.dispose();
      this.room = room;
      this.scene.add(room.room);
      this.names = new RoomNames(this.props.world, this.scene);
    }).catch(() => {
      if (!this.disposed) (this.props.onUnavailable ?? this.props.onSlow)();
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
    const width = Math.max(1, box.width), height = Math.max(1, box.height);
    const venue = isVenue(this.props.world.zone.id);
    const ratio = venueRatio(width, height, this.governor.ratio, this.governor.ceiling, venue ? 2_400_000 : 3_600_000);
    const resized = width !== this.size.width || height !== this.size.height;
    if (!resized && this.renderer.getPixelRatio() === ratio) return;
    this.renderer.setDrawingBufferSize(width, height, ratio);
    if (!resized) return;
    this.size = { width, height };
    this.governor.interrupt();
    this.renderer.domElement.style.width = `${width}px`;
    this.renderer.domElement.style.height = `${height}px`;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** The camera target that keeps you in the safe area above the chips, plus pan and look-ahead. */
  /** How the camera looks now: tilting down as you zoom out, turned a quarter on portrait phones. */
  view(): View {
    return { tilt: tiltFor(this.ppu, this.props.reducedMotion, isTopDown(this.props.world.zone.id), this.edge), yaw: this.props.controls.yaw.current };
  }

  /** Where the overview begins on this screen. */
  private get edge() {
    return farEdge(this.props.controls.floor.current);
  }

  /** The room, when it is one seen from above. */
  private get flat() {
    return this.room && 'flat' in this.room ? this.room : null;
  }

  private elevation(x: number, z: number) {
    return this.props.world.zone.id === 'frat' ? houseHeight(x, z) : 0;
  }

  private follow(): Vector3 {
    const { world, controls } = this.props;
    const view = this.view();
    // An existing walk can finish while the camera inspects a group. Only a
    // new navigation command, Fit or the overview should cancel inspection.
    if (this.inspecting) {
      const { centre, walkRevision } = this.inspecting;
      const steering = world.keys.size > 0 || Math.hypot(world.joystick.x, world.joystick.z) > 0.05;
      if (world.walkRevision === walkRevision && !steering && levelOf(controls.zoom.current, this.edge) !== 'far') {
        const aim = safeCentreTarget(this.size, controls.insets.current, centre, this.ppu, view);
        return new Vector3(aim.x, this.elevation(centre.x, centre.z) + 0.8, aim.z);
      }
      this.inspecting = null;
    }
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
    // Zoomed out the view is the map: the whole zone and its back wall, centred in the safe area.
    const room = wholeRoom(bounds, view.yaw, view.tilt);
    const inset = (controls.overview ?? controls.insets).current;
    const whole = safeCentreTarget(
      this.size,
      inset,
      { x: (room.minX + room.maxX) / 2, z: (room.minZ + room.maxZ) / 2 },
      this.ppu,
      view,
    );
    // Only when the whole zone fits; otherwise you stay in view, as at the other levels.
    const across = Math.abs(Math.sin(view.yaw)) > 0.5 ? bounds.maxZ - bounds.minZ : bounds.maxX - bounds.minX;
    const fits = across * this.ppu <= this.size.width - inset.left - inset.right;
    const k = !fits ? 1 : this.props.reducedMotion ? (levelOf(this.ppu, this.edge) === 'far' ? 0 : 1) : levelBlend(this.ppu, this.edge).room;
    return new Vector3(whole.x + (near.x - whole.x) * k, this.elevation(world.position.x, world.position.z) * k, whole.z + (near.z - whole.z) * k);
  }

  frameCamera() {
    this.inspecting = null;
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
    // Which way is up the screen: needed when the camera looks straight down.
    this.camera.up.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  private loop(now: number) {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.loop);
    if (document.hidden || this.host.closest('[data-arcade-playing]')) {
      if (this.last) this.governor.interrupt();
      this.last = 0;
      return;
    }
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60;
    const frameMs = this.last ? now - this.last : 16;
    this.last = now;
    // Changing the backing size clears WebGL. Resize before painting so
    // that a quality change cannot present an empty frame.
    const governed = this.governor.frame(now, frameMs);
    if (typeof governed === 'number') this.resize();
    this.frame(now, dt);
    if (governed === 'slow') this.props.onSlow();
    const stats = (window as unknown as { __lounge?: Record<string, unknown> }).__lounge;
    if (stats) {
      stats.fps = this.governor.perSecond;
      stats.drawCalls = this.renderer.info.render.calls;
      stats.ratio = this.renderer.getPixelRatio();
      stats.ppu = this.ppu;
      // For measurements and browser checks: the latest descriptor and screen projection.
      stats.spec = this.lastSpec;
      stats.circles = this.circles;
      // How many sitters show a cushion front.
      stats.cushionFronts = this.lips?.count ?? 0;
      stats.cat = this.catPose;
      // Whether the guestbook's stand shows its lit page (B8).
      stats.guestbookLit = this.room?.nook?.guestbookLit ?? null;
      // Where the cat is at any moment, for checks (pure: the clock and the room).
      stats.catAt ??= (time: number) =>
        catAt(time, this.props.world.zone, this.props.world.grid, { reducedMotion: false, occupied: new Set(), paths: new Map() });
      stats.drinksHeld = this.drinks.count;
      stats.insets = this.props.controls.insets.current;
      stats.project ??= (x: number, y: number, z: number) => this.project(x, y, z);
    }
  }

  private frame(now: number, dt: number) {
    const { world, reducedMotion, controls, onArcade } = this.props;
    // A room seen from above has its cabinet painted into the scene.
    if (onArcade && !this.arcade && !world.zone.arcade) {
      this.arcade = arcadeCabinet();
      this.scene.add(this.arcade.group);
    } else if (!onArcade && this.arcade) {
      this.arcade.dispose();
      this.arcade = null;
    }
    world.tick(now, dt, reducedMotion);
    // Zoom eases (none with reduced motion); the level readout follows.
    const wanted = controls.zoom.current;
    const before = levelOf(this.ppu, this.edge);
    this.ppu = reducedMotion || Math.abs(wanted - this.ppu) < 0.05 ? wanted : this.ppu + (wanted - this.ppu) * (1 - Math.exp(-dt * 10));
    if (levelOf(this.ppu, this.edge) !== before) this.props.onZoom();
    const goal = this.follow();
    if (reducedMotion) this.target.copy(goal);
    else this.target.lerp(goal, 1 - Math.exp(-dt * 6));
    this.placeCamera();
    const spec = this.props.spec();
    this.lastSpec = spec;
    this.drawPeople(spec, now);
    this.room?.venue?.update(now / 1000, reducedMotion, spec.landmarkActive);
    if (this.landmark) this.landmark.update(now / 1000, reducedMotion, spec.landmarkActive);
    else this.drawCat(spec);
    this.drawAnchors(spec, now);
    if (spec.party) {
      if (!this.lights) {
        this.lights = new PartyLights(world.zone);
        this.scene.add(this.lights.group);
      }
      const { gatherings, halves } = spec.party;
      this.lights.update(gatherings, halves, { now, dt, yaw: controls.yaw.current, reduced: reducedMotion }, (x, z) => this.elevation(x, z));
    }
    this.room?.dressing.update(spec.tables, now, reducedMotion);
    if (this.room) {
      // Someone came in (or you just did): the doorway's curtains stir.
      if (world.arrived !== this.arrivalsSeen) {
        this.arrivalsSeen = world.arrived;
        this.room.walls.sway(now);
      }
      this.room.walls.update(now, reducedMotion);
      this.room.dressing.steam(now, reducedMotion, spec.level !== 'far');
      this.room.nook?.update(now, reducedMotion, this.mood.lamps);
      this.room.nook?.lightGuestbook(spec.guestbookLit);
      this.light(now, reducedMotion, spec.landmarkActive);
    }
    this.drawPath(spec, now);
    const you = this.bodies.get(world.selfId);
    // Your picture and the label under it.
    const self = you && { x: you.x, y: (you.top + you.foot + 29) / 2, w: Math.max(you.width, 44), h: you.foot + 29 - you.top };
    const pictures = () => [...this.bodies.values()].map(({ x, top, foot, width }) => ({ x, y: (top + foot) / 2, w: width, h: foot - top }));
    this.names?.update(this.camera, this.size, { ppu: this.ppu, yaw: controls.yaw.current, room: spec.blend.room, self, pictures });
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay(spec, now);
  }

  /** The mood of the hour (read once a minute) and the lamps' flicker (every frame). */
  private light(now: number, reducedMotion: boolean, active: boolean) {
    const room = this.room!;
    if (now - this.moodAt > 60000) {
      this.moodAt = now;
      const forced = this.props.hour;
      this.mood = moodAt(forced ?? localHour(new Date()));
      const { mood } = this;
      this.ambient.intensity = Math.PI * mood.ambient;
      this.ambient.color.setRGB(...mood.ambientColour);
      this.sun.intensity = Math.PI * mood.sun;
      if (room.shade) room.shade.uniforms.strength.value = mood.shade;
      // The doorway's painting is not lit by the scene; give it about what the east wall gets.
      room.walls.setLight(Math.min(1, mood.ambient + mood.sun * 0.37) * 0.98);
    }
    room.lamps.update(this.camera, now / 1000, reducedMotion, active, this.mood.lamps);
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
    const photo = personPhoto(person.photo);
    const key = `${person.name}|${person.avatar}|${person.frame}|${photo ? person.photo : ''}`;
    if (this.atlasReady && this.drawn.get(person.id) !== key) {
      this.atlas.draw(cell, { name: person.name, avatar: person.avatar, picture: null, frame: person.frame, photo });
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
    if (!this.cat) return;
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
    const lipCells = this.lips && (this.lips.geometry.getAttribute('cell') as InstancedBufferAttribute).array as Float32Array;
    const lipFades = this.lips && (this.lips.geometry.getAttribute('fade') as InstancedBufferAttribute).array as Float32Array;
    const drinkCells = (this.drinks.geometry.getAttribute('cell') as InstancedBufferAttribute).array as Float32Array;
    const drinkFades = (this.drinks.geometry.getAttribute('fade') as InstancedBufferAttribute).array as Float32Array;
    const seen = new Set<string>();
    let count = 0;
    let lips = 0;
    let drinks = 0;
    let glints = 0;
    const beat = reducedMotion ? 0 : this.props.world.danceBeat(now);
    const yaw = this.props.controls.yaw.current;
    const { right, down } = screenAxes(yaw);
    this.bodies.clear();
    this.faces.begin(this.props.faces);
    const tilt = this.view().tilt;
    let pictures = 0;
    let stands = 0;
    this.selfRing.visible = false;
    for (const person of spec.people) {
      seen.add(person.id);
      const cell = this.cellFor(person);
      if (cell < 0) continue;
      const settle = person.self && now < this.glowUntil ? 1 - (this.glowUntil - now) / 400 : 1;
      // An emote (wave, cheer…) or a toy makes the person hop twice; nothing with reduced motion.
      const emote = this.props.world.bubbles.get(person.id);
      const hop = emote?.emote || emote?.toy ? emoteHop(now - emote.at, reducedMotion) : 0;
      const pose = seatPose(this.props.world.zone, person, yaw);
      const step = !person.clustered && this.props.world.danceStep(person.id);
      const dance = step ? dancePose(step, beat, person.seated, reducedMotion) : null;
      const x = person.x + pose.shift.x + right.x * (dance?.side ?? 0);
      const z = person.z + pose.shift.z + right.z * (dance?.side ?? 0);
      const floor = this.elevation(person.x, person.z);
      const seated = pose.sitting !== 'standing';
      const seat = pose.surface;
      if (person.self && far > 0.5) {
        this.selfRing.visible = true;
        this.selfRing.position.set(person.x + pose.shift.x, floor + seat + 0.045, person.z + pose.shift.z);
      }
      const lift = floor + seat + person.bob + hop + (dance?.rise ?? 0) + (settle < 1 ? (1 - settle) * 0.08 : 0);
      const life = idle(person.id, now / 1000, seated, reducedMotion);
      // Zoomed out, a face stops shrinking while it can still be told from the next one.
      const scale = Math.max((1 + (closeScale - 1) * 0.45) * life.breath * (this.flat?.flat.bounce(person, now / 1000, reducedMotion) ?? 1), facePixels(this.ppu) / (this.ppu * DISC));
      const foot = this.projectAtHeight(x, floor + seat, z);
      const radius = this.ppu * 0.45 * scale;
      // Skip off-screen detail, keeping a margin for guests partly in frame.
      const visible = !person.clustered && foot.x > -2 * radius && foot.x < this.size.width + 2 * radius &&
        foot.y > -2 * radius && foot.y < this.size.height + 5 * radius;
      const disc = discPlacement({ x, y: lift, z }, pose, (DISC / 2) * scale, tilt, yaw);
      let top = foot.y - radius;
      let bottom = foot.y + radius;
      let head;
      if (visible) {
        const rise = DISC_RISE * DISC_PLANE * scale;
        helper.position.set(disc.x + disc.up.x * rise, disc.y + disc.up.y * rise, disc.z + disc.up.z * rise);
        // Face the camera, turned with the view, then lean into turns and steps.
        helper.rotation.set(-disc.lean, yaw + (dance?.turn ?? 0), person.lean + life.sway + pose.roll + (dance?.lean ?? 0), 'YXZ');
        helper.scale.setScalar(DISC_PLANE * scale);
        helper.updateMatrix();
        const circle = { name: person.name, avatar: person.avatar, picture: null, frame: person.frame };
        if (!this.faces.place(person.id, circle, helper.matrix, 1, now, person.self, this.atlas.art)) {
          this.people.setMatrixAt(pictures, helper.matrix);
          cellArray[pictures] = cell;
          fadeArray[pictures++] = 1;
        }
        head = this.projectAtHeight(disc.x, disc.y, disc.z);
        const reach = (DISC / 2) * scale;
        top = this.projectAtHeight(disc.x + disc.up.x * reach, disc.y + disc.up.y * reach, disc.z + disc.up.z * reach).y;
        bottom = Math.max(foot.y, this.projectAtHeight(disc.x - disc.up.x * reach, disc.y - disc.up.y * reach, disc.z - disc.up.z * reach).y);
        if (pose.stand) {
          helper.position.set(x, floor + STAND / 2, z);
          helper.rotation.set(0, 0, 0);
          helper.scale.set(scale, 1, scale);
          helper.updateMatrix();
          this.bases.setMatrixAt(stands++, helper.matrix);
        }
      }
      if (visible) this.bodies.set(person.id, {
        x: head?.x ?? foot.x, top, head, foot: bottom,
        width: this.ppu * DISC * scale, self: person.self, seated,
      });
      if (dance && visible) {
        if (!this.glints) {
          this.glints = danceGlints();
          this.scene.add(this.glints);
        }
        helper.position.set(disc.x, disc.y, disc.z);
        helper.rotation.set(-disc.lean, yaw, dance.ornament, 'YXZ');
        helper.scale.setScalar(DISC * scale * (person.frame ? 1.12 : 1) * dance.size);
        helper.updateMatrix();
        this.glints.setMatrixAt(glints++, helper.matrix);
      }
      if (pose.cushion && pose.lip !== null && this.lips && lipCells && lipFades && !person.clustered) {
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
      // Something from the tray in hand: low at the picture's right, just in front of it.
      if (person.held && visible) {
        const size = DRINK_SIZE * scale;
        helper.position.set(
          disc.x + right.x * 0.6 * scale + down.x * 0.12,
          disc.y - 0.12,
          disc.z + right.z * 0.6 * scale + down.z * 0.12,
        );
        helper.rotation.set(-MEDALLION_LEAN, yaw, 0, 'YXZ');
        helper.scale.set(size, size, 1);
        helper.updateMatrix();
        this.drinks.setMatrixAt(drinks, helper.matrix);
        drinkCells[drinks] = DRINK_CELL[person.held];
        drinkFades[drinks] = far;
        drinks += 1;
      }
      const shadow = (1 - (dance?.rise ?? 0) * 0.8) * Math.max(1, scale);
      // From above, a picture's shadow falls beside it like every other shadow on the map.
      if (this.flat) placeFlat(this.shadows, count, x + (right.x * 0.14 + down.x * 0.2) * scale, floor + seat + 0.036, z + (right.z * 0.14 + down.z * 0.2) * scale, 1.7 * shadow, 1.7 * shadow, 0);
      else placeFlat(this.shadows, count, x, floor + seat + 0.036, z + 0.045, 1.15 * shadow, 0.77 * shadow, 0);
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
    this.people.count = pictures;
    this.bases.count = stands;
    if (this.lips) this.lips.count = far > 0.02 ? lips : 0;
    this.drinks.count = far > 0.02 ? drinks : 0;
    for (const mesh of [this.lips, this.drinks, this.people]) {
      if (!mesh?.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.getAttribute('cell').needsUpdate = true;
      mesh.geometry.getAttribute('fade').needsUpdate = true;
    }
    this.shadows.count = count;
    for (const mesh of [this.bases, this.shadows]) if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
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
      // The self ring already identifies you. Overlay a brief glow on the
      // actual seat, never a second ring at the bench's walk-up point.
      if (entry.mine && !glowing) continue;
      const { x, z } = entry.anchor;
      const pose = seatPose(this.props.world.zone, { x, z, seated: true }, this.view().yaw);
      const size = entry.mine ? 1.35 + (this.glowUntil - now) / 1000 : 1.1;
      const y = this.elevation(x, z) + (pose.sitting === 'standing' ? 0.3 : pose.surface + 0.055);
      placeFlat(this.rings, count, x + pose.shift.x, y, z + pose.shift.z, size, size, 0);
      // Yours glows; a free seat at a waiting table is warm gold, an invitation to sit.
      this.rings.setColorAt(count, paintedColour(entry.mine ? '#ffffff' : '#f6e3b0'));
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
        const px = a.x + (b.x - a.x) * k, pz = a.z + (b.z - a.z) * k;
        placeFlat(this.pathDots, count, px, this.elevation(px, pz) + 0.045, pz, 1, 1, 0);
        count += 1;
      }
    }
    this.pathDots.count = count;
    (this.pathDots.material as MeshBasicMaterial).opacity = reducedMotion ? 0.45 : 0.85;
    this.pathDots.instanceMatrix.needsUpdate = true;
  }

  /** Project a world point to CSS pixels in the canvas. */
  project(x: number, y: number, z: number) {
    return this.projectAtHeight(x, y + this.elevation(x, z), z);
  }

  /** Attached parts already include floor and stair elevation. */
  private projectAtHeight(x: number, y: number, z: number) {
    const point = new Vector3(x, y, z).project(this.camera);
    return {
      x: ((point.x + 1) / 2) * this.size.width,
      y: ((1 - point.y) / 2) * this.size.height,
      visible: point.z < 1 && Math.abs(point.x) < 1.15 && Math.abs(point.y) < 1.15,
      depth: point.z,
    };
  }

  /** Cache by DOM element so replacements get a fresh position and departures are collectable.
   * Hidden and stationary labels avoid allocating transform strings on every frame. */
  private positionLabel(element: HTMLElement, x: number, y: number, shown: boolean, z?: number, bottom = false) {
    const previous = this.tagState.get(element);
    if (!shown) {
      if (previous !== null) {
        element.dataset.shown = 'false';
        this.tagState.set(element, null);
      }
      return;
    }
    x = Math.round(x);
    y = Math.round(y);
    if (!previous) element.dataset.shown = 'true';
    if (previous?.x !== x || previous.y !== y) {
      element.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, ${bottom ? '-100%' : '0'})`;
    }
    if (z !== undefined && previous?.z !== z) element.style.zIndex = String(z);
    if (previous) {
      previous.x = x;
      previous.y = y;
      previous.z = z;
    } else this.tagState.set(element, { x, y, z });
  }

  /** Place the HTML name tags, bubbles, table labels and crowd counts, decluttered. */
  private drawOverlay(spec: SceneSpec, now: number) {
    const { overlay, world } = this.props;
    const boxes: Placement[] = [];
    const places = new Map<string, { x: number; y: number; top: number; z: number }>();
    const far = spec.level === 'far';
    this.circles = [];
    for (let i = 0; i < spec.people.length; i += 1) {
      const person = spec.people[i];
      const body = this.bodies.get(person.id);
      if (!body) continue;
      places.set(person.id, { x: body.x, y: body.foot + 4, top: body.top, z: i + 10 });
      // Use the projected pose for both labels and tap targets, also on portrait cameras.
      const size = Math.max(6, body.foot - body.top);
      const centre = { x: body.x, y: (body.foot + body.top) / 2 };
      const width = body.width;
      const circle = { id: person.id, left: centre.x - width / 2, top: centre.y - size / 2, right: centre.x + width / 2, bottom: centre.y + size / 2 };
      this.circles.push(circle);
      boxes.push({ id: `circle:${person.id}`, x: centre.x, y: centre.y, width, height: size, priority: -100, fixed: true });
    }
    // Set size-affecting content before the first layout read. Do not interleave
    // measurements and DOM writes as labels and speakers move around the screen.
    prepareLabels(overlay, spec, world.bubbles, places, now);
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
    for (const [index, chip] of [...(this.props.controls.corner?.current?.children ?? [])].entries()) {
      const { offsetLeft, offsetTop, offsetWidth: width, offsetHeight: height } = chip as HTMLElement;
      if (width) boxes.push({ id: `chip:${index}`, x: offsetLeft + width / 2, y: offsetTop + height / 2, width, height, priority: -100, fixed: true });
    }
    for (const { name, x, y, w, h } of this.names?.boxes ?? [])
      boxes.push({ id: `name:${name}`, x, y, width: w, height: h, priority: -100, fixed: true });
    const door = overlay.tables.get('door');
    if (door) {
      const width = door.offsetWidth || 130;
      const { top } = this.props.controls.insets.current;
      // Over the doorway, or on the floor in front of it. Behind the zoom buttons it hangs below them.
      const [first, ...alternatives] = [[0.6, 1.2], [1.8, 0]].flatMap(([out, up]) => {
        const step = inFrontOf(world.zone, 'portal', out);
        const at = this.project(step.x, up, step.z);
        const low = at.y > 0 ? Math.max(at.y, top + TABLE_TARGET / 2) : at.y;
        const safe = at.visible ? fitTableButton({ x: at.x, y: low }, width, this.size, this.props.controls.insets.current) : null;
        return safe ? [safe] : [];
      });
      if (first) boxes.push({ id: 'table:door', ...first, width, height: TABLE_TARGET, priority: 1, alternatives });
    }
    // The way into an open conversation is its opening. Otherwise its count sits in the middle,
    // where nobody stands, or in front when two people leave no middle.
    for (const group of spec.party?.gatherings ?? []) {
      const element = overlay.tables.get(`circle:${group.id}`);
      if (!element) continue;
      const width = element.offsetWidth || 60;
      const rim = group.radius + 0.5;
      const middle: [number, number][] = group.members.length > 2 && (group.mine || !group.open) ? [[0, 0]] : [];
      const [first, ...alternatives] = [...middle, [0, rim], [Math.PI, rim], [Math.PI / 2, rim], [-Math.PI / 2, rim]].flatMap(([turn, out]) => {
        const at = this.project(group.x + Math.cos(group.gap + turn) * out, 0, group.z + Math.sin(group.gap + turn) * out);
        const safe = at.visible ? fitTableButton(at, width, this.size, this.props.controls.insets.current) : null;
        return safe ? [safe] : [];
      });
      if (first) boxes.push({ id: `table:circle:${group.id}`, ...first, width, height: TABLE_TARGET, priority: 3, alternatives });
    }
    const clusterAt = new Map<string, { x: number; y: number }>();
    spec.clusters.slice(0, CLUSTER_POOL).forEach((entry) => {
      const at = this.project(entry.x, 0, entry.z);
      if (!at.visible) return;
      clusterAt.set(entry.id, at);
      // The count stands for people who are not drawn, so it always shows. Labels go round it.
      boxes.push({ id: entry.id, x: at.x, y: at.y, width: 48, height: 48, priority: -100, fixed: true });
    });
    // Bubbles first (at most six); everything else keeps clear of them.
    const bubbleBoxes: Placement[] = [];
    for (const person of spec.people) {
      const bubble = world.bubbles.get(person.id);
      const place = places.get(person.id);
      if (!bubble || bubble.until <= now || !place || far) continue;
      const element = overlay.bubbles.get(person.id);
      const width = element?.offsetWidth || 180;
      const height = element?.offsetHeight || 40;
      const [first, ...alternatives] = bubbleSpots(place.x, place.top - 10 - height / 2, width, height, this.size.width, place.y + 38 + height / 2);
      bubbleBoxes.push({ id: `bubble:${person.id}`, ...first, width, height, priority: person.self ? -1 : 0, alternatives, ignore: `circle:${person.id}` });
    }
    const bubbleAt = positionBubbles(boxes, bubbleBoxes);
    const maxTags = spec.level === 'close' ? 60 : Math.min(24, Math.max(10, Math.floor((this.size.width * this.size.height) / 45000)));
    const chosen = place(bubbleAt.size ? [...bubbleAt.values(), ...boxes] : boxes, maxTags + bubbleAt.size);
    for (const [id, at] of chosen) if (id.startsWith('table:')) places.set(id, { x: at.x, y: at.y - 15, top: at.y, z: 5 });
    for (const [id, element] of overlay.tags) {
      const place = places.get(id);
      const show = Boolean(place && chosen.has(id));
      this.positionLabel(element, place?.x ?? 0, place?.y ?? 0, show, (place?.z ?? 0) + 100);
    }
    for (const [spotId, element] of overlay.tables) {
      const place = places.get(`table:${spotId}`);
      this.positionLabel(element, place?.x ?? 0, place?.y ?? 0, Boolean(place && chosen.has(`table:${spotId}`)), 50);
    }
    for (const [id, element] of overlay.bubbles) {
      const place = places.get(id);
      const at = bubbleAt.get(`bubble:${id}`);
      if (at && place) {
        syncAttribute(element, 'data-below', at.y > place.y ? 'true' : null);
        const tail = `${Math.round(tailOffset(place.x, at.x, at.width))}px`;
        if (element.style.getPropertyValue('--tail') !== tail) element.style.setProperty('--tail', tail);
      }
      this.positionLabel(element, at?.x ?? 0, at ? at.y + at.height / 2 : 0, Boolean(at && place), 300, true);
    }
    this.crowdTargets.length = 0;
    overlay.clusters.forEach((element, index) => {
      const entry = spec.clusters[index];
      const at = entry ? clusterAt.get(entry.id) : undefined;
      const show = Boolean(entry && at);
      if (show && at && entry) this.crowdTargets.push({ x: at.x, y: at.y, centre: { x: entry.x, z: entry.z } });
      if (show && element.textContent !== String(entry!.count)) element.textContent = String(entry!.count);
      this.positionLabel(element, at?.x ?? 0, (at?.y ?? 0) - 24, show, 60);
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
    if (!best) return this.positionLabel(element, 0, 0, false);
    const inset = this.props.controls.insets.current;
    const x = Math.max(inset.left + 60, Math.min(this.size.width - inset.right - 60, best.x));
    const y = Math.max(inset.top + 16, Math.min(this.size.height - inset.bottom - 40, best.y));
    const side = best.x < 0 ? '←' : best.x > this.size.width ? '→' : best.y < 0 ? '↑' : '↓';
    const text = `${side} ${best.name} nearby`;
    if (element.textContent !== text) element.textContent = text;
    this.positionLabel(element, x, y, true);
  }

  /** What a tap at this point in the canvas means. */
  private openName(tap: NonNullable<ReturnType<RoomNames['pick']>>): ScenePick | null {
    if ('kind' in tap) return tap;
    if (!this.props.onStop) return { kind: 'floor', point: tap.stop.approach };
    this.props.onStop(tap.stop);
    return null;
  }

  pick(clientX: number, clientY: number): ScenePick | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best: { id: string; distance: number } | null = null;
    // A name lies over everything, so a tap right on it means that place.
    const named = this.names?.pick(x, y);
    if (named) return this.openName(named);
    // A visible count opens the group at room zoom. Never select an
    // arbitrary hidden member or walk to the floor beneath the count.
    const crowd = this.crowdTargets.find((at) => Math.hypot(x - at.x, y - at.y) <= 24);
    if (crowd) {
      const { controls, world } = this.props;
      this.inspecting = { centre: crowd.centre, walkRevision: world.walkRevision };
      controls.zoom.current = Math.max(controls.floor.current, defaultZoom(this.size.width));
      this.props.onZoom();
      return null;
    }
    const reach = Math.max(24, (this.ppu * PERSON_DIAMETER) / 2);
    for (const [id, body] of this.bodies) {
      if (body.self && !body.seated) continue;
      const centre = (body.foot + body.top) / 2;
      const height = body.foot - body.top;
      const rx = Math.max(reach, body.width / 2);
      // Limit the minimum touch radius to each axis independently. Stretching
      // it by the picture's height would steal taps from nearby chairs.
      const distance = Math.hypot((body.x - x) / rx, (centre - y) / Math.max(reach, height / 2));
      if (distance < 1 && (!best || distance < best.distance)) best = { id, distance };
    }
    // A tap on your own seated picture must not reach the table or floor behind it.
    if (best) return this.bodies.get(best.id)?.self ? null : { kind: 'person', id: best.id };
    const beside = this.names?.pick(x, y, 10);
    if (beside) return this.openName(beside);
    if (this.landmark || this.arcade) {
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
      if (this.props.onArcade && this.arcade?.hit(ray)) {
        this.props.onArcade();
        return null;
      }
      const station = this.room?.venue?.hit(ray);
      if (station && this.props.onStop) {
        this.props.onStop(station);
        return null;
      }
      if (this.landmark?.hit(ray)) return { kind: 'landmark' };
    }
    const point = this.floorPoint(x, y);
    if (!point) return null;
    const { zone } = this.props.world;
    const group = this.lastSpec?.party?.gatherings.find((g) => !g.mine && Math.hypot(point.x - g.x, point.z - g.z) < g.radius + 0.5);
    if (group) return { kind: 'circle', host: group.id };
    const station = isVenue(zone.id) && atStop(zone.id, point);
    if (station && this.props.onStop) {
      this.props.onStop(station);
      return null;
    }
    const anchor = anchorAt(zone, point, 0.6);
    if (anchor) return { kind: 'anchor', anchor: anchor.id };
    const spot = spotAt(zone, point);
    if (spot && Math.hypot(point.x - spot.x, point.z - spot.z) < TABLE_RADIUS + 0.3) return { kind: 'table', spot: spot.id };
    if (isTopDown(zone.id)) return this.pickAbove(point);
    // The guestbook's stand, just south of the door; a tap on its painting lands behind it.
    if (point.x > zone.bounds.maxX - 1.4 && Math.abs(point.z - zone.guestbook.z) < 0.9) return { kind: 'guestbook' };
    const { portal } = zone;
    if (point.x > portal.x - 2.2 && Math.abs(point.z - portal.z) < portal.width / 2) return { kind: 'portal' };
    return { kind: 'floor', point };
  }

  /** Seen from above, the gate, the guestbook and the arcade cabinet are where they are painted. */
  private pickAbove(point: Point): ScenePick | null {
    const { zone } = this.props.world;
    const { portal, guestbook, arcade } = zone;
    const by = (at: Point, reach: number) => Math.hypot(point.x - at.x, point.z - at.z) < reach;
    if (by({ x: guestbook.x ?? portal.x, z: guestbook.z }, 1.1)) return { kind: 'guestbook' };
    if (Math.abs(point.x - portal.x) < portal.width / 2 && point.z > portal.z - 1.6) return { kind: 'portal' };
    if (by(centre, landmarkRadius)) return { kind: 'landmark' };
    if (arcade && this.props.onArcade && by({ x: arcade.x, z: arcade.z - 1.7 }, 1.1)) {
      this.props.onArcade();
      return null;
    }
    return { kind: 'floor', point };
  }

  floorPoint(x: number, y: number) {
    const raycaster = new Raycaster();
    raycaster.setFromCamera(new Vector2((x / this.size.width) * 2 - 1, -(y / this.size.height) * 2 + 1), this.camera);
    if (this.props.world.zone.id === 'frat') {
      return houseFloorRay(raycaster.ray.origin, raycaster.ray.direction);
    }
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
    return { spec: this.lastSpec, ratio: this.renderer.getPixelRatio() };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    this.arcade?.dispose();
    this.lights?.dispose();
    this.landmark?.dispose();
    this.names?.dispose();
    this.room?.dispose();
    if (this.scene.background instanceof CanvasTexture) this.scene.background.dispose();
    for (const mesh of [this.people, this.bases, this.shadows, this.rings, this.pathDots, this.selfRing, this.lips, this.cat, this.drinks]) {
      if (!mesh) continue;
      if (mesh instanceof InstancedMesh) mesh.dispose();
      mesh.geometry.dispose();
      const material = mesh.material as Material & { map?: Texture | null };
      material.map?.dispose();
      material.dispose();
    }
    this.glints?.geometry.dispose();
    this.glints?.material.dispose();
    this.glints?.dispose();
    this.atlasTexture.dispose();
    this.faces.dispose();
    this.lipTexture?.dispose();
    this.catTexture?.dispose();
    this.drinksTexture.dispose();
    this.releaseMap();
  }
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
    const unavailable = () => (latest.current.onUnavailable ?? latest.current.onSlow)();
    let instance: SalonRenderer;
    try {
      instance = new SalonRenderer(element, () => latest.current);
    } catch (error) {
      if (!(error instanceof Error && /WebGL/i.test(error.message))) throw error;
      unavailable();
      return;
    }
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
