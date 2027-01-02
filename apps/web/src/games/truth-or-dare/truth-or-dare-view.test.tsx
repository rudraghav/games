import { expect, it } from 'vitest';
import { resultLine } from './truth-or-dare-view';

it('says how a Truth or Dare turn ended', () => {
  expect(resultLine({ kind: 'truth', outcome: 'done' }, 'You')).toBe('You answered the truth');
  expect(resultLine({ kind: 'dare', outcome: 'done' }, 'Maya')).toBe('Maya did the dare');
  expect(resultLine({ kind: 'burning', outcome: 'assigned' }, 'Maya')).toBe(
    'Maya chose three fates',
  );
  expect(resultLine({ kind: 'burning', outcome: 'passed' }, 'Maya')).toBe(
    'Maya passed on the burning building',
  );
});
