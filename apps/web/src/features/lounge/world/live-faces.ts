import {
  CanvasTexture,
  LinearFilter,
  type Group,
  type InstancedBufferAttribute,
  type InstancedMesh,
  type Matrix4,
  type Texture,
} from 'three';
import {
  ATLAS_CELL,
  CENTRE_Y,
  DIAMETER,
  paintCircle,
  type AtlasPerson,
  type CircleArt,
} from './avatar-atlas';

/** Faces move at the camera's own pace, not the screen's. */
const REPAINT_MS = 1000 / 15;

interface Face {
  stream: MediaStream;
  video: HTMLVideoElement;
  context: CanvasRenderingContext2D;
  texture: CanvasTexture;
  mesh: InstancedMesh;
  painted: number;
  frame: number;
}

/**
 * Live cameras on the party floor. Each has a small picture of its own, so a moving face never
 * makes the graphics card take the whole room's sheet of circles again.
 */
export class LiveFaces {
  private readonly faces = new Map<string, Face>();

  constructor(
    private readonly parent: Group,
    private readonly makeMesh: (map: Texture) => InstancedMesh,
  ) {}

  private open(id: string, stream: MediaStream): Face {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ATLAS_CELL;
    const texture = new CanvasTexture(canvas);
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    void video.play().catch(() => {});
    const mesh = this.makeMesh(texture);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.parent.add(mesh);
    const face = {
      stream,
      video,
      context: canvas.getContext('2d')!,
      texture,
      mesh,
      painted: -Infinity,
      frame: -1,
    };
    this.faces.set(id, face);
    return face;
  }

  private close(id: string, face: Face) {
    this.faces.delete(id);
    face.video.pause();
    face.video.srcObject = null;
    this.parent.remove(face.mesh);
    face.mesh.dispose();
    face.mesh.geometry.dispose();
    (face.mesh.material as { dispose(): void }).dispose();
    face.texture.dispose();
  }

  /** Start and stop cameras to match who is live, and hide them all until this frame places them. */
  begin(streams: ReadonlyMap<string, MediaStream> | undefined) {
    for (const [id, face] of this.faces) {
      if (streams?.get(id) !== face.stream) this.close(id, face);
      else face.mesh.count = 0;
    }
    streams?.forEach((stream, id) => {
      if (!this.faces.has(id)) this.open(id, stream);
    });
  }

  /** Draw one person's camera where their picture stands. False until a first frame has arrived. */
  place(
    id: string,
    person: AtlasPerson,
    matrix: Matrix4,
    fade: number,
    now: number,
    mirrored: boolean,
    art: CircleArt,
  ) {
    const face = this.faces.get(id);
    if (!face || face.video.readyState < 2 || !face.video.videoWidth) return false;
    const { video, context, mesh } = face;
    if (now - face.painted >= REPAINT_MS && video.currentTime !== face.frame) {
      face.painted = now;
      face.frame = video.currentTime;
      context.clearRect(0, 0, ATLAS_CELL, ATLAS_CELL);
      paintCircle(
        context,
        ATLAS_CELL / 2,
        CENTRE_Y,
        DIAMETER,
        { ...person, photo: video, mirrored },
        art,
      );
      face.texture.needsUpdate = true;
    }
    mesh.setMatrixAt(0, matrix);
    mesh.instanceMatrix.needsUpdate = true;
    const shade = mesh.geometry.getAttribute('fade') as InstancedBufferAttribute;
    (shade.array as Float32Array)[0] = fade;
    shade.needsUpdate = true;
    mesh.count = 1;
    return true;
  }

  dispose() {
    for (const [id, face] of [...this.faces]) this.close(id, face);
  }
}
