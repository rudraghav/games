import { expect, test } from '@playwright/test';

// Both games run wholly in the browser: no room, no sign-in and no server.
test.use({ trace: 'off', video: 'off' });

const games = [
  { id: 'cinder-cross', name: 'Cinder Cross', start: 'Play solo', resume: 'Resume' },
  { id: 'tanker-yard', name: 'Tanker Yard', start: 'Hold the dhaba', resume: 'Keep fighting' },
];

for (const game of games) {
  test(`${game.name} opens from the games home, fires, pauses, resumes and goes back`, async ({
    page,
  }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const touch = !!info.project.use.hasTouch;
    if (touch) await page.setViewportSize({ width: 320, height: 700 });
    // The game follows what last touched it, so a phone must tap: a click would bring mouse controls.
    const press = (name: string) => {
      const button = page.getByRole('button', { name, exact: true });
      return touch ? button.tap() : button.click();
    };
    const pause = () => (touch ? press('Pause') : page.keyboard.press('KeyP'));

    await page.goto('/');
    await page.locator(`a[href="/games/${game.id}"]`).first().click();
    await expect(page.getByRole('heading', { name: game.name, exact: true })).toBeVisible();
    await press(game.start);

    const rounds = page.locator('.fp-gun b');
    await expect(rounds).toHaveText('24');
    if (touch) await press('Fire');
    else await page.keyboard.press('Space');
    await expect(rounds).toHaveText('23');

    await pause();
    await expect(page.getByRole('heading', { name: 'Paused', exact: true })).toBeVisible();
    await press(game.resume);
    await expect(page.getByRole('heading', { name: 'Paused', exact: true })).toBeHidden();
    if (!touch) {
      // Space held from firing into a screen must not press the button that takes the focus.
      await page.keyboard.down('Space');
      await pause();
      await page.keyboard.down('Space');
      await page.keyboard.up('Space');
      await expect(page.getByRole('heading', { name: 'Paused', exact: true })).toBeVisible();
      await page.keyboard.press('Space');
      await expect(page.getByRole('heading', { name: 'Paused', exact: true })).toBeHidden();
    }
    await pause();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    await page.getByRole('link', { name: 'Games', exact: true }).click();
    await expect(page).toHaveURL(/\/#games$/);
    await expect(page.locator('canvas.fp-world')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
