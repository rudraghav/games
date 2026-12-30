import { asianStreets } from './street-asia';
import { bazaarStreets } from './street-bazaar';
import { europeStreets } from './street-europe';
import type { Street } from './street-kit';
import { worldStreets } from './street-world';

export const streetSets: Record<string, Street> = {
  ...asianStreets,
  ...europeStreets,
  ...worldStreets,
  ...bazaarStreets,
};
