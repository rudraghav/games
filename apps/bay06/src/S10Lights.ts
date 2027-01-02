import * as T from 'three';
import { patchSignature } from './ArchParts';
import { splitReviewedParts } from './FactorySpoiler';
import { headlampTint } from './Optics';
import type { Car } from './model';

// Both sealed beams were packed by material, with opaque trim covering
// the fluted inner faces. Only the outer glass describes the lamp socket.
export function bindS10Lights(body: T.Group, id: string) {
  if (id !== 'ches-10' || body.getObjectByName('headlight_s10_pair')) return false;
  for (const [name, signature] of [
    ['trim_8', 3558739062],
    ['chrome_4', 781181143],
    ['glass_0', 2724675972],
    ['trim_14', 2644185365],
  ] as const) {
    const node = body.getObjectByName(name);
    if (!(node instanceof T.Mesh) || patchSignature(node, node) !== signature) return false;
  }
  return splitReviewedParts(body, [
    [
      'trim_8',
      31833,
      17216,
      2165833539,
      {
        headlight_s10_pair: [16993, 17206],
        s10_prisms: [15988, 16993, 17206, 17213],
      },
    ],
    ['chrome_4', 8400, 15614, 3832248203, { s10_bowls: [7899, 10543, 15604, 15606] }],
    [
      'glass_0',
      8343,
      7067,
      1975907770,
      { s10_bulbs: [2020, 2410, 4399, 4814, 7052, 7053, 7061, 7062] },
    ],
    [
      'trim_14',
      6243,
      7892,
      1300405687,
      {
        s10_shields: [3074, 3412, 6262, 6605],
        s10_sockets: [3412, 3765, 6605, 6989, 7888, 7889],
      },
    ],
  ]);
}

export function dressS10Lights(body: T.Group, c: Car) {
  if (c.model !== 'ches-10') return;
  const [cover, prisms, bowls, bulbs, shields, sockets] = [
    'headlight_s10_pair',
    's10_prisms',
    's10_bowls',
    's10_bulbs',
    's10_shields',
    's10_sockets',
  ].map((name) => body.getObjectByName(name) as T.Mesh | undefined);
  if (!cover || !prisms || !bowls || !bulbs || !shields || !sockets) return;
  const stock = c.headlightStyle === 'Stock';
  for (const node of [cover, prisms, bowls, bulbs, shields, sockets]) {
    node.userData.tab = 'Lights';
    node.visible = stock || node === bowls;
  }
  if (!stock) {
    // Reuse the exact recess as a black liner behind smaller replacement units.
    bowls.material = new T.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.82,
      side: T.DoubleSide,
    });
    return;
  }

  const tint = headlampTint(c);
  const clear = c.lensTint === 'Clear';
  const optic = (color: number, metalness: number, roughness: number, glow: number) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
      emissive: tint,
      emissiveIntensity: c.lamps ? glow : 0,
    });
  sockets.material = optic(0x31363b, 0.53, 0.34, 0);
  bulbs.material = optic(0xfff2d8, 0.58, 0.11, 4.2);
  shields.material = optic(0xcbd2d9, 0.77, 0.21, 2.5);
  bowls.material = optic(0xdbe2ea, 0.91, 0.17, 0.62);
  prisms.material = new T.MeshStandardMaterial({
    color: 0xe1edf8,
    metalness: 0.63,
    roughness: 0.16,
    emissive: tint,
    emissiveIntensity: c.lamps ? 0.86 : 0,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  prisms.renderOrder = 2;
  cover.material = new T.MeshPhysicalMaterial({
    color: clear ? 0xdbe4ed : tint,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    roughness: 0.12,
    metalness: 0.1,
    envMapIntensity: 0.78,
    transparent: true,
    opacity: clear ? 0.19 : 0.52,
    depthWrite: false,
  });
  cover.renderOrder = 3;
}
