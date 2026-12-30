import type { PerspectiveCamera, Scene } from 'three';
import type { Destination } from '@/shared/lounge-path';
import type { LoungeWorld } from './lounge-world';
import { nameAt, placeNames } from './model/place-names';
import { isTopDown } from './model/top-down';
import type { Stop } from './model/venues';
import { PlaceSigns, signPixels, type Box } from './place-signs';

export type NamePick =
  | { kind: 'landmark' }
  | { kind: 'guestbook' }
  | { kind: 'spot'; id: string; at: { x: number; z: number } };

interface Entry {
  name: string;
  at: (yaw: number) => { x: number; y: number; z: number };
  always: boolean;
  tap: NamePick | { stop: Stop };
}

/** Every place name in one room: where each one stands, and what a tap on it means. */
export class RoomNames {
  private readonly entries: Entry[];
  private readonly signs: PlaceSigns;

  constructor(world: LoungeWorld, scene: Scene) {
    this.entries = placeNames(world.zone.id as Destination).map((place) => ({
          name: place.name,
          at: (yaw) => nameAt(place, yaw),
          always: place.always,
          tap:
            typeof place.opens === 'object'
              ? { stop: place.opens }
              : place.opens
                ? { kind: place.opens }
                : { kind: 'spot', id: place.id, at: place.walk },
        }));
    this.signs = new PlaceSigns(
      this.entries.map((entry) => entry.name),
      isTopDown(world.zone.id) ? 'day' : 'night',
    );
    scene.add(this.signs.mesh);
  }

  /**
   * `room` is how far into the room view the camera is: 0 on the whole map, 1 in the room. On the
   * map no name covers `self`, your own picture. In the room a name fades while someone stands on
   * it: whoever is there already knows where they are.
   */
  update(
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    view: { ppu: number; yaw: number; room: number; self?: Box; pictures?: () => Box[] },
  ) {
    const place = (i: number) => {
      const { at, always } = this.entries[i];
      return { ...at(view.yaw), shown: always ? 1 : 1 - view.room };
    };
    const map = view.room < 0.5;
    this.signs.update(camera, size, signPixels(view.ppu), place, map ? view.self : undefined, map ? [] : view.pictures?.());
  }

  /** What a tap here means. A finger that just misses a name still finds it with some `room`. */
  pick(x: number, y: number, room = 0) {
    return this.entries[this.signs.hit(x, y, room)]?.tap ?? null;
  }

  /** The names on screen now, for the labels that must keep clear of them. */
  get boxes() {
    return this.signs.boxes.flatMap((box, i) => (box ? [{ ...box, name: this.entries[i].name }] : []));
  }

  dispose() {
    this.signs.mesh.removeFromParent();
    this.signs.dispose();
  }
}
