import { expect } from '@playwright/test';
import { roomAs } from './helpers';
import type { TutorialDriver } from './tutorial-depth-run';

/**
 * One real learner decision at the Would you rather table: a side (A or B by
 * step), a guess of the majority, then Lock in; or Next prompt after a reveal.
 */
export const playWouldRatherDecision: TutorialDriver = async (page, before, step) => {
  const table = page.locator('#tutorial-game-table');
  const actions = before.game!.actions;
  if (actions.some((option) => option.action.type === 'next_prompt')) {
    await table.getByRole('button', { name: 'Next prompt', exact: true }).click();
    return;
  }
  const side = step % 2 ? 'B' : 'A';
  await table.getByRole('button', { name: new RegExp(`^${side}: `) }).click();
  await table.getByRole('button', { name: `Most pick ${side}`, exact: true }).click();
  await table.getByRole('button', { name: 'Lock in', exact: true }).click();
};

/**
 * One real learner decision at the Two truths table. Writing is one decision:
 * three statements typed into their fields, the lie chosen, Lock in, then a
 * wait until the server shows the set locked. After that: a vote (rotating by
 * step), Reveal now while the bots think, or Next player.
 */
export const playTwoTruthsDecision: TutorialDriver = async (page, before, step) => {
  const table = page.locator('#tutorial-game-table');
  const actions = before.game!.actions;
  const has = (type: string) => actions.some((option) => option.action.type === type);
  if (has('write') || has('lock')) {
    const lines = ['I learnt to swim at forty.', 'I have met a real astronaut.', 'I hate mangoes.'];
    for (const [slot, text] of lines.entries()) {
      const field = table.getByRole('textbox', { name: `Statement ${slot + 1}`, exact: true });
      await field.fill(text);
      await field.blur();
    }
    await table.getByRole('radio', { name: 'Statement 3 is the lie', exact: true }).check();
    await table.getByRole('button', { name: 'Lock in', exact: true }).click();
    await expect
      .poll(
        async () =>
          ((await roomAs(page, before.id)).game!.detail.own as { locked: boolean } | null)?.locked,
        { timeout: 30000 },
      )
      .toBe(true);
    return;
  }
  const votes = actions.filter((option) => option.action.type === 'vote');
  if (votes.length) {
    const option = votes[step % votes.length];
    await table
      .getByRole('button', { name: `I think this is the lie: ${option.label}`, exact: true })
      .click();
    return;
  }
  const name = has('next') ? 'Next player' : 'Reveal now';
  const button = table.getByRole('button', { name, exact: true });
  await expect(button).toBeEnabled();
  await button.click();
};
