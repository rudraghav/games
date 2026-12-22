import type { View } from './world';
import { powerFor } from './special';
import type { SimState } from './sim-model';

// Draw the trajectory from the original cast position, even if the player
// dodges in the opposite direction. No full-screen flashes.
export function powerTrace(c: CanvasRenderingContext2D, v: View, s: SimState, still: boolean) {
  const cast = s.special,
    age = s.time - cast.usedAt;
  if (still || age < 0 || age > 0.67) return;
  const { color, reach, shape } = powerFor(s.map);
  const k = age / 0.67,
    radius = (1 - (1 - k) ** 3) * reach,
    { x, y } = v.project(cast);
  c.save();
  c.translate(x, y);
  c.scale(v.scale, v.scale * v.squash);
  c.rotate(shape === 'cross' ? 0 : cast.aim);
  c.globalAlpha = 0.75 * (1 - k);
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 0.07;
  const arc = shape === 'cone' ? (s.map.id === 'santorini' ? Math.PI / 2 : 1.05) : Math.PI;
  const corridor = shape === 'corridor';
  const line = shape === 'line' || shape === 'cross' || corridor;
  const half = corridor ? 2.25 : s.map.id === 'venice' ? 3.1 : 1.45;
  const purple = s.map.id === 'moon';
  if (line) {
    const directions = shape === 'cross' ? 4 : corridor ? 2 : 1;
    for (let i = 0; i < directions; i++) {
      for (const edge of [-half, half]) {
        c.fillStyle = color + '2a';
        c.fillRect(0, edge, radius, -edge);
        c.fillStyle = color;
        c.fillRect(0, edge, radius, 0.075);
        if (s.map.id === 'depot')
          for (let j = 0.4; j < radius; j += 0.48) c.fillRect(j, edge - 0.28, 0.09, 0.56);
      }
      c.rotate((2 * Math.PI) / directions);
    }
  } else if (shape === 'band') {
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * Math.PI);
    c.moveTo(radius / 2, 0);
    c.arc(0, 0, radius / 2, 0, 2 * Math.PI, true);
    c.fillStyle = color + '2e';
    c.fill();
    c.stroke();
  } else {
    for (let j = 0; j < 3; j++) {
      const r = purple ? Math.max(0.2, reach * (1 - k) + j * 0.22) : radius * (1 - j * 0.11);
      c.beginPath();
      c.arc(0, 0, r, -arc, arc);
      c.stroke();
    }
  }
  // Each classic special has a signature independent of the terrain grade.
  if (s.map.id === 'ward') {
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fillRect(radius - 0.34, -0.08, 0.68, 0.16);
      c.fillRect(radius - 0.08, -0.34, 0.16, 0.68);
    }
  } else if (s.map.id === 'base') {
    for (let t = radius; t > 0.55; t -= 1.25) {
      c.beginPath();
      c.moveTo(t - 0.5, -1.2);
      c.lineTo(t, 0);
      c.lineTo(t - 0.5, 1.2);
      c.stroke();
    }
  } else if (s.map.id === 'hollow') {
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.fillRect(radius - (i % 3 ? 0.32 : 0.7), -0.06, i % 3 ? 0.38 : 0.85, 0.12);
    }
  } else if (s.map.id === 'farm') {
    c.beginPath();
    c.arc(0, 0, radius, -arc, arc);
    c.arc(0, 0, radius * 0.86, arc, -arc, true);
    c.fill();
  }
  for (let i = 0; i < 42; i++) {
    const a = -arc + 2 * arc * ((i * 0.618) % 1);
    const r = (0.68 + ((i * 31) % 11) * 0.032) * (purple ? reach * (1 - k) : radius);
    const u = line ? r : Math.cos(a) * r,
      b = line ? Math.sin(i) * half : Math.sin(a) * r;
    c.save();
    if (shape === 'cross') c.rotate(((i % 4) * Math.PI) / 2);
    if (corridor && i % 2) c.rotate(Math.PI);
    c.translate(u, b - 0.48 * Math.sin(k * Math.PI));
    c.rotate(i + k * 5);
    c.fillStyle = i % 3 === 0 ? '#fff4cb' : color;
    if (shape === 'heart') {
      c.fillRect(-0.11, -0.038, 0.22, 0.076);
      c.fillRect(-0.038, -0.11, 0.076, 0.22);
    } else if (s.map.id === 'vegas') {
      c.beginPath();
      c.arc(0, 0, 0.14, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = '#51233e';
      c.fillRect(-0.055, -0.055, 0.11, 0.11);
    } else if (s.map.id === 'antarctica') {
      c.beginPath();
      c.moveTo(-0.15, 0);
      c.lineTo(0.07, -0.09);
      c.lineTo(0.07, 0.09);
      c.fill();
    } else if (s.map.id === 'filmcity') {
      c.strokeRect(-0.12, -0.08, 0.24, 0.16);
    } else if (s.map.id === 'kyoto') {
      c.fillRect(-0.082, -0.14, 0.164, 0.28);
      c.fillStyle = '#fff4cb';
      c.fillRect(-0.04, -0.08, 0.08, 0.16);
    } else if (s.map.id === 'wedding' || s.map.id === 'singapore') {
      c.beginPath();
      c.ellipse(0, 0, 0.13, 0.062, 0, 0, 2 * Math.PI);
      c.fill();
    } else c.fillRect(0, 0, 0.16, 0.077);
    c.restore();
  }
  c.restore();
}
