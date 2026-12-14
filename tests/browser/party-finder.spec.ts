import { expect, test } from '@playwright/test';

const opener = 'Find a game for your group';

test('party finder matches the whole group and carries the seat count to setup', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const writes: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === 'POST' && (path.endsWith('/v1/rooms') || path.endsWith('/play')))
      writes.push(path);
  });
  await page.goto('/games/uno');
  const trigger = page.getByRole('button', { name: opener });
  await trigger.click();
  const picker = page.getByRole('dialog', { name: 'Games for your group' });
  const players = picker.getByRole('combobox', { name: 'Players' });
  const minutes = picker.getByRole('combobox', { name: 'Time available' });
  await expect(players).toHaveValue('4');
  await expect(picker.getByRole('link')).toHaveCount(4);
  await picker.getByRole('button', { name: /^Show \d+ more/ }).click();
  await expect(picker.getByRole('link', { name: /^Truth or Dare/ })).toContainText(
    'Optional 18+ edition',
  );
  await players.selectOption('20');
  await expect(picker.getByRole('link')).toHaveCount(2);
  await minutes.selectOption('15');
  await expect(picker.getByRole('status')).toContainText('No game fits 20 players');
  await expect(picker.getByRole('link')).toHaveCount(0);
  await picker.getByRole('button', { name: 'Show all lengths' }).click();
  await expect(minutes).toBeFocused();
  await minutes.selectOption('20');
  await expect(picker.getByRole('link')).toHaveCount(1);
  const quiz = picker.getByRole('link', { name: /^Quiz night/ });
  await expect(quiz).toHaveAttribute('href', '/games/quiz-night?players=20');
  await quiz.click();
  await expect(page).toHaveURL(/\/games\/quiz-night\?players=20$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('20 players selected', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Play with friends' }).click();
  const seats = page.getByRole('combobox', { name: 'Seats', exact: true });
  await expect(seats).toHaveValue('20');
  await seats.selectOption('12');
  await expect(seats).toHaveValue('12');
  expect(writes).toEqual([]);
});

test('finder fits small screens, restores focus, and skips private titles', async ({
  page,
}, info) => {
  await page.goto('/games/uno?players=100');
  const open = page.getByRole('button', { name: opener });
  await open.click();
  const picker = page.getByRole('dialog', { name: 'Games for your group' });
  const players = picker.getByRole('combobox', { name: 'Players' });
  await expect(players).toHaveValue('4');
  for (const width of info.project.name === 'phone' ? [320, 390] : [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 740 });
    expect(await picker.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const bounds = await players.boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await open.press('Enter');
  await players.selectOption('7');
  await picker.getByRole('button', { name: 'Set up Uno for 7' }).click();
  await expect(page.getByRole('combobox', { name: 'Seats', exact: true })).toHaveValue('7');
  await page.keyboard.press('Escape');
  await page.goto('/games/tarot');
  await expect(page.getByRole('heading', { name: 'Pop Tarot', exact: true })).toBeVisible();
  await expect(open).toHaveCount(0);
});
