import { beach } from './beach';
import { fair } from './fair';
import { lodge } from './lodge';
import type { TopDownRoom } from './top-down';
import type { TopDownLayout } from './top-down-zone';

/** Every room seen from straight above. */
export const topDown: Record<TopDownRoom, TopDownLayout> = { beach, fair, lodge };
