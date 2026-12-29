/** Cutting a chosen picture down to the small square everyone sees. */

export const PHOTO_SIDE = 256;
/** The server keeps up to 48 KB; stay well inside it. */
const MOST_BYTES = 46 * 1024;

export interface Crop {
  /** The part of the picture in the middle of the circle, from 0 to 1 each way. */
  x: number;
  y: number;
  /** 1 fits the picture's shorter side to the circle; 4 is as close as it goes. */
  zoom: number;
}

export const WHOLE: Crop = { x: 0.5, y: 0.5, zoom: 1 };

/** The square to cut from a picture of this size, always inside its edges. */
export function cropSquare(width: number, height: number, crop: Crop) {
  const side = Math.min(width, height) / Math.min(4, Math.max(1, crop.zoom));
  const within = (middle: number, length: number) =>
    Math.min(length - side, Math.max(0, middle * length - side / 2));
  return { left: within(crop.x, width), top: within(crop.y, height), side };
}

/** The same crop with its middle brought back to where the square really sits. */
export function settled(width: number, height: number, crop: Crop): Crop {
  const zoom = Math.min(4, Math.max(1, crop.zoom));
  const { left, top, side } = cropSquare(width, height, { ...crop, zoom });
  return { x: (left + side / 2) / width, y: (top + side / 2) / height, zoom };
}

/** Draw the square at 256 px and return it as base64 JPEG. Redrawing drops any hidden details. */
export async function photoLetters(
  source: CanvasImageSource,
  width: number,
  height: number,
  crop: Crop,
) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_SIDE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser can’t prepare the photo.');
  const { left, top, side } = cropSquare(width, height, crop);
  context.fillStyle = '#fffcf7';
  context.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, left, top, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
  for (const quality of [0.86, 0.74, 0.6, 0.45, 0.3]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    const letters = url.slice(url.indexOf(',') + 1);
    if (url.startsWith('data:image/jpeg') && letters.length * 0.75 <= MOST_BYTES) return letters;
  }
  throw new Error('This photo is too detailed. Please choose another one.');
}
