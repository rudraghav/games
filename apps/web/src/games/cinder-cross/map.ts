// Metres, Y up. North is -Z. Rectangles describe both walls and bullet cover.
export type Block = {
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  base: number;
};
const box = (
  name: string,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  base = 0,
): Block => ({ name, x, z, w, d, h, base });
export const edgeX = 18,
  edgeZ = 17;
export const blocks = [
  // Taproom. Two east entrances and a north entrance. Open roof with one-way drops.
  box('west', -15, -2.5, 0.36, 15, 3.6),
  box('north', -13, -10, 4, 0.36, 3.6),
  box('north-e', -6.8, -10, 3.6, 0.36, 3.6),
  box('east-n', -5, -9, 0.36, 2, 3.6),
  box('east-mid', -5, -3, 0.36, 5, 3.6),
  box('east-s', -5, 3.5, 0.36, 3, 3.6),
  box('south-w', -10, 5, 10, 0.36, 3.6),
  box('counter', -12, -3, 1.1, 7, 1.12),
  box('roof', -10, -2.5, 10.35, 15.3, 0.22, 3.38),
  // Low obstacles leave sightlines. The forge is mounted on the west side of the bus.
  box('bus', 1.6, -2, 3.1, 7.8, 2.65),
  box('van', 11, 6, 4.9, 2.4, 1.85),
  box('crates', 10, -10, 3, 2.2, 1.35),
  box('sandbags', -5, 12, 3.5, 1.3, 1.05),
];
export const stairs = box('stairs', -11, 6.5, 8, 2.8, 3.6); // x -15 low, -7 high
export const landing = box('landing', -6, 6.5, 2, 2.8, 3.6); // joins roof
export const gate = box('gate', -14.9, 6.5, 0.22, 2.8, 2.75);
export const stations = [
  { id: 'forge', x: -0.05, z: -2 },
  { id: 'ammo', x: -14.77, z: 2.5 },
  { id: 'shotgun', x: 17.95, z: -4 },
  { id: 'perk', x: -10, z: -9, y: 3.6 },
  { id: 'gate', x: -15.25, z: 6.5 },
] as const;
