import { Pixels } from './arcade-tiles';
import { treatments, type Treatment } from './direction';
import type { Arena } from './types';
import type { SimState } from './sim-model';
import type { View } from './world';

const unit = 20,
  width = 40 * unit,
  height = 30 * unit,
  pad = 8 * unit;

// Paint once, in world space. Neither camera movement nor a restart should
// move a clump of grass, and painting must never advance the loot sequence.
function brush() {
  let seed = 975144;
  return (range: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * range);
  };
}

function pasture(p: Pixels, map: Arena, look: Treatment) {
  const pick = brush();
  p.box(0, 0, p.w, p.h, map.floor);
  // Broken colour in long, wind-combed patches. Feather the edges with
  // small overlapping lobes rather than painting one scanline at a time.
  const c = p.c;
  c.save();
  const shades = ['#13343549', '#243d2848', '#9a97553c', '#809a543f', '#a6834e39'];
  for (let i = 0; i < 610; i++) {
    const x = pick(p.w),
      y = pick(p.h),
      r = 6 + pick(27);
    const slope = -0.38 + 0.32 * Math.sin(y * 0.032 + x * 0.01);
    c.fillStyle = shades[pick(shades.length)];
    c.beginPath();
    for (let j = 0; j < 7; j++) {
      const dx = pick(2 * r) - r;
      const u = x + dx,
        v = y + slope * dx + pick(8) - 4;
      c.moveTo(u, v);
      c.ellipse(u, v, r * 0.24 + pick(12), 1 + pick(5), slope, 0, Math.PI * 2);
    }
    c.fill();
  }
  // Oblique, very broad light changes keep the plain open and the edges
  // of the play area quiet. Nothing on the field is solid cover.
  const light = c.createLinearGradient(0, 0, p.w * 0.48, p.h);
  const bands = ['#0a1c263d', '#0a1c2600', '#d5983a11', '#0e242e21', '#ffca5311', '#0a19262d'];
  bands.forEach((col, i) => light.addColorStop(i / (bands.length - 1), col));
  c.fillStyle = light;
  c.fillRect(0, 0, p.w, p.h);
  // Dry seed heads and the occasional small flower are landmarks while
  // strafing. Place the stems in world space, using a local random stream.
  c.lineCap = 'round';
  for (let i = 0; i < 710; i++) {
    const x = pick(p.w),
      y = pick(p.h);
    const lean = 1.25 + Math.sin(x * 0.041 + y * 0.018) * 2.3;
    c.fillStyle = '#16281f66';
    c.beginPath();
    c.ellipse(x - 1.2, y + 1, 3 + pick(5), 1.5, -0.23, 0, Math.PI * 2);
    c.fill();
    for (let j = 0; j < 6; j++) {
      const u = x + pick(5) - 2,
        h = 2.4 + pick(42) / 10;
      const end = u + lean + j - 2.5;
      c.fillStyle = j < 2 ? '#263c29' : j === 4 ? '#b3aa6b' : map.trim;
      c.beginPath();
      c.moveTo(u - 0.8, y);
      c.quadraticCurveTo(u, y - h * 0.72, end, y - h);
      c.quadraticCurveTo(u + 0.9, y - h * 0.5, u + 0.5, y);
      c.fill();
      if (i % 11 === 0 && j % 2) {
        c.fillStyle = i % 3 ? '#e8d29bbd' : '#d78a57ba';
        c.beginPath();
        c.ellipse(end, y - h, 1.25, 0.7, -0.6, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = pick(p.w),
      y = pick(p.h),
      r = 26 + pick(113);
    const light = i % 3 === 0;
    const shade = c.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, light ? '#a48d4025' : '#0e2a2c32');
    shade.addColorStop(1, light ? '#a48d4000' : '#0e2a2c00');
    c.fillStyle = shade;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  c.lineCap = 'round';
  for (let j = 0; j < 75; j++) {
    const colors = ['#142d2982', '#20362670', '#d3c67554', '#b1be664d', '#c6b9746d'];
    c.strokeStyle = colors[j % 5];
    c.lineWidth = j % 5 === 0 ? 0.75 : 0.47;
    c.beginPath();
    for (let i = 0; i < 155; i++) {
      const x = pick(p.w),
        y = pick(p.h);
      const lean = 1.8 * Math.sin(x * 0.046 + y * 0.019) + 0.8;
      for (let k = 0; k < 4; k++) {
        const px = x + pick(9),
          py = y + pick(5),
          h = 1.4 + pick(34) * 0.1;
        c.moveTo(px, py);
        c.quadraticCurveTo(px + 0.4 * k - 0.7, py - h * 0.65, px + lean + k * 0.9 - 1.4, py - h);
      }
    }
    c.stroke();
  }
  c.restore();
  p.box(0, 0, p.w, p.h, treatments[look].ink + '19');
  // Long grass falls into shadow just beyond the movement limit. Keep the
  // transition at the real boundary even where wind-blown tips cross it.
  for (let i = 0; i < 4; i++) {
    const span = i % 2 ? height : width;
    p.c.save();
    p.c.translate(pad + (i === 1 || i === 2 ? width : 0), pad + (i >= 2 ? height : 0));
    p.c.rotate((i * Math.PI) / 2);
    const corner = i % 2 ? 0 : pad;
    p.box(-corner, -pad, span + 2 * corner, pad, '#0d1b21af');
    for (let x = 0; x < span; x += 2) {
      const h = 1 + pick(6);
      p.line(x, 1, x + 2, -h, '#2c402f', 2);
      p.line(x, 0, x + 1, -h, '#5d7246');
      p.dot(x + 1, -h, '#8e965b');
    }
    p.c.restore();
  }
}

export function fieldTerrain(map: Arena, look: Treatment) {
  const base = new Pixels(width + pad * 2, height + pad * 2, 2);
  pasture(base, map, look);
  // Short-lived flattened blades trace the actual path of the boots.
  // The fixed buffer is visual only. Nothing affects terrain or navigation.
  const prints = Array.from({ length: 12 }, () => ({ x: 0, y: 0, angle: 0, born: -10 }));
  let next = 0,
    lastX = map.spawn.x,
    lastY = map.spawn.y;
  return {
    draw(c: CanvasRenderingContext2D, view: View, s: SimState, still: boolean) {
      const origin = view.project({ x: 0, y: 0 });
      c.save();
      const margin = (view.scale * pad) / unit;
      if (
        origin.x > margin ||
        origin.y > margin ||
        origin.x + 40 * view.scale + margin < view.width ||
        origin.y + 30 * view.scale + margin < view.height
      ) {
        c.fillStyle = '#142324';
        c.fillRect(0, 0, view.width, view.height);
      }
      c.imageSmoothingEnabled = true;
      c.translate(origin.x, origin.y);
      c.scale(view.scale / unit, view.scale / unit);
      c.drawImage(base.canvas, -pad, -pad, base.w, base.h);
      const a = s.player;
      if (!still && Math.hypot(lastX - a.x, lastY - a.y) > 0.72) {
        const mark = prints[next];
        const angle = Math.atan2(a.y - lastY, a.x - lastX);
        const side = next % 2 ? 3 : -3;
        mark.angle = angle;
        mark.x = lastX * unit - side * Math.sin(angle);
        mark.y = lastY * unit + side * Math.cos(angle);
        mark.born = s.time;
        next = (next + 1) % prints.length;
        lastX = a.x;
        lastY = a.y;
      }
      if (!still)
        for (const mark of prints) {
          const t = (s.time - mark.born) / 1.4;
          if (t >= 1 || t < 0) continue;
          c.save();
          c.translate(mark.x, mark.y);
          c.rotate(mark.angle);
          c.globalAlpha = (1 - t) * 0.58;
          c.fillStyle = '#232c24';
          c.fillRect(-3, -1, 2, 3);
          c.fillRect(0, -1, 4, 3);
          c.fillStyle = '#adab65';
          c.fillRect(-2 - 4 * t, -2 - 2 * t, 2, 1);
          c.fillRect(-3 - 6 * t, 3 + 3 * t, 2, 1);
          c.restore();
        }
      c.restore();
    },
    dispose() {
      base.dispose();
    },
  };
}

// A small landscape for the picker. Keep the sunset clear of the title
// and the edition tag even when the cover is cropped to a narrow phone.
let cover = '';
export function fieldPoster(): string {
  if (cover) return cover;
  const p = new Pixels(352, 192),
    pick = brush();
  try {
    const sky = ['#4a5366', '#665f70', '#8b7277', '#b6897c', '#d7a176', '#e1b881'];
    sky.forEach((c, i) => p.box(0, 17 * i, p.w, 19, c));
    p.glow(232, 77, 102, '#ffad66', 0.4);
    p.oval(232, 77, 21, 21, '#ffe3a0');
    for (let i = 0; i < 24; i++) {
      const x = pick(p.w),
        y = pick(75),
        w = 6 + pick(54);
      p.box(x, y, w, 1 + pick(3), '#5e536459');
      p.box(x + w / 4, y + 3, w / 2, 1, '#ffc28775');
    }
    // Distant lavender folds give way to long, sunlit ridges.
    const ridges = ['#967d78', '#686775', '#535e5a', '#858551', '#596b43', '#374f3a', '#1b302c'];
    ridges.forEach((color, i) => {
      for (let x = 0; x < p.w; x++) {
        const wave = Math.sin(x / 58 + i * 2.4) + 0.37 * Math.sin(x / 27 + i);
        const y = 84 + 11 * i + (5 + i) * wave;
        p.box(x, y, 1, p.h - y, color);
        if (i > 2) {
          const light = i === 3 ? '#d7b567' : '#b2af655b';
          p.box(x, y - pick(3), 1, 1 + pick(3), light);
          p.box(x, y + pick(15), 1 + pick(5), 1, light);
        }
      }
    });
    for (let i = 0; i < 155; i++) {
      const x = pick(p.w),
        y = 183 + pick(14),
        h = 9 + pick(21) + Math.pow(Math.abs(x - 176) / 176, 3) * 43;
      const tip = x + h / 5;
      p.line(x, y, tip, y - h, '#162526', 2);
      p.line(x, y - 5, x - 6, y - h * 0.6, '#1a2826');
      if (i % 4 === 0) {
        p.line(tip, y - h, tip + 5, y - h - 9, '#27352b', 3);
        p.line(tip + 1, y - h, tip + 5, y - h - 6, '#957c4e');
      }
    }
    cover = p.canvas.toDataURL('image/png');
    return cover;
  } finally {
    p.dispose();
  }
}
