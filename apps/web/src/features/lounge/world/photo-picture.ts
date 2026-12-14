'use client';
import { cssFont, loadCircleArt, paintCircle, type AtlasPerson, type CircleArt } from './avatar-atlas';
import {
  CAPTION_AREA,
  CAPTION_INK,
  PICTURE_BACKDROP,
  PICTURE_SIZE,
  fitNames,
  photoAlt,
  photoDate,
  photoFileName,
  ringSpots,
} from './model/photo';

/**
 * The photo booth's picture (house-party B9), drawn on this device and never uploaded: Codex's
 * carved frame, everyone in the photo round its ring, and their names and the date on the
 * teak strip below. Saved as a JPEG for the save and share buttons.
 */

/** Codex's frame, fetched only when a picture is drawn (it is not one of the room's textures). */
export const FRAME_URL = '/photo-booth/frame.webp';

export interface Picture {
  blob: Blob;
  /** An object URL for the blob; revoke it when the picture is closed. */
  url: string;
  alt: string;
  fileName: string;
  names: string[];
  date: string;
}

export interface PictureArt {
  frame: CanvasImageSource;
  circles: CircleArt;
  /** The date's font stack (the site's heading face). */
  heading: string;
}

/**
 * Paint the picture on a 1080 px square: the salon's dusk behind the frame's cut corners, the
 * frame, one circle per person round the ring (in the order given), then the names line (shrunk,
 * then shortened, to fit) and the date, in cream on the teak strip.
 */
export function paintPicture(context: CanvasRenderingContext2D, art: PictureArt, people: readonly AtlasPerson[], date: string) {
  context.fillStyle = PICTURE_BACKDROP;
  context.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
  context.drawImage(art.frame, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
  ringSpots(people.length).forEach((spot, index) => paintCircle(context, spot.x, spot.y, spot.diameter, people[index], art.circles));
  const names = fitNames(
    people.map((person) => person.name),
    (text, size) => {
      context.font = `500 ${size}px ${art.circles.font}`;
      return context.measureText(text).width;
    },
  );
  const middle = CAPTION_AREA.x + CAPTION_AREA.w / 2;
  context.fillStyle = CAPTION_INK;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `500 ${names.size}px ${art.circles.font}`;
  context.fillText(names.text, middle, CAPTION_AREA.y + 31);
  context.font = `500 22px ${art.heading}`;
  context.fillText(date, middle, CAPTION_AREA.y + 67);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The photo frame didn’t load. Check your connection.'));
    image.src = src;
  });
}

let art: Promise<PictureArt> | null = null;

/** The frame, the circles' art and both fonts, loaded once (and again after a failure). */
function pictureArt() {
  art ??= (async () => {
    const heading = cssFont('--font-heading', 'Georgia, serif');
    const [frame, circles] = await Promise.all([loadImage(FRAME_URL), loadCircleArt()]);
    // The date's face may not be on the page yet: load it before drawing with it.
    await Promise.all([document.fonts?.load?.(`500 22px ${heading}`), document.fonts?.load?.(`500 34px ${circles.font}`)]).catch(() => undefined);
    return { frame, circles, heading };
  })().catch((error: unknown) => {
    art = null;
    throw error;
  });
  return art;
}

/** Draw the picture of these people, called at `sentAt` (the server's clock, in seconds). */
export async function takePicture(people: readonly AtlasPerson[], sentAt: number, zone: { id: string; name: string }): Promise<Picture> {
  const loaded = await pictureArt();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PICTURE_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser can’t draw the picture.');
  const date = photoDate(sentAt);
  paintPicture(context, loaded, people, date);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  if (!blob) throw new Error('This browser can’t save the picture.');
  const names = people.map((person) => person.name);
  return { blob, url: URL.createObjectURL(blob), alt: photoAlt(names, date, zone.id === 'salon' ? undefined : zone.name), fileName: photoFileName(sentAt, zone.id), names, date };
}
