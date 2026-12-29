import type { EnemyKind } from './types';

/**
 * One edge per enemy type, the same in all three views. In a crowd the edge says what an enemy
 * does before its costume can. Walkers stay quiet so the special ones stand out. The shapes
 * differ too, so nobody has to rely on colour.
 */
export const roles: Record<EnemyKind, { edge: string; width: number; strength: number }> = {
  walker: { edge: '#c3ccbd', width: 0.6, strength: 0.55 },
  runner: { edge: '#ff4d42', width: 1.15, strength: 1 },
  spitter: { edge: '#a6ff4f', width: 1.15, strength: 1 },
  charger: { edge: '#ff9626', width: 1.25, strength: 1 },
  brute: { edge: '#c795ff', width: 1.25, strength: 1 },
  boss: { edge: '#fff1cf', width: 1.1, strength: 1 },
};

/** The key in How to play. Open Field has only three of the types. */
export function roleKey(field: boolean) {
  const lines: [EnemyKind, string, string][] = [
    ['walker', 'Walker', 'slow, dangerous in a crowd'],
    ['runner', 'Runner', 'fast, cuts you off'],
    ['spitter', 'Spitter', 'shoots from a distance'],
    ['charger', 'Charger', 'stops, then rushes in a line'],
    ['brute', 'Brute', 'slow, tough and hits hard'],
  ];
  return lines
    .filter(([kind]) => !field || kind === 'walker' || kind === 'runner' || kind === 'brute')
    .map(([kind, name, job]) => `<b style="color:${roles[kind].edge}">${name}</b> · ${job}`)
    .join('<br>');
}

/** Ordinary walkers wear every colour the special types use, so mix this much grey into them in 3D. */
export const quiet = { color: 0x46545a, share: 0.5 };

const around = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];

/**
 * Paint an edge behind a finished figure in a sprite sheet. It runs once for each cached pose, so
 * a full horde still costs one copy per enemy.
 */
export function outliner(size: number) {
  let scratch: { canvas: HTMLCanvasElement; c: CanvasRenderingContext2D } | undefined;
  return {
    paint(c: CanvasRenderingContext2D, x: number, y: number, kind: EnemyKind, unit: number) {
      const { edge, width, strength } = roles[kind];
      if (!scratch) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        scratch = { canvas, c: canvas.getContext('2d')! };
      }
      const s = scratch.c;
      s.globalCompositeOperation = 'copy';
      s.drawImage(c.canvas, x, y, size, size, 0, 0, size, size);
      s.globalCompositeOperation = 'source-in';
      s.fillStyle = edge;
      s.fillRect(0, 0, size, size);
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.beginPath();
      c.rect(x, y, size, size);
      c.clip();
      c.globalCompositeOperation = 'destination-over';
      c.globalAlpha = strength;
      for (const [dx, dy] of around)
        c.drawImage(scratch.canvas, x + dx * width * unit, y + dy * width * unit);
      c.restore();
    },
    dispose() {
      if (scratch) scratch.canvas.width = scratch.canvas.height = 0;
      scratch = undefined;
    },
  };
}
