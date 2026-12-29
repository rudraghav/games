import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Raycaster,
  type Scene,
} from 'three';
import type { GardenWater } from './garden-water';
import { isPlanned } from './model/room-plans';
import type { RoomFloor } from './room-floors';
import { paintedColour } from './salon-colour';

const turn = Math.PI * 2;
const { sin, cos } = Math;
const gold = '#f4ba60';
const ivory = '#fff0bf';
const bronze = '#8e4a27';
const jade = '#21706c';
type XYZ = [number, number, number];
type Pose = (seconds: number, amount: number, still: boolean) => void;

/**
 * One batch per independently moving part. Bake warm highlights and cool recesses into the
 * vertices at construction so the miniature's enamel colours stay legible even at midnight.
 * Source primitives are CPU-only. The renderer sees just the final indexed geometry.
 */
export class Enamel {
  private positions: number[] = [];
  private colours: number[] = [];
  private indices: number[] = [];

  /** With a `tip`, the shape gives light instead of catching it: `paint` below, `tip` on top. */
  add(geometry: BufferGeometry, paint: string, at: XYZ, tip?: string) {
    const { position, normal } = geometry.attributes;
    const colour = paintedColour(paint);
    const glow = tip ? paintedColour(tip) : null;
    if (glow) geometry.computeBoundingBox();
    const low = geometry.boundingBox?.min.y ?? 0;
    const tall = (geometry.boundingBox?.max.y ?? 1) - low || 1;
    const start = this.positions.length / 3;
    const index = geometry.getIndex()!;
    for (let i = 0; i < index.count; i++) this.indices.push(index.getX(i) + start);
    for (let i = 0; i < position.count; i++) {
      const light = Math.max(
        0,
        normal.getY(i) * 0.88 - normal.getX(i) * 0.34 + normal.getZ(i) * 0.33,
      );
      const shade = 0.54 + light * 0.51;
      const glint = 0.19 * light ** 14;
      this.positions.push(
        position.getX(i) + at[0],
        position.getY(i) + at[1],
        position.getZ(i) + at[2],
      );
      if (glow) {
        const k = (position.getY(i) - low) / tall;
        for (const part of ['r', 'g', 'b'] as const)
          this.colours.push(colour[part] + (glow[part] - colour[part]) * k);
        continue;
      }
      this.colours.push(
        colour.r * shade + glint,
        colour.g * shade + glint,
        colour.b * (shade * 0.86 + 0.14) + glint,
      );
    }
  }

  oval(paint: string, at: XYZ, [x, y, z]: XYZ, yaw = 0, pitch = 0, segments = 10) {
    this.add(
      new SphereGeometry(1, segments, Math.ceil(segments / 2))
        .scale(x, y, z)
        .rotateX(pitch)
        .rotateY(yaw),
      paint,
      at,
    );
  }

  rim(paint: string, radius: number, tube: number, height: number, tilt = 0, x = 0, z = 0) {
    this.add(
      new TorusGeometry(radius, tube, 6, radius < 0.45 ? 20 : 40).rotateX(Math.PI / 2 + tilt),
      paint,
      [x, height, z],
    );
  }

  disc(paint: string, radius: number, y: number, height: number, sides = 40) {
    this.add(new CylinderGeometry(radius, radius, height, sides), paint, [0, y, 0]);
  }

  branch(paint: string, from: XYZ, to: XYZ, base: number, tip: number) {
    const a = new Vector3(...from);
    const vector = new Vector3(...to).sub(a);
    const rod = new CylinderGeometry(tip, base, vector.length(), 8);
    const centre = a.addScaledVector(vector, 0.5);
    rod.applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vector.normalize()),
    );
    this.add(rod, paint, [centre.x, centre.y, centre.z]);
  }

  bake() {
    const geometry = new BufferGeometry();
    geometry.setIndex(this.indices);
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3));
    return geometry;
  }
}

type Mount = (art: Enamel) => Mesh;

/** Three ribbed silk lanterns. When lit, a second set lifts away from the copper stand. */
function lanterns(base: Enamel, mount: Mount): Pose {
  base.disc('#3d2c4d', 1.07, 0.25, 0.14, 12);
  base.rim(gold, 1.04, 0.038, 0.32);
  base.rim('#d95739', 0.83, 0.047, 0.33);
  base.disc('#9f392c', 0.81, 0.32, 0.055, 12);
  for (let i = 0; i < 12; i++) {
    const a = (turn * i) / 12;
    base.oval('#ffd282', [0.94 * cos(a), 0.34, 0.94 * sin(a)], [0.065, 0.045, 0.065]);
    base.oval(
      i % 2 ? '#ff882a' : '#ffcf5f',
      [0.399 * sin(a), 0.355, 0.399 * cos(a)],
      [0.082, 0.026, 0.306],
      a,
    );
  }
  base.oval(ivory, [0, 0.37, 0], [0.132, 0.086, 0.132]);
  const lamps = ['#ff8531', '#ff5142', '#ffca52'].map((colour, i) => {
    const paper = new Enamel();
    paper.oval(colour, [0, 0, 0], [0.38, 0.47, 0.38], 0, 0, 16);
    for (let j = -2; j <= 2; j++) {
      paper.rim(
        j === 0 ? ivory : '#ffb752',
        0.376 * Math.sqrt(1 - (j * 0.28) ** 2),
        0.018,
        j * 0.13,
      );
    }
    for (const h of [-0.43, 0.43]) {
      paper.disc(bronze, 0.18, h, 0.085, 12);
      paper.disc(gold, 0.13, h * 1.12, 0.025, 12);
    }
    paper.oval(ivory, [0, 0.505, 0], [0.082, 0.055, 0.082]);
    paper.branch('#f54b32', [0, -0.47, 0], [0, -0.68, 0], 0.028, 0.078);
    const lamp = mount(paper);
    const wish = lamp.clone();
    lamp.parent!.add(wish);
    const a = 0.42 + (turn * i) / 3;
    return { lamp, wish, x: cos(a), z: sin(a) };
  });

  return (t, amount, still) => {
    for (let i = 0; i < lamps.length; i++) {
      const { lamp, wish, x, z } = lamps[i];
      lamp.position.set(x * 0.64, 1.13 + 0.25 * i + 0.08 * sin(t * 1.5 + i), z * 0.64);
      lamp.rotation.z = 0.09 * sin(t + i);
      wish.visible = amount > 0;
      if (wish.visible) {
        const rise = still ? 0.72 : (t / 2.8 + i / 3) % 1;
        const radius = 0.62 + rise * 0.42;
        wish.position.set(-radius * x, 0.72 + 1.76 * rise, -radius * z);
        wish.scale.setScalar(0.62 * amount * Math.min(1, rise * 6, (1 - rise) * 6));
      }
    }
  };
}

/** A paper moon over the koi pool. Feeding the koi (see `garden-water.ts`) makes it swell and glow. */
function paperMoon(base: Enamel, mount: Mount): Pose {
  // Stepped stones that stand in the water, and a bent copper arm on the side away from both views.
  base.disc('#526a68', 0.5, -0.06, 0.2, 9);
  base.disc('#8a9a90', 0.36, 0.09, 0.14, 8);
  const arm: XYZ[] = [
    [0.2, 0.1, -0.2],
    [0.52, 0.95, -0.52],
    [0.48, 1.9, -0.48],
    [0.2, 2.42, -0.2],
    [0, 2.34, 0],
  ];
  for (let i = 1; i < arm.length; i++)
    base.branch('#a5673b', arm[i - 1], arm[i], 0.062 - i * 0.007, 0.055 - i * 0.007);
  base.branch('#e2c48f', [0, 2.34, 0], [0, 2.04, 0], 0.012, 0.012);
  for (let i = 0; i < 9; i++) {
    const a = (turn * i) / 9;
    base.oval(
      i % 2 ? '#f7a9bb' : '#fde3e0',
      [0.27 * sin(a), 0.2, 0.27 * cos(a)],
      [0.085, 0.04, 0.17],
      a,
      -0.5,
    );
  }
  const paper = new Enamel();
  paper.oval('#fff3cd', [0, 0, 0], [0.56, 0.56, 0.56], 0, 0, 24);
  // Fine bamboo ribs, as on a real paper lantern.
  for (let i = -4; i <= 4; i++) {
    const y = i * 0.112;
    paper.rim('#e3c98f', Math.sqrt(0.562 ** 2 - y * y), 0.0075, y);
  }
  paper.disc('#a5673b', 0.13, 0.55, 0.05, 12);
  const lamp = mount(paper);
  return (t, amount) => {
    lamp.position.y = 1.5 + 0.02 * sin(t * 0.8);
    lamp.rotation.y = 0.22 * sin(t * 0.23);
    lamp.scale.setScalar(1 + 0.1 * amount);
  };
}

/** A scallop and pearl opening toward both camera angles, backed by branching red coral. */
function reef(base: Enamel, foam: InstancedMesh): Pose {
  base.disc('#256476', 1.15, 0.21, 0.12);
  base.rim('#87d3c9', 1.16, 0.065, 0.27);
  for (let i = 0; i < 7; i++) {
    const a = -2.08 + i * 0.437;
    const x = cos(a);
    const z = sin(a);
    const h = 1.02 + 0.3 * ((i + 2) % 3);
    const paint = ['#fe673c', '#ff4674', '#ff9058'][i % 3];
    base.oval('#418597', [x * 0.82, 0.32, z * 0.82], [0.22, 0.19, 0.21]);
    base.branch(paint, [x * 0.74, 0.25, z * 0.74], [x, h, z], 0.115, 0.052);
    base.oval('#ffb288', [x, h, z], [0.06, 0.064, 0.06]);
    for (const s of [-1, 1]) {
      const tx = x * 0.88 + s * z * 0.235;
      const tz = z * 0.88 - s * x * 0.235;
      const top = h * (0.83 + 0.088 * s);
      const joint: XYZ = [tx * 0.88, h * 0.61, tz * 0.88];
      base.branch(paint, [x * 0.83, h * 0.5, z * 0.83], joint, 0.085, 0.068);
      base.branch(paint, joint, [tx, top, tz], 0.07, 0.042);
      base.oval('#ffbe83', [tx, top, tz], [0.047, 0.059, 0.047]);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const a = -Math.PI / 4 + i * 0.218;
    const hue = i % 2 ? '#f9abbc' : '#ffd8cb';
    base.oval(hue, [0.47 * sin(a), 0.45, 0.47 * cos(a)], [0.157, 0.101, 0.63], a, -0.26);
    base.oval(hue, [-0.17 * sin(a), 0.78, -0.17 * cos(a)], [0.112, 0.09, 0.56], a, 1.17);
  }
  base.oval('#af9dff', [-0.24, 0.85, 0.24], [0.397, 0.397, 0.397], 0, 0, 20);
  base.oval('#fff1ee', [-0.39, 1.163, 0.358], [0.134, 0.075, 0.119]);
  for (let i = 0; i < 11; i++) {
    const a = 0.85 + i * 0.3;
    base.oval(
      i % 2 ? jade : '#38bbaa',
      [1.11 * cos(a), 0.34, 1.11 * sin(a)],
      [0.131, 0.09, 0.094],
      a,
    );
  }

  const transform = new Matrix4();
  return (t, amount, still) => {
    foam.count = amount > 0 ? foam.instanceMatrix.count : 3;
    for (let i = 0; i < foam.count; i++) {
      const rise = (t * (0.3 + (i % 3) * 0.054) + i * 0.618) % 1;
      const drift = still ? 0 : 0.1 * sin(4 * t + i);
      const size = (i < 3 ? 0.073 : amount * (0.062 + (i % 4) * 0.024)) * sin(Math.PI * rise);
      transform
        .makeScale(size, size, size)
        .setPosition(
          -0.24 + 0.62 * cos(i * 4) * rise + drift,
          1.08 + rise * 1.5,
          0.24 + 0.62 * sin(i * 4) * rise,
        );
      foam.setMatrixAt(i, transform);
    }
    foam.instanceMatrix.needsUpdate = true;
  };
}

/** Brass orbits around a sun. The planets line up along a diagonal visible in either view. */
function orrery(base: Enamel, mount: Mount): Pose {
  base.disc('#242651', 1.19, 0.232, 0.14);
  base.rim(gold, 1.18, 0.036, 0.31);
  base.rim('#7366af', 1.02, 0.018, 0.31);
  for (let i = 0; i < 24; i++) {
    const a = (turn * i) / 24;
    base.oval(gold, [1.1 * sin(a), 0.313, 1.1 * cos(a)], [0.018, 0.014, i % 3 ? 0.033 : 0.071], a);
  }
  base.branch(bronze, [0, 0.3, 0], [0, 1.05, 0], 0.27, 0.082);
  base.rim(gold, 0.26, 0.039, 0.338);
  base.oval('#ffb436', [0, 1.13, 0], [0.305, 0.305, 0.305], 0, 0, 18);
  base.rim('#ffdf81', 0.337, 0.025, 1.13, 0.75);

  const planets = ['#73e4db', '#ff735e', '#c199ff'].map((paint, i) => {
    const radius = 0.51 + i * 0.311;
    const h = 1.13;
    const size = 0.116 + i * 0.021;
    base.rim(gold, radius, 0.018, h);
    const arm = new Enamel();
    arm.branch(bronze, [0, h, 0], [radius, h, 0], 0.028, 0.02);
    arm.oval(paint, [radius, h, 0], [size, size, size], 0, 0, 16);
    if (i === 2) arm.rim(ivory, 0.207, 0.019, h, 0.55, radius);
    return mount(arm);
  });
  // Hold one destination angle per transition. Re-picking it each frame would reverse
  // direction if a moving planet passed directly opposite the alignment mid-transition.
  const stops = [0, 0, 0];
  let previous = 0;
  return (t, amount) => {
    for (let i = 0; i < planets.length; i++) {
      const angle = t * (0.69 - i * 0.202) + i * 2.2;
      if (previous === 0 || previous === 1) {
        const target = i === 1 ? -Math.PI / 4 : Math.PI * 0.75;
        stops[i] = target + turn * Math.round((angle - target) / turn);
      }
      planets[i].rotation.y = angle + amount * (stops[i] - angle);
    }
    previous = amount;
  };
}

/** The social landmark at the centre of a destination. Time is in seconds. */
export class Landmark {
  private readonly group = new Group();
  private readonly paint = new MeshBasicMaterial({ vertexColors: true });
  private readonly pose?: Pose;
  private water?: GardenWater;
  private floor?: RoomFloor;
  private disposed = false;
  private previous = 0;
  private amount = 0;

  constructor(scene: Scene, id: string) {
    if (!['dunes', 'frat', 'terrace', 'garden', 'reef', 'stars'].includes(id)) return;
    this.group.position.z = 0.5;
    scene.add(this.group);

    const mount: Mount = (part) => {
      const mesh = new Mesh(part.bake(), this.paint);
      this.group.add(mesh);
      return mesh;
    };
    const base = new Enamel();
    if (id === 'garden') {
      this.pose = paperMoon(base, mount);
      mount(base);
      // The pond is most of the room's floor, so its code loads only here.
      void import('./garden-water')
        .then(({ GardenWater }) => {
          if (this.disposed) return;
          this.water = new GardenWater(this.group);
          this.update(this.previous, true, false);
        })
        .catch(() => {});
      return;
    }

    if (isPlanned(id))
      // A painted floor of its own, loaded with the room that needs it.
      void import('./room-floors')
        .then(({ RoomFloor }) => {
          if (!this.disposed) this.floor = new RoomFloor(id, this.group);
        })
        .catch(() => {});
    // Soft contact at the foot of the plinth, fading to clear beyond its edge.
    const ring = new RingGeometry(1.1, 1.52, 48).rotateX(-Math.PI / 2);
    const rgba: number[] = [];
    for (let i = 0; i < ring.attributes.position.count; i++)
      rgba.push(0.06, 0.03, 0.08, i < 49 ? 0.56 : 0);
    ring.setAttribute('color', new Float32BufferAttribute(rgba, 4));
    const shadow = new Mesh(
      ring,
      new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    );
    shadow.position.y = 0.032;
    this.group.add(shadow);

    base.disc('#402839', 1.19, 0.115, 0.16);
    base.rim(bronze, 1.18, 0.044, 0.081);
    base.rim(gold, 1.19, 0.031, 0.179);
    if (id === 'frat' || id === 'dunes') {
      const crown = new Enamel();
      base.disc(jade, 0.8, 0.41, 0.38, 8);
      base.disc(gold, 0.84, 0.62, 0.075, 8);
      if (id === 'frat') {
        crown.disc(bronze, 0.38, 0.08, 0.16);
        crown.disc(gold, 0.13, 0.38, 0.57);
        crown.add(new CylinderGeometry(0.69, 0.22, 0.94, 18), gold, [0, 1, 0]);
        crown.rim(ivory, 0.69, 0.04, 1.47);
        for (const side of [-1, 1]) crown.rim(gold, 0.29, 0.061, 1.1, Math.PI / 2, side * 0.63);
      } else {
        for (let i = 0; i < 10; i++) {
          const a = (turn * i) / 10;
          const pole: XYZ = [sin(a) * 0.62, 0.72 + 0.3 * cos(a * 5), cos(a) * 0.62];
          crown.branch(i % 2 ? gold : jade, [pole[0], 0, pole[2]], pole, 0.081, 0.043);
          crown.oval(i % 2 ? ivory : '#ff6721', pole, [0.091, 0.15, 0.091]);
        }
        crown.oval('#81e8cf', [0, 1.17, 0], [0.56, 0.78, 0.56], 0, 0, 8);
        crown.rim(gold, 0.76, 0.034, 1.22, 0.75);
      }
      const piece = mount(crown);
      this.pose = (seconds, amount, still) => {
        piece.position.y = 0.66 + amount * 0.66;
        piece.rotation.y = still ? 0 : (id === 'frat' ? 0 : seconds * 0.32) + amount * turn;
        piece.scale.setScalar(1 + 0.2 * amount);
      };
    }
    if (id === 'terrace') this.pose = lanterns(base, mount);
    if (id === 'stars') this.pose = orrery(base, mount);
    if (id === 'reef') {
      const bubble = new Enamel();
      bubble.oval('#76e5f6', [0, 0, 0], [1, 1, 1]);
      bubble.oval('#ebfff6', [-0.34, 0.81, 0.33], [0.27, 0.19, 0.27]);
      const foam = new InstancedMesh(bubble.bake(), this.paint, 17);
      foam.frustumCulled = false;
      this.group.add(foam);
      this.pose = reef(base, foam);
    }
    mount(base);
    this.update(0, true, false);
  }

  update(seconds: number, reducedMotion: boolean, active: boolean) {
    const step = Math.min(1, Math.max(0, seconds - this.previous) * 1.65);
    this.previous = seconds;
    this.amount = reducedMotion
      ? Number(active)
      : active
        ? Math.min(1, this.amount + step)
        : Math.max(0, this.amount - step);
    const eased = this.amount ** 2 * (3 - 2 * this.amount);
    this.pose?.(reducedMotion ? 0 : seconds, eased, reducedMotion);
    this.water?.update(reducedMotion ? 0 : seconds, eased);
  }

  hit(raycaster: Raycaster) {
    return this.group.children.some((part) =>
      this.water?.owns(part)
        ? this.water.hit(raycaster)
        : !this.floor?.owns(part) &&
          part.visible &&
          raycaster.intersectObject(part, false).length > 0,
    );
  }

  dispose() {
    this.disposed = true;
    this.water?.dispose();
    this.floor?.dispose();
    this.group.removeFromParent();
    const materials = new Set([this.paint]);
    const geometries = new Set<BufferGeometry>();
    for (const part of this.group.children) {
      if (!(part instanceof Mesh)) continue;
      if (part instanceof InstancedMesh) part.dispose();
      geometries.add(part.geometry);
      materials.add(part.material);
    }
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.group.clear();
  }
}
