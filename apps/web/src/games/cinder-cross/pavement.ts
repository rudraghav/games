import * as T from 'three';
import { firePools } from './engine';

// One worn road surface for the whole intersection. Noise also breaks up the
// specular reflection so each lamp leaves a separate streak at grazing angles.
export function pavement(scene: T.Scene) {
  const cv = document.createElement('canvas');
  const n = 2048;
  cv.width = cv.height = n;
  const c = cv.getContext('2d')!;
  const pixels = c.createImageData(n, n);
  let seed = 67;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  for (let j = 0; j < pixels.data.length; j += 4) {
    const v = 39 + rand() * 58;
    pixels.data[j] = v + 4;
    pixels.data[j + 1] = v;
    pixels.data[j + 2] = v + 1;
    pixels.data[j + 3] = 255;
  }
  c.putImageData(pixels, 0, 0);
  c.translate(n / 2, n / 2);
  c.scale(n / 40, n / 40);
  for (let i = 0; i < 560; i++) {
    const x = rand() * 40 - 20,
      z = rand() * 40 - 20,
      r = rand() * 2 + 0.4;
    const gr = c.createRadialGradient(x, z, 0, x, z, r);
    gr.addColorStop(0, i % 3 ? '#0c0a1555' : '#ceb49755');
    gr.addColorStop(1, '#16132300');
    c.fillStyle = gr;
    c.fillRect(x - r, z - r, r * 2, r * 2);
  }
  c.fillStyle = '#c2a2729c';
  for (const x of [0.9, 1.14]) c.fillRect(x, -20, 0.09, 40);
  c.fillStyle = '#cab89b73';
  for (const x of [-3.8, 6.1]) c.fillRect(x, -20, 0.1, 40);
  for (let i = -4; i <= 6; i++) c.fillRect(i, 8.5, 0.52, 2.4);
  for (let i = 0; i < 800; i++) {
    let x = 40 * rand() - 20,
      z = 40 * rand() - 20;
    c.strokeStyle = i % 4 ? '#17151a8f' : '#a5947959';
    c.lineWidth = 0.012 + rand() * 0.048;
    c.beginPath();
    c.moveTo(x, z);
    for (let j = 0; j < rand() * 14; j++) {
      x += rand() * 0.72 - 0.3;
      z += rand() * 0.6 - 0.35;
      c.lineTo(x, z);
    }
    c.stroke();
  }
  for (const { x, z } of firePools) {
    const g = c.createRadialGradient(x, z, 0.5, x, z, 2);
    g.addColorStop(0, '#0d090b');
    g.addColorStop(0.5, '#210f0cc9');
    g.addColorStop(1, '#25130f00');
    c.fillStyle = g;
    c.fillRect(x - 2, z - 2, 4, 4);
  }
  for (let i = 0; i < 19500; i++) {
    const x = rand() * 40 - 20,
      z = rand() * 40 - 20,
      w = rand() ** 5 * 0.18 + 0.02;
    c.fillStyle = i % 3 ? '#16131788' : '#d4b59260';
    c.fillRect(x, z, w, w * rand());
  }
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const street = new T.Mesh(
    new T.PlaneGeometry(40, 40),
    new T.MeshPhongMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.028,
      shininess: 27,
      specular: 0x3e3630,
    }),
  );
  street.rotation.x = -Math.PI / 2;
  scene.add(street);
  const debris = new T.InstancedMesh(
    new T.DodecahedronGeometry(),
    new T.MeshLambertMaterial(),
    850,
  );
  const stub = new T.Object3D();
  for (let i = 0; i < 850; i++) {
    const size = 0.03 + rand() ** 3 * 0.19;
    stub.position.set(rand() * 36 - 18, 0, rand() * 34 - 17);
    stub.scale.set(size, size * rand() * 0.7, size * (0.3 + rand()));
    stub.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    stub.updateMatrix();
    debris.setMatrixAt(i, stub.matrix);
    debris.setColorAt(i, new T.Color([0x252226, 0x664335, 0x574e4c, 0x302e35][i % 4]));
  }
  scene.add(debris);
}
