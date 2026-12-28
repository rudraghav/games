/**
 * The salon's walls, drawn from `model/walls.ts`: teak boxes for their thickness, Codex's
 * painted faces on the inside (the north wall's dusk windows, woven hangings, the carved
 * doorway), and the lit passage beyond the doorway. The wall nearest the camera drops to a low
 * rim so it never hides the room. The doorway's curtains sway when someone arrives (a slow
 * cross-fade between its two painted poses; still under reduced motion).
 */
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
} from 'three';
import type { Zone } from './model/layout';
import { DOOR_WIDTH, doorHeight, wallHeight, wallPanels, type WallSide } from './model/walls';
import { curtainSway } from './model/room-life';
import { paintedColour } from './salon-colour';

export interface WallTextures {
  north: Texture;
  side: Texture;
  door: Texture;
  teak: Texture;
}

/** A painted cell, as a texture window: its crop inside the file, which keeps a 4 px gutter. */
export function crop(texture: Texture, file: { width: number; height: number }, cell: { x: number; y: number; w: number; h: number }) {
  texture.offset.set(cell.x / file.width, 1 - (cell.y + cell.h) / file.height);
  texture.repeat.set(cell.w / file.width, cell.h / file.height);
  return texture;
}

const RIM = 0.3;
const THICK = 0.4;
const FACE = 0.012;

const doorVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const doorFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 still;
  uniform vec4 sway;
  uniform float amount;
  uniform vec3 light;
  varying vec2 vUv;
  void main() {
    vec4 a = texture2D(map, still.xy + vUv * still.zw);
    vec4 b = texture2D(map, sway.xy + vUv * sway.zw);
    vec4 colour = mix(a, b, amount);
    if (colour.a < 0.05) discard;
    gl_FragColor = vec4(colour.rgb * light, colour.a);
  }
`;

/** A warm light standing in the passage beyond the doorway, brightest at the floor. */
function passageLight() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const fill = context.createLinearGradient(0, 0, 0, 128);
  for (const [at, colour] of [[0, 'rgba(255,214,140,0)'], [0.45, 'rgba(255,205,130,0.55)'], [1, 'rgba(255,226,170,0.95)']] as const) fill.addColorStop(at, colour);
  context.fillStyle = fill;
  context.fillRect(0, 0, 4, 128);
  return new CanvasTexture(canvas);
}

export class SalonWalls {
  readonly group = new Group();
  readonly height: number;
  private readonly boxes: Record<WallSide, Mesh[]> = { north: [], west: [], south: [], east: [] };
  private readonly painted: { mesh: InstancedMesh; sides: WallSide[]; matrices: Object3D[] }[] = [];
  private readonly door: Mesh;
  private readonly doorMaterial: ShaderMaterial;
  private readonly disposables: { dispose(): void }[] = [];
  private swayFrom = -Infinity;

  constructor(zone: Zone, textures: WallTextures) {
    const keep = <T extends { dispose(): void }>(item: T) => {
      this.disposables.push(item);
      return item;
    };
    this.height = wallHeight(zone);
    const { bounds, portal } = zone;
    const width = bounds.maxX - bounds.minX;
    const depth = bounds.maxZ - bounds.minZ;
    const centreX = (bounds.minX + bounds.maxX) / 2;
    const centreZ = (bounds.minZ + bounds.maxZ) / 2;
    const box = keep(new BoxGeometry(1, 1, 1));
    const plane = keep(new PlaneGeometry(1, 1));
    const teak = keep(new MeshLambertMaterial({ color: paintedColour('#6e4a31'), map: textures.teak }));
    const addBox = (side: WallSide, x: number, z: number, sx: number, sz: number) => {
      const mesh = new Mesh(box, teak);
      mesh.position.set(x, this.height / 2, z);
      mesh.scale.set(sx, this.height, sz);
      this.boxes[side].push(mesh);
      this.group.add(mesh);
    };
    addBox('north', centreX, bounds.minZ - THICK / 2, width + THICK * 2, THICK);
    addBox('west', bounds.minX - THICK / 2, centreZ, THICK, depth + THICK * 2);
    addBox('south', centreX, bounds.maxZ + THICK / 2, width + THICK * 2, THICK);
    const doorFrom = portal.z - DOOR_WIDTH / 2;
    const doorTo = portal.z + DOOR_WIDTH / 2;
    const eastX = bounds.maxX + THICK / 2;
    addBox('east', eastX, (bounds.minZ - THICK + doorFrom) / 2, THICK, doorFrom - bounds.minZ + THICK);
    addBox('east', eastX, (doorTo + bounds.maxZ + THICK) / 2, THICK, bounds.maxZ + THICK - doorTo);

    // The painted faces: one draw for the north wall's windows, one for every woven hanging.
    crop(textures.north, { width: 1024, height: 256 }, { x: 4, y: 4, w: 1016, h: 248 });
    crop(textures.side, { width: 512, height: 256 }, { x: 4, y: 4, w: 504, h: 248 });
    const panels = wallPanels(zone);
    for (const art of ['north', 'side'] as const) {
      const list = panels.filter((panel) => panel.art === art);
      const material = keep(new MeshLambertMaterial({ map: art === 'north' ? textures.north : textures.side, transparent: true, alphaTest: 0.5 }));
      const mesh = new InstancedMesh(plane, material, list.length);
      const matrices = list.map((panel, index) => {
        const inward = new Vector3(Math.sin(panel.turn), 0, Math.cos(panel.turn)).multiplyScalar(FACE);
        const helper = new Object3D();
        helper.position.set(panel.x + inward.x, panel.height / 2, panel.z + inward.z);
        helper.rotation.set(0, panel.turn, 0);
        helper.scale.set(panel.width, panel.height, 1);
        helper.updateMatrix();
        mesh.setMatrixAt(index, helper.matrix);
        return helper;
      });
      mesh.frustumCulled = false;
      this.painted.push({ mesh, sides: list.map((panel) => panel.side), matrices });
      this.group.add(mesh);
    }

    // The doorway: carved posts and curtains, with the passage's light showing through.
    const tall = doorHeight();
    const file = new Vector2(512, 512);
    const cell = (x: number) => new Vector4(x / file.x, 1 - 508 / file.y, 248 / file.x, 504 / file.y);
    this.doorMaterial = keep(
      new ShaderMaterial({
        uniforms: { map: { value: textures.door }, still: { value: cell(4) }, sway: { value: cell(260) }, amount: { value: 0 }, light: { value: new Vector3(0.9, 0.88, 0.85) } },
        vertexShader: doorVertex,
        fragmentShader: doorFragment,
        transparent: true,
        side: DoubleSide,
      }),
    );
    this.door = new Mesh(plane, this.doorMaterial);
    this.door.position.set(bounds.maxX - FACE, tall / 2, portal.z);
    this.door.rotation.set(0, -Math.PI / 2, 0);
    this.door.scale.set(DOOR_WIDTH, tall, 1);
    this.door.renderOrder = 2;
    this.group.add(this.door);
    // Beyond it: a lit floor and the light standing in the passage, tucked right behind the
    // opening so that from the side (a wide screen) it shows only through the doorway.
    const floor = new Mesh(plane, keep(new MeshBasicMaterial({ color: paintedColour('#d9a35f') })));
    floor.rotation.x = -Math.PI / 2;
    floor.scale.set(THICK + 0.5, DOOR_WIDTH, 1);
    floor.position.set(bounds.maxX + (THICK + 0.5) / 2, -0.001, portal.z);
    const glow = new Mesh(plane, keep(new MeshBasicMaterial({ map: keep(passageLight()), transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.85 })));
    glow.position.set(bounds.maxX + THICK + 0.05, tall * 0.4, portal.z);
    glow.rotation.set(0, -Math.PI / 2, 0);
    glow.scale.set(DOOR_WIDTH * 0.62, tall * 0.8, 1);
    glow.renderOrder = 1;
    this.group.add(floor, glow);
  }

  /** The wall nearest the camera is a low rim (its paintings hidden), so it never hides the room. */
  setNearSide(near: WallSide) {
    for (const [side, meshes] of Object.entries(this.boxes))
      for (const mesh of meshes) {
        const height = side === near ? RIM : this.height;
        mesh.scale.y = height;
        mesh.position.y = height / 2;
      }
    const hidden = new Object3D();
    hidden.scale.set(0, 0, 0);
    hidden.updateMatrix();
    for (const entry of this.painted) {
      entry.sides.forEach((side, index) => entry.mesh.setMatrixAt(index, side === near ? hidden.matrix : entry.matrices[index].matrix));
      entry.mesh.instanceMatrix.needsUpdate = true;
    }
    this.door.visible = near !== 'east';
  }

  /** Someone came in: the doorway's curtains stir. */
  sway(now: number) {
    this.swayFrom = now;
  }

  update(now: number, reducedMotion: boolean) {
    this.doorMaterial.uniforms.amount.value = curtainSway(now - this.swayFrom, reducedMotion);
  }

  /** The light on the painted doorway, which is not lit by the scene like the walls are. */
  setLight(level: number) {
    (this.doorMaterial.uniforms.light.value as Vector3).set(level, level * 0.98, level * 0.94);
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
  }
}
