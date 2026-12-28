import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  type Texture,
} from 'three';
import type { Zone } from './model/layout';
import { lampFlicker } from './model/room-life';
import { paintedColour } from './salon-colour';
import { crop } from './salon-walls';

/**
 * The fireplace nook, the jukebox and the guestbook's stand (house-party plan B5, B6, B8), from
 * Codex's sheets.
 *
 * The nook is a painting standing against the north wall, facing the wide-screen camera head
 * on, as the doorway faces the turned phone's. Its firebox is painted empty so the fire can
 * burn in it: four poses at 125 ms each (the first, held, under reduced motion), with a glow
 * and a warm pool on the floor that waver like the lamps. The jukebox stands against the east
 * wall, unlit until there is music (B6 waits for the owner's choice of source).
 *
 * Every number below comes from Codex's placement notes, in full-cell pixels: the nook's floor
 * pin (256, 499) on its 512 px painting; the fire's pin (254, 416) on that painting, its 128 px
 * cell shown 180 px wide, with its own pin at (64, 117); the jukebox's pin (127, 369) on each
 * 256 × 384 cell.
 */

export interface NookTextures {
  nook: Texture;
  fire: Texture;
  jukebox: Texture;
  /** The guestbook's stand (B8): two 256 px cells, plain and with a glint on the page. */
  guestbook: Texture;
  /** The soft radial glow the lamps use. */
  glow: Texture;
}

const FIRE_FRAME_MS = 125;
/** How far in front of the painted wall the nook stands, so the two never fight. */
const FACE = 0.06;
/** Lamp flicker index for the fire: its own rhythm, not any lamp's. */
const FIRE_FLICKER = 7;

export class SalonNook {
  readonly group = new Group();
  private readonly fire?: Texture;
  private readonly stand: Texture;
  private lit = false;
  private readonly glow?: MeshBasicMaterial;
  private readonly pool?: MeshBasicMaterial;
  private readonly disposables: { dispose(): void }[] = [];
  private shown = -1;

  constructor(zone: Zone, textures: NookTextures) {
    const plane = this.keep(new PlaneGeometry(1, 1));
    const { nook, jukebox, guestbook, bounds } = zone;
    if (zone.id === 'salon') {
      // Pixels on the 512 px painting to world units.
      const unit = nook.width / 512;
      const wall = bounds.minZ + FACE;

      // The painting, its 4 px gutter left out, standing on its floor pin.
      crop(textures.nook, { width: 512, height: 512 }, { x: 4, y: 4, w: 504, h: 504 });
      const painting = new Mesh(plane, this.keep(new MeshLambertMaterial({ map: textures.nook, transparent: true, alphaTest: 0.5 })));
      painting.scale.set(504 * unit, 504 * unit, 1);
      painting.position.set(nook.x, (504 / 2 - (508 - 499)) * unit, wall);
      painting.renderOrder = 2;

      // The fire: a 128 px cell shown 180 px wide on the painting, its pin on the firebox's floor.
      this.fire = textures.fire;
      crop(this.fire, { width: 512, height: 128 }, { x: 4, y: 4, w: 120, h: 120 });
      const cellUnit = (180 / 128) * unit;
      const flames = new Mesh(
        plane,
        this.keep(new MeshBasicMaterial({ map: this.fire, transparent: true, depthWrite: false, color: paintedColour('#ffffff') })),
      );
      const pinY = (499 - 416) * unit;
      flames.scale.set(120 * cellUnit, 120 * cellUnit, 1);
      // The cell's crop ends at 124 px; its pin (117) is 7 px above that, its centre 60.
      flames.position.set(nook.x + (254 - 256) * unit, pinY + (120 / 2 - (124 - 117)) * cellUnit, wall + 0.02);
      flames.renderOrder = 3;

      // Its light: a glow flat on the painting (a camera-facing sprite would lean back through
      // it and show a straight cut) and a warm pool on the floor in front of the hearth.
      this.glow = this.keep(
        new MeshBasicMaterial({ map: textures.glow, color: paintedColour('#ffb35c'), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.6 }),
      );
      const halo = new Mesh(plane, this.glow);
      halo.position.set(nook.x, pinY + 0.85, wall + 0.04);
      halo.scale.set(3.6, 3, 1);
      halo.renderOrder = 4;
      this.pool = this.keep(
        new MeshBasicMaterial({ map: textures.glow, color: paintedColour('#ffa64d'), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.4 }),
      );
      const pool = new Mesh(plane, this.pool);
      pool.rotation.x = -Math.PI / 2;
      pool.scale.set(6.5, 4.2, 1);
      pool.position.set(nook.x, 0.016, wall + 1.9);
      pool.renderOrder = 3;

      this.group.add(painting, flames, halo, pool);
    }

    // The jukebox, unlit, facing west from the east wall, on its floor pin.
    crop(textures.jukebox, { width: 512, height: 384 }, { x: 4, y: 4, w: 248, h: 376 });
    const boxUnit = jukebox.height / 384;
    const cabinet = new Mesh(plane, this.keep(new MeshLambertMaterial({ map: textures.jukebox, transparent: true, alphaTest: 0.5 })));
    cabinet.scale.set(248 * boxUnit, 376 * boxUnit, 1);
    cabinet.position.set(bounds.maxX - 0.58, (376 / 2 - (380 - 369)) * boxUnit, jukebox.z);
    cabinet.rotation.y = -Math.PI / 2;
    cabinet.renderOrder = 2;

    // The guestbook's stand (B8), facing west from the east wall just south of the door, on its
    // floor pin (124, 237) in each 256 px cell (Codex's sidecar).
    this.stand = textures.guestbook;
    crop(this.stand, { width: 512, height: 256 }, { x: 4, y: 4, w: 248, h: 248 });
    const standUnit = guestbook.height / 256;
    const lectern = new Mesh(plane, this.keep(new MeshLambertMaterial({ map: this.stand, transparent: true, alphaTest: 0.5 })));
    lectern.scale.set(248 * standUnit, 248 * standUnit, 1);
    lectern.position.set(bounds.maxX - 0.58, (248 / 2 - (252 - 237)) * standUnit, guestbook.z);
    lectern.rotation.y = -Math.PI / 2;
    lectern.renderOrder = 2;

    this.group.add(cabinet, lectern);
  }

  private keep<T extends { dispose(): void }>(item: T) {
    this.disposables.push(item);
    return item;
  }

  /** Whether the stand shows its lit page now (for checks). */
  get guestbookLit() {
    return this.lit;
  }

  /** The stand's page glints (its second cell) once someone has signed the guestbook today. */
  lightGuestbook(lit: boolean) {
    if (lit === this.lit) return;
    this.lit = lit;
    this.stand.offset.x = (lit ? 260 : 4) / 512;
  }

  /** The fire's pose and light for this frame: still (its first pose) under reduced motion. */
  update(now: number, reducedMotion: boolean, lamps: number) {
    if (!this.fire || !this.glow || !this.pool) return;
    const frame = reducedMotion ? 0 : Math.floor(now / FIRE_FRAME_MS) % 4;
    if (frame !== this.shown) {
      this.shown = frame;
      this.fire.offset.x = (frame * 128 + 4) / 512;
    }
    const flicker = lampFlicker(now / 1000, FIRE_FLICKER, reducedMotion);
    this.glow.opacity = Math.min(1, 0.5 + lamps * 0.35) * flicker;
    this.pool.opacity = Math.min(0.75, 0.25 + lamps * 0.3) * flicker;
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
  }
}
