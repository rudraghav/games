import { z } from 'zod';
import type { components } from './generated/schema';

type Wire = components['schemas'];

/** The id of a photo this reader may see, or nothing: then initials are drawn. */
export const photoId = z.string().uuid().nullish().catch(null);

const photo = z.object({
  id: z.string().uuid(),
  // A small square JPEG, checked and cleaned by the server. Never a link to another site.
  image: z.string().regex(/^\/9j[A-Za-z0-9+/]+={0,2}$/),
});

/** Each photo as a picture the page can draw at once, by its id. */
export function mapPhotos(wire: Wire['PhotoList']) {
  return new Map(
    z
      .array(photo)
      .max(12)
      .parse(wire.photos)
      .map(({ id, image }) => [id, `data:image/jpeg;base64,${image}`]),
  );
}
