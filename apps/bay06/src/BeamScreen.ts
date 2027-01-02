import * as T from 'three';
import { beamCentres } from './BeamProjection';
import type { Car } from './model';
type Vec = [number, number, number];

const distance = 3.65,
  width = 6,
  height = 2.4;
export function beamView(length: number, h: number): [Vec, Vec] {
  return [
    [-length / 2 + 0.71, Math.max(1.34, h * 0.89), 0],
    [-length / 2 - distance, 1.07, 0],
  ];
}
export function screenZoom(fov: number, aspect: number) {
  const tan = Math.tan(T.MathUtils.degToRad(fov * 0.5));
  return Math.min((tan * aspect * 4.36) / 3.32, (tan * 4.36) / 1.57);
}

// The screen is a diffuse surface, so it shows the same light as the floor
// and nearby cars. All registration marks refer to the actual optical axes.
export function alignmentScreen(body: T.Group, c: Car, length: number) {
  const canvas = document.createElement('canvas');
  const px = 320;
  canvas.width = width * px;
  canvas.height = height * px;
  const g = canvas.getContext('2d')!;
  g.scale(px, px);
  g.fillStyle = '#505359';
  g.fillRect(0, 0, width, height);
  const centres = beamCentres(body, c);
  const mark = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x - w / 2, y - h / 2, w, h);
  };
  const silver = '#a4a7a9',
    orange = '#ffad57';
  for (let i = 1; i < width * 10; i++) {
    const major = !(i % 5);
    mark(i / 10, height / 2, major ? 0.004 : 0.002, height, major ? '#777a7f' : '#65676a');
  }
  for (let i = 1; i < height * 10; i++) {
    const major = !(i % 5);
    mark(width / 2, height - i / 10, width, major ? 0.004 : 0.002, major ? '#777a7f' : '#65676a');
    for (const side of [0, width]) mark(side, height - i / 10, major ? 0.32 : 0.18, 0.009, silver);
  }
  for (const p of centres) {
    // Looking down -X from inside the car, +Z is the left side.
    const x = width / 2 - p.z,
      y = height - p.y - c.ride / 1000;
    for (let t = -0.83; t < 0.85; t += 0.1) mark(x + t, y, 0.052, 0.007, silver);
    for (let t = -0.55; t < 0.65; t += 0.1) mark(x, y + t, 0.007, 0.052, silver);
    g.beginPath();
    g.strokeStyle = orange;
    g.lineWidth = 0.009;
    g.arc(x, y, 0.093, 0, Math.PI * 2);
    g.stroke();
    mark(x, y, 0.09, 0.008, orange);
    mark(x, y, 0.008, 0.09, orange);
    mark(x, 0.09, 0.014, 0.16, orange);
    mark(x, height - 0.09, 0.014, 0.16, orange);
  }
  mark(width / 2, height / 2, 0.009, height, silver);
  g.textAlign = 'center';
  g.font = 'bold .075px monospace';
  g.fillStyle = '#d2d4d7';
  g.fillText('BAY 06    /    HEADLAMP ALIGNMENT', width / 2, 0.19);
  g.fillText('100 mm GRID', width / 2, height - 0.13);
  g.strokeStyle = '#15181a';
  g.lineWidth = 0.075;
  g.strokeRect(0, 0, width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshStandardMaterial({ map, roughness: 1, metalness: 0, envMapIntensity: 0.18 }),
  );
  panel.rotation.y = Math.PI / 2;
  panel.position.set(-length / 2 - distance, height * 0.5, 0);
  panel.receiveShadow = true;
  return {
    panel,
    dispose() {
      panel.removeFromParent();
      map.dispose();
      panel.geometry.dispose();
      panel.material.dispose();
    },
  };
}
