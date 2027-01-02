// Exercise the actual production bundle in a local parent with a synthetic Games identity.
// No hosted account, hand-set session cookie or connection to an existing Chrome.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';
const { withGraphicsBrowser } = createRequire(import.meta.url)(
  join(homedir(), '.codex/tools/graphics-browser.cjs'),
);
const output = resolve('.vercel/bay06-qa');
await mkdir(output, { recursive: true });
const source = resolve('apps/web/public/bay06/studio');
const origin = 'http://127.0.0.1:3288';
await withGraphicsBrowser(async (browser, check) => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 888 },
    acceptDownloads: true,
  });
  page.setDefaultTimeout(18000);
  const failures = [];
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(new URL(r.url()).pathname);
  });
  let player = 'ba906000-1000-4000-b000-000000000001';
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/bay06')
      return route.fulfill({
        contentType: 'text/html',
        body: `
      <!doctype html><style>body{margin:0}iframe{display:block;width:100%;height:100dvh;border:0}</style>
      <script>onmessage=e=>{ if (e.origin===location.origin && e.data?.type==='bay06:ready')
        e.source.postMessage({type:'bay06:player',id:'${player}',name:'Driver'}, location.origin) }</script>
      <iframe src="/bay06/studio/index.html"></iframe>`,
      });
    if (!url.pathname.startsWith('/bay06/studio/')) return route.fulfill({ status: 404 });
    const path = join(source, url.pathname.slice('/bay06/studio/'.length));
    if (!path.startsWith(source + '/')) return route.abort();
    await route.fulfill({ path }).catch(() => route.fulfill({ status: 404 }));
  });
  const f = page.frameLocator('iframe');
  const click = (name) => f.getByRole('button', { name, exact: true }).click();
  async function rendered() {
    await f.locator('canvas.stage').waitFor();
    await f.locator('.loading').first().waitFor({ state: 'hidden' });
    await page.waitForTimeout(650);
    check();
    assert.deepEqual(failures, []);
  }
  try {
    await page.goto(origin + '/bay06');
    await rendered();
    await page.screenshot({ path: join(output, 'editor.jpg'), quality: 90 });
    await click('Photo mode');
    await rendered();
    await click('Camera');
    const tone = f.getByRole('combobox', { name: 'Tone mapping' });
    assert.equal(await tone.inputValue(), 'Filmic');
    await tone.selectOption('Neutral');
    await click('Camera');
    await rendered();
    const editorSize = () =>
      f.locator('canvas.stage').evaluate((canvas) => [canvas.width, canvas.height]);
    const [w, h] = await editorSize();
    const download = page.waitForEvent('download');
    await click('Export PNG');
    await (await download).saveAs(join(output, 'skyline.png'));
    const png = await readFile(join(output, 'skyline.png'));
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    assert.ok(width > w && height > h);
    assert.ok(width * height <= 4_000_000 && Math.max(width, height) <= 2560);
    assert.ok(Math.abs(width / height - w / h) < 0.005);
    assert.deepEqual(await editorSize(), [w, h]);
    console.log(`PNG ${width}×${height}, restored ${w}×${h}`);
    await click('Camera');
    await click('Reset camera settings');
    assert.equal(await tone.inputValue(), 'Filmic');
    await click('Camera');
    await click('Close');
    await click('Headlights');
    await click('Save');
    await f.getByLabel('Build name').fill('Skyline at night');
    await click('Save build');
    await f.locator('.save-form').waitFor({ state: 'hidden' });
    await click('Cars');
    assert.equal(await f.locator('[data-count]').getAttribute('data-count'), '1258');
    await f.locator('.car-grid button').filter({ hasText: 'Ferrari 458' }).first().click();
    await rendered();
    await page.reload();
    await rendered();
    await click('My builds');
    await f.getByText('Skyline at night', { exact: true }).waitFor();
    await click('Open');
    await rendered();
    await click('Save');
    await click('Save new version');
    await f.locator('.save-form').waitFor({ state: 'hidden' });
    await click('My builds');
    await click('Version history for Skyline at night');
    await f.getByText('Version 2 · Current', { exact: true }).waitFor();
    await f.getByText('Version 1', { exact: true }).waitFor();
    await click('Close');
    for (const width of [1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(250);
      check();
      await page.screenshot({ path: join(output, 'editor-' + width + '.jpg'), quality: 85 });
      const overflow = await f.locator('header').evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(overflow <= 1, 'header overflow ' + overflow + ' at ' + width);
    }
    player = 'ba906000-1000-4000-b000-000000000002';
    await page.reload();
    await rendered();
    await click('My builds');
    await f.getByText('Save a car or garage to keep it here.').waitFor();
    check();
    assert.deepEqual(failures, []);
    console.log(
      'Studio passed: 1,258 entries, photo, edit, swap, reopen, versions, responsive header and second player isolation',
    );
  } catch (e) {
    check();
    console.error(failures);
    await page.screenshot({ path: join(output, 'inspect.jpg') });
    throw e;
  }
});
