import { expect } from '@playwright/test';
import type { TutorialDriver } from './tutorial-depth-run';

/**
 * One real learner decision at the Quiz night table: a lettered answer (rotating
 * by step, since the projection never says which is right), or Next question
 * after a reveal, or Reveal now when the learner has answered and the bots
 * are still thinking. Only this learner's own offered actions are read.
 */
export const playQuizNightDecision: TutorialDriver = async (page, before, step) => {
  const table = page.locator('#tutorial-game-table');
  const actions = before.game!.actions;
  const answers = actions.filter((option) => option.action.type === 'answer');
  if (answers.length) {
    const option = answers[step % answers.length];
    const letter = 'ABCD'[Number(option.action.choice)];
    const button = table.getByRole('button', { name: `${letter}. ${option.label}`, exact: true });
    await expect(button).toBeEnabled();
    await button.click();
    return;
  }
  const name = actions.some((option) => option.action.type === 'next')
    ? 'Next question'
    : 'Reveal now';
  const button = table.getByRole('button', { name, exact: true });
  await expect(button).toBeEnabled();
  await button.click();
};
