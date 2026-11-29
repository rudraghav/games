'use client';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Avatar } from '@games/ui';

/** One canvas holds every circle in the room: 8 × 8 cells of 128px. */
export const ATLAS_COLUMNS = 8;
export const ATLAS_CELL = 128;
export const ATLAS_CELLS = ATLAS_COLUMNS * ATLAS_COLUMNS;
/** The avatar's diameter inside its cell; the frame drawing is 36% wider, as in `rewards.css`. */
export const DIAMETER = 76;
export const CENTRE_Y = 70;

// The avatar colours from theme.css (`.avatar[data-avatar]`): ground, then ink.
export const palette: Record<number, [string, string]> = {
  0: ['#e3e9dd', '#4d6550'],
  1: ['#f3ded4', '#a93835'],
  2: ['#eee5d2', '#a78442'],
  3: ['#e9deea', '#69506d'],
};

export interface AtlasPerson {
  name: string;
  avatar: number;
  picture: number | null;
  frame: string | null;
}

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'G'
  );
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

/**
 * Draw the shared `Avatar` frame once per kind, by rendering the real component off-screen and
 * turning its SVG into an image, so the world shows the same earned frames as the rest of Games.
 */
async function frameImages(kinds: string[]) {
  // Never inside React's own commit: wait for a fresh task first.
  await new Promise((resolve) => setTimeout(resolve, 0));
  const host = document.createElement('div');
  const root = createRoot(host);
  const images = new Map<string, HTMLImageElement>();
  try {
    for (const kind of kinds) {
      flushSync(() => root.render(<Avatar name="A" frame={kind} />));
      const svg = host.querySelector('.avatar-frame svg');
      if (!svg) continue;
      const markup = svg.outerHTML
        .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="248" height="248"')
        .replace('viewBox="0 0 100 100"', 'viewBox="-12 -12 124 124"');
      images.set(kind, await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`));
    }
  } finally {
    setTimeout(() => root.unmount(), 0);
  }
  return images;
}

export class AvatarAtlas {
  readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private frames = new Map<string, HTMLImageElement>();
  private portraits: HTMLImageElement | null = null;
  private font = 'sans-serif';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = ATLAS_COLUMNS * ATLAS_CELL;
    this.canvas.height = ATLAS_COLUMNS * ATLAS_CELL;
    this.context = this.canvas.getContext('2d')!;
  }

  async load(portraitUrl: string) {
    const [frames, portraits] = await Promise.all([
      frameImages(['frame-gold', 'frame-laurel', 'frame-flame', 'frame-confetti', 'frame-crown']),
      loadImage(portraitUrl).catch(() => null),
      document.fonts?.ready,
    ]);
    this.frames = frames;
    this.portraits = portraits;
    const body = getComputedStyle(document.documentElement).getPropertyValue('--font-body').trim();
    this.font = body ? `${body}, sans-serif` : 'sans-serif';
  }

  /** Paint one person into a cell. Cheap enough to call when someone new arrives. */
  draw(cell: number, person: AtlasPerson) {
    const context = this.context;
    const left = (cell % ATLAS_COLUMNS) * ATLAS_CELL;
    const top = Math.floor(cell / ATLAS_COLUMNS) * ATLAS_CELL;
    const cx = left + ATLAS_CELL / 2;
    const cy = top + CENTRE_Y;
    const radius = DIAMETER / 2;
    context.clearRect(left, top, ATLAS_CELL, ATLAS_CELL);
    const [ground, ink] = palette[person.avatar % 4] ?? palette[0];
    // The ivory edge keeps a circle readable on red carpet and dark teak alike.
    context.beginPath();
    context.arc(cx, cy, radius + 4, 0, Math.PI * 2);
    context.fillStyle = '#fffcf7';
    context.fill();
    context.save();
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = person.picture === null ? ground : '#f6f3ed';
    context.fillRect(cx - radius, cy - radius, DIAMETER, DIAMETER);
    if (person.picture !== null && this.portraits) {
      context.drawImage(this.portraits, person.picture * 128, 0, 128, 128, cx - radius - 2, cy - radius, DIAMETER + 4, DIAMETER + 4);
    } else {
      context.fillStyle = ink;
      context.font = `600 30px ${this.font}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(initials(person.name), cx, cy + 1);
    }
    context.restore();
    const frame = person.frame ? this.frames.get(person.frame) : null;
    if (frame) {
      const box = DIAMETER * 1.36 * 1.24;
      context.drawImage(frame, cx - box / 2, cy - box / 2, box, box);
    }
  }
}
