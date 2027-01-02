import { Flame, MessageCircle, Zap } from 'lucide-react';
import type { TruthOrDareDetails, TruthOrDareKind } from '@games/api-client';

/** Each kind is named in words and drawn with its own icon, never by colour alone. */
export const promptKinds: Record<TruthOrDareKind, { label: string; Icon: typeof Flame }> = {
  truth: { label: 'Truth', Icon: MessageCircle },
  dare: { label: 'Dare', Icon: Zap },
  burning: { label: 'Burning building', Icon: Flame },
};

/** How a turn ended, without its points: the table and the TV place those differently. */
export function resultLine(
  result: Pick<NonNullable<TruthOrDareDetails['lastResult']>, 'kind' | 'outcome'>,
  name: string,
) {
  if (result.outcome === 'passed')
    return `${name} passed on the ${promptKinds[result.kind].label.toLowerCase()}`;
  if (result.outcome === 'assigned') return `${name} chose three fates`;
  return result.kind === 'truth' ? `${name} answered the truth` : `${name} did the dare`;
}
