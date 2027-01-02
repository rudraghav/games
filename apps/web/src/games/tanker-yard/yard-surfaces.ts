import * as T from 'three';
import { between, surface, type Random } from './yard-kit';

type Pen = CanvasRenderingContext2D;
type Paint = (pen: Pen, width: number, height: number, random: Random) => void;

type TextureOptions = {
  repeat?: [across: number, down: number];
  // Roughness and bump maps hold plain numbers, not colours.
  isColor?: boolean;
};

// Close enough to a full turn for a ragged outline or a ripple.
const ROUGH_TURN = 6.28;

export function paintTexture(
  random: Random,
  width: number,
  height: number,
  paint: Paint,
  { repeat = [1, 1], isColor = true }: TextureOptions = {},
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot paint the yard textures.');
  paint(pen, width, height, random);
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = T.RepeatWrapping;
  texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 8;
  if (isColor) texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function fillAll(pen: Pen, width: number, height: number, fill: string | CanvasGradient) {
  pen.fillStyle = fill;
  pen.fillRect(0, 0, width, height);
}

function fillSquareAround(
  pen: Pen,
  x: number,
  y: number,
  radius: number,
  fill: string | CanvasGradient,
) {
  pen.fillStyle = fill;
  pen.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

// Soft dark blotches under a fine black and white speckle.
function addGrime(pen: Pen, width: number, height: number, blotches: number, random: Random) {
  for (let i = 0; i < blotches; i++) {
    const radius = between(random, 4, width / 7);
    const x = random() * width;
    const y = random() * height;
    const blotch = pen.createRadialGradient(x, y, 0, x, y, radius);
    blotch.addColorStop(0, `rgba(0,0,0,${between(random, 0.03, 0.16)})`);
    blotch.addColorStop(1, 'rgba(0,0,0,0)');
    fillSquareAround(pen, x, y, radius, blotch);
  }
  for (let i = 0; i < (width * height) / 14; i++) {
    const ink = random() > 0.5 ? '255,255,255' : '0,0,0';
    pen.fillStyle = `rgba(${ink},${random() * 0.09})`;
    pen.fillRect(random() * width, random() * height, 1.6, 1.6);
  }
}

const paintGlow: Paint = (pen) => {
  const glow = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.18, 'rgba(255,255,255,.42)');
  glow.addColorStop(0.5, 'rgba(255,255,255,.1)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  fillAll(pen, 128, 128, glow);
};

const paintScratchedMetal: Paint = (pen, width, height, random) => {
  fillAll(pen, width, height, '#888');
  addGrime(pen, width, height, 60, random);
  for (let i = 0; i < 70; i++) {
    pen.strokeStyle = `rgba(230,230,230,${random() * 0.25})`;
    pen.beginPath();
    const x = random() * width;
    const y = random() * height;
    pen.moveTo(x, y);
    pen.lineTo(x + between(random, -30, 30), y + between(random, -8, 8));
    pen.stroke();
  }
};

function addPeeledPlaster(pen: Pen, width: number, height: number, random: Random) {
  const corners = 9;
  for (let i = 0; i < 90; i++) {
    const bare = random() > 0.5 ? '120,104,84' : '60,50,42';
    pen.fillStyle = `rgba(${bare},${between(random, 0.1, 0.45)})`;
    pen.beginPath();
    const x = random() * width;
    const y = random() * height;
    for (let corner = 0; corner < corners; corner++) {
      const angle = (corner / corners) * ROUGH_TURN;
      const reach = between(random, 5, 36);
      pen.lineTo(x + Math.cos(angle) * reach * 1.3, y + Math.sin(angle) * reach);
    }
    pen.fill();
  }
}

function addWaterStreaks(pen: Pen, width: number, height: number, random: Random) {
  for (let i = 0; i < 46; i++) {
    const x = random() * width;
    const y = random() * height * 0.5;
    const length = between(random, 40, 320);
    const streak = pen.createLinearGradient(0, y, 0, y + length);
    streak.addColorStop(0, 'rgba(14,10,8,.5)');
    streak.addColorStop(1, 'rgba(14,10,8,0)');
    pen.fillStyle = streak;
    pen.globalAlpha = 0.3;
    for (let run = 0; run < 6; run++) {
      pen.fillRect(
        x + between(random, -7, 7),
        y,
        between(random, 2, 9),
        length * between(random, 0.5, 1),
      );
    }
    pen.globalAlpha = 1;
  }
}

// Cream above, teal below, a red line between them and soot under the ceiling.
const paintPlaster: Paint = (pen, width, height, random) => {
  fillAll(pen, width, height, '#c9bd9c');
  pen.fillStyle = '#2f7f7c';
  pen.fillRect(0, height * 0.56, width, height * 0.44);
  pen.fillStyle = '#8f2f22';
  pen.fillRect(0, height * 0.545, width, height * 0.018);
  addPeeledPlaster(pen, width, height, random);
  addWaterStreaks(pen, width, height, random);
  const soot = pen.createLinearGradient(0, 0, 0, height * 0.42);
  soot.addColorStop(0, 'rgba(8,6,5,.85)');
  soot.addColorStop(1, 'rgba(8,6,5,0)');
  fillAll(pen, width, height, soot);
  addGrime(pen, width, height, 60, random);
};

function addCracks(pen: Pen, width: number, height: number, random: Random) {
  for (let i = 0; i < 16; i++) {
    pen.strokeStyle = 'rgba(12,8,6,.8)';
    pen.lineWidth = between(random, 1, 3);
    pen.beginPath();
    let x = random() * width;
    let y = random() * height;
    pen.moveTo(x, y);
    for (let bend = 0; bend < 7; bend++) {
      x += between(random, -40, 40);
      y += between(random, -40, 40);
      pen.lineTo(x, y);
    }
    pen.stroke();
  }
}

const paintFloorTiles: Paint = (pen, width, height, random) => {
  const tiles = 8;
  const tileWidth = width / tiles;
  const tileHeight = height / tiles;
  for (let row = 0; row < tiles; row++) {
    for (let column = 0; column < tiles; column++) {
      const shade = between(random, 0.6, 1.05);
      const clay = (column + row) % 2 ? [84, 46, 37] : [112, 104, 88];
      const [red, green, blue] = clay.map((channel) => Math.trunc(channel * shade));
      const x = (column * width) / tiles;
      const y = (row * height) / tiles;
      pen.fillStyle = `rgb(${red},${green},${blue})`;
      pen.fillRect(x, y, tileWidth, tileHeight);
      pen.strokeStyle = '#15100d';
      pen.lineWidth = 3;
      pen.strokeRect(x, y, tileWidth, tileHeight);
    }
  }
  addCracks(pen, width, height, random);
  addGrime(pen, width, height, 420, random);
  for (let i = 0; i < 34; i++) {
    const radius = between(random, 30, 170);
    const x = random() * width;
    const y = random() * height;
    const stain = pen.createRadialGradient(x, y, 0, x, y, radius);
    const ink = random() > 0.7 ? '48,10,8' : '20,15,12';
    stain.addColorStop(0, `rgba(${ink},.8)`);
    stain.addColorStop(1, 'rgba(20,15,12,0)');
    fillSquareAround(pen, x, y, radius, stain);
  }
};

// Read as roughness: the dark pools are the wet, shiny parts of the floor.
const paintWetPatches: Paint = (pen, width, height, random) => {
  fillAll(pen, width, height, '#b8b8b8');
  for (let i = 0; i < 26; i++) {
    const radius = between(random, 20, 95);
    const x = random() * width;
    const y = random() * height;
    const pool = pen.createRadialGradient(x, y, radius * 0.5, x, y, radius);
    pool.addColorStop(0, 'rgba(26,26,26,.9)');
    pool.addColorStop(1, 'rgba(26,26,26,0)');
    fillAll(pen, width, height, pool);
  }
};

const paintWoodGrain: Paint = (pen, width, height, random) => {
  fillAll(pen, width, height, '#7a5a3a');
  for (let i = 0; i < 80; i++) {
    const ink = random() > 0.6 ? '170,130,90' : '30,18,10';
    pen.strokeStyle = `rgba(${ink},${between(random, 0.15, 0.5)})`;
    pen.lineWidth = between(random, 0.5, 2.4);
    const y = random() * height;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.bezierCurveTo(
      width * 0.3,
      y + between(random, -9, 9),
      width * 0.6,
      y + between(random, -9, 9),
      width,
      y + between(random, -5, 5),
    );
    pen.stroke();
  }
  addGrime(pen, width, height, 20, random);
};

const paintCorrugatedSheet: Paint = (pen, width, height, random) => {
  for (let x = 0; x < width; x++) {
    const shade = 84 + Math.sin((x / width) * ROUGH_TURN * 16) * 42;
    const green = Math.trunc(shade * 0.84);
    const blue = Math.trunc(shade * 0.7);
    pen.fillStyle = `rgb(${shade},${green},${blue})`;
    pen.fillRect(x, 0, 1, height);
  }
  addGrime(pen, width, height, 60, random);
};

const paintDirt: Paint = (pen, width, height, random) => {
  fillAll(pen, width, height, '#6b5a4a');
  addGrime(pen, width, height, 200, random);
};

function scratchedMetalMap(
  random: Random,
  width: number,
  height: number,
  repeat?: [across: number, down: number],
) {
  return paintTexture(random, width, height, paintScratchedMetal, { repeat, isColor: false });
}

export type Surfaces = ReturnType<typeof createSurfaces>;

// Everything used in more than one part of the yard. Each texture draws from the shared random
// sequence, so the order of these statements decides how every later scuff and plank falls.
export function createSurfaces(random: Random) {
  const glow = paintTexture(random, 128, 128, paintGlow);
  const dark = surface(0x161514, 0.6, 0.45);
  const iron = surface(0x3b3835, 0.5, 0.6);
  const brass = surface(0x9a7438, 0.36, 0.85);
  const walnut = surface(0x4f2d19, 0.5, 0.05, {
    bumpMap: scratchedMetalMap(random, 256, 64),
    bumpScale: 0.8,
  });
  const steel = surface(0x50565a, 0.36, 0.88, {
    roughnessMap: scratchedMetalMap(random, 256, 256),
    bumpMap: scratchedMetalMap(random, 256, 256),
    bumpScale: 0.3,
  });
  const woodGrain = paintTexture(random, 512, 64, paintWoodGrain);
  const plank = surface(0xb9a083, 0.78, 0, { map: woodGrain, bumpMap: woodGrain, bumpScale: 2 });
  const tin = surface(0x98a0a0, 0.42, 0.7);
  const red = surface(0xa33322, 0.5);
  const teal = surface(0x2c6a66, 0.7);
  const paper = surface(0xb7ab8d, 0.9);
  return { glow, dark, iron, brass, walnut, steel, woodGrain, plank, tin, red, teal, paper };
}

export function createPlaster(random: Random) {
  const texture = paintTexture(random, 1024, 768, paintPlaster);
  texture.offset.x = random();
  return surface(0xffffff, 0.88, 0, { map: texture, bumpMap: texture, bumpScale: 1.5 });
}

export function createCeilingSheet(random: Random) {
  const texture = paintTexture(random, 512, 128, paintCorrugatedSheet, { repeat: [2, 1] });
  return surface(0x8a7668, 0.6, 0.3, { map: texture, bumpMap: texture, bumpScale: 3 });
}

export function createFloorTiles(random: Random) {
  return surface(0xffffff, 1, 0, {
    map: paintTexture(random, 1024, 1024, paintFloorTiles, { repeat: [2, 2.4] }),
    roughnessMap: paintTexture(random, 512, 512, paintWetPatches, { isColor: false }),
  });
}

export function createDirt(random: Random) {
  return surface(0x2e231b, 0.95, 0, {
    map: paintTexture(random, 512, 512, paintDirt, { repeat: [14, 14] }),
  });
}

export function createTankerHull(random: Random) {
  return surface(0x9b5a2a, 0.55, 0.45, {
    roughnessMap: scratchedMetalMap(random, 256, 256, [3, 2]),
  });
}

export function createSleeveCloth(random: Random) {
  return surface(0x463c30, 0.95, 0, {
    bumpMap: scratchedMetalMap(random, 256, 256, [3, 5]),
    bumpScale: 5,
  });
}
