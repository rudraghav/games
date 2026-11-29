'use client';
import { memo, useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ColorManagement,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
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
  WebGLRenderer,
  type Material,
} from 'three';
import { ATLAS_CELL, ATLAS_CELLS, ATLAS_COLUMNS, AvatarAtlas, DIAMETER, palette } from './avatar-atlas';
import { declutter, type TagBox } from './model/declutter';
import { FrameGovernor } from './model/frame-governor';
import {
  CAMERA_TILT,
  FIELD_OF_VIEW,
  clampZoom,
  distanceFor,
  levelBlend,
  levelOf,
  safeCentreTarget,
  zoomAround,
  type Insets,
} from './model/camera';
import {
  PERSON_DIAMETER,
  TABLE_RADIUS,
  anchorAt,
  cushionColour,
  propCell,
  spotAt,
  type Point,
} from './model/layout';
import { joystickInput, joystickKnob } from './model/motion';
import type { SceneSpec } from './model/scene-spec';
import type { LoungeWorld } from './lounge-world';
import { CLUSTER_POOL, type OverlayRegistry } from './overlay';

const ART = '/lounge';
// The salon art is shown as painted: no colour conversion anywhere on this page.
ColorManagement.enabled = false;
/** The medallion leans back this far from upright, so it reads as a circle from above. */
const MEDALLION_LEAN = CAMERA_TILT * 0.6;
/** The plane carrying a medallion: the atlas cell is wider than the circle inside it. */
const MEDALLION_PLANE = (PERSON_DIAMETER * ATLAS_CELL) / (DIAMETER + 8);
const STAND = 0.08;
const TABLE_HEIGHT = 0.36;
const DIWAN_HEIGHT = 0.42;
const WALL_HEIGHT = 2.2;
const viewDirection = new Vector3(0, Math.sin(CAMERA_TILT), Math.cos(CAMERA_TILT));

export type ScenePick =
  | { kind: 'person'; id: string }
  | { kind: 'table'; spot: string }
  | { kind: 'anchor'; anchor: string }
  | { kind: 'portal' }
  | { kind: 'floor'; point: Point };

export interface SceneControls {
  /** Zoom (pixels per world unit) the camera eases to. */
  zoom: { current: number };
  /** The camera's offset from following you, in world units (zooming around a point). */
  pan: { current: Point };
  /** Screen-edge UI the camera keeps your circle clear of. */
  insets: { current: Insets };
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

function atlasMaterial(map: Texture, columns: number, rows: number) {
  return new ShaderMaterial({
    uniforms: { map: { value: map }, grid: { value: new Vector2(columns, rows) }, opacity: { value: 1 } },
    vertexShader: atlasVertex,
    fragmentShader: atlasFragment,
    side: DoubleSide,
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
  const [floor, rug, runner, straight, corner, props, teak] = await Promise.all(
    ['floor-teak.webp', 'rug.webp', 'runner.webp', 'diwan-straight.webp', 'diwan-corner.webp', 'props-atlas.webp', 'teak-side.webp'].map(
      (name) => loadTexture(loader, name),
    ),
  );
  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  for (const texture of [floor, rug, runner, straight, corner, props, teak]) texture.anisotropy = anisotropy;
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
  const rects = zone.obstacles.filter((obstacle) => obstacle.kind === 'rect');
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

  // Walls with height on three sides; the near (south) wall is a low rim so it never hides
  // the room from this camera. The east wall has a doorway with depth and warm light.
  const wallMaterial = keep(new MeshLambertMaterial({ color: new Color('#6e4a31'), map: teak }));
  const walls: [number, number, number, number, number][] = [];
  const t = 0.4;
  const { portal } = zone;
  walls.push([centreX, WALL_HEIGHT / 2, zone.bounds.minZ - t / 2, width + t * 2, WALL_HEIGHT]);
  walls.push([zone.bounds.minX - t / 2, WALL_HEIGHT / 2, centreZ, t, WALL_HEIGHT]);
  walls.push([centreX, 0.15, zone.bounds.maxZ + t / 2, width + t * 2, 0.3]);
  const doorTop = portal.z - portal.width / 2;
  const doorBottom = portal.z + portal.width / 2;
  const wallMeshes: Mesh[] = [];
  const addWall = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = new Mesh(box, wallMaterial);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    wallMeshes.push(mesh);
    room.add(mesh);
  };
  addWall(walls[0][0], walls[0][1], walls[0][2], walls[0][3], walls[0][4], t);
  addWall(walls[1][0], walls[1][1], walls[1][2], t, walls[1][4], depth + t * 2);
  addWall(walls[2][0], walls[2][1], walls[2][2], walls[2][3], walls[2][4], t);
  const eastX = zone.bounds.maxX + t / 2;
  addWall(eastX, WALL_HEIGHT / 2, (zone.bounds.minZ - t + doorTop) / 2, t, WALL_HEIGHT, doorTop - zone.bounds.minZ + t);
  addWall(eastX, WALL_HEIGHT / 2, (doorBottom + zone.bounds.maxZ + t) / 2, t, WALL_HEIGHT, zone.bounds.maxZ + t - doorBottom);
  addWall(eastX, WALL_HEIGHT - 0.2, portal.z, t, 0.4, portal.width);
  // The passage beyond the doorway, lit.
  const glow = keep(gradient(128, [[0, 'rgba(255,214,140,0.9)'], [1, 'rgba(255,214,140,0)']]));
  const passage = new Mesh(plane, keep(new MeshBasicMaterial({ color: new Color('#e9b871') })));
  passage.rotation.x = -Math.PI / 2;
  passage.scale.set(2.4, portal.width, 1);
  passage.position.set(zone.bounds.maxX + 1.2, -0.001, portal.z);
  room.add(passage);
  const spill = new Mesh(plane, keep(new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.5 })));
  spill.rotation.x = -Math.PI / 2;
  spill.scale.set(5, portal.width * 1.4, 1);
  spill.position.set(zone.bounds.maxX - 1, 0.015, portal.z);
  spill.renderOrder = 3;
  room.add(spill);

  // Lamps glow as sprites, not lights.
  const lampGlow = keep(new SpriteMaterial({ map: glow, color: new Color('#ffc978'), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.55 }));
  for (const lamp of zone.lamps) {
    const sprite = new Sprite(lampGlow);
    sprite.position.set(lamp.x, 0.9, lamp.z);
    sprite.scale.set(2.6, 2.6, 1);
    sprite.renderOrder = 8;
    room.add(sprite);
  }
  room.add(decals, rugs, tables, diwanBoxes, seatTop(straight, 'straight'), seatTop(corner, 'corner'), puffs, propMesh);
  for (const mesh of [decals, rugs, tables, diwanBoxes, puffs, propMesh]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.needsUpdate = true;
  }
  if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  return {
    room,
    textureBytes: 0,
    dispose() {
      for (const item of disposables) item.dispose();
      for (const texture of [floor, rug, runner, straight, corner, props, teak]) texture.dispose();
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
  private readonly bases: InstancedMesh;
  private readonly shadows: InstancedMesh;
  private readonly dots: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly pathDots: InstancedMesh;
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
    this.scene.background = new Color('#241913');
    this.camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 600);
    this.ppu = props.controls.zoom.current;
    // three's lights are physical: a Lambert surface under intensity π shows its texture as painted.
    const ambient = new AmbientLight(new Color('#fff1dc'), Math.PI * 0.72);
    const sun = new DirectionalLight(new Color('#ffd9a8'), Math.PI * 0.42);
    sun.position.set(-6, 14, 5);
    this.scene.add(ambient, sun);

    this.atlasTexture = new CanvasTexture(this.atlas.canvas);
    this.atlasTexture.anisotropy = 4;
    this.people = new InstancedMesh(atlasGeometry(ATLAS_CELLS), atlasMaterial(this.atlasTexture, ATLAS_COLUMNS, ATLAS_COLUMNS), ATLAS_CELLS);
    this.bases = new InstancedMesh(new CylinderGeometry(0.3, 0.34, STAND, 20), new MeshLambertMaterial({ color: new Color('#8a6a3c') }), ATLAS_CELLS);
    const shadowTexture = gradient(64, [[0, 'rgba(20,10,4,0.6)'], [1, 'rgba(20,10,4,0)']]);
    this.shadows = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }), ATLAS_CELLS);
    this.dots = new InstancedMesh(new CircleGeometry(0.42, 20), new MeshBasicMaterial({ transparent: true }), ATLAS_CELLS);
    this.rings = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: ringTexture('#e7c27a'), transparent: true, depthWrite: false }), 96);
    this.pathDots = new InstancedMesh(new CircleGeometry(0.07, 10), new MeshBasicMaterial({ color: new Color('#fffcf7'), transparent: true, opacity: 0.85, depthWrite: false }), 120);
    this.selfRing = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: ringTexture('#4d6550'), transparent: true, depthWrite: false }));
    this.selfRing.rotation.x = -Math.PI / 2;
    this.selfRing.scale.set(1.2, 1.2, 1);
    for (const mesh of [this.people, this.bases, this.shadows, this.dots, this.rings, this.pathDots]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    this.shadows.renderOrder = 4;
    this.rings.renderOrder = 5;
    this.pathDots.renderOrder = 5;
    this.selfRing.renderOrder = 5;
    this.scene.add(this.shadows, this.rings, this.pathDots, this.selfRing, this.bases, this.people, this.dots);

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
  private follow(): Vector3 {
    const { world, controls } = this.props;
    const at = { x: world.position.x + world.look.x, z: world.position.z + world.look.z };
    const centre = safeCentreTarget(this.size, controls.insets.current, at, this.ppu);
    const pan = controls.pan.current;
    const { bounds } = world.zone;
    const near = {
      x: Math.max(bounds.minX - 2, Math.min(bounds.maxX + 2, centre.x + pan.x)),
      z: Math.max(bounds.minZ - 2, Math.min(bounds.maxZ + 2, centre.z + pan.z)),
    };
    // Zoomed out the view is the map: the whole zone, centred in the safe area.
    const whole = safeCentreTarget(
      this.size,
      controls.insets.current,
      { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 },
      this.ppu,
    );
    // Only when the whole zone fits; otherwise you stay in view, as at the other levels.
    const inset = controls.insets.current;
    const fits = (bounds.maxX - bounds.minX) * this.ppu <= this.size.width - inset.left - inset.right;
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
    this.camera.position.copy(this.target).addScaledVector(viewDirection, distance);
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
    this.drawAnchors(spec, now);
    this.drawPath(spec, now);
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay(spec, now);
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

  private drawPeople(spec: SceneSpec, now: number) {
    const { reducedMotion } = this.props;
    const far = reducedMotion ? (spec.level === 'far' ? 0 : 1) : spec.blend.room;
    const closeScale = 1 + 0.18 * (reducedMotion ? (spec.level === 'close' ? 1 : 0) : spec.blend.close);
    const cellArray = (this.people.geometry.getAttribute('cell') as InstancedBufferAttribute).array as Float32Array;
    const fadeArray = (this.people.geometry.getAttribute('fade') as InstancedBufferAttribute).array as Float32Array;
    const seen = new Set<string>();
    let count = 0;
    let dots = 0;
    this.order = [];
    for (const person of spec.people) {
      seen.add(person.id);
      const cell = this.cellFor(person);
      if (cell < 0) continue;
      this.order.push({ id: person.id, x: person.x, z: person.z, self: person.self });
      const settle = person.self && now < this.glowUntil ? 1 - (this.glowUntil - now) / 400 : 1;
      const lift = STAND + person.bob + (MEDALLION_PLANE * closeScale) / 2 * Math.cos(MEDALLION_LEAN) - (settle < 1 ? (1 - settle) * 0.08 : 0);
      helper.position.set(person.x, lift, person.z);
      helper.rotation.set(-MEDALLION_LEAN, 0, person.lean, 'XYZ');
      helper.scale.setScalar(MEDALLION_PLANE * closeScale);
      helper.updateMatrix();
      this.people.setMatrixAt(count, helper.matrix);
      cellArray[count] = cell;
      fadeArray[count] = person.clustered ? 0 : far;
      helper.position.set(person.x, STAND / 2, person.z);
      helper.rotation.set(0, 0, 0);
      helper.scale.set(closeScale, 1, closeScale);
      helper.updateMatrix();
      this.bases.setMatrixAt(count, helper.matrix);
      placeFlat(this.shadows, count, person.x, 0.014, person.z + 0.05, 1.1, 0.9, 0);
      if (far < 1 && !person.clustered) {
        placeFlat(this.dots, dots, person.x, 0.03, person.z, 1, 1, 0);
        this.dots.setColorAt(dots, new Color(person.self ? '#4d6550' : palette[person.avatar % 4][1]));
        dots += 1;
      }
      count += 1;
    }
    for (const id of [...this.cells.keys()]) if (!seen.has(id)) {
      this.cells.delete(id);
      this.drawn.delete(id);
    }
    this.people.count = far > 0.02 ? count : 0;
    this.bases.count = far > 0.02 ? count : 0;
    this.shadows.count = count;
    this.dots.count = dots;
    (this.dots.material as MeshBasicMaterial).opacity = 1 - far;
    for (const mesh of [this.people, this.bases, this.shadows, this.dots]) mesh.instanceMatrix.needsUpdate = true;
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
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
      const size = entry.mine ? (glowing ? 1.35 + (this.glowUntil - now) / 1000 : 1.3) : 1.1;
      placeFlat(this.rings, count, entry.anchor.x, 0.3, entry.anchor.z, size, size, 0);
      this.rings.setColorAt(count, new Color(entry.mine ? '#ffffff' : '#8f8a7e'));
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
      const previous = this.tagState.get(key);
      if (!previous || previous.shown !== shown) element.dataset.shown = shown ? 'true' : 'false';
      if (shown && previous?.transform !== transform) element.style.transform = transform;
      if (shown && previous?.z !== z) element.style.zIndex = String(z);
      this.tagState.set(key, { transform: shown ? transform : (previous?.transform ?? ''), shown, z });
    };
    const closeScale = spec.level === 'close' ? 1.18 : 1;
    const boxes: TagBox[] = [];
    const places = new Map<string, { x: number; y: number; top: number; z: number }>();
    const rank = new Map(spec.people.map((person, index) => [person.id, index + 10]));
    for (const person of spec.people) {
      const foot = this.project(person.x, 0, person.z + 0.32);
      const head = this.project(person.x, STAND + MEDALLION_PLANE * closeScale * 0.95, person.z);
      if (!foot.visible) continue;
      places.set(person.id, { x: foot.x, y: foot.y + 4, top: head.y, z: rank.get(person.id) ?? 10 });
    }
    for (const tag of spec.tags) {
      if (tag.kind === 'person') {
        const place = places.get(tag.id);
        const element = overlay.tags.get(tag.id);
        if (!place || !element) continue;
        // Nothing but your own tag sits under the chips, the chat or the zoom controls.
        if (tag.priority !== 0 && !this.clear(place.x, place.y + 12, 26)) continue;
        boxes.push({ id: tag.id, x: place.x, y: place.y + 12, width: element.offsetWidth || 72, height: 26, priority: tag.priority });
      } else if (tag.kind === 'table') {
        const spotId = tag.id.slice(6);
        const table = spec.tables.find((entry) => entry.spot.id === spotId);
        const element = overlay.tables.get(spotId);
        if (!table || !element) continue;
        const at = this.project(table.spot.x, TABLE_HEIGHT, table.spot.z + world.zone.rugSize / 2 - 0.2);
        if (!at.visible) continue;
        const text = table.group ? `${table.label ?? ''}${table.label ? ' · ' : ''}${table.group}` : (table.label ?? '');
        if (element.textContent !== text) element.textContent = text;
        if ((element.dataset.busy === 'true') !== table.busy) element.dataset.busy = table.busy ? 'true' : 'false';
        element.dataset.level = spec.level;
        if (!this.clear(at.x, at.y, 30)) continue;
        boxes.push({ id: tag.id, x: at.x, y: at.y, width: element.offsetWidth || 120, height: 30, priority: tag.priority });
        places.set(tag.id, { x: at.x, y: at.y - 15, top: at.y, z: 5 });
      }
    }
    const clusterAt = new Map<string, { x: number; y: number }>();
    spec.clusters.slice(0, CLUSTER_POOL).forEach((entry) => {
      const at = this.project(entry.x, 0, entry.z);
      if (!at.visible) return;
      clusterAt.set(entry.id, at);
      boxes.push({ id: entry.id, x: at.x, y: at.y, width: 48, height: 48, priority: 20 });
    });
    // Bubbles first (at most six); everything else keeps clear of them.
    const bubbleBoxes: TagBox[] = [];
    for (const person of spec.people) {
      const bubble = world.bubbles.get(person.id);
      const place = places.get(person.id);
      if (!bubble || !place || spec.level === 'far') continue;
      bubbleBoxes.push({ id: `bubble:${person.id}`, x: place.x, y: place.top - 30, width: overlay.bubbles.get(person.id)?.offsetWidth || 180, height: 48, priority: person.self ? -1 : 0 });
    }
    const shownBubbles = declutter(bubbleBoxes, 6);
    const maxTags = spec.level === 'close' ? 60 : Math.min(24, Math.max(10, Math.floor((this.size.width * this.size.height) / 45000)));
    const shown = declutter([...bubbleBoxes.filter((box) => shownBubbles.has(box.id)).map((box) => ({ ...box, priority: -5 })), ...boxes], maxTags + shownBubbles.size);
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
      if (show && element.textContent !== bubble!.text) element.textContent = bubble!.text;
      write(`bubble:${id}`, element, place?.x ?? 0, (place?.top ?? 0) - 4, show, 300, 'bottom');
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
    const point = this.floorPoint(x, y);
    if (!point) return null;
    const { zone } = this.props.world;
    const anchor = anchorAt(zone, point, 0.6);
    if (anchor) return { kind: 'anchor', anchor: anchor.id };
    const spot = spotAt(zone, point);
    if (spot && Math.hypot(point.x - spot.x, point.z - spot.z) < TABLE_RADIUS + 0.3) return { kind: 'table', spot: spot.id };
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
    const to = clampZoom(from * factor);
    if (clientX !== undefined && clientY !== undefined) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const shift = zoomAround({ x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 }, from, to);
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
    this.room?.dispose();
    for (const mesh of [this.people, this.bases, this.shadows, this.dots, this.rings, this.pathDots, this.selfRing]) {
      mesh.geometry.dispose();
      const material = mesh.material as Material & { map?: Texture | null };
      material.map?.dispose();
      material.dispose();
    }
    this.atlasTexture.dispose();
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
