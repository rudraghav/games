'use client';
import { memo, Suspense, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree, type RootState } from '@react-three/fiber';
import {
  CanvasTexture,
  Color,
  ColorManagement,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Matrix4,
  type WebGLRenderer,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Plane,
  Raycaster,
  RepeatWrapping,
  ShaderMaterial,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  VideoTexture,
  LinearFilter,
} from 'three';
import { declutter, type TagBox } from './sim/declutter';
import { chooseDpr, dprLevels } from './sim/quality';
import { propCell, tableAt, type Point } from './sim/layout';
import type { LoungeWorld, Person } from './sim/world';
import { ATLAS_CELLS, ATLAS_COLUMNS, AvatarAtlas } from './avatar-atlas';
import type { OverlayRegistry } from './overlay';
import type { LoungeMedia } from './lounge-media';
import { ZOOM_MAX, ZOOM_MIN } from './zoom';

/** The camera looks down at the floor at this angle from the horizontal. */
export const CAMERA_TILT = (55 * Math.PI) / 180;
/** Width of a person's billboard in world units (the circle itself is about 0.95). */
const PERSON_SIZE = 1.6;
const ART = '/lounge-preview';
// The salon art is shown exactly as painted: no colour conversion anywhere on this page.
ColorManagement.enabled = false;
const tilt = new Vector3(0, Math.sin(CAMERA_TILT), Math.cos(CAMERA_TILT));

export type ScenePick =
  | { kind: 'person'; id: string }
  | { kind: 'table'; id: string }
  | { kind: 'portal' }
  | { kind: 'floor'; point: Point };

export interface SceneStats {
  /** Frames counted in each of the last seconds. */
  fps: number[];
  drawCalls: number;
  textures: number;
  textureBytes: number;
  dpr: number;
  /** Video circles drawn in the last frame. */
  videos?: number;
}

export interface SalonSceneProps {
  world: LoungeWorld;
  overlay: OverlayRegistry;
  reducedMotion: boolean;
  zoom: { current: number };
  selectedId: string | null;
  onPick: (pick: ScenePick) => void;
  onSlow: () => void;
  stats?: { current: SceneStats };
  /** Device pixel ratio ceiling. */
  maxDpr?: number;
  /** Lower the resolution on a slow device (on unless measuring). */
  adaptive?: boolean;
  /** Live faces: whose circle shows video, and the video elements. */
  media?: LoungeMedia | null;
  /**
   * When a video circle's texture is re-uploaded: `new-frame` (default) only when the video has
   * a new frame (requestVideoFrameCallback, via three's VideoTexture); `every-frame` on every
   * render, kept only to measure the difference.
   */
  videoUpload?: 'new-frame' | 'every-frame';
}

const atlasVertex = /* glsl */ `
  attribute float cell;
  uniform vec2 grid;
  varying vec2 vUv;
  void main() {
    float column = mod(cell, grid.x);
    float row = floor(cell / grid.x);
    vUv = (uv + vec2(column, grid.y - 1.0 - row)) / grid;
  #ifdef BILLBOARD
    // Always face the camera: offset the corners in view space around the instance's centre.
    vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float scale = length(instanceMatrix[0].xyz);
    centre.xy += position.xy * scale;
    gl_Position = projectionMatrix * centre;
  #else
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  #endif
  }
`;
const atlasFragment = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  void main() {
    vec4 colour = texture2D(map, vUv);
    if (colour.a < 0.02) discard;
    gl_FragColor = colour;
  }
`;

function atlasMaterial(map: Texture, columns: number, rows: number, billboard: boolean) {
  return new ShaderMaterial({
    uniforms: { map: { value: map }, grid: { value: new Vector2(columns, rows) } },
    vertexShader: atlasVertex,
    fragmentShader: atlasFragment,
    defines: billboard ? { BILLBOARD: '' } : {},
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
}

/**
 * A live face in a person's circle: a camera-facing disc over their avatar, cover-cropped to the
 * middle of the picture (a little above centre, where a face usually is), mirrored for yourself.
 */
const videoVertex = /* glsl */ `
  uniform vec4 crop;
  uniform float mirror;
  uniform float lift;
  varying vec2 vUv;
  varying vec2 vDisc;
  void main() {
    vDisc = uv;
    vec2 picture = vec2(mirror > 0.5 ? 1.0 - uv.x : uv.x, uv.y);
    vUv = picture * crop.xy + crop.zw;
    vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float scale = length(modelMatrix[0].xyz);
    centre.xy += position.xy * scale + vec2(0.0, lift);
    gl_Position = projectionMatrix * centre;
  }
`;
const videoFragment = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying vec2 vDisc;
  void main() {
    float d = length(vDisc - 0.5);
    float alpha = 1.0 - smoothstep(0.47, 0.5, d);
    if (alpha <= 0.0) discard;
    gl_FragColor = vec4(texture2D(map, vUv).rgb, alpha);
  }
`;
/** The avatar inside an atlas cell: 76px of 128 across, its centre 6px below the cell's. */
const FACE_DIAMETER = (76 / 128) * PERSON_SIZE;
const FACE_LIFT = (-6 / 128) * PERSON_SIZE;

/** Square cover crop of a w × h picture, zoomed in a little, biased upwards on a tall picture. */
export function faceCrop(width: number, height: number, zoom = 0.86) {
  if (!(width > 0 && height > 0)) return [1, 1, 0, 0] as const;
  const sx = (width > height ? height / width : 1) * zoom;
  const sy = (height > width ? width / height : 1) * zoom;
  // v = 1 is the top of the picture: keep more of the top on a tall (portrait) picture.
  return [sx, sy, (1 - sx) / 2, (1 - sy) * (height > width ? 0.62 : 0.5)] as const;
}

interface VideoCircle {
  mesh: Mesh;
  material: ShaderMaterial;
  texture: Texture | null;
  element: HTMLMediaElement | null;
  size: string;
}

/** One small mesh per live face (at most `VIDEO_LIMIT` + yours), drawn over the avatar circles. */
class VideoCircles {
  private readonly circles = new Map<string, VideoCircle>();
  private readonly geometry = new PlaneGeometry(1, 1);
  readonly group = new Object3D();

  update(people: Map<string, Person>, media: LoungeMedia | null | undefined, selfId: string, everyFrame: boolean) {
    const wanted = new Set<string>();
    if (media) {
      for (const id of media.videoIds()) {
        const person = people.get(id);
        const element = media.videoFor(id);
        if (!person || !element) continue;
        wanted.add(id);
        let circle = this.circles.get(id);
        if (!circle) {
          const material = new ShaderMaterial({
            uniforms: {
              map: { value: null },
              crop: { value: [1, 1, 0, 0] },
              mirror: { value: id === selfId ? 1 : 0 },
              lift: { value: FACE_LIFT },
            },
            vertexShader: videoVertex,
            fragmentShader: videoFragment,
            transparent: true,
            depthTest: false,
            depthWrite: false,
          });
          const mesh = new Mesh(this.geometry, material);
          mesh.renderOrder = 11;
          mesh.frustumCulled = false;
          mesh.scale.setScalar(FACE_DIAMETER);
          circle = { mesh, material, texture: null, element: null, size: '' };
          this.circles.set(id, circle);
          this.group.add(mesh);
        }
        if (circle.element !== element) {
          circle.texture?.dispose();
          const texture = everyFrame ? new Texture(element as HTMLVideoElement) : new VideoTexture(element as HTMLVideoElement);
          texture.generateMipmaps = false;
          texture.minFilter = texture.magFilter = LinearFilter;
          circle.texture = texture;
          circle.element = element;
          circle.material.uniforms.map.value = texture;
          circle.size = '';
        }
        if (everyFrame && circle.texture) circle.texture.needsUpdate = true;
        const video = element as HTMLVideoElement;
        const size = `${video.videoWidth}x${video.videoHeight}`;
        if (size !== circle.size) {
          circle.size = size;
          circle.material.uniforms.crop.value = [...faceCrop(video.videoWidth, video.videoHeight)];
        }
        circle.mesh.position.set(person.x, PERSON_SIZE * 0.42, person.z);
      }
    }
    for (const [id, circle] of this.circles) {
      if (wanted.has(id)) continue;
      this.release(circle);
      this.circles.delete(id);
    }
  }

  /** How many faces are drawn this frame (for measuring). */
  get count() {
    return this.circles.size;
  }

  private release(circle: VideoCircle) {
    this.group.remove(circle.mesh);
    circle.texture?.dispose();
    circle.material.dispose();
  }

  dispose() {
    for (const circle of this.circles.values()) this.release(circle);
    this.circles.clear();
    this.geometry.dispose();
  }
}

function flat(map: Texture, transparent = true) {
  return new MeshBasicMaterial({ map, transparent, depthTest: false, depthWrite: false });
}

const helper = new Object3D();
const shadowScale = new Vector3(0.95, 0.75, 1);
const shadowMatrix = new Matrix4();
/** A flat sprite lying on the floor: plane rotated to face up, then turned around y. */
function placeFlat(mesh: InstancedMesh, index: number, x: number, z: number, width: number, depth: number, turn: number, lift = 0) {
  helper.position.set(x, lift, z);
  // Lie flat (x), then turn about the vertical (y): YXZ applies y last.
  helper.rotation.set(-Math.PI / 2, turn, 0, 'YXZ');
  helper.scale.set(width, depth, 1);
  helper.updateMatrix();
  mesh.setMatrixAt(index, helper.matrix);
}

function tuneTextures<T extends Record<string, Texture>>(gl: WebGLRenderer, textures: T) {
  const anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
  for (const texture of Object.values(textures)) texture.anisotropy = anisotropy;
  return textures;
}

function useSalonTextures() {
  const [floor, rug, runner, straight, corner, props] = useLoader(TextureLoader, [
    `${ART}/floor-teak.webp`,
    `${ART}/rug.webp`,
    `${ART}/runner.webp`,
    `${ART}/diwan-straight.webp`,
    `${ART}/diwan-corner.webp`,
    `${ART}/props-atlas.webp`,
  ]);
  const gl = useThree((state) => state.gl);
  return useMemo(() => tuneTextures(gl, { floor, rug, runner, straight, corner, props }), [gl, floor, rug, runner, straight, corner, props]);
}

/** The room: floor, runner, rugs, diwans and props. Static, so built once. */
function Salon({ world }: { world: LoungeWorld }) {
  const textures = useSalonTextures();
  const { zone } = world;
  const width = zone.bounds.maxX - zone.bounds.minX;
  const depth = zone.bounds.maxZ - zone.bounds.minZ;
  const plane = useMemo(() => new PlaneGeometry(1, 1), []);
  const objects = useMemo(() => {
    const floor = textures.floor.clone();
    floor.wrapS = floor.wrapT = RepeatWrapping;
    floor.repeat.set(width / 3, depth / 3);
    floor.needsUpdate = true;
    const runner = textures.runner.clone();
    runner.wrapS = runner.wrapT = RepeatWrapping;
    runner.repeat.set(width / (zone.runner.maxZ - zone.runner.minZ), 1);
    runner.needsUpdate = true;

    const rugs = new InstancedMesh(plane, flat(textures.rug, false), zone.tables.length);
    zone.tables.forEach((table, index) => placeFlat(rugs, index, table.x, table.z, zone.rugSize, zone.rugSize, 0));
    rugs.renderOrder = 3;

    const straightList = zone.diwans.filter((diwan) => diwan.kind === 'straight');
    const cornerList = zone.diwans.filter((diwan) => diwan.kind === 'corner');
    const straight = new InstancedMesh(plane, flat(textures.straight), straightList.length);
    straightList.forEach((diwan, index) => placeFlat(straight, index, diwan.x, diwan.z, diwan.width, diwan.depth, diwan.turn));
    const corner = new InstancedMesh(plane, flat(textures.corner), cornerList.length);
    cornerList.forEach((diwan, index) => placeFlat(corner, index, diwan.x, diwan.z, diwan.width, diwan.depth, diwan.turn));
    straight.renderOrder = corner.renderOrder = 4;

    const cells = new Float32Array(zone.props.length);
    const propGeometry = plane.clone();
    propGeometry.setAttribute('cell', new InstancedBufferAttribute(cells, 1));
    const props = new InstancedMesh(propGeometry, atlasMaterial(textures.props, 4, 2, false), zone.props.length);
    // Tables first, then what sits on them.
    const ordered = [...zone.props].sort((a, b) => Number(a.kind === 'tray' || a.kind === 'dates') - Number(b.kind === 'tray' || b.kind === 'dates'));
    ordered.forEach((prop, index) => {
      placeFlat(props, index, prop.x, prop.z, prop.size, prop.size, prop.turn);
      cells[index] = propCell[prop.kind];
    });
    props.renderOrder = 5;
    for (const mesh of [rugs, straight, corner, props]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.needsUpdate = true;
    }
    return { floor, runner, rugs, straight, corner, props };
  }, [textures, plane, zone, width, depth]);

  useEffect(
    () => () => {
      for (const mesh of [objects.rugs, objects.straight, objects.corner, objects.props]) {
        (mesh.material as MeshBasicMaterial).dispose();
        mesh.dispose();
      }
      objects.props.geometry.dispose();
      plane.dispose();
    },
    [objects, plane],
  );

  const centreX = (zone.bounds.minX + zone.bounds.maxX) / 2;
  const centreZ = (zone.bounds.minZ + zone.bounds.maxZ) / 2;
  return (
    <group>
      {/* The wall's dark teak edge, then the floorboards. */}
      <mesh rotation-x={-Math.PI / 2} position={[centreX, -0.02, centreZ]} renderOrder={0}>
        <planeGeometry args={[width + 1.2, depth + 1.2]} />
        <meshBasicMaterial color="#3a2417" depthTest={false} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[centreX, -0.01, centreZ]} renderOrder={1}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial map={objects.floor} depthTest={false} depthWrite={false} />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[centreX, 0, (zone.runner.minZ + zone.runner.maxZ) / 2]}
        renderOrder={2}
      >
        <planeGeometry args={[width, zone.runner.maxZ - zone.runner.minZ]} />
        <meshBasicMaterial map={objects.runner} depthTest={false} depthWrite={false} />
      </mesh>
      <Portal world={world} />
      <primitive object={objects.rugs} />
      <primitive object={objects.straight} />
      <primitive object={objects.corner} />
      <primitive object={objects.props} />
    </group>
  );
}

/** The doorway to the other rooms: warm light spilling in through the east wall. */
function Portal({ world }: { world: LoungeWorld }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 128;
    const context = canvas.getContext('2d')!;
    const gradient = context.createLinearGradient(64, 0, 0, 0);
    gradient.addColorStop(0, 'rgba(255, 214, 140, 0.95)');
    gradient.addColorStop(1, 'rgba(255, 214, 140, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 128);
    return new CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  const { portal } = world.zone;
  return (
    <group>
      {/* The gap in the wall, then the light falling into the room. */}
      <mesh rotation-x={-Math.PI / 2} position={[portal.x + 0.3, 0, portal.z]} renderOrder={1}>
        <planeGeometry args={[0.6, portal.width]} />
        <meshBasicMaterial color="#e9b871" depthTest={false} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[portal.x - 1.4, 0, portal.z]} renderOrder={2}>
        <planeGeometry args={[2.8, portal.width]} />
        <meshBasicMaterial map={texture} transparent opacity={0.6} depthTest={false} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
}

function softShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(20, 10, 4, 0.55)');
  gradient.addColorStop(1, 'rgba(20, 10, 4, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/**
 * Everyone in the room: one instanced draw for the circles (billboards from the avatar atlas),
 * one for their floor shadows and a ring under you. Instances are re-sorted back to front every
 * frame. Imperative on purpose: it runs inside the render loop, outside React's render.
 */
class PeopleLayer {
  readonly mesh: InstancedMesh;
  readonly shadows: InstancedMesh;
  readonly ring: Mesh;
  private readonly cellAttribute: InstancedBufferAttribute;
  private readonly atlas = new AvatarAtlas();
  private readonly atlasTexture: CanvasTexture;
  private readonly cells = new Map<string, number>();
  private ready = false;
  private disposed = false;
  private readonly target: Vector3;
  private readonly goal = new Vector3();
  private readonly counter = {
    second: 0,
    frames: 0,
    samples: [] as number[],
    slowFired: false,
    started: 0,
    changedAt: 0,
    sinceChange: 0,
  };
  private readonly tagState = new Map<string, { transform: string; shown: boolean }>();
  readonly videos = new VideoCircles();
  private readonly byId = new Map<string, Person>();
  /** The people drawn this frame, back to front; read by picking. */
  order: Person[] = [];
  props: SalonSceneProps;

  constructor(props: SalonSceneProps) {
    this.props = props;
    this.target = new Vector3(props.world.self.x, 0, props.world.self.z);
    this.atlasTexture = new CanvasTexture(this.atlas.canvas);
    this.atlasTexture.anisotropy = 4;
    const geometry = new PlaneGeometry(1, 1);
    this.cellAttribute = new InstancedBufferAttribute(new Float32Array(ATLAS_CELLS), 1);
    geometry.setAttribute('cell', this.cellAttribute);
    this.mesh = new InstancedMesh(geometry, atlasMaterial(this.atlasTexture, ATLAS_COLUMNS, ATLAS_COLUMNS, true), ATLAS_CELLS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.count = 0;
    this.shadows = new InstancedMesh(new PlaneGeometry(1, 1), flat(softShadow()), ATLAS_CELLS);
    this.shadows.frustumCulled = false;
    this.shadows.renderOrder = 6;
    this.shadows.count = 0;
    this.ring = new Mesh(
      new PlaneGeometry(1, 1),
      new MeshBasicMaterial({ map: ringTexture(), transparent: true, depthTest: false, depthWrite: false }),
    );
    this.ring.renderOrder = 7;
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.scale.set(1.25, 1.25, 1);
  }

  update(props: SalonSceneProps) {
    this.props = props;
  }

  async load(onReady: () => void) {
    await this.atlas.load(`${ART}/portraits.webp`);
    if (this.disposed) return;
    this.cells.clear();
    this.props.world.people(performance.now()).forEach((person, index) => {
      this.cells.set(person.id, index);
      this.atlas.draw(index, person);
    });
    this.atlasTexture.needsUpdate = true;
    this.ready = true;
    onReady();
  }

  frame(state: RootState, delta: number) {
    const { world, overlay, reducedMotion, zoom, selectedId, onSlow, stats } = this.props;
    const camera = state.camera as OrthographicCamera;
    const now = performance.now();
    world.tick(now, delta);
    this.watchFrameRate(now, state, onSlow, stats);

    const people = world.people(now).filter((person) => !world.blocked.has(person.id));
    people.sort((a, b) => a.z - b.z);
    this.order = people;
    let cellsChanged = false;
    let count = 0;
    const cellArray = this.cellAttribute.array as Float32Array;
    for (const person of people) {
      let cell = this.cells.get(person.id);
      if (cell === undefined) {
        cell = firstFreeCell(this.cells);
        if (cell < 0) continue;
        this.cells.set(person.id, cell);
        if (this.ready) {
          this.atlas.draw(cell, person);
          this.atlasTexture.needsUpdate = true;
        }
      }
      helper.position.set(person.x, PERSON_SIZE * 0.42, person.z);
      helper.rotation.set(0, 0, 0);
      helper.scale.setScalar(PERSON_SIZE);
      helper.updateMatrix();
      this.mesh.setMatrixAt(count, helper.matrix);
      if (cellArray[count] !== cell) {
        cellArray[count] = cell;
        cellsChanged = true;
      }
      shadowMatrix.makeRotationX(-Math.PI / 2);
      shadowMatrix.scale(shadowScale);
      shadowMatrix.setPosition(person.x, 0, person.z + 0.08);
      this.shadows.setMatrixAt(count, shadowMatrix);
      count += 1;
    }
    this.mesh.count = this.ready ? count : 0;
    this.shadows.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
    if (cellsChanged) this.cellAttribute.needsUpdate = true;
    this.ring.position.set(world.self.x, 0, world.self.z);
    this.byId.clear();
    for (const person of people) this.byId.set(person.id, person);
    this.videos.update(this.byId, this.props.media, world.self.id, this.props.videoUpload === 'every-frame');
    if (stats) stats.current.videos = this.videos.count;

    // Camera: follow the viewer with damping (none with reduced motion).
    this.target.set(
      keepInRoom(world.self.x, world.zone.bounds.minX, world.zone.bounds.maxX, state.size.width / (2 * camera.zoom)),
      0,
      keepInRoom(
        world.self.z,
        world.zone.bounds.minZ,
        world.zone.bounds.maxZ,
        state.size.height / (2 * camera.zoom * Math.sin(CAMERA_TILT)),
      ),
    );
    this.goal.copy(this.target).addScaledVector(tilt, 60);
    if (reducedMotion) camera.position.copy(this.goal);
    else camera.position.lerp(this.goal, 1 - Math.exp(-delta * 6));
    if (Math.abs(camera.zoom - zoom.current) > 0.01) {
      camera.zoom = reducedMotion
        ? zoom.current
        : camera.zoom + (zoom.current - camera.zoom) * (1 - Math.exp(-delta * 10));
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();

    updateOverlay(world, overlay, people, camera, state.size, selectedId, this.tagState, now);
  }

  /**
   * Frame-rate watch. A slow map first draws fewer pixels (see `chooseDpr`); only when it stays
   * under 20 fps for 5 seconds at the lowest resolution does it fall back to the list.
   */
  private watchFrameRate(now: number, state: RootState, onSlow: () => void, stats?: { current: SceneStats }) {
    const counter = this.counter;
    if (!counter.started) counter.started = now;
    counter.frames += 1;
    const second = Math.floor(now / 1000);
    if (second === counter.second) return;
    if (counter.second) counter.samples.push(counter.frames);
    if (counter.samples.length > 120) {
      counter.samples.shift();
      counter.sinceChange = Math.max(0, counter.sinceChange - 1);
    }
    counter.second = second;
    counter.frames = 0;
    const ceiling = this.props.maxDpr ?? 2;
    const current = Math.min(state.viewport.dpr, ceiling);
    // Wait for the first textures and a settled second before judging.
    const settled = now - counter.started > 3000 && now - counter.changedAt > 2000;
    if (settled && this.props.adaptive !== false) {
      const next = chooseDpr(counter.samples.slice(counter.sinceChange), current, ceiling);
      if (next !== current) {
        state.setDpr(next);
        counter.changedAt = now;
        counter.sinceChange = counter.samples.length;
      }
    }
    const recent = counter.samples.slice(Math.max(counter.sinceChange, counter.samples.length - 5));
    const lowest = current <= Math.min(...dprLevels(ceiling)) || this.props.adaptive === false;
    if (!counter.slowFired && settled && lowest && recent.length === 5 && recent.every((fps) => fps < 20)) {
      counter.slowFired = true;
      onSlow();
    }
    if (stats) {
      stats.current.fps = counter.samples;
      stats.current.drawCalls = state.gl.info.render.calls;
      stats.current.textures = state.gl.info.memory.textures;
      stats.current.dpr = state.viewport.dpr;
    }
  }

  /** Start the camera on the viewer, already framed. */
  frameCamera(camera: OrthographicCamera) {
    camera.position.copy(this.target).addScaledVector(tilt, 60);
    camera.lookAt(this.target);
    camera.zoom = this.props.zoom.current;
    camera.updateProjectionMatrix();
  }

  dispose() {
    this.disposed = true;
    for (const item of [this.mesh, this.shadows, this.ring]) {
      item.geometry.dispose();
      const material = item.material as MeshBasicMaterial | ShaderMaterial;
      if ('map' in material) material.map?.dispose();
      material.dispose();
    }
    this.atlasTexture.dispose();
    this.videos.dispose();
  }
}

/** Tap to walk or pick; wheel and pinch to zoom. Returns the cleanup. */
function attachPointerInput(element: HTMLElement, camera: OrthographicCamera, layer: PeopleLayer) {
  const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; at: number }>();
  let pinch: { distance: number; zoom: number } | null = null;
  const raycaster = new Raycaster();
  const floor = new Plane(new Vector3(0, 1, 0), 0);
  const hit = new Vector3();
  const ndc = new Vector2();
  const projected = new Vector3();
  const clampZoom = (value: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));

  function pick(clientX: number, clientY: number) {
    const { world, onPick } = layer.props;
    const rect = element.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    // People first: the nearest circle under the finger, generous on touch.
    let best: { id: string; distance: number } | null = null;
    const reach = Math.max(22, (PERSON_SIZE * camera.zoom) / 3);
    for (const person of layer.order) {
      if (person.kind === 'self') continue;
      projected.set(person.x, PERSON_SIZE * 0.42, person.z).project(camera);
      const px = ((projected.x + 1) / 2) * rect.width;
      const py = ((1 - projected.y) / 2) * rect.height;
      const distance = Math.hypot(px - x, py - y);
      if (distance < reach && (!best || distance < best.distance)) best = { id: person.id, distance };
    }
    if (best) return onPick({ kind: 'person', id: best.id });
    ndc.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(floor, hit)) return;
    const point = { x: hit.x, z: hit.z };
    const table = tableAt(world.zone, point);
    if (table) return onPick({ kind: 'table', id: table.id });
    const { portal } = world.zone;
    if (point.x > portal.x - 2.6 && Math.abs(point.z - portal.z) < portal.width / 2) return onPick({ kind: 'portal' });
    onPick({ kind: 'floor', point });
  }
  function down(event: PointerEvent) {
    element.setPointerCapture?.(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, at: performance.now() });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: layer.props.zoom.current };
    }
  }
  function move(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      layer.props.zoom.current = clampZoom(pinch.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.distance)));
    }
  }
  function up(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (pinch) {
      if (pointers.size === 0) pinch = null;
      return;
    }
    if (!pointer) return;
    const moved = Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY);
    if (moved < 10 && performance.now() - pointer.at < 600) pick(event.clientX, event.clientY);
  }
  function cancel(event: PointerEvent) {
    pointers.delete(event.pointerId);
    if (pointers.size === 0) pinch = null;
  }
  function wheel(event: WheelEvent) {
    event.preventDefault();
    layer.props.zoom.current = clampZoom(layer.props.zoom.current * Math.exp(-event.deltaY * 0.0015));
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

function People(props: SalonSceneProps) {
  const [layer] = useState(() => new PeopleLayer(props));
  const camera = useThree((state) => state.camera) as OrthographicCamera;
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  // The latest callbacks and selection, without rebuilding the layer.
  useEffect(() => layer.update(props));
  useEffect(() => {
    void layer.load(invalidate);
    return () => layer.dispose();
  }, [layer, invalidate]);
  useEffect(() => attachPointerInput(gl.domElement, camera, layer), [gl, camera, layer]);
  useLayoutEffect(() => layer.frameCamera(camera), [layer, camera]);
  useFrame((state, delta) => layer.frame(state, delta));
  return (
    <>
      <primitive object={layer.shadows} />
      <primitive object={layer.ring} />
      <primitive object={layer.mesh} />
      <primitive object={layer.videos.group} />
    </>
  );
}

function ringTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.strokeStyle = '#fffcf7';
  context.lineWidth = 9;
  context.beginPath();
  context.arc(64, 64, 52, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = '#4d6550';
  context.lineWidth = 5;
  context.stroke();
  return new CanvasTexture(canvas);
}

/**
 * Follow the viewer, but stop at the walls so the screen is not spent on the dark outside;
 * a room smaller than the screen stays centred.
 */
function keepInRoom(value: number, min: number, max: number, halfView: number) {
  const margin = 1.2;
  const low = min - margin + halfView;
  const high = max + margin - halfView;
  return low > high ? (min + max) / 2 : Math.min(high, Math.max(low, value));
}

function firstFreeCell(cells: Map<string, number>) {
  const used = new Set(cells.values());
  for (let cell = 0; cell < ATLAS_CELLS; cell += 1) if (!used.has(cell)) return cell;
  return -1;
}

const screen = new Vector3();
function toScreen(camera: OrthographicCamera, size: { width: number; height: number }, x: number, y: number, z: number) {
  screen.set(x, y, z).project(camera);
  return { x: ((screen.x + 1) / 2) * size.width, y: ((1 - screen.y) / 2) * size.height, visible: Math.abs(screen.x) < 1.2 && Math.abs(screen.y) < 1.2 };
}

/** Place the HTML name tags, bubbles and table labels over the canvas, decluttered. */
function updateOverlay(
  world: LoungeWorld,
  overlay: OverlayRegistry,
  people: Person[],
  camera: OrthographicCamera,
  size: { width: number; height: number },
  selectedId: string | null,
  state: Map<string, { transform: string; shown: boolean }>,
  now: number,
) {
  const write = (key: string, element: HTMLElement, x: number, y: number, shown: boolean, above = false) => {
    const transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, ${above ? '-100%' : '0'})`;
    const previous = state.get(key);
    if (!previous || previous.shown !== shown) element.dataset.shown = shown ? 'true' : 'false';
    if (shown && previous?.transform !== transform) element.style.transform = transform;
    state.set(key, { transform: shown ? transform : (previous?.transform ?? ''), shown });
  };
  const fixed: TagBox[] = [];
  for (const table of world.zone.tables) {
    const element = overlay.tables.get(table.id);
    if (!element) continue;
    const at = toScreen(camera, size, table.x, 0, table.z + world.zone.rugSize / 2 - 0.45);
    write(`table:${table.id}`, element, at.x, at.y - 14, at.visible);
    if (at.visible) fixed.push({ id: `table:${table.id}`, x: at.x, y: at.y, width: element.offsetWidth || 120, height: 28, priority: -1 });
  }
  const scale = camera.zoom;
  const tags: TagBox[] = [...fixed];
  const bubbles: TagBox[] = [];
  const places = new Map<string, { x: number; y: number; top: number }>();
  for (const person of people) {
    const at = toScreen(camera, size, person.x, 0, person.z);
    if (!at.visible) continue;
    const head = toScreen(camera, size, person.x, PERSON_SIZE * 0.86, person.z);
    const tagY = at.y + 0.12 * scale + 2;
    places.set(person.id, { x: at.x, y: tagY, top: head.y });
    const distance = Math.hypot(person.x - world.self.x, person.z - world.self.z);
    const bubble = world.bubbles.get(person.id);
    const speaking = Boolean(bubble && !world.muted.has(person.id));
    // A tag already showing keeps a head start, so tags do not flicker as people pass each other.
    const steady = state.get(`tag:${person.id}`)?.shown ? -4 : 0;
    // Your own tag always shows; then whoever you picked, then whoever is talking, then the nearest.
    const priority = person.kind === 'self' ? -10 : person.id === selectedId ? 1 : speaking ? 2 : 10 + distance + steady;
    const element = overlay.tags.get(person.id);
    if (element && (element.dataset.selected === 'true') !== (person.id === selectedId)) {
      element.dataset.selected = person.id === selectedId ? 'true' : 'false';
    }
    tags.push({ id: person.id, x: at.x, y: tagY + 11, width: element?.offsetWidth || 72, height: 24, priority });
    if (speaking) {
      const width = overlay.bubbles.get(person.id)?.offsetWidth || 180;
      bubbles.push({ id: person.id, x: at.x, y: head.y - 26, width, height: 44, priority });
    }
  }
  const maxTags = Math.min(18, Math.max(8, Math.floor((size.width * size.height) / 55000)));
  // Bubbles first (at most six); name tags then keep clear of them.
  const shownBubbles = declutter(bubbles, 6);
  for (const bubble of bubbles) {
    if (shownBubbles.has(bubble.id)) tags.push({ ...bubble, id: `bubble:${bubble.id}`, priority: -5 });
  }
  const shownTags = declutter(tags, maxTags + fixed.length + shownBubbles.size);
  for (const [id, element] of overlay.tags) {
    const place = places.get(id);
    write(`tag:${id}`, element, place?.x ?? 0, place?.y ?? 0, Boolean(place && shownTags.has(id)));
  }
  for (const [id, element] of overlay.bubbles) {
    const place = places.get(id);
    const bubble = world.bubbles.get(id);
    const shown = Boolean(place && bubble && bubble.until > now && shownBubbles.has(id));
    if (shown && element.textContent !== bubble!.text) element.textContent = bubble!.text;
    write(`bubble:${id}`, element, place?.x ?? 0, (place?.top ?? 0) - 4, shown, true);
  }
}

function SalonScene(props: SalonSceneProps) {
  const background = useMemo(() => new Color('#241913'), []);
  // Fixed for the canvas's life: a new array would reset any resolution the watch lowered.
  const [dpr] = useState<[number, number]>(() => [1, props.maxDpr ?? 2]);
  // Same for the camera and context options: read once, so a re-render never resets the view.
  const [camera] = useState(() => ({ zoom: props.zoom.current, position: [0, 50, 50] as [number, number, number], near: 0.1, far: 200 }));
  // Multisampling costs fill rate; at 2x and above the edges are fine without it.
  const [gl] = useState(() => ({ antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' as const, alpha: false }));
  return (
    <Canvas
      orthographic
      flat
      dpr={dpr}
      gl={gl}
      camera={camera}
      onCreated={({ gl, scene }) => {
        gl.outputColorSpace = LinearSRGBColorSpace;
        scene.background = background;
      }}
    >
      <Suspense fallback={null}>
        <Salon world={props.world} />
      </Suspense>
      <People {...props} />
    </Canvas>
  );
}

/** Re-rendered only when the selection changes, never by the page's twice-a-second refresh. */
export default memo(SalonScene);
