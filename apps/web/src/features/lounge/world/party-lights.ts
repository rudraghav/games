import {
  AlwaysDepth,
  CanvasTexture,
  CustomBlending,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  SrcAlphaFactor,
  type Material,
  type Texture,
} from 'three';
import { cssFont } from './avatar-atlas';
import { loftEdge, loftRise } from './model/house';
import type { Zone } from './model/layout';
import type { Gathering } from './model/party-groups';
import { DIVIDE, WORDS, type AnswerHalves } from './model/party-question';
import { paintedColour } from './salon-colour';

/**
 * Light on the party floor: the ring round each conversation, and the two halves of the room
 * while everyone walks their answer. It lies flat under people's feet, never over their faces.
 */

const RINGS = 16;
const PLACES = 64;
const LIT = 60;
/** The painted ring's radius as a share of its picture's half width. */
const RING_AT = 0.78;
/** The opening in an open circle's ring, about one person wide. */
const OPENING = 0.95;
const sides = ['#e9bd63', '#7fb2c6'] as const;
const warm = '#ffe2a6';
const own = '#cfe6c6';

function canvas(width: number, height = width) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return { element, context: element.getContext('2d')! };
}

/** A soft line of light, whole or with an opening at the right (angle 0). */
function ringPicture(open: boolean) {
  const { element, context } = canvas(512);
  const from = open ? OPENING / 2 : 0;
  const radius = 256 * RING_AT;
  const arc = () => {
    context.beginPath();
    context.arc(256, 256, radius, from, 2 * Math.PI - from);
    context.stroke();
  };
  context.lineCap = 'round';
  for (const [width, colour] of [
    [72, 'rgba(255,255,255,0.08)'],
    [48, 'rgba(255,255,255,0.14)'],
    [27, 'rgba(255,255,255,0.3)'],
    [10, 'rgba(255,255,255,1)'],
  ] as const) {
    context.lineWidth = width;
    context.strokeStyle = colour;
    arc();
  }
  return new CanvasTexture(element);
}

/** Light spilling from one person's feet toward the middle: which way they face. */
function facingPicture() {
  const { element, context } = canvas(256, 128);
  const fill = context.createLinearGradient(0, 0, 256, 0);
  fill.addColorStop(0, 'rgba(255,255,255,0)');
  fill.addColorStop(0.2, 'rgba(255,255,255,0.2)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = fill;
  // A few cones, one inside the other, for an edge without a line.
  for (let spread = 0; spread < 6; spread++) {
    context.beginPath();
    context.moveTo(12, 64 - 5 - spread * 3);
    context.lineTo(12, 64 + 5 + spread * 3);
    context.lineTo(250, 64 + 16 + spread * 9);
    context.lineTo(250, 64 - 16 - spread * 9);
    context.closePath();
    context.fill();
  }
  return new CanvasTexture(element);
}

function poolPicture() {
  const { element, context } = canvas(128);
  const fill = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, 'rgba(255,255,255,0.85)');
  fill.addColorStop(0.6, 'rgba(255,255,255,0.5)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = fill;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(element);
}

/** One half's light: strongest along the line it shares with the other half. */
function halfPicture() {
  const { element, context } = canvas(256, 4);
  const fill = context.createLinearGradient(0, 0, 256, 0);
  fill.addColorStop(0, 'rgba(255,255,255,0)');
  fill.addColorStop(0.012, 'rgba(255,255,255,1)');
  fill.addColorStop(0.03, 'rgba(255,255,255,0.68)');
  fill.addColorStop(0.5, 'rgba(255,255,255,0.54)');
  fill.addColorStop(1, 'rgba(255,255,255,0.38)');
  context.fillStyle = fill;
  context.fillRect(0, 0, 256, 4);
  return new CanvasTexture(element);
}

const helper = new Object3D();
/** Lay a picture on the floor. `angle` turns its right-hand side toward that direction (x to z). */
function lay(
  target: InstancedMesh | Mesh,
  index: number,
  at: { x: number; y: number; z: number },
  width: number,
  depth: number,
  angle: number,
) {
  const object = target instanceof InstancedMesh ? helper : target;
  object.position.set(at.x, at.y, at.z);
  object.rotation.set(-Math.PI / 2, -angle, 0, 'YXZ');
  object.scale.set(width, depth, 1);
  if (target instanceof InstancedMesh) {
    helper.updateMatrix();
    target.setMatrixAt(index, helper.matrix);
  }
}

const light = (map: Texture, opacity = 1) =>
  new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity });

/**
 * Words on the floor must be readable whatever stands there: they go over rocks, rugs, signs and
 * the room's own shade, and claim the floor's depth so people, drawn after them, stand in front.
 */
const lettering = (map: Texture) =>
  new MeshBasicMaterial({
    map,
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    depthFunc: AlwaysDepth,
    polygonOffset: true,
    polygonOffsetFactor: -8,
    alphaTest: 0.4,
  });

function drawWords(texture: CanvasTexture, word: string, count: number | null) {
  const { element, context } = {
    element: texture.image as HTMLCanvasElement,
    context: (texture.image as HTMLCanvasElement).getContext('2d')!,
  };
  const { width, height } = element;
  context.clearRect(0, 0, width, height);
  // A breath of shade behind them, too faint for the letters' own layer to keep.
  const shade = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, 'rgba(28,18,10,0.36)');
  shade.addColorStop(0.6, 'rgba(28,18,10,0.26)');
  shade.addColorStop(1, 'rgba(28,18,10,0)');
  context.save();
  context.translate(width / 2, height / 2);
  context.scale(width / 2, height / 2);
  context.fillStyle = shade;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.shadowColor = 'rgba(28,18,10,0.75)';
  context.shadowBlur = 22;
  context.fillStyle = '#fffaf0';
  const face = cssFont('--font-heading', 'Georgia, serif');
  const write = (text: string, size: number, y: number, limit: number) => {
    let at = size;
    do context.font = `600 ${at}px ${face}`;
    while (context.measureText(text).width > limit && (at -= 6) > 40);
    // Twice: the first pass lays the shadow, so the letters stay crisp on any floor.
    context.fillText(text, width / 2, y);
    context.fillText(text, width / 2, y);
  };
  // A long answer takes two lines before it shrinks out of reading distance.
  const words = word.split(' ');
  context.font = `600 150px ${face}`;
  if (count === null && words.length > 2 && context.measureText(word).width > width * 1.35) {
    let cut = 1;
    for (let i = 1; i < words.length; i++)
      if (
        Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length) <
        Math.abs(words.slice(0, cut).join(' ').length - words.slice(cut).join(' ').length)
      )
        cut = i;
    write(words.slice(0, cut).join(' '), 128, height * 0.29, width - 60);
    write(words.slice(cut).join(' '), 128, height * 0.71, width - 60);
  } else if (count === null) write(word, 176, height / 2, width - 60);
  else {
    write(String(count), 190, height * 0.36, width - 60);
    write(word, 84, height * 0.82, width - 60);
  }
  texture.needsUpdate = true;
}

/** A ring as drawn now. It eases after its people, so it never jumps. */
interface Eased {
  x: number;
  z: number;
  radius: number;
  gap: number;
  shown: number;
}

const near = (from: number, to: number, share: number) => from + (to - from) * share;

export class PartyLights {
  readonly group = new Group();
  private readonly plane = new PlaneGeometry(1, 1);
  private readonly closed: InstancedMesh;
  private readonly openings: InstancedMesh;
  private readonly pools: InstancedMesh;
  private readonly facing: InstancedMesh;
  private readonly voices: InstancedMesh;
  private readonly lit: InstancedMesh;
  private readonly halves: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  private readonly words: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  private readonly shades: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  private readonly rings = new Map<string, Eased>();
  private painted = '';
  private strength = 0;
  private last: AnswerHalves | null = null;

  constructor(private readonly zone: Zone) {
    const pool = poolPicture();
    const many = (map: Texture, count: number, order: number, opacity = 1) => {
      const mesh = new InstancedMesh(this.plane, light(map, opacity), count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.renderOrder = order;
      this.group.add(mesh);
      return mesh;
    };
    this.pools = many(pool, RINGS, 1, 0.42);
    this.facing = many(facingPicture(), PLACES, 2, 0.5);
    this.closed = many(ringPicture(false), RINGS, 3, 0.9);
    this.openings = many(ringPicture(true), RINGS, 3, 0.95);
    this.voices = many(this.map(this.closed), PLACES, 3);
    this.lit = many(pool, LIT, 2, 0.75);
  }

  private map(mesh: InstancedMesh) {
    return (mesh.material as MeshBasicMaterial).map!;
  }

  update(
    gatherings: readonly Gathering[],
    halves: AnswerHalves | null,
    view: { now: number; dt: number; yaw: number; reduced: boolean },
    floor: (x: number, z: number) => number,
  ) {
    this.drawRings(gatherings, view, floor);
    this.drawHalves(halves, view, floor);
  }

  private drawRings(
    gatherings: readonly Gathering[],
    { now, dt, reduced }: { now: number; dt: number; reduced: boolean },
    floor: (x: number, z: number) => number,
  ) {
    const share = reduced ? 1 : 1 - Math.exp(-dt * 7);
    const ids = new Set(gatherings.map((g) => g.id));
    for (const id of this.rings.keys()) if (!ids.has(id)) this.rings.delete(id);
    let closed = 0;
    let open = 0;
    let pools = 0;
    let places = 0;
    let voices = 0;
    // A slow breath out from whoever is talking. With reduced motion the ring simply stays.
    const breath = reduced ? 0.35 : (now / 1500) % 1;
    for (const g of gatherings.slice(0, RINGS)) {
      let ring = this.rings.get(g.id);
      if (!ring) {
        ring = { x: g.x, z: g.z, radius: g.radius, gap: g.gap, shown: reduced ? 1 : 0 };
        this.rings.set(g.id, ring);
      }
      const spin = Math.atan2(Math.sin(g.gap - ring.gap), Math.cos(g.gap - ring.gap));
      ring.x = near(ring.x, g.x, share);
      ring.z = near(ring.z, g.z, share);
      ring.radius = near(ring.radius, g.radius, share);
      ring.gap += spin * share;
      ring.shown = near(ring.shown, 1, share);
      const y = floor(ring.x, ring.z);
      const size = ((2 * ring.radius) / RING_AT) * (0.8 + 0.2 * ring.shown);
      const colour = paintedColour(g.mine ? own : warm);
      const mesh = g.open ? this.openings : this.closed;
      const index = g.open ? open++ : closed++;
      lay(mesh, index, { x: ring.x, y: y + 0.034, z: ring.z }, size, size, ring.gap);
      mesh.setColorAt(index, colour);
      lay(this.pools, pools, { x: ring.x, y: y + 0.028, z: ring.z }, size, size, 0);
      this.pools.setColorAt(pools++, colour);
      for (const member of g.members) {
        if (places >= PLACES) break;
        const toward = Math.atan2(ring.z - member.z, ring.x - member.x);
        const reach = Math.max(0.7, ring.radius * 0.92);
        const at = floor(member.x, member.z);
        lay(
          this.facing,
          places,
          {
            x: member.x + (Math.cos(toward) * reach) / 2,
            y: at + 0.031,
            z: member.z + (Math.sin(toward) * reach) / 2,
          },
          reach,
          0.95,
          toward,
        );
        this.facing.setColorAt(places++, colour);
        if (!member.speaking) continue;
        const wide = 1.35 + breath * 0.75;
        lay(this.voices, voices, { x: member.x, y: at + 0.04, z: member.z }, wide, wide, 0);
        this.voices.setColorAt(voices++, paintedColour('#fffaf0'));
      }
    }
    (this.voices.material as MeshBasicMaterial).opacity = reduced ? 0.8 : 0.95 * (1 - breath);
    this.closed.count = closed;
    this.openings.count = open;
    this.pools.count = pools;
    this.facing.count = places;
    this.voices.count = voices;
    this.flush(this.closed, this.openings, this.pools, this.facing, this.voices);
  }

  private flush(...meshes: InstancedMesh[]) {
    for (const mesh of meshes) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Built on the first question, so a party that never asks one pays nothing for it. */
  private build() {
    const map = halfPicture();
    const { minX, maxX, minZ, maxZ } = this.zone.bounds;
    // The Frat House has two floors: each gets its own light.
    const levels =
      this.zone.id === 'frat'
        ? [
            { from: loftEdge, to: maxZ, y: 0 },
            { from: minZ, to: loftEdge, y: loftRise },
          ]
        : [{ from: minZ, to: maxZ, y: 0 }];
    for (const side of [0, 1] as const) {
      const width = side ? maxX - DIVIDE : DIVIDE - minX;
      for (const { from, to, y } of levels) {
        const mesh = new Mesh(this.plane, light(map));
        mesh.material.color = paintedColour(sides[side]);
        mesh.userData.side = side;
        mesh.renderOrder = 0;
        const at = { x: DIVIDE + ((side ? 1 : -1) * width) / 2, y: y + 0.022, z: (from + to) / 2 };
        lay(mesh, 0, at, width, to - from, side ? 0 : Math.PI);
        this.halves.push(mesh);
        this.group.add(mesh);
      }
      const picture = new CanvasTexture(canvas(1024, 320).element);
      const mesh = new Mesh(this.plane, lettering(picture));
      mesh.renderOrder = 1;
      // The same picture once more, softly, for the shadow round the letters.
      const under = new Mesh(this.plane, light(picture));
      under.renderOrder = 3;
      under.material.polygonOffset = true;
      under.material.polygonOffsetFactor = -7;
      this.words.push(mesh);
      this.shades.push(under);
      this.group.add(mesh, under);
    }
  }

  private drawHalves(
    halves: AnswerHalves | null,
    { dt, yaw, reduced }: { dt: number; yaw: number; reduced: boolean },
    floor: (x: number, z: number) => number,
  ) {
    if (halves && !this.halves.length) this.build();
    if (halves) this.last = halves;
    const share = reduced ? 1 : 1 - Math.exp(-dt * 6);
    this.strength = near(this.strength, halves ? 1 : 0, share);
    const shown = this.last && this.strength > 0.02 ? this.last : null;
    for (const mesh of [...this.halves, ...this.words, ...this.shades]) mesh.visible = Boolean(shown);
    if (!shown) {
      this.lit.count = 0;
      return;
    }
    if (this.painted !== shown.key) {
      this.painted = shown.key;
      this.words.forEach((mesh, side) =>
        drawWords(
          mesh.material.map as CanvasTexture,
          shown.words[side],
          shown.counts?.[side] ?? null,
        ),
      );
    }
    for (const mesh of this.halves) {
      const yours = shown.mine === mesh.userData.side;
      mesh.material.opacity = near(
        mesh.material.opacity,
        this.strength * (shown.counts ? 0.5 : yours ? 0.62 : 0.4),
        reduced ? 1 : share,
      );
    }
    this.words.forEach((mesh, side) => {
      const at = shown.at[side];
      const y = floor(at.x, at.z) + 0.045;
      for (const layer of [mesh, this.shades[side]]) {
        layer.material.opacity = this.strength;
        lay(layer, 0, { x: at.x, y, z: at.z }, WORDS.width, WORDS.depth, -yaw);
      }
    });
    this.lit.count = Math.min(LIT, shown.lit.length);
    shown.lit.slice(0, LIT).forEach((at, index) => {
      const y = floor(at.x, at.z) + 0.03;
      lay(this.lit, index, { x: at.x, y, z: at.z }, 2.5, 2.5, 0);
      this.lit.setColorAt(index, paintedColour(at.side ? '#d3edf6' : '#ffe9b4'));
    });
    this.flush(this.lit);
  }

  dispose() {
    const materials = new Set<Material & { map?: Texture | null }>();
    this.group.traverse((object) => {
      if (object instanceof InstancedMesh) object.dispose();
      if (object instanceof Mesh) materials.add(object.material as Material);
    });
    for (const material of materials) {
      material.map?.dispose();
      material.dispose();
    }
    this.plane.dispose();
    this.group.removeFromParent();
  }
}
