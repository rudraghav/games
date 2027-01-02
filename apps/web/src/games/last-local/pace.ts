export type Pace = 'classic' | 'swarm' | 'siege';

/** Also part of the keys that best scores are saved under, so a name must not change. */
export const paceNames: Record<Pace, string> = {
  classic: 'Classic',
  swarm: 'Swarm',
  siege: 'Siege',
};

/** Siege comes first: a siege also has `swarm` set. */
export const paceOf = (s: { swarm: boolean; siege: boolean }): Pace =>
  s.siege ? 'siege' : s.swarm ? 'swarm' : 'classic';
