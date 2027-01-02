/** Every body the shared rig can move. */
export type EnemyKind = 'walker' | 'runner' | 'brute' | 'charger' | 'spitter' | 'boss';

// Stride is the distance per step cycle in the sprite views. In the rig,
// cadence scales the joint solver's speed-dependent contact frequency.
// Twist and roll are shoulder angles, never an offset to attack bearings.
export const gaits = {
  walker: { stride: 1.03, cadence: 1, twist: 0.136, roll: 0.155 },
  runner: { stride: 1.31, cadence: 1.15, twist: 0.204, roll: 0.081 },
  spitter: { stride: 1.17, cadence: 0.92, twist: 0.089, roll: 0.174 },
  charger: { stride: 1.46, cadence: 0.95, twist: 0.068, roll: 0.079 },
  brute: { stride: 1.62, cadence: 0.89, twist: 0.083, roll: 0.124 },
  boss: { stride: 1.84, cadence: 0.86, twist: 0.042, roll: 0.069 },
} satisfies Record<EnemyKind, { stride: number; cadence: number; twist: number; roll: number }>;
