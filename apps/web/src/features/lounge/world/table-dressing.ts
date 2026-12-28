/**
 * The changing dress of each salon table, drawn over the static furniture: a cloth while a
 * table waits for players or plays, a few cards in the middle while it plays, and a warm pool
 * of light on the rug. Six tables, so plain meshes (one draw each) are cheap enough; all share
 * four textures. The centrepiece steps aside while cards are out.
 */
import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
} from 'three';
import { gameById } from '@games/api-client/catalog';
import type { TableSpot } from './model/layout';
import type { SpecTable } from './model/scene-spec';
import { callsForPlayers, clothFor, poolOpacity, tableLook, type Cloth, type TableLook } from './model/table-look';
import { STEAM_FRAMES, steamFrame, steamSpot } from './model/room-life';

export interface DressingTextures {
  cloths: Record<Cloth, Texture>;
  cards: Texture;
  glow: Texture;
  /** Codex's steam flipbook (four 64 px cells, each a 56 px pose inside a 4 px gutter). */
  steam: Texture;
}

/** A tea tray in the middle of a table: where its steam rises from. */
export interface Tray {
  spot: string;
  x: number;
  z: number;
  size: number;
  turn: number;
}

interface Steam {
  spot: string;
  sprite: Sprite;
  texture: Texture;
  phase: number;
}

interface Dress {
  spot: TableSpot;
  cloth: Mesh;
  cards: Mesh;
  pool: Mesh;
  poolMaterial: MeshBasicMaterial;
  phase: number;
  look: TableLook | null;
  family: string | null;
}

function familyOf(gameId: string) {
  try {
    return gameById(gameId).family;
  } catch {
    return null;
  }
}

export class TableDressing {
  readonly group = new Group();
  private readonly dresses: Dress[];
  private readonly clothMaterials: Record<Cloth, MeshLambertMaterial>;
  private readonly cardsMaterial: MeshLambertMaterial;
  private readonly plane = new PlaneGeometry(1, 1);
  private readonly steams: Steam[];

  constructor(
    spots: TableSpot[],
    textures: DressingTextures,
    size: { table: number; height: number; rug: number },
    /** Shows or hides the centrepiece in the middle of a table. */
    private readonly setCentre: (spot: string, shown: boolean) => void,
    trays: Tray[] = [],
    surfaceY: (p: TableSpot) => number = () => 0,
  ) {
    // Steam over each tea tray's pot: a small sprite stepping through Codex's four poses.
    this.steams = trays.map((tray, index) => {
      const texture = textures.steam.clone();
      texture.repeat.set(56 / 256, 56 / 64);
      texture.offset.set(4 / 256, 1 - 60 / 64);
      const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.8 }));
      const at = steamSpot(tray);
      sprite.center.set(0.5, 0);
      sprite.position.set(at.x, size.height + 0.4, at.z);
      sprite.scale.set(0.5, 0.5, 1);
      sprite.renderOrder = 8;
      this.group.add(sprite);
      return { spot: tray.spot, sprite, texture, phase: index * 0.37 };
    });
    const surface = (map: Texture, offset: number) =>
      new MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: offset });
    this.clothMaterials = {
      cards: surface(textures.cloths.cards, -3),
      board: surface(textures.cloths.board, -3),
      party: surface(textures.cloths.party, -3),
    };
    this.cardsMaterial = surface(textures.cards, -4);
    this.dresses = spots.map((spot, index) => {
      const floor = surfaceY(spot);
      const flat = (mesh: Mesh, y: number, width: number) => {
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(spot.x, floor + y, spot.z);
        mesh.scale.set(width, width, 1);
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return mesh;
      };
      // The cloth covers the plain wood inside the table's inlaid border.
      const cloth = flat(new Mesh(this.plane, this.clothMaterials.cards), size.height + 0.006, size.table * 0.74);
      cloth.renderOrder = 6;
      const cards = flat(new Mesh(this.plane, this.cardsMaterial), size.height + 0.01, size.table * 0.44);
      cards.rotation.z = index * 0.9;
      cards.renderOrder = 7;
      // Pulled toward the camera past the rug (which has its own depth offset), or the rug hides it.
      const poolMaterial = new MeshBasicMaterial({
        map: textures.glow, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3,
      });
      const pool = flat(new Mesh(this.plane, poolMaterial), 0.03, size.rug * 0.95);
      pool.renderOrder = 3;
      return { spot, cloth, cards, pool, poolMaterial, phase: index * 1.3, look: null, family: null };
    });
  }

  /** Follow each table's room; the light breathes every frame while a game is on. */
  update(tables: SpecTable[], now: number, reducedMotion: boolean) {
    const seconds = now / 1000;
    for (const dress of this.dresses) {
      const room = tables.find((table) => table.spot.id === dress.spot.id)?.room ?? null;
      const look = tableLook(room);
      const family = room ? familyOf(room.gameId) : null;
      if (look !== dress.look || family !== dress.family) {
        dress.look = look;
        dress.family = family;
        dress.cloth.visible = look !== 'free';
        dress.cloth.material = this.clothMaterials[clothFor(family)];
        dress.cards.visible = look === 'playing';
        dress.pool.visible = look !== 'free';
        this.setCentre(dress.spot.id, look !== 'playing');
      }
      if (dress.pool.visible) dress.poolMaterial.opacity = poolOpacity(look, seconds, dress.phase, reducedMotion, callsForPlayers(room));
    }
  }

  /**
   * The tea steams while its tray is on the table (it steps aside while cards are out); too
   * small to read zoomed out, so it shows only in the room and close up. Under reduced motion
   * it holds its first pose.
   */
  steam(now: number, reducedMotion: boolean, shown: boolean) {
    for (const steam of this.steams) {
      const look = this.dresses.find((dress) => dress.spot.id === steam.spot)?.look ?? 'free';
      steam.sprite.visible = shown && look !== 'playing';
      if (!steam.sprite.visible) continue;
      const frame = steamFrame(now, steam.phase, reducedMotion);
      steam.texture.offset.x = (4 + 64 * Math.min(frame, STEAM_FRAMES - 1)) / 256;
    }
  }

  dispose() {
    this.plane.dispose();
    for (const material of [...Object.values(this.clothMaterials), this.cardsMaterial]) material.dispose();
    for (const dress of this.dresses) dress.poolMaterial.dispose();
    for (const steam of this.steams) {
      steam.texture.dispose();
      (steam.sprite.material as SpriteMaterial).dispose();
    }
  }
}
