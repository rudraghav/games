import * as T from 'three';
import {
  addMesh,
  addTurnedMesh,
  between,
  box,
  cylinder,
  glowing,
  keepSeparate,
  surface,
  type Random,
} from './yard-kit';
import type { Surfaces } from './yard-surfaces';

const TUBE_POWER = 11;
const FIRE_POWER = 60;
const SUN_POWER = 1150;
const MUZZLE_FADE_PER_SECOND = 900;

function addTubeLight(scene: T.Scene, paper: T.Material) {
  const glass = glowing(0xd9ffe9, 2.2);
  keepSeparate(
    addTurnedMesh(
      scene,
      cylinder(0.018, 0.018, 1.15, 12),
      glass,
      [1, 2.8, -1.9],
      [0, 0, Math.PI / 2 - 0.2],
    ),
  );
  addTurnedMesh(scene, box(1.25, 0.05, 0.07), paper, [1, 2.85, -1.9], [0, 0, -0.2]);
  const light = new T.PointLight(0xd2f0e0, TUBE_POWER, 8, 1.55);
  light.position.set(1, 2.6, -1.85);
  scene.add(light);
  return { glass, light };
}

function addHangingLamp(scene: T.Scene, iron: T.Material) {
  addMesh(scene, cylinder(0.01, 0.01, 0.5, 6), iron, [-1.2, 2.8, 3.1]);
  addMesh(
    scene,
    new T.ConeGeometry(0.22, 0.16, 20, 1, true),
    surface(0x1f5a55, 0.4, 0.4, { side: T.DoubleSide }),
    [-1.2, 2.5, 3.1],
  );
  const bulb = new T.SphereGeometry(0.05, 12, 10);
  keepSeparate(addMesh(scene, bulb, glowing(0xffb765, 4), [-1.2, 2.44, 3.1], false));
  const light = new T.PointLight(0xffa35a, 9, 7.5, 1.55);
  light.position.set(-1.2, 2.3, 3.1);
  scene.add(light);
}

// The burning tanker, seen as one shadow-casting beam through the front of the room.
function addSun(scene: T.Scene) {
  const sun = new T.SpotLight(0xff7a2c, SUN_POWER, 42, 0.52, 0.5, 1.55);
  sun.position.set(-1.2, 3.9, -13.2);
  sun.target.position.set(0.1, 0.4, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0015;
  sun.shadow.camera.near = 2;
  scene.add(sun, sun.target);
  return sun;
}

export type YardLights = {
  // Firelight close to the front windows.
  near: T.PointLight;
  sun: T.SpotLight;
};

export function addLights(
  scene: T.Scene,
  { paper, iron }: Surfaces,
  fireClock: { value: number },
  random: Random,
) {
  const tube = addTubeLight(scene, paper);
  addHangingLamp(scene, iron);
  const sun = addSun(scene);
  const near = new T.PointLight(0xff7a30, FIRE_POWER, 14, 1.6);
  near.position.set(-1, 1.6, -9.5);
  scene.add(near);
  scene.add(new T.HemisphereLight(0x6d8a86, 0x3a2012, 1.3));
  const muzzleFlash = new T.PointLight(0xffc27a, 0, 9, 1.5);
  scene.add(muzzleFlash);

  let tubeLevel = 1;
  let tubeTimer = 2;

  function nextTubeDelay() {
    if (tubeLevel < 1) return between(random, 0.04, 0.12);
    return random() < 0.5 ? between(random, 0.05, 0.2) : between(random, 2, 7);
  }

  // Flickers the fire and the failing tube, and fades the muzzle flash.
  function glowStep(seconds: number, time: number) {
    fireClock.value = time;
    const flicker =
      0.88 +
      Math.sin(time * 11) * 0.05 +
      Math.sin(time * 23.7) * 0.04 +
      Math.sin(time * 5.1) * 0.05;
    near.intensity = FIRE_POWER * flicker;
    sun.intensity = SUN_POWER * flicker;
    tubeTimer -= seconds;
    if (tubeTimer < 0) {
      tubeLevel = tubeLevel < 1 ? 1 : 0.5;
      tubeTimer = nextTubeDelay();
    }
    tube.light.intensity = TUBE_POWER * tubeLevel;
    tube.glass.color.setRGB(0.7 * 2.2 * tubeLevel, 2.2 * tubeLevel, 1.8 * tubeLevel);
    muzzleFlash.intensity = Math.max(0, muzzleFlash.intensity - seconds * MUZZLE_FADE_PER_SECOND);
  }

  const lights: YardLights = { near, sun };
  return { lights, muzzleFlash, glowStep };
}
