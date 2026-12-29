import type { Object3D, Raycaster } from 'three';
import { KOI, deckEdge, gardenPlan, isStone, isWater, koiAt, moon, shore } from './model/garden';
import { salon } from './model/layout';
import { paintGarden } from './moonlit-garden';
import { RoomGround } from './room-ground';

/** The paper moon over the pool. The water reflects it where it hangs. */
export const paperMoon = { x: moon.x, y: 1.5, z: moon.z, r: 0.56 };

const coats = [
  ['#fff1df', '#f2562c'],
  ['#ffb23c', '#fff0cf'],
  ['#f4642f', '#fff3e2'],
  ['#fff1df', '#39404c'],
  ['#f7843a', '#fff0d8'],
  ['#fff4e6', '#ef4f2f'],
  ['#e9c777', '#a8662c'],
  ['#fbe9da', '#f0683a'],
] as const;

/** The garden's floor and pond, ready to join the landmark's group. */
export class GardenWater {
  private readonly ground: RoomGround;

  constructor(parent: Object3D) {
    const { bounds } = salon;
    const canvas = document.createElement('canvas');
    canvas.width = window.innerWidth < 800 ? 1536 : 2048;
    canvas.height = Math.round((canvas.width * 2) / 3);
    paintGarden(canvas);
    this.ground = new RoomGround({
      bounds,
      canvas,
      light: '/lounge/garden/ground-light.webp',
      water: {
        shore,
        deck: deckEdge,
        stone: isStone,
        deep: '#0e3b45',
        glow: paperMoon,
        lamps: gardenPlan.lamps,
        stream: -4,
        fish: Array.from({ length: KOI }, (_, i) => ({ coat: coats[i][0], mark: coats[i][1] })),
      },
    });
    this.ground.mesh.position.z -= parent.position.z;
    parent.add(this.ground.mesh);
  }

  update(seconds: number, amount: number) {
    this.ground.update(seconds, amount, (i) => koiAt(i, seconds, amount));
  }

  owns(part: Object3D) {
    return part === this.ground.mesh;
  }

  /** A tap on open water feeds the koi. Paths and decking are still for walking. */
  hit(raycaster: Raycaster) {
    const at = raycaster.intersectObject(this.ground.mesh, false)[0]?.point;
    return !!at && isWater(at.x, at.z);
  }

  dispose() {
    this.ground.mesh.removeFromParent();
    this.ground.dispose();
  }
}
