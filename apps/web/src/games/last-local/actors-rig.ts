import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshPhongMaterial,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';

// All figures share the same instance buffers. A pose adds transforms, never
// scene nodes. The active prefix alone is drawn and uploaded each frame.
class Batch extends InstancedMesh {
  constructor(name: string, shape: BufferGeometry, paint: Material, capacity: number) {
    super(shape, paint, capacity);
    this.name = 'Figures · ' + name;
    this.frustumCulled = false;
    this.instanceMatrix.setUsage(DynamicDrawUsage);
    this.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
      DynamicDrawUsage,
    );
    this.count = 0;
  }

  addPart(matrix: Matrix4, color: Color) {
    if (this.count >= this.instanceMatrix.count) return;
    this.setMatrixAt(this.count, matrix);
    this.setColorAt(this.count, color);
    this.count++;
  }

  upload() {
    for (const buffer of [this.instanceMatrix, this.instanceColor]) {
      if (!buffer || !this.count) continue;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, this.count * buffer.itemSize);
      buffer.needsUpdate = true;
    }
  }
}

function softContact() {
  // Concentrate weight under the boots and fade the penumbra before
  // adjacent bodies overlap. One shared mesh, no shadow map or blur pass.
  const disk = new RingGeometry(0, 0.5, 14, 3).rotateX(-Math.PI / 2);
  const p = disk.getAttribute('position');
  const color = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) {
    const r = Math.min(1, 2 * Math.hypot(p.getX(i), p.getZ(i)));
    color[4 * i + 3] = 1 - r * r * (3 - 2 * r);
  }
  disk.deleteAttribute('normal');
  disk.deleteAttribute('uv');
  disk.setAttribute('color', new BufferAttribute(color, 4));
  return disk;
}

export type Paint = string | number;
type Shape = 'cloth' | 'plate' | 'shaft' | 'fang' | 'light' | 'ring' | 'shadow';
const up = new Vector3(0, 1, 0);

// An edge is a slightly larger copy of a body part, seen only from the inside. Moved straight
// away from the fixed camera, it stays put on screen and hides behind its own body.
const recede = [0, -0.823 * 0.3, -0.568 * 0.3];
type Edged = 'cloth' | 'plate' | 'shaft' | 'fang';

// Dimensions are full extents. Poses face local +Z. The spine, weapon,
// gait and mask use separate frames, so twists don't move the contact point.
export class Rig {
  private readonly solid = new MeshPhongMaterial({ specular: 0x212332, shininess: 25 });
  private readonly glow = new MeshBasicMaterial({ toneMapped: false });
  private readonly shade = new MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    opacity: 0.68,
    depthWrite: false,
  });
  private readonly rim = new MeshBasicMaterial({ side: BackSide, toneMapped: false });
  private readonly palette = new Map<Paint, Color>();
  private readonly ink = new Color();
  private readonly tint = new Color();
  private strength = 0;
  private readonly edge = new Color();
  private edgeWidth = 0;
  private edgeFrom = 0;

  // Reserve for 125 Swarm enemies of any one role, plus the operator and
  // gun. The upload below uses only the visible prefix, even under load.
  private readonly batches = {
    cloth: new Batch('forms', new SphereGeometry(0.5, 8, 5), this.solid, 2432),
    plate: new Batch('panels', new BoxGeometry(), this.solid, 2880),
    shaft: new Batch('limbs', new CylinderGeometry(0.51, 0.42, 1, 8), this.solid, 3776),
    fang: new Batch('spines', new ConeGeometry(0.5, 1, 6), this.solid, 1600),
    light: new Batch('lights', new SphereGeometry(0.5, 6, 4), this.glow, 2368),
    ring: new Batch(
      'player marker',
      new RingGeometry(0.463, 0.5, 48).rotateX(-Math.PI / 2),
      this.glow,
      3,
    ),
    shadow: new Batch('contacts', softContact(), this.shade, 400),
  };

  // The edges share each shape's geometry and cost one more draw call apiece.
  private readonly edges: Record<Edged, Batch> = {
    cloth: new Batch('form edges', this.batches.cloth.geometry, this.rim, 2000),
    plate: new Batch('panel edges', this.batches.plate.geometry, this.rim, 1000),
    shaft: new Batch('limb edges', this.batches.shaft.geometry, this.rim, 3400),
    fang: new Batch('spine edges', this.batches.fang.geometry, this.rim, 700),
  };

  readonly meshes = [...Object.values(this.batches), ...Object.values(this.edges)];
  private readonly position = new Vector3();
  private readonly scale = new Vector3();
  private readonly direction = new Vector3();
  private readonly pole = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly angles = new Euler(0, 0, 0, 'YXZ');
  private readonly local = new Matrix4();
  private readonly matrix = new Matrix4();

  wash(color: number, strength: number) {
    this.tint.setHex(color);
    this.strength = strength;
  }

  /** Edge every part at least `from` across until called again. A width of 0 turns it off. */
  outline(color: Paint, width: number, from = 0) {
    // The scene filter brightens everything it covers. Start darker so an edge ends up the same
    // colour as in 2D, and a charger's orange never turns into the player's yellow.
    this.edge.set(color).multiplyScalar(0.5);
    this.edgeWidth = width;
    this.edgeFrom = from;
  }

  private rimPart(shape: Edged) {
    const { x, y, z } = this.scale;
    if (Math.max(Math.min(x, y), Math.min(y, z), Math.min(x, z)) < this.edgeFrom) return;
    const m = this.matrix.elements;
    const grow = [x, y, z];
    for (let i = 0; i < 3; i++) {
      const k = 1 + (2 * this.edgeWidth) / grow[i];
      m[4 * i] *= k;
      m[4 * i + 1] *= k;
      m[4 * i + 2] *= k;
      m[12 + i] += recede[i];
    }
    this.edges[shape].addPart(this.matrix, this.edge);
  }

  // Solve a two-link limb with equal halves. Project the desired bend direction
  // onto the plane normal to the line from hip to ankle or shoulder to hand.
  protected hinge(
    out: Vector3,
    a: Vector3,
    b: Vector3,
    length: number,
    x: number,
    y: number,
    z: number,
  ) {
    const axis = this.direction.subVectors(b, a);
    const radius = Math.sqrt(Math.max(0, length * length - 0.25 * axis.lengthSq()));
    axis.normalize();
    const bend = this.pole.set(x, y, z);
    bend.addScaledVector(axis, -bend.dot(axis)).normalize();
    return out.lerpVectors(a, b, 0.5).addScaledVector(bend, radius);
  }

  frame(
    out: Matrix4,
    parent: Matrix4 | null,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch = 0,
    roll = 0,
    size = 1,
  ) {
    this.position.set(x, y, z);
    this.rotation.setFromEuler(this.angles.set(pitch, yaw, roll));
    this.local.compose(this.position, this.rotation, this.scale.setScalar(size));
    return parent ? out.multiplyMatrices(parent, this.local) : out.copy(this.local);
  }

  private write(shape: Shape, paint: Paint, frame: Matrix4, aligned = false) {
    let color = this.palette.get(paint);
    if (!color) {
      color = new Color(paint);
      this.palette.set(paint, color);
    }
    if (aligned) {
      // Most armour and trim follow their parent exactly. Scale the
      // parent's basis columns and move the origin in its local space.
      // The final row of every rigid or affine pose is (0, 0, 0, 1).
      const m = frame.elements,
        dst = this.matrix.elements;
      const { x, y, z } = this.position;
      for (let i = 0; i < 3; i++) {
        dst[i] = m[i] * this.scale.x;
        dst[4 + i] = m[4 + i] * this.scale.y;
        dst[8 + i] = m[8 + i] * this.scale.z;
        dst[12 + i] = m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i];
      }
    } else {
      this.local.compose(this.position, this.rotation, this.scale);
      this.matrix.multiplyMatrices(frame, this.local);
    }
    const tint = this.strength && shape !== 'shadow' && shape !== 'light' && shape !== 'ring';
    this.batches[shape].addPart(
      this.matrix,
      tint ? this.ink.copy(color).lerp(this.tint, this.strength) : color,
    );
    if (this.edgeWidth && shape !== 'light' && shape !== 'ring' && shape !== 'shadow')
      this.rimPart(shape);
  }

  part(
    shape: Shape,
    paint: Paint,
    frame: Matrix4,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    pitch = 0,
    roll = 0,
    yaw = 0,
  ) {
    this.position.set(x, y, z);
    this.scale.set(width, height, depth);
    const aligned = !pitch && !roll && !yaw;
    if (!aligned) this.rotation.setFromEuler(this.angles.set(pitch, yaw, roll));
    this.write(shape, paint, frame, aligned);
  }

  // A tapered bone between two joints, optionally covering part of the
  // length for boot cuffs, armour bands or reflective stripes.
  bone(
    shape: Shape,
    paint: Paint,
    frame: Matrix4,
    a: Vector3,
    b: Vector3,
    diameter: number,
    start = 0,
    end = 1,
  ) {
    this.direction.subVectors(b, a);
    const length = this.direction.length();
    if (length < 0.00001) return;
    this.rotation.setFromUnitVectors(up, this.direction.multiplyScalar(1 / length));
    this.position.lerpVectors(a, b, (start + end) * 0.5);
    this.scale.set(diameter, length * (end - start), diameter);
    this.write(shape, paint, frame);
  }
}
