'use client';
import { loadPersonPhotos, personPhoto } from '@/shared/person-photos';
import { cssFont, loadCircleArt, paintCircle, type CircleArt } from './avatar-atlas';
import { PICTURE, groupRows, type KeptGuest, type Night } from './model/party-keepsake';
import { paintHorizon, skies } from './scenery';

/** The party's keepsake: the place, everyone in it and what happened. Drawn on this device and
 * never uploaded. */

const INK = '#fffcf7';
const MARGIN = 84;

/** The largest size, down to `least`, at which this line fits. */
function fit(
  context: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  size: number,
  least: number,
) {
  const room = PICTURE.width - MARGIN * 2;
  for (; size > least; size -= 2) {
    context.font = font(size);
    if (context.measureText(text).width <= room) return text;
  }
  context.font = font(least);
  while (text.length > 1 && context.measureText(text).width > room) text = text.slice(0, -2) + '…';
  return text;
}

export function paintKeepsake(
  context: CanvasRenderingContext2D,
  night: Night,
  art: { circles: CircleArt; heading: string; horizon: CanvasImageSource | null },
  photo: (guest: KeptGuest) => CanvasImageSource | null,
) {
  const { width, height } = PICTURE;
  const [ground] = skies[night.place];
  context.fillStyle = ground;
  context.fillRect(0, 0, width, height);
  if (art.horizon) context.drawImage(art.horizon, 0, 0, width, 900);
  const dusk = context.createLinearGradient(0, 560, 0, 890);
  dusk.addColorStop(0, ground + '00');
  dusk.addColorStop(1, ground);
  context.fillStyle = dusk;
  context.fillRect(0, 560, width, height - 560);
  // The place falls into shade below, so the words always read.
  const shade = context.createLinearGradient(0, 380, 0, height);
  shade.addColorStop(0, '#17110d00');
  shade.addColorStop(0.42, '#17110dd9');
  shade.addColorStop(1, '#17110df2');
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
  // The words stand on the lower edge, however few there are, and the faces in what is left.
  const base = height - MARGIN - 172 - (Math.max(1, night.lines.length) - 1) * 66;
  const drop = (base - 950) / 2;
  const spots = groupRows(night.guests.length);
  night.guests.forEach((guest, index) => {
    const spot = spots[index];
    if (!spot) return;
    paintCircle(
      context,
      spot.x,
      spot.y + drop,
      spot.diameter,
      {
        name: guest.name,
        avatar: guest.avatar,
        picture: null,
        frame: guest.frame,
        photo: photo(guest),
      },
      art.circles,
    );
  });
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.fillStyle = INK;
  const title = fit(context, night.title, (size) => `500 ${size}px ${art.heading}`, 92, 48);
  context.fillText(title, MARGIN, base);
  context.globalAlpha = 0.78;
  context.font = `500 32px ${art.circles.font}`;
  context.fillText(night.date, MARGIN, base + 56);
  context.globalAlpha = 0.28;
  context.fillRect(MARGIN, base + 100, width - MARGIN * 2, 2);
  context.globalAlpha = 1;
  night.lines.forEach((line, index) => {
    const text = fit(context, line, (size) => `600 ${size}px ${art.circles.font}`, 40, 26);
    context.fillText(text, MARGIN, base + 172 + index * 66);
  });
}

function draw(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export async function drawKeepsake(night: Night) {
  const [circles] = await Promise.all([
    loadCircleArt(),
    loadPersonPhotos(night.guests.map((guest) => guest.photo)),
  ]);
  const heading = cssFont('--font-heading', 'Georgia, serif');
  await Promise.all([
    document.fonts?.load?.(`500 92px ${heading}`),
    document.fonts?.load?.(`600 40px ${circles.font}`),
  ]).catch(() => undefined);
  const canvas = draw(PICTURE.width, PICTURE.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser can’t draw the picture.');
  const horizon = draw(PICTURE.width, 900);
  paintHorizon(horizon, night.place);
  paintKeepsake(context, night, { circles, heading, horizon }, (guest) => personPhoto(guest.photo));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('This browser can’t save the picture.');
  return URL.createObjectURL(blob);
}
