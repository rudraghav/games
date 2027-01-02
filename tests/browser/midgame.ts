import { expect, type Page } from '@playwright/test';
import type { MidgameScenario } from '../../apps/web/src/stories/generated/midgame-scenarios';

/** Opens the local review page that shows any saved mid-game table. */
export async function openMidgame(page: Page): Promise<void> {
  await page.goto('/design/midgame');
  await expect(page.getByRole('heading', { name: 'Mid-game workspace review' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** Chooses a saved table and waits for it, so no check reads the previous one. */
export async function showScenario(
  page: Page,
  { id, game }: Pick<MidgameScenario, 'id' | 'game'>,
): Promise<void> {
  await page.getByRole('combobox', { name: 'Game', exact: true }).selectOption(game);
  await page.getByRole('combobox', { name: 'Mid-game scenario', exact: true }).selectOption(id);
  await expect(page.locator('.midgame-review-table')).toHaveAttribute('data-midgame', id);
}
