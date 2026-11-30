import { expect, test } from '@playwright/test';
import { requestAs } from './helpers';

test('Sign in opens a sign-in page that returns to where the person was', async ({ page }) => {
  await page.goto('/games/uno');
  const signIn = page.locator('.site-header').getByRole('link', { name: 'Sign in', exact: true });
  await expect(signIn).toHaveAttribute('href', '/sign-in?next=%2Fgames%2Funo');
  await signIn.click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fgames%2Funo$/);
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true, level: 1 })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Continue with Google', exact: true }),
  ).toBeVisible();
  // Nothing on this page creates a guest player.
  expect((await page.request.get('/api/backend/v1/me')).status()).toBe(401);
  await page.getByRole('link', { name: 'Keep playing as a guest', exact: true }).click();
  await expect(page).toHaveURL(/\/games\/uno$/);
  // Another site, or a link back into sign-in, is never a return address.
  await page.goto('/sign-in?next=https://unrelated.example');
  await expect(
    page.getByRole('link', { name: 'Keep playing as a guest', exact: true }),
  ).toHaveAttribute('href', '/');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});

test('the Google callback returns to the saved page, never to another site', async ({
  page,
  context,
}) => {
  await page.goto('/');
  const origin = new URL(page.url());
  const callback = async (cookie: string | null) => {
    await context.clearCookies({ name: 'games-return' });
    if (cookie !== null)
      await context.addCookies([
        { name: 'games-return', value: cookie, domain: origin.hostname, path: '/' },
      ]);
    const response = await page.request.get('/auth/callback?error=access_denied', {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    expect(response.headers()['cache-control']).toBe('private, no-store');
    return response.headers().location;
  };
  expect(await callback(encodeURIComponent('/lounge'))).toBe(
    '/sign-in?confirmation=canceled&next=%2Flounge',
  );
  expect(await callback(encodeURIComponent('https://unrelated.example/'))).toBe(
    '/profile?confirmation=canceled',
  );
  expect(await callback(encodeURIComponent('//unrelated.example/'))).toBe(
    '/profile?confirmation=canceled',
  );
  expect(await callback(null)).toBe('/profile?confirmation=canceled');
});

test('profile offers Google sign-in and a canceled callback preserves the player', async ({
  page,
}) => {
  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Your profile', exact: true })).toBeVisible();
  const account = page.getByRole('region', { name: 'Your Games account', exact: true });
  await expect(
    account.getByRole('button', { name: 'Continue with Google', exact: true }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'Your name', exact: true }).fill('Account Test Player');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(
    page.getByText('Looking good. Your profile is saved.', { exact: true }),
  ).toBeVisible();
  const before = await (await requestAs(page, 'me')).json();
  const canceled = await page.request.get(
    '/auth/callback?error=access_denied&error_description=private-provider-message&next=https://unrelated.example',
    { maxRedirects: 0 },
  );
  expect(canceled.status()).toBe(307);
  expect(canceled.headers()['cache-control']).toBe('private, no-store');
  expect(canceled.headers()['referrer-policy']).toBe('no-referrer');
  const destination = new URL(canceled.headers().location, page.url());
  expect(destination.origin).toBe(new URL(page.url()).origin);
  expect(destination.pathname).toBe('/profile');
  expect(destination.searchParams.get('confirmation')).toBe('canceled');
  expect(destination.href).not.toContain('private-provider-message');
  await page.goto(destination.href);
  await expect(
    page.getByText('Sign-in was canceled. You can keep playing.', { exact: true }),
  ).toBeVisible();
  const after = await (await requestAs(page, 'me')).json();
  expect(after.profile.id).toBe(before.profile.id);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
