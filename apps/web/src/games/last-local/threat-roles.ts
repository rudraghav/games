import type { EnemyKind } from './types';

/** One colour per enemy type, for words and hit numbers. */
export const roles: Record<EnemyKind, { color: string }> = {
  walker: { color: '#c3ccbd' },
  runner: { color: '#ff4d42' },
  spitter: { color: '#a6ff4f' },
  charger: { color: '#ff9626' },
  brute: { color: '#c795ff' },
  boss: { color: '#fff1cf' },
};

/** The list in How to play. Open Field has only three of the types. */
export function roleKey(field: boolean) {
  const lines: [EnemyKind, string, string][] = [
    ['walker', 'Walker', 'slow, dangerous in a crowd'],
    ['runner', 'Runner', 'fast, cuts you off'],
    ['spitter', 'Spitter', 'shoots from a distance'],
    ['charger', 'Charger', 'stops, then rushes in a line'],
    ['brute', 'Brute', 'slow, tough and hits hard'],
  ];
  return lines
    .filter(([kind]) => !field || kind === 'walker' || kind === 'runner' || kind === 'brute')
    .map(([, name, job]) => `<b>${name}</b> · ${job}`)
    .join('<br>');
}
