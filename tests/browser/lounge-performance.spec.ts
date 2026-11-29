import { expect, test } from '@playwright/test';

/**
 * The lounge's frame-rate budget with 50 people: a median of at least 55 fps on the desktop
 * project and at least 30 fps on the phone project with the CPU slowed four times. Opt-in
 * (GAMES_LOUNGE_PERF=1) and meaningful only against a production build made with
 * NEXT_PUBLIC_LOUNGE_DEMO=1, which allows `?demo=49` simulated people (development builds
 * always allow it, but measure React's development mode too). The viewer walks a square the
 * whole time; the numbers are reported as test annotations and printed.
 */
test.skip(process.env.GAMES_LOUNGE_PERF !== '1', 'Set GAMES_LOUNGE_PERF=1 against a NEXT_PUBLIC_LOUNGE_DEMO=1 production build.');
test.use({ launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } });
test.setTimeout(180000);

test('50 people in the salon hold the frame-rate budget', async ({ page }, info) => {
  const phone = Boolean(info.project.use.isMobile);
  await page.request.post('/api/dev-session');
  await page.request.fetch('/api/backend/v1/profile', { method: 'PUT', data: { name: 'Measure', avatar: 1 } });
  if (phone) {
    const client = await page.context().newCDPSession(page);
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.goto('/lounge?demo=49&fallback=off');
  await expect(page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __lounge?: { fps?: number[] } }).__lounge?.fps?.length ?? 0), { timeout: 30000 }).toBeGreaterThan(3);
  const people = await page.evaluate(() => (window as unknown as { __lounge: { spec: { people: unknown[] } } }).__lounge.spec.people.length);
  expect(people).toBe(50);
  await page.locator('.lounge-map').focus();
  // Walk a square for the whole window, so the camera, the people layer and tags all work.
  const walking = (async () => {
    const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];
    for (let lap = 0; lap < 6; lap += 1)
      for (const key of keys) {
        await page.keyboard.down(key);
        await page.waitForTimeout(1000);
        await page.keyboard.up(key);
      }
  })();
  await page.waitForTimeout(4000);
  const before = await page.evaluate(() => (window as unknown as { __lounge: { fps: number[] } }).__lounge.fps.length);
  await page.waitForTimeout(20000);
  const result = await page.evaluate((from) => {
    const lounge = (window as unknown as { __lounge: { fps: number[]; drawCalls: number; ratio: number } }).__lounge;
    return { fps: lounge.fps.slice(from), drawCalls: lounge.drawCalls, ratio: lounge.ratio };
  }, before);
  await walking;
  const sorted = [...result.fps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const p5 = sorted[Math.floor(sorted.length * 0.05)];
  const summary = `${info.project.name}${phone ? ' (4× CPU throttle)' : ''}: median ${median} fps, 5th percentile ${p5} fps over ${sorted.length} s, ${result.drawCalls} draw calls, pixel ratio ${result.ratio}`;
  info.annotations.push({ type: 'lounge-fps', description: summary });
  console.log(summary);
  expect(median, summary).toBeGreaterThanOrEqual(phone ? 30 : 55);
});
