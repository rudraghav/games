import type { Action, ActionOption } from '@games/api-client';

/** A move the server offers, blank except for what the test sets. */
export const actionOption = (
  label: string,
  value: Partial<Action>,
  rest: Partial<ActionOption> = {},
): ActionOption => ({
  label,
  value: {
    type: '',
    card: '',
    target: '',
    color: '',
    choice: '',
    amount: 0,
    slot: 0,
    cards: [],
    groups: [],
    ...value,
  } as Action,
  input: null,
  minimum: null,
  maximum: null,
  step: 1,
  eligibleCards: [],
  ...rest,
});
