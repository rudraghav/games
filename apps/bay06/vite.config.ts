import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { detailedBodies } from './bodyDetail.ts';

export default defineConfig({
  base: '/bay06/studio/',
  build: {
    outDir: '../web/public/bay06/studio',
    emptyOutDir: true,
  },
  define: {
    __BAY06_PHOTO_FITS__: 'undefined',
    __BAY06_BODY_FACES__: JSON.stringify(
      detailedBodies(fileURLToPath(new URL('./public/cars/', import.meta.url)), 0),
    ),
  },
});
