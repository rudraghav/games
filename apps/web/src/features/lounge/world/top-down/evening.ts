import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  CustomBlending,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OneFactor,
  PlaneGeometry,
  SrcColorFactor,
  Vector4,
  ZeroFactor,
} from 'three';
import type { Point } from '../model/layout';
import type { Evening, Line } from '../model/top-down';
import { paintedColour } from '../salon-colour';

/** The part of the world its light is worked out for. Past its edge it is simply dark. */
const REGION = { minX: -44, minZ: -34, width: 88, depth: 68 };
const DOTS = 5;
/** How many times wider than its picture the night is laid. */
const SPREAD = 5;
const helper = new Object3D();
const flat = -Math.PI / 2;

export function halo(rgb = '255,180,88') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const fill = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, `rgba(${rgb},0.85)`);
  fill.addColorStop(0.4, `rgba(${rgb},0.32)`);
  fill.addColorStop(1, `rgba(${rgb},0)`);
  context.fillStyle = fill;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

/**
 * Night, as one small picture of the light: dark blue everywhere, and paler near each lamp. It is
 * laid over the ground and the objects but under the people, so faces stay as bright as by day.
 */
function lightPicture({ shade, lamps }: Evening) {
  const canvas = document.createElement('canvas');
  canvas.width = REGION.width * DOTS;
  canvas.height = REGION.depth * DOTS;
  const context = canvas.getContext('2d')!;
  context.fillStyle = shade;
  context.fillRect(0, 0, canvas.width, canvas.height);
  // Lamps add to each other as light does, and never past full daylight.
  context.globalCompositeOperation = 'screen';
  for (const { x, z, r, colour = '#ffffff', strength = 1 } of lamps) {
    const [cx, cy, radius] = [(x - REGION.minX) * DOTS, (z - REGION.minZ) * DOTS, r * DOTS];
    const fill = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
    const at = (k: number) => `${colour}${Math.round(k * strength * 255).toString(16).padStart(2, '0')}`;
    fill.addColorStop(0, at(0.95));
    fill.addColorStop(0.45, at(0.68));
    fill.addColorStop(0.78, at(0.2));
    fill.addColorStop(1, at(0));
    context.fillStyle = fill;
    context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  return new CanvasTexture(canvas);
}

/** Even points along a wire, one about every `gap` units. */
export function bulbsOn(line: Line, gap = 0.95): Point[] {
  const points: Point[] = [];
  let left = gap / 2;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    const length = Math.hypot(bx - ax, bz - az);
    for (; left < length; left += gap)
      points.push({ x: ax + ((bx - ax) * left) / length, z: az + ((bz - az) * left) / length });
    left -= length;
  }
  return points;
}

/** A wire hangs in a gentle curve between its ends. */
function hang(line: Line): Line {
  if (line.length !== 3) return line;
  const [a, b, c] = line;
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const at = (k: 0 | 1) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k];
    return [at(0), at(1)] as const;
  });
}

const BULBS = ['#ffd27a', '#ff8f6b', '#7fe0d4', '#ffe9b8', '#c9a4ff'].map(paintedColour);

export function buildEvening(evening: Evening, tree: Point | null, keep: <T extends { dispose(): void }>(item: T) => T) {
  const room = new Group();
  const picture = keep(lightPicture(evening));
  // Past the picture's own edge, which is plain shade, the edge simply goes on.
  const sheet = keep(new PlaneGeometry(SPREAD, SPREAD));
  const uv = sheet.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * SPREAD, 0.5 + (uv.getY(i) - 0.5) * SPREAD);
  const night = new Mesh(
    sheet,
    keep(
      new MeshBasicMaterial({
        map: picture,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        // What is there already, times the light that falls on it.
        blending: CustomBlending,
        blendSrc: ZeroFactor,
        blendDst: SrcColorFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      }),
    ),
  );
  night.rotation.x = flat;
  night.scale.set(REGION.width, REGION.depth, 1);
  night.position.set(REGION.minX + REGION.width / 2, 0.03, REGION.minZ + REGION.depth / 2);
  night.renderOrder = 1.5;
  night.frustumCulled = false;
  room.add(night);

  const wires = evening.strings.map(hang);
  const strung = wires.flatMap((wire) => bulbsOn(wire));
  // A spiral of lights on the tree in the middle, from its rim to its star.
  const onTree = tree
    ? Array.from({ length: 26 }, (_, i) => {
        const turn = i * 2.4;
        const r = 0.5 + 1.45 * Math.sqrt((i + 1) / 26);
        return { x: tree.x + Math.cos(turn) * r, z: tree.z + Math.sin(turn) * r };
      })
    : [];
  const wire = keep(new MeshBasicMaterial({ color: paintedColour('#2a2430'), transparent: true, opacity: 0.55, depthWrite: false, side: DoubleSide }));
  const pieces = wires.flatMap((line) => line.slice(1).map((b, i) => [line[i], b] as const));
  const strands = keep(new InstancedMesh(keep(new PlaneGeometry(1, 1)), wire, Math.max(1, pieces.length)));
  pieces.forEach(([[ax, az], [bx, bz]], i) => {
    helper.position.set((ax + bx) / 2, 2, (az + bz) / 2);
    helper.rotation.set(flat, 0, -Math.atan2(bz - az, bx - ax), 'YXZ');
    helper.scale.set(Math.hypot(bx - ax, bz - az) + 0.02, 0.045, 1);
    helper.updateMatrix();
    strands.setMatrixAt(i, helper.matrix);
  });
  strands.count = pieces.length;
  strands.renderOrder = 8.4;
  strands.frustumCulled = false;
  room.add(strands);

  const glow = keep(new MeshBasicMaterial({ map: keep(halo('255,255,255')), transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending }));
  const lights = (points: readonly Point[], order: number, height: number, size: number) => {
    const mesh = keep(new InstancedMesh(keep(new PlaneGeometry(1, 1)), glow, Math.max(1, points.length)));
    mesh.count = points.length;
    points.forEach(({ x, z }, i) => {
      helper.position.set(x, height, z);
      helper.rotation.set(flat, 0, 0);
      helper.scale.setScalar(size);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
      mesh.setColorAt(i, BULBS[i % BULBS.length]);
    });
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    room.add(mesh);
    return mesh;
  };
  const bulbs = lights(strung, 8.5, 2.1, 0.78);
  const cores = lights(strung, 8.6, 2.1, 0.3);
  const treeLights = lights(onTree, 1.6, 0.04, 1.1);
  const colour = new Color();
  return {
    room,
    /** For whatever hangs above the night's own layer, such as the crowns of trees. */
    picture,
    region: new Vector4(REGION.minX, REGION.minZ, REGION.width, REGION.depth),
    update(seconds: number, reduced: boolean, active: boolean) {
      const t = reduced ? 0 : seconds;
      for (let i = 0; i < bulbs.count; i++) {
        const k = 0.62 + (reduced ? 0 : 0.2 * Math.sin(t * 1.3 + i * 1.9));
        bulbs.setColorAt(i, colour.copy(BULBS[i % BULBS.length]).multiplyScalar(k));
        cores.setColorAt(i, colour.copy(BULBS[i % BULBS.length]).lerp(WHITE, 0.6));
      }
      // Lit by someone, the tree runs through its colours. Otherwise it only glimmers.
      const step = active && !reduced ? Math.floor(t * 5) : 0;
      for (let i = 0; i < treeLights.count; i++) {
        const k = active ? 1.15 : 0.34 + (reduced ? 0 : 0.14 * Math.sin(t * 1.7 + i * 2.3));
        treeLights.setColorAt(i, colour.copy(BULBS[(i + step) % BULBS.length]).multiplyScalar(k));
      }
      for (const mesh of [bulbs, cores, treeLights]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
const WHITE = new Color(1, 1, 1);
