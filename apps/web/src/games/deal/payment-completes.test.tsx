import { describe, expect, it } from 'vitest';
import { dealDetails } from '@games/api-client';
import { mapRoom } from '@games/api-client/mappers';
import { dealScenarios } from '@/stories/generated/deal-scenarios';
import { paymentCompletes, paymentSelection } from './presentation';

function payment(id: string) {
  const match = mapRoom(dealScenarios.find((item) => item.id === id)!.room).game!;
  const details = dealDetails(match.detail);
  const pay = match.actions.find((option) => option.value.type === 'pay')!;
  const completes = (selected: string[]) =>
    paymentCompletes(details, pay, paymentSelection(details.paymentBundles, selected));
  return { details, pay, completes };
}

// The dock's Pay button and the payment editor's Pay button both ask this one rule.
describe('When a Deal payment can be sent', () => {
  it('needs enough selected value when the bill can be covered', () => {
    const { details, pay, completes } = payment('payment-exact');
    const values = new Map(
      pay.eligibleCards.map((id) => [id, paymentSelection(details.paymentBundles, [id]).amount]),
    );
    const short = pay.eligibleCards.find((id) => values.get(id)! < details.paymentAmount)!;
    expect(completes([])).toBe(false);
    expect(completes([short])).toBe(false);
    expect(completes(pay.eligibleCards)).toBe(true);
    expect(completes([...pay.eligibleCards, pay.eligibleCards[0]])).toBe(false);
  });

  it('takes everything when the bill cannot be covered, and nothing less', () => {
    const { details, pay, completes } = payment('payment-insolvent');
    const all = paymentSelection(details.paymentBundles, pay.eligibleCards);
    expect(all.amount).toBeLessThan(details.paymentAmount);
    expect(completes([])).toBe(false);
    expect(completes(pay.eligibleCards)).toBe(true);
    expect(completes(pay.eligibleCards.slice(1))).toBe(false);
  });
});
