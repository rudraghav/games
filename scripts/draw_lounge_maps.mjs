/**
 * Draw the small map of each lounge seen from above, from the room itself, so the map can never
 * show something the room does not have. Run it after a change to such a room:
 *
 *   node scripts/draw_lounge_maps.mjs [beach fair lodge]
 *
 * It writes apps/web/public/lounge-top-down/<room>-map.webp. It needs the installed test browser.
 */
import { createRequire } from 'node:module';
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const web = join(root, 'apps/web');
const rooms = process.argv.length > 2 ? process.argv.slice(2) : ['beach', 'fair', 'lodge'];
const WIDTH = 768;

const from = createRequire(join(root, 'package.json'));
const { build } = from(from.resolve('esbuild', { paths: [from.resolve('vitest')] }));
const world = './src/features/lounge/world';
const { outputFiles } = await build({
  stdin: {
    resolveDir: web,
    loader: 'ts',
    contents: `
      import { AmbientLight, DirectionalLight, LinearSRGBColorSpace, OrthographicCamera, Scene, WebGLRenderer } from 'three';
      import { LoungeWorld } from '${world}/lounge-world';
      import { layoutFor } from '${world}/model/destinations';
      import { paintedColour } from '${world}/salon-colour';
      import { buildFlatRoom } from '${world}/top-down';
      window.draw = async (id, width) => {
        const zone = layoutFor(id);
        const { minX, maxX, minZ, maxZ } = zone.bounds;
        const height = Math.round((width * (maxZ - minZ)) / (maxX - minX));
        const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        renderer.outputColorSpace = LinearSRGBColorSpace;
        renderer.setSize(width * 2, height * 2, false);
        const room = await buildFlatRoom(new LoungeWorld(zone), 4, () => 0);
        const scene = new Scene();
        // The same lights as SalonScene, so painted colours come out as painted.
        const sun = new DirectionalLight(paintedColour('#ffd9a8'), Math.PI * 0.42);
        sun.position.set(-6, 14, 5);
        scene.add(room.room, sun, new AmbientLight(paintedColour('#fff1dc'), Math.PI * 0.72));
        const camera = new OrthographicCamera(minX, maxX, -minZ, -maxZ, 0.1, 200);
        camera.position.y = 60;
        camera.up.set(0, 0, -1);
        camera.lookAt(0, 0, 0);
        room.venue.update(1, true, false);
        renderer.render(scene, camera);
        const small = document.createElement('canvas');
        small.width = width;
        small.height = height;
        const context = small.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(renderer.domElement, 0, 0, width, height);
        renderer.dispose();
        return small.toDataURL('image/webp', 0.8);
      };`,
  },
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
  jsx: 'automatic',
  tsconfig: join(web, 'tsconfig.json'),
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.css': 'empty' },
  outfile: 'map.js',
});

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  // Nothing leaves this computer: the page is empty and its pictures come from the public folder.
  await page.route('**/*', (route) => {
    const file = join(web, 'public', new URL(route.request().url()).pathname);
    if (file.endsWith('.webp') && existsSync(file))
      return route.fulfill({ path: file, contentType: 'image/webp' });
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Maps</title>' });
  });
  await page.goto('http://lounge-maps.test/');
  await page.addScriptTag({ content: outputFiles[0].text });
  for (const id of rooms) {
    const url = await page.evaluate(([room, width]) => window.draw(room, width), [id, WIDTH]);
    const file = join(web, 'public/lounge-top-down', id + '-map.webp');
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(id, Math.round(statSync(file).size / 1024) + ' KB');
  }
} finally {
  await browser.close();
}
