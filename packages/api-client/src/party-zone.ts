import { z } from 'zod';

// Ordinary room snapshots only need the zone, not the live party's game catalogue.
export const partyZone = z.enum(['salon', 'terrace', 'garden', 'reef', 'stars', 'dunes', 'frat', 'beach', 'fair', 'lodge']);
