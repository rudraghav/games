import * as T from 'three';
import { addBoards, addFallenDoor } from './yard-boards';
import { addCarbine } from './yard-carbine';
import { collectResources } from '../arcade-kit/free-scene';
import { addFires } from './yard-fire';
import { addFurniture } from './yard-furniture';
import { addHands } from './yard-hands';
import { createRandom, type Random } from './yard-kit';
import { addLights } from './yard-lights';
import { mergeStill } from './yard-merge';
import { addLorryPark } from './yard-outside';
import { buildRoom } from './yard-room';
import { createSurfaces, type Surfaces } from './yard-surfaces';

const YARD_SEED = 11;

function addPlayerView(scene: T.Scene, surfaces: Surfaces, random: Random) {
  const camera = new T.PerspectiveCamera(68, 1, 0.04, 90);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  const gun = new T.Group();
  camera.add(gun);
  const carbine = addCarbine(gun, surfaces);
  carbine.scale.setScalar(0.95);
  const leftHand = addHands(carbine, random);
  gun.traverse((part) => {
    part.castShadow = false;
    part.frustumCulled = false;
  });
  const fill = new T.PointLight(0xffe6cc, 0.4, 2, 1.6);
  fill.position.set(0.3, 0.35, -0.25);
  camera.add(fill);
  return { camera, gun, leftHand };
}

/**
 * Builds the dhaba, the lorry park outside and the carbine in your hands.
 *
 * `gun` is the group to sway and kick; the carbine itself is its first child, and the muzzle is at
 * (0, 0.02, -0.72) in the carbine's own space.
 */
export function createYard() {
  const random = createRandom(YARD_SEED);
  const scene = new T.Scene();
  scene.background = new T.Color(0x140c08);
  scene.fog = new T.FogExp2(0x24130b, 0.042);

  // The steps below share one random sequence, so their order is part of how the yard looks.
  const surfaces = createSurfaces(random);
  const openings = buildRoom(scene, surfaces, random);
  addFurniture(scene, surfaces, random);
  addLorryPark(scene, surfaces, random);
  const fireClock = addFires(scene, surfaces.glow);
  const { lights, muzzleFlash, glowStep } = addLights(scene, surfaces, fireClock, random);
  const boards = addBoards(openings, surfaces, random);
  addFallenDoor(scene, surfaces);
  mergeStill(scene);
  const { camera, gun, leftHand } = addPlayerView(scene, surfaces, random);

  // Listed now, so dispose() never touches what other modules add to the scene later.
  const resources = collectResources(scene);
  function dispose() {
    for (const resource of resources) resource.dispose();
    resources.clear();
    scene.clear();
  }

  return { scene, camera, gun, leftHand, boards, muzzleFlash, glowStep, lights, dispose };
}

export type Yard = ReturnType<typeof createYard>;
