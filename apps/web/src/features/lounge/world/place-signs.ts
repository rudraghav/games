import {
  CanvasTexture,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
} from 'three';

/**
 * The names of places, floating just above them. They keep one size on screen at every zoom, so
 * the overview can be read like a map, and each one can be tapped. When two would touch, the
 * first in the list stays.
 */
const ROW = 96;
const SHEET = 640;
/** The pill inside its row, as a part of the row's height. */
const PILL = 76 / ROW;
const TONES = {
  /** On bright ground. */
  day: { fill: '#fffaf0', ink: '#2f2a26', line: null },
  /** In a lamplit room, like the labels on the tables. */
  night: { fill: '#211a2bf2', ink: '#fff0d2', line: '#d9a25c' },
} as const;

const vertex = /* glsl */ `
  attribute vec4 cell;
  attribute float shown;
  varying vec2 vUv;
  varying float vShown;
  void main() {
    vUv = cell.xy + uv * cell.zw;
    vShown = shown;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying float vShown;
  void main() {
    vec4 colour = texture2D(map, vUv, -0.6);
    gl_FragColor = vec4(colour.rgb, colour.a * vShown);
    if (gl_FragColor.a < 0.01) discard;
  }
`;

const helper = new Object3D();
const point = new Vector3();

export interface SignPlace {
  /** The point the name stands above. */
  x: number;
  y: number;
  z: number;
  /** 0 hides it, 1 shows it. */
  shown: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Moves a name up or down, whichever is nearer, until it no longer covers `keep`. */
export function stepAside(name: Box, keep: Box, gap = 7) {
  const reach = (name.h + keep.h) / 2 + gap;
  const off = name.y - keep.y;
  if (Math.abs(name.x - keep.x) >= (name.w + keep.w) / 2 + gap || Math.abs(off) >= reach) return name.y;
  return keep.y + (off > 0 ? reach : -reach);
}

/** How clear of the nearest picture a name is: 1 away from all of them, 0 on top of one. */
export function clearOf(name: Box, pictures: readonly Box[], fade = 12) {
  return pictures.reduce((least, p) => {
    const apart = Math.max(Math.abs(name.x - p.x) - (name.w + p.w) / 2, Math.abs(name.y - p.y) - (name.h + p.h) / 2);
    return Math.min(least, Math.max(0, Math.min(1, apart / fade)));
  }, 1);
}

export class PlaceSigns {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  private readonly widths: number[];
  /** Where each name is on screen, or null while it is hidden. */
  readonly boxes: (Box | null)[];

  constructor(
    readonly names: readonly string[],
    tone: keyof typeof TONES,
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = SHEET;
    canvas.height = ROW * Math.max(1, names.length);
    const c = canvas.getContext('2d');
    const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const { fill, ink, line } = TONES[tone];
    this.widths = names.map((name, i) => {
      if (!c) return SHEET / 2;
      c.font = `600 46px ${family}`;
      const width = Math.min(SHEET - 8, c.measureText(name).width + 60);
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect((SHEET - width) / 2, i * ROW + 10, width, 76, 38);
      c.fill();
      if (line) {
        c.strokeStyle = line;
        c.lineWidth = 3;
        c.stroke();
      }
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(name, SHEET / 2, i * ROW + 50, width - 40);
      return width;
    });
    this.boxes = names.map(() => null);
    const map = new CanvasTexture(canvas);
    map.anisotropy = 4;
    const geometry = new PlaneGeometry(1, 1);
    const rows = Math.max(1, names.length);
    geometry.setAttribute(
      'cell',
      new InstancedBufferAttribute(
        new Float32Array(names.flatMap((_, i) => [0, 1 - (i + 1) / rows, 1, 1 / rows])),
        4,
      ),
    );
    geometry.setAttribute(
      'shown',
      new InstancedBufferAttribute(new Float32Array(names.length), 1),
    );
    this.mesh = new InstancedMesh(
      geometry,
      new ShaderMaterial({
        uniforms: { map: { value: map } },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
      names.length,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  /**
   * `high` is a name's height on screen, in pixels. A name moves aside for `keep`, which is you,
   * and fades where it would lie on one of the `pictures`.
   */
  update(
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    high: number,
    place: (index: number) => SignPlace,
    keep?: Box,
    pictures: readonly Box[] = [],
  ) {
    const shown = this.mesh.geometry.getAttribute('shown') as InstancedBufferAttribute;
    const perUnit = size.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const row = high / PILL;
    this.names.forEach((_, i) => {
      const at = place(i);
      point.set(at.x, at.y, at.z).applyMatrix4(camera.matrixWorldInverse);
      const depth = -point.z;
      const w = (this.widths[i] / ROW) * row;
      let x = size.width / 2 + (point.x / depth) * perUnit;
      let y = size.height / 2 - (point.y / depth) * perUnit - high / 2 - 4;
      const inside = depth > 0 && x > -8 && x < size.width + 8 && y > -high && y < size.height + high;
      // A name near the side of the screen moves in, so it is never cut off.
      if (w + 12 < size.width) x = Math.max(w / 2 + 6, Math.min(size.width - w / 2 - 6, x));
      if (keep) y = stepAside({ x, y, w, h: high }, keep);
      const strength = at.shown * clearOf({ x, y, w, h: high }, pictures);
      const free =
        inside &&
        strength > 0.01 &&
        !this.boxes
          .slice(0, i)
          .some(
            (o) => o && Math.abs(o.x - x) < (o.w + w) / 2 + 5 && Math.abs(o.y - y) < high + 3,
          );
      this.boxes[i] = free ? { x, y, w, h: high } : null;
      shown.array[i] = free ? strength : 0;
      // Back from the screen into the room, at the depth of the place itself.
      helper.position
        .set(((x - size.width / 2) / perUnit) * depth, ((size.height / 2 - y) / perUnit) * depth, -depth)
        .applyMatrix4(camera.matrixWorld);
      helper.quaternion.copy(camera.quaternion);
      helper.scale.set(((SHEET / ROW) * row * depth) / perUnit, (row * depth) / perUnit, 1);
      helper.updateMatrix();
      this.mesh.setMatrixAt(i, helper.matrix);
    });
    shown.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Which name is under this point of the screen, or -1. `room` is how far past its edge counts. */
  hit(x: number, y: number, room = 0) {
    return this.boxes.findIndex(
      (box) => box && Math.abs(box.x - x) < box.w / 2 + room && Math.abs(box.y - y) < box.h / 2 + room,
    );
  }

  dispose() {
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.uniforms.map.value.dispose();
    this.mesh.material.dispose();
  }
}

/** A name's height on screen: a little smaller on the whole map. */
export const signPixels = (ppu: number) => Math.max(23, Math.min(30, 14 + ppu * 0.27));
