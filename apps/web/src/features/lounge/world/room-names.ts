import type { PerspectiveCamera, Scene } from 'three';
import type { Destination } from '@/shared/lounge-path';
import type { LoungeWorld } from './lounge-world';
import { nameAt, placeNames } from './model/place-names';
import type { Spot, TopDownPlan } from './model/top-down';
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

/** In a room seen from above the name stands just past the far edge of its object. */
const overhead = (spot: Spot): Entry => ({
  name: spot.name,
  at: (yaw) => {
    const back = (Math.abs(Math.sin(yaw)) > 0.5 ? spot.sign.w : spot.sign.d) / 2;
    return { x: spot.sign.x - Math.sin(yaw) * back, y: 0, z: spot.sign.z - Math.cos(yaw) * back };
  },
  always: true,
  tap: { kind: 'spot', id: spot.id, at: { x: spot.x, z: spot.z } },
});

/** Every place name in one room: where each one stands, and what a tap on it means. */
export class RoomNames {
  private readonly entries: Entry[];
  private readonly signs: PlaceSigns;

  constructor(world: LoungeWorld, plan: TopDownPlan | null, scene: Scene) {
    this.entries = plan
      ? plan.spots.map(overhead)
      : placeNames(world.zone.id as Destination).map((place) => ({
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
      plan ? 'day' : 'night',
    );
    scene.add(this.signs.mesh);
  }

  /**
   * `room` is how far into the room view the camera is: 0 on the whole map, 1 in the room. On the
   * map no name covers `self`, your own picture.
   */
  update(
    camera: PerspectiveCamera,
    size: { width: number; height: number },
    view: { ppu: number; yaw: number; room: number; self?: Box },
  ) {
    const place = (i: number) => {
      const { at, always } = this.entries[i];
      return { ...at(view.yaw), shown: always ? 1 : 1 - view.room };
    };
    this.signs.update(camera, size, signPixels(view.ppu), place, view.room < 0.5 ? view.self : undefined);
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
