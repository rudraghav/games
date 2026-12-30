'use client';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Avatar } from '@games/ui';

/** One canvas holds every circle in the room: 8 × 8 cells, sharp enough for a face up close. */
export const ATLAS_COLUMNS = 8;
export const ATLAS_CELL = 256;
export const ATLAS_CELLS = ATLAS_COLUMNS * ATLAS_COLUMNS;
/** The avatar's diameter inside its cell; the frame drawing is 36% wider, as in `rewards.css`. */
export const DIAMETER = 152;
export const CENTRE_Y = 140;

// On the map a guest without a photo is a solid colour with light letters, so people stand out
// from pale stone and from each other. Two shades of each avatar colour, picked by name.
const solid: Record<number, [string, string]> = {
  0: ['#4d6550', '#2b7672'],
  1: ['#a93835', '#c75b3c'],
  2: ['#94712f', '#b06d17'],
  3: ['#69506d', '#40608f'],
};
const shadeOf = (name: string) => [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 2;

export interface AtlasPerson {
  name: string;
  avatar: number;
  picture: number | null;
  frame: string | null;
  /** Their real photo, already loaded (`shared/person-photos.ts`). */
  photo?: CanvasImageSource | null;
  /** Your own camera, shown the way a mirror would. */
  mirrored?: boolean;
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

/** The earned frames a circle can wear (`Avatar`'s `frame`). */
const FRAME_KINDS = ['frame-gold', 'frame-laurel', 'frame-flame', 'frame-confetti', 'frame-crown'];

/** A font stack from one of the site's font variables (`--font-body`, `--font-heading`). */
export function cssFont(variable: string, fallback: string) {
  const family = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return family ? `${family}, ${fallback}` : fallback;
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

/** What painting a circle needs: the earned frames, the portraits sheet (if any) and the font. */
export interface CircleArt {
  frames: Map<string, HTMLImageElement>;
  portraits: HTMLImageElement | null;
  font: string;
}

/** The earned frames and the body font, for painting circles outside the room (the photo booth). */
export async function loadCircleArt(): Promise<CircleArt> {
  const [frames] = await Promise.all([frameImages(FRAME_KINDS), document.fonts?.ready]);
  return { frames, portraits: null, font: cssFont('--font-body', 'sans-serif') };
}

/**
 * Paint one person's circle centred on (cx, cy): an ivory edge, their photo (or their
 * colour and initials), and the frame they earned. Everything scales with `diameter`; the room's circles
 * are `DIAMETER` across, and the photo booth paints the same circle larger.
 */
export function paintCircle(
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  diameter: number,
  person: AtlasPerson,
  art: CircleArt,
) {
  // The edge and letters were drawn for a 76 px circle; everything grows from that.
  const k = diameter / 76;
  const radius = diameter / 2;
  const ground = (solid[person.avatar % 4] ?? solid[0])[shadeOf(person.name)];
  // The ivory edge keeps a circle readable on red carpet and dark teak alike.
  context.beginPath();
  context.arc(cx, cy, radius + 4 * k, 0, Math.PI * 2);
  context.fillStyle = '#fffcf7';
  context.fill();
  context.save();
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.clip();
  context.fillStyle = person.picture === null ? ground : '#f6f3ed';
  context.fillRect(cx - radius, cy - radius, diameter, diameter);
  if (person.photo) {
    context.imageSmoothingQuality = 'high';
    // Photos are already square. A camera is cut to its middle square.
    const video = 'videoWidth' in person.photo ? person.photo : null;
    if (video) {
      const side = Math.min(video.videoWidth, video.videoHeight);
      if (person.mirrored) {
        context.translate(cx * 2, 0);
        context.scale(-1, 1);
      }
      context.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, cx - radius, cy - radius, diameter, diameter);
    } else context.drawImage(person.photo, cx - radius, cy - radius, diameter, diameter);
  } else if (person.picture !== null && art.portraits) {
    context.drawImage(art.portraits, person.picture * 128, 0, 128, 128, cx - radius - 2 * k, cy - radius, diameter + 4 * k, diameter + 4 * k);
  } else {
    context.fillStyle = '#fffcf7';
    context.font = `600 ${30 * k}px ${art.font}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(initials(person.name), cx, cy + k);
  }
  context.restore();
  const frame = person.frame ? art.frames.get(person.frame) : null;
  if (frame) {
    const box = diameter * 1.36 * 1.24;
    context.drawImage(frame, cx - box / 2, cy - box / 2, box, box);
  }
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
      frameImages(FRAME_KINDS),
      loadImage(portraitUrl).catch(() => null),
      document.fonts?.ready,
    ]);
    this.frames = frames;
    this.portraits = portraits;
    this.font = cssFont('--font-body', 'sans-serif');
  }

  get art(): CircleArt {
    return { frames: this.frames, portraits: this.portraits, font: this.font };
  }

  /** Paint one person into a cell. Cheap enough to call when someone new arrives. */
  draw(cell: number, person: AtlasPerson) {
    const context = this.context;
    const left = (cell % ATLAS_COLUMNS) * ATLAS_CELL;
    const top = Math.floor(cell / ATLAS_COLUMNS) * ATLAS_CELL;
    context.clearRect(left, top, ATLAS_CELL, ATLAS_CELL);
    paintCircle(context, left + ATLAS_CELL / 2, top + CENTRE_Y, DIAMETER, person, this.art);
  }
}
