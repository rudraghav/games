import {
  AdditiveBlending,
  DataTexture,
  Group,
  LinearFilter,
  PointLight,
  Sprite,
  SpriteMaterial,
  type PerspectiveCamera,
} from 'three';
import { finishes, model } from './weapon-model';
import type { Gun } from './model';

export type WeaponPose = {
  gun: Gun;
  upgraded: boolean;
  kick: number;
  reload: number;
  aim: number;
  time: number;
  walk: number;
  speed: number;
};

function muzzle() {
  const data = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const i = (x + y * 64) * 4;
      const r = Math.hypot(x - 32, y - 32) / 32;
      const a = Math.atan2(y - 32, x - 32);
      const ray = Math.pow(0.5 + 0.5 * Math.sin(7 * a + Math.sin(3 * a)), 6);
      const alpha = Math.max(0, 1 - r) ** 2;
      data[i] = 255;
      data[i + 1] = Math.max(78, 239 - r * 264);
      data[i + 2] = Math.max(13, 183 - r * 321);
      data[i + 3] = Math.min(255, 255 * alpha * (0.41 + ray * 2.66 + Math.max(0, 1 - 3.7 * r)));
    }
  const map = new DataTexture(data, 64, 64);
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return new Sprite(
    new SpriteMaterial({
      map,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
}

export function createWeapon(camera: PerspectiveCamera) {
  const rig = new Group(),
    materials = finishes(),
    flash = muzzle(),
    light = new PointLight(0xffb56b, 0, 1.25, 2);
  const guns = {
    rifle: model('rifle', materials),
    pistol: model('pistol', materials),
    shotgun: model('shotgun', materials),
  };
  const all = Object.values(guns);
  rig.add(...all.map((g) => g.root), flash, light);
  rig.scale.setScalar(0.001);
  camera.add(rig);
  let previous: Gun | undefined;
  let change = 0;
  return (pose: WeaponPose) => {
    const { gun, upgraded, kick, reload, aim, time, walk, speed } = pose;
    if (previous && previous !== gun) change = time + 0.27;
    previous = gun;
    const m = guns[gun],
      pistol = gun === 'pistol',
      shotgun = gun === 'shotgun';
    for (const g of all) g.root.visible = g === m;
    if (m.forged) m.forged.visible = upgraded;
    // Recoil, lateral weight transfer, cheek weld and a two-stage reload.
    // The fronts of all three sights end at the same optical axis.
    if (change - time > 0.27) change = 0;
    const holster = Math.max(0, (change - time) / 0.27);
    const tilt = Math.sin(reload * Math.PI);
    const swap = Math.sin(Math.max(0, Math.min(1, (reload - 0.1) / 0.72)) * Math.PI);
    const hip = 1 - aim * (1 - tilt);
    const sway = Math.sin(4.3 * walk) * speed,
      bounce = Math.cos(8.6 * walk) * speed;
    const fire = kick * (shotgun ? 1.42 : 1) * (1 + hip) * 0.5;
    const side = Math.min(1, camera.aspect * 0.91);
    const x =
      hip * ((pistol ? 0.117 : 0.191) * side + sway * 0.009 + Math.sin(time * 2.6) * 0.002) +
      tilt * 0.012;
    const y =
      -(pistol ? 0.055 : 0.087) -
      hip * ((pistol ? 0.111 : 0.126) + 0.006 * bounce + 0.002 * Math.sin(time * 2.1)) -
      0.26 * holster;
    const z = pistol ? -0.39 : -0.355;
    rig.position.set(
      x,
      y + 0.012 * fire - 0.033 * tilt,
      z - 0.031 * hip + 0.054 * fire - 0.062 * tilt,
    );
    rig.rotation.set(
      0.104 * hip + 0.107 * fire + 0.26 * tilt - 0.42 * holster,
      0.17 * hip * side - 0.111 * tilt - 0.009 * fire,
      -0.052 * hip + 0.66 * tilt + 0.023 * sway * hip - 0.035 * fire,
      'YXZ',
    );
    m.bolt.position.z =
      kick * (pistol ? 35 : 48) +
      Math.max(0, Math.sin(5 * Math.PI * (reload - 0.7))) * Number(reload > 0.7) * 27;
    m.magazine.position.set(-23 * swap, -228 * swap, -12 * swap);
    m.hand.position.set(
      (pistol ? 0 : 37) * tilt,
      -(pistol ? 209 : 81) * swap,
      (pistol ? 32 : 137) * tilt + (shotgun ? Math.sin(kick * Math.PI) * 75 : 0),
    );

    const flame = Math.min(1, Math.max(0, (kick - 0.53) * 2.5));
    flash.visible = flame > 0;
    flash.material.rotation = time * 21;
    flash.material.opacity = flame;
    flash.scale.setScalar((shotgun ? 421 : 302) * (0.53 + 0.47 * flame));
    flash.position.set(0, pistol ? 11 : shotgun ? 16 : 4, m.barrel - 28);
    light.position.set(-95, 122, m.barrel + 97);
    light.intensity = 0.21 * flame;
  };
}
