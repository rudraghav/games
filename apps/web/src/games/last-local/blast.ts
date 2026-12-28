// World units. A wall can still block line of sight inside either circle.
export const blastRadius = { splash: 2.25, vortex: 3.4 } as const;
export const gravityWindow = 1.8;
export const collapseDamage = 24;
export type Blast = keyof typeof blastRadius | 'both';
