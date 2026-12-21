import { expect, test, type CDPSession, type Page } from '@playwright/test';

// Opt in against a local NEXT_PUBLIC_LOUNGE_DEMO=1 production build. Never use a live account.
test.skip(process.env.GAMES_LOUNGE_PERF !== '1', 'Set GAMES_LOUNGE_PERF=1 for a local measurement build.');
test.use({ launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } });
test.setTimeout(180000);

type Stats = {
  fps: number[];
  drawCalls: number;
  ratio: number;
  spec: { people: { self: boolean; x: number; z: number }[] };
  project(x: number, y: number, z: number): { x: number };
};
type Measured = typeof window & { __lounge: Stats };

function percentile(values: number[], percent: number) {
  expect(values.length).toBeGreaterThan(0);
  return [...values].sort((a, b) => a - b)[Math.ceil((values.length * percent) / 100) - 1];
}

async function warmMap(page: Page, crowd: number) {
  await page.goto('/lounge?demo=' + crowd + '&fallback=off');
  await expect(page.getByRole('heading', { name: 'Persian salon', level: 1 })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as Measured).__lounge?.fps?.length ?? 0), {
    timeout: 30000,
  }).toBeGreaterThan(3);
  expect(await page.evaluate(() => (window as Measured).__lounge.spec.people.length)).toBe(crowd + 1);
  await page.locator('.lounge-map').focus();
}

// Measure from the browser event timestamp to the first scene submitted by SalonScene.
// Sampling a rendered spec avoids counting a change to input state as a frame. This does
// not include hardware latency or panel scanout. Compare points in the same camera pose.
async function sampleInput(page: Page, touch?: CDPSession) {
  const results = await page.evaluateHandle((phone) => {
    const lounge = (window as Measured).__lounge;
    const self = () => lounge.spec.people.find((p) => p.self)!;
    const samples: { frame: number; pixel: number; stick: number }[] = [];
    const start = (time: number, direction: number) => {
      const from = self();
      const sample = { frame: -1, pixel: -1, stick: -1 };
      samples.push(sample);
      function read() {
        const elapsed = performance.now() - time;
        const to = self();
        const dx = direction * (lounge.project(to.x, 0, to.z).x - lounge.project(from.x, 0, from.z).x);
        if (dx > 0 && sample.frame < 0) sample.frame = elapsed;
        if (dx >= 1 && sample.pixel < 0) sample.pixel = elapsed;
        if (phone && sample.stick < 0 && document.querySelector('.lounge-joystick')?.getClientRects().length)
          sample.stick = elapsed;
        if (elapsed < 350 && (sample.pixel < 0 || (phone && sample.stick < 0))) requestAnimationFrame(read);
      }
      requestAnimationFrame(read);
    };
    if (phone) {
      let x: number | undefined;
      window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') x = e.clientX; }, true);
      window.addEventListener('pointermove', (e) => {
        if (x === undefined || e.pointerType !== 'touch' || Math.abs(e.clientX - x) <= 12) return;
        start(e.timeStamp, Math.sign(e.clientX - x));
        x = undefined;
      }, true);
    } else {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') start(e.timeStamp, e.key === 'ArrowRight' ? 1 : -1);
      }, true);
    }
    return samples;
  }, Boolean(touch));
  const map = (await page.locator('.lounge-map').boundingBox())!;
  const x = map.x + map.width * 0.3, y = map.y + map.height * 0.25;
  // Alternate directions and release long enough to come to rest before the next input.
  for (let i = 0; i < 20; i++) {
    const direction = i % 2 ? 1 : -1;
    const key = direction > 0 ? 'ArrowRight' : 'ArrowLeft';
    if (touch) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + direction * 52, y }] });
    } else await page.keyboard.down(key);
    await page.waitForTimeout(160);
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.keyboard.up(key);
    await page.waitForTimeout(250);
  }
  const samples = await results.jsonValue();
  await results.dispose();
  expect(samples).toHaveLength(20);
  for (const s of samples) {
    expect(s.frame, 'No scene moved in the requested direction').toBeGreaterThanOrEqual(0);
    expect(s.pixel, 'No one-pixel displacement').toBeGreaterThanOrEqual(s.frame);
    if (touch) expect(s.stick, 'Missing joystick feedback').toBeGreaterThanOrEqual(0);
  }
  return {
    frame: percentile(samples.map(s => s.frame), 95),
    pixel: percentile(samples.map(s => s.pixel), 95),
    stick: touch ? percentile(samples.map(s => s.stick), 95) : null,
  };
}

test('50 people in the salon hold the frame-rate budget', async ({ page }, info) => {
  const phone = Boolean(info.project.use.isMobile);
  await page.request.post('/api/dev-session');
  await page.request.fetch('/api/backend/v1/profile', { method: 'PUT', data: { name: 'Measure', avatar: 1 } });
  const touch = phone ? await page.context().newCDPSession(page) : undefined;
  if (touch) await touch.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Neighbour repulsion would count as movement even without an input.
  await warmMap(page, 0);
  const input = await sampleInput(page, touch);
  const label = info.project.name + (phone ? ' (touch, 4× CPU)' : ' (keyboard)');
  const latency = label + ' · 20 starts from rest, p95 ms · first scene ' + input.frame.toFixed(1) +
    ', first pixel ' + input.pixel.toFixed(1) + (input.stick === null ? '' : ', joystick ' + input.stick.toFixed(1));
  info.annotations.push({type: 'lounge-input', description: latency});
  console.log(latency);
  expect.soft(input.frame, latency).toBeLessThanOrEqual(phone ? 80 : 50);
  expect.soft(input.pixel, latency).toBeLessThanOrEqual(100);
  if (input.stick !== null) expect.soft(input.stick, latency).toBeLessThanOrEqual(80);

  await warmMap(page, 49);
  // Walk a square through 49 simulated guests. Settle for 4 seconds, then sample 20.
  const walking = (async () => {
    for (let lap = 0; lap < 6; lap += 1)
      for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
        await page.keyboard.down(key);
        await page.waitForTimeout(1000);
        await page.keyboard.up(key);
      }
  })();
  await page.waitForTimeout(4000);
  const [result] = await Promise.all([page.evaluate(async () => {
    const lounge = (window as Measured).__lounge;
    const before = lounge.fps.length;
    const gaps: number[] = [];
    await new Promise<void>((done) => {
      const start = performance.now();
      let last = 0;
      function sample(t: number) {
        if (last) gaps.push(t - last);
        last = t;
        if (t - start >= 20000) done();
        else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    return { fps: lounge.fps.slice(before), gaps, drawCalls: lounge.drawCalls, ratio: lounge.ratio };
  }), walking]);
  expect(result.fps.length).toBeGreaterThanOrEqual(19);
  const median = percentile(result.fps, 50);
  const p5 = percentile(result.fps, 5);
  const p95 = percentile(result.gaps, 95);
  const long = result.gaps.filter(ms => ms > 50).length;
  const summary = label + ' · 50 avatars · median ' + median + ' fps, p5 ' + p5 + ' fps, p95 gap ' +
    p95.toFixed(1) + ' ms, ' + long + '/' + result.gaps.length + ' gaps over 50 ms, ' +
    result.drawCalls + ' draw calls, pixel ratio ' + result.ratio;
  info.annotations.push({ type: 'lounge-fps', description: summary });
  console.log(summary);
  expect(median, summary).toBeGreaterThanOrEqual(phone ? 30 : 55);
  expect(p95, summary).toBeLessThanOrEqual(phone ? 50 : 34);
});
