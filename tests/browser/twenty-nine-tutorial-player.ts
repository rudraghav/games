import type { components } from '../../packages/api-client/src/generated/schema';
import type { TutorialDriver } from './tutorial-depth-run';

type Card = components['schemas']['CardView'];

/**
 * One real 29 decision through the phone table: deal on, set a trump aside and
 * confirm it, bid the offered minimum once and pass after that, declare the pair,
 * ask for the trump on odd steps, or else tap the first legal card (one tap plays it).
 */
export const playTwentyNineDecision: TutorialDriver = async (page, before, step) => {
  const game = before.game!;
  const table = page.locator('#tutorial-game-table');
  const of = (type: string) => game.actions.filter((option) => option.action.type === type);
  const hand = game.hand as Card[];
  const tap = async (id: string) => {
    const card = hand.find((item) => item.id === id)!;
    await table
      .getByRole('group', { name: 'Your hand', exact: true })
      .getByRole('button', { name: card.label, exact: true })
      .click();
  };
  const press = (name: string) => table.getByRole('button', { name, exact: true }).click();
  const [next] = of('next_round');
  const [trump] = of('choose_trump');
  const [bid] = of('bid');
  const [pair] = of('declare_pair');
  const [ask] = of('ask_trump');
  if (next) return press(next.label);
  if (trump) {
    await tap(trump.action.card!);
    return press(trump.label);
  }
  if (bid && step === 1) return press(`Bid ${bid.minimum}`);
  if (of('skip').length) return press('Pass');
  if (pair) return press(pair.label);
  if (ask && step % 2) return press(ask.label);
  await tap(of('play')[0].action.card!);
};
