import * as THREE from 'three';
import type { Arena } from './types';

// Static artwork. Keep the canvas in world units, north at the top. The lower
// resolution apron outside the walls can fill a very wide camera without
// stretching the playable floor or allocating a full-resolution backdrop.
const TAU = Math.PI * 2;
const ink = '#080c1e';
const chalk = '#fff2ce';
const gold = '#ffc167';
type Paint = string | CanvasGradient;
type Surface = CanvasRenderingContext2D;

function surface(width: number, height: number, density: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width * density;
  canvas.height = height * density;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  ctx.scale(density, density);
  ctx.lineJoin = 'round';
  return ctx;
}

function plane(scene: THREE.Scene, ctx: Surface, w: number, h: number, y: number) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(20, y, 15);
  scene.add(mesh);
}

function painter(c: Surface, map: Arena) {
  const { floor, accent, trim } = map;
  // A visual-only seed. Retrying always gives the same streaks and pavers.
  let seed = Array.from(map.id).reduce((s, ch) => Math.imul(s, 31) + ch.charCodeAt(0), 7);
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function place(x: number, y: number, angle: number, draw: () => void) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    draw();
    c.restore();
  }
  function rect(x: number, y: number, w: number, h: number, color: Paint, opacity = 1) {
    c.fillStyle = color;
    c.globalAlpha = opacity;
    c.fillRect(x, y, w, h);
  }
  function stroke(color: string, opacity: number, width: number) {
    c.strokeStyle = color;
    c.globalAlpha = opacity;
    c.lineWidth = width;
    c.stroke();
  }
  function line(points: number[], color: string, opacity: number, width: number, fill = false) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    if (fill) {
      c.closePath();
      c.fillStyle = color;
      c.globalAlpha = opacity;
      c.fill();
    } else stroke(color, opacity, width);
  }
  function oval(
    x: number,
    y: number,
    a: number,
    b: number,
    color: string,
    opacity: number,
    width = 0,
    angle = 0,
  ) {
    c.beginPath();
    c.ellipse(x, y, a, b, angle, 0, TAU);
    if (width) stroke(color, opacity, width);
    else {
      c.fillStyle = color;
      c.globalAlpha = opacity;
      c.fill();
    }
  }
  function pool(x: number, y: number, radius: number, color: string, opacity: number) {
    const light = c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, color + '00');
    rect(x - radius, y - radius, radius * 2, radius * 2, light, opacity);
  }
  function radial(x: number, y: number, count: number, draw: (i: number) => void) {
    for (let i = 0; i < count; i++) place(x, y, (TAU * i) / count, () => draw(i));
  }
  function rim(x: number, y: number, radius: number, color: string, width = 0.05, opacity = 0.32) {
    oval(x, y, radius, radius, color, opacity, width);
  }
  function pavers(w: number, h: number, stagger = true, angle = 0) {
    place(20, 15, angle, () => {
      const dx = angle ? 26 : 20,
        dy = angle ? 26 : 15;
      for (let row = -Math.ceil(dy / h); row * h < dy; row++) {
        const y = row * h;
        for (let i = -Math.ceil(dx / w) - 1; i * w < dx; i++) {
          const x = (i + (stagger && row % 2 ? 0.5 : 0)) * w;
          rect(x, y, w, h, random() < 0.5 ? chalk : ink, random() * 0.053);
          rect(x, y, w, 0.035, ink, 0.5);
          rect(x, y + 0.035, w, 0.019, chalk, 0.11);
          rect(x, y, 0.03, h, ink, 0.38);
        }
      }
    });
  }
  function rosette(x: number, y: number, r: number, petals: number, color: string) {
    place(x, y, 0, () => {
      c.scale(r, r);
      rim(0, 0, 1, color, 0.018);
      rim(0, 0, 0.94, color, 0.007);
      radial(0, 0, petals, (i) => {
        const w = 1.65 / petals;
        line([0, 0.16, w, 0.57, 0, 0.88, -w, 0.57, 0, 0.16], color, 0.26, 0.009);
        oval(0, 0.54, w * 0.67, 0.21, i % 2 ? color : chalk, 0.15);
        oval(0, 0.89, 0.018, 0.018, color, 0.4);
      });
      rim(0, 0, 0.23, color, 0.009);
    });
  }
  function petals(color: string, count: number) {
    for (let j = 0; j < count; j++) {
      const x = random() * 40,
        y = random() * 30;
      for (let i = 0; i < 19; i++) {
        const spread = random() * 1.7;
        const px = x + spread * (random() - 0.5),
          py = y + spread * (random() - 0.5);
        oval(
          px,
          py,
          0.035,
          random() * 0.07 + 0.05,
          i % 5 ? color : chalk,
          0.27 + random() * 0.38,
          0,
          random() * TAU,
        );
      }
    }
  }
  function fronds() {
    for (const side of [-1, 1]) {
      for (const y of [4, 14, 25]) {
        place(20 + side * 20, y, side > 0 ? Math.PI : 0, () => {
          for (const angle of [-1, -0.27, 0.55, 1.18]) {
            place(0, 0, angle + random() * 0.28, () => {
              const length = 3 + random() * 3.4;
              line([0, 0, length, 0], ink, 0.27, 0.09);
              for (let i = 1; i < 20; i++) {
                const start = (length * i) / 20;
                for (const s of [-1, 1]) {
                  const reach = Math.sin((i * Math.PI) / 20) * s * (0.6 + random() * 0.45);
                  line([start, 0, start + 0.27, 0, start + 0.82, reach], ink, 0.27, 0, true);
                }
              }
            });
          }
        });
      }
    }
  }
  function drizzle() {
    for (let i = 0; i < 54; i++) {
      const x = random() * 40,
        y = random() * 30;
      oval(x, y, 1.1, 0.28, '#8adcff', 0.048);
      oval(x, y, 0.27, 0.18, '#bce7ff', 0.13, 0.024);
      oval(x, y, 0.4, 0.27, '#bce7ff', 0.076, 0.02);
    }
  }
  function crossing(x: number, y: number, angle: number, n: number) {
    place(x, y, angle, () => {
      for (let i = 0; i < n; i++) {
        rect(i - n / 2, -1.55, 0.51, 3.1, chalk, 0.23);
        rect(i - n / 2 + 0.14, random() * 2 - 1, 0.12, 0.19, floor, 0.15);
      }
      rect(-n / 2, 1.95, n - 0.5, 0.11, chalk, 0.32);
    });
  }
  function avenue(v: boolean, width: number, stripe: string, angle = 0) {
    place(20, 15, (v ? Math.PI / 2 : 0) + angle, () => {
      rect(-27, -width, 54, width * 2, floor);
      for (const sign of [-1, 1]) {
        rect(-27, sign * width, 54, 0.23, ink, 0.5);
        rect(-27, sign * (width - 0.37), 54, 0.09, stripe, 0.47);
        rect(-27, sign * (width - 0.58), 54, 0.05, stripe, 0.33);
        for (let i = -22; i < 22; i += 4) {
          rect(i, sign * 0.12, 2, 0.08, chalk, 0.21);
          const y = sign * (width - 0.92);
          rect(i, y - 0.17, 0.8, 0.34, ink, 0.72);
          for (let j = 0; j < 7; j++) rect(i + 0.07 + j * 0.1, y - 0.13, 0.035, 0.26, trim, 0.8);
        }
      }
    });
  }
  function wave(
    y: number,
    amplitude: number,
    frequency: number,
    offset: number,
    color: string,
    opacity: number,
    width: number,
  ) {
    const path: number[] = [];
    for (let x = -4; x <= 44; x += 0.18)
      path.push(x, y + Math.sin(x * frequency + offset) * amplitude);
    line(path, color, opacity, width);
  }
  function tessellate() {
    for (let row = -1; row <= 23; row++) {
      for (let col = -1; col <= 27; col++) {
        const x = (col + (row % 2) * 0.5) * Math.sqrt(3) * 0.94;
        const y = row * 1.41;
        const points: number[] = [];
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * TAU;
          points.push(x + Math.sin(a) * 0.94, y + Math.cos(a) * 0.94);
        }
        line(points, trim, random() * 0.22, 0, true);
        line(points, ink, 0.48, 0.046);
        line(points.slice(4, 10), '#a4e5f5', 0.155, 0.031);
      }
    }
  }
  function platform(x: number) {
    rect(x - 1.65, 0, 3.3, 30, ink, 0.57);
    for (let i = 0; i < 30; i += 0.63) {
      rect(x - 1.26, i, 2.52, 0.29, '#a88062', 0.29);
      rect(x - 1.26, i, 2.52, 0.046, chalk, 0.17);
      for (const s of [-1, 1]) rect(x + 0.8 * s - 0.18, i, 0.36, 0.27, ink, 0.8);
    }
    for (const s of [-1, 1]) {
      rect(x + s * 0.8 - 0.08, 0, 0.16, 30, '#85a3a5', 0.57);
      rect(x + s * 0.8 - 0.07, 0, 0.045, 30, chalk, 0.52);
      rect(x + s * 1.9, 0, 0.08, 30, gold, 0.65);
      for (let y = 0; y < 30; y += 0.48) rect(x + s * 2.2 - 0.085, y, 0.17, 0.32, gold, 0.39);
    }
  }
  // Reflected colour stays on the ground texture. No extra lights, transparent
  // planes or animated marks near the player, loot and warning silhouettes.
  function reflections() {
    for (const { x, y, w, h, prop } of map.blocks) {
      const front = y + h * 0.5;
      const side = w * 0.5;
      if (map.id === 'wedding') {
        if (prop === 0) {
          // Fan embroidery around the opening of the mandap.
          for (const s of [-1, 1]) {
            place(x + s * side, front, s * -0.16, () => {
              pool(0, 0, 3.4, '#ff792b', 0.28);
              for (let i = 0; i < 9; i++)
                place(0, 0, -s * i * 0.3, () => {
                  oval(0, 1.26, 0.165, 0.55, i % 2 ? gold : '#ff7697', 0.31, 0.055);
                  oval(0, 1.53, 0.08, 0.19, gold, 0.27);
                  oval(0, 2.04, 0.07, 0.07, gold, 0.54);
                });
            });
          }
        } else if (prop === 2) {
          // Petals settle next to the brass urn.
          const phase = x + y;
          for (let j = 0; j < 19; j++) {
            const a = phase + 2.4 * j;
            const r = 0.93 + (j % 4) * 0.18;
            oval(
              x + Math.cos(a) * r,
              y + Math.sin(a) * r,
              0.051,
              0.11,
              j % 3 ? gold : '#f85884',
              0.37,
              0,
              a,
            );
          }
        }
      } else if (map.id === 'dubai' && prop === 0) {
        // Interlocking ripples cast by the tank's glass wall.
        radial(x, y, 32, (i) => {
          const a = (TAU * i) / 32;
          const edge = side / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
          const r = 0.57 + 0.21 * Math.cos(i * 1.92);
          oval(edge + 0.11, 0, 0.79, r, '#83e5ee', 0.17, 0.054, 0.34);
          oval(edge + 0.72, 0.19, 0.87, r, '#83e5ee', 0.13, 0.043, -0.61);
          if (i % 4 === 0) pool(edge, 0, 3.2, '#3bdcef', 0.19);
        });
      } else if (map.id === 'bali' && prop === 0) {
        // A woven checker at the two edges of the stone steps.
        for (const s of [-1, 1]) {
          const px = x + s * 1.72;
          rect(px - 0.39, front, 0.78, 1.71, ink, 0.37);
          for (let j = 0; j < 9; j++)
            for (let i = j % 2; i < 4; i += 2)
              rect(px - 0.38 + i * 0.19, front + j * 0.19, 0.19, 0.19, chalk, 0.22);
          rect(px - 0.39, front + 1.71, 0.78, 0.083, gold, 0.37);
          pool(px, front, 2.6, '#ff9c47', 0.21);
        }
      } else if (map.id === 'moon' && prop === 2) {
        pool(x, y, 2.69, '#ff6936', 0.24);
        pool(x, y, 1.51, '#ffba69', 0.16);
      } else if ((map.id === 'tokyo' && prop !== 1) || (map.id === 'moon' && prop === 0)) {
        // Broken vertical strips of the illuminated signs in wet asphalt and sand.
        for (const s of [-1, 1]) {
          const px = x + s * w * 0.36;
          const color = s === 1 ? '#ff4295' : '#45dfff';
          const span = prop === 0 ? 4.21 : 1.84;
          pool(px, front, span, color, 0.21);
          for (let j = 0; j < 21; j++) {
            const t = j / 21;
            const wisp = 0.27 + 0.19 * Math.cos(j * 2.7);
            const left = px + Math.sin(j * 9.2) * 0.21 * (1 + t) - wisp * 0.5;
            rect(left, front + t * span, wisp, 0.07, color, 0.25 * (1 - t));
          }
        }
      }
    }
  }
  function decoration() {
    const focal = map.blocks.filter((block) => block.prop === 0);
    const cx = focal.length ? focal.reduce((sum, p) => sum + p.x, 0) / focal.length : 20;
    const cy = focal.length ? focal.reduce((sum, p) => sum + p.y, 0) / focal.length : 15;
    switch (map.id) {
      case 'charminar': {
        pavers(1.45, 0.88);
        for (const x of [cx - 7, cx + 7])
          for (const y of [cy - 5, cy + 9]) {
            pool(x, y, 6, trim, 0.34);
            rosette(x, y, 3.7, 16, gold);
            rosette(x, y, 1.74, 8, accent);
          }
        for (const s of [-1, 1]) {
          rect(cx + 3.6 * s, 0, 0.086, 30, gold, 0.26);
          rect(0, cy + 3.6 * s, 40, 0.086, gold, 0.26);
          for (let i = 0; i < 40; i++) {
            oval(i + 0.5, cy + 3.85 * s, 0.175, 0.067, gold, 0.23, 0, 0.6);
            oval(cx + 3.85 * s, i + 0.5, 0.175, 0.067, gold, 0.23, 0, -0.6);
          }
        }
        petals('#ffae53', 24);
        break;
      }
      case 'bangkok': {
        rect(0, 0, 40, 30, '#674536', 0.38);
        pavers(3.8, 0.45);
        for (let x = 1.91; x < 40; x += 3.8) {
          rect(x - 0.09, 0, 0.181, 30, ink, 0.29);
          for (let y = 0.21; y < 30; y += 0.45) oval(x, y, 0.041, 0.041, chalk, 0.21);
        }
        for (const b of map.blocks)
          if (b.prop === 1) {
            const w = b.w + 0.59,
              h = b.h + 0.59;
            rect(b.x - w / 2, b.y - h / 2, w, h, '#093840', 0.92);
            for (let i = 0; i < 24; i++)
              rect(
                b.x + (random() - 0.5) * w,
                b.y + (random() - 0.5) * h,
                0.3,
                0.035,
                accent,
                0.32,
              );
          }
        fronds();
        break;
      }
      case 'vegas': {
        pavers(1.5, 1.5, false);
        for (let j = 0; j < 20; j++)
          for (let i = j % 2; i < 27; i += 2) rect(2 + i * 1.5, 1.5 * j, 1.5, 1.5, ink, 0.29);
        for (let j = 0; j < 2; j++) {
          const r = 5.35 + j * 0.67;
          rim(cx, cy, r, gold, 0.078, 0.36);
          radial(cx, cy, 40, (i) =>
            rect(-0.132, r + 0.07, 0.264, 0.47, i % 2 ? accent : gold, 0.28),
          );
        }
        for (const x of [2, 26, 38]) {
          rect(x - 0.3, 0, 0.6, 30, accent, 0.14);
          for (const s of [-1, 1]) rect(x + 0.27 * s, 0, 0.052, 30, gold, 0.43);
          for (let i = 0; i < 30; i++) oval(x, i + 0.5, 0.092, 0.092, i % 2 ? gold : accent, 0.62);
        }
        break;
      }
      case 'antarctica': {
        pavers(4, 3, false);
        for (let i = 0; i < 120; i++) {
          const x = random() * 40,
            y = random() * 30;
          pool(x, y, 0.5 + random() * 3, accent, 0.11);
          line(
            [x, y, x - 0.55, y + 0.36, x - 0.76, y + 0.27, x - 1.32, y + 0.72],
            chalk,
            0.13,
            0.036,
          );
        }
        for (const x of [cx - 4, cx + 4])
          for (let j = 0; j < 40; j++)
            place(x, j * 0.76, 0.56, () => rect(-0.263, 0, 0.526, 0.151, gold, 0.33));
        for (const r of [3.9, 6.4, 8.9]) rim(cx, cy, r, accent, 0.039, 0.33);
        break;
      }
      case 'filmcity': {
        pavers(3, 1.62);
        for (const y of [cy - 5, cy + 8])
          place(cx, y, -0.133, () => {
            rect(-24, -1.5, 48, 3, ink, 0.36);
            for (const s of [-1, 1]) {
              rect(-24, s * 1.43, 48, 0.059, gold, 0.27);
              for (let j = -60; j < 60; j++)
                rect(j * 0.42, s * 1.168 - 0.089, 0.216, 0.178, gold, 0.31);
            }
            for (let j = -8; j < 8; j++) rect(j * 3, -1, 0.091, 2, gold, 0.24);
          });
        for (const b of map.blocks) if (b.prop === 2) pool(b.x, b.y, 4, gold, 0.27);
        break;
      }
      case 'singapore': {
        pavers(2.6, 1.31, true, 0.34);
        for (let i = 0; i < 35; i++) {
          const x = random() * 40,
            y = random() * 30;
          pool(x, y, 3.4, '#519977', 0.19);
          radial(x, y, 8, (j) => oval(0, 0.66, 0.21, 0.71, j % 2 ? accent : '#c078e3', 0.085));
          rim(x, y, 1.71, accent, 0.037, 0.18);
        }
        fronds();
        petals('#db9ffc', 17);
        break;
      }
      case 'berlin': {
        pavers(2, 2, false);
        for (let x = 0; x <= 40; x += 4)
          for (let y = 1; y <= 30; y += 2) {
            rect(x - 0.13, y - 0.65, 0.26, 1.3, ink, 0.58);
            for (let i = -3; i <= 3; i++) rect(x - 0.092, y + 0.164 * i, 0.184, 0.066, trim, 0.45);
          }
        for (const y of [cy + 3, cy + 9, cy + 15]) {
          rect(0, y, 40, 0.07, accent, 0.44);
          for (let i = 0; i < 40; i++) rect(i, y + 0.219, 0.654, 0.05, accent, 0.37);
        }
        for (const b of map.blocks) if (b.prop === 1) pool(b.x, b.y, 5, accent, 0.24);
        break;
      }
      case 'kyoto': {
        pavers(2.18, 1.3);
        for (let i = 0; i < 40; i++) {
          const y = i * 0.75;
          rect(cx - 3.4, y, 6.8, 0.71, i % 2 ? trim : chalk, 0.11);
          rect(cx - 3.4, y, 6.8, 0.053, chalk, 0.19);
          for (const s of [-1, 1]) pool(cx + s * (3.5 + random()), y, 1.6, '#538150', 0.19);
        }
        drizzle();
        petals('#ed8048', 52);
        break;
      }
      case 'wedding': {
        pavers(1.85, 1.85, false, Math.PI / 4);
        // Silk aisle from the south gate to the mandap, with two woven selvedges.
        rect(cx - 3.82, 0, 7.64, 30, '#b52a4f', 0.42);
        for (const side of [-1, 1]) {
          const edge = cx + side * 3.55;
          for (const inset of [-0.26, -0.17, 0.24]) rect(edge + inset, 0, 0.046, 30, gold, 0.54);
          for (let k = 0; k < 30; k += 0.6) {
            line(
              [edge, k, edge + 0.13, k + 0.3, edge, k + 0.6, edge - 0.13, k + 0.3],
              gold,
              0.53,
              0,
              true,
            );
          }
        }
        for (const y of [3, 9, 15, 21, 27]) rosette(cx, y, 2.65, 16, gold);
        for (const x of [5.8, 34.2]) {
          for (const y of [3.8, 15, 26.2]) rosette(x, y, 3.2, 10, '#ff9d91');
        }
        // Parquet in the dance enclosure.
        for (const h of map.hazards) {
          for (let i = 0; i < h.w; i++) {
            for (let j = i % 2; j < h.h; j += 2)
              rect(h.x - h.w / 2 + i, h.y - h.h / 2 + j, 1, 1, chalk, 0.1);
          }
        }
        pool(cx, cy, 11, gold, 0.19);
        petals(gold, 41);
        petals('#ff7393', 25);
        break;
      }
      case 'dubai':
        pavers(2.5, 2.5, false);
        for (const r of [4.8, 5.1, 5.23, 9.42, 9.62, 12.94, 13.15])
          rim(cx, cy, r, '#77d5ff', 0.073);
        radial(cx, cy, 64, () => rect(4.82, 0, 0.26, 0.07, chalk, 0.4));
        pool(cx, cy, 12, '#00caff', 0.27);
        for (let i = 0; i < 52; i++) {
          const x = cx + (random() - 0.5) * 18,
            y = cy + (random() - 0.5) * 17;
          c.beginPath();
          c.arc(x, y, 1.1 + random() * 2, i, i + 1.18);
          stroke('#9bfff6', 0.13, 0.053);
        }
        break;
      case 'bali':
        pavers(1.77, 1.04);
        for (let i = 0; i < 72; i++)
          pool(random() * 40, random() * 30, 1 + random() * 2.5, '#8baf43', 0.094);
        for (const s of [-1, 1]) {
          const y = cy + s * 3.8;
          rect(0, y, 40, 0.65, ink, 0.32);
          for (let x = 0; x < 40; x += 0.65) {
            line(
              [x, y + 0.32, x + 0.32, y + 0.05, x + 0.65, y + 0.32, x + 0.32, y + 0.6, x, y + 0.32],
              gold,
              0.25,
              0.04,
            );
          }
        }
        fronds();
        petals('#ffeaab', 32);
        break;
      case 'moon':
        for (let i = 0; i < 78; i++) wave(i * 0.41, 0.37, 0.68, i * 0.14, chalk, 0.028, 0.091);
        for (let i = 0; i < 9; i++) wave(28 + i * 0.4, 0.6, 0.84, 0.13 * i, '#51dcff', 0.17, 0.24);
        for (let i = 0; i < 4; i++) {
          const x = 6 + i * 9.4,
            color = i % 2 ? '#32ccff' : accent;
          pool(x, cy + 3, 8.4, color, 0.28);
          line([x - 1, cy, x + 1, cy, x + 4, 23, x - 3, 23], color, 0.076, 0, true);
        }
        radial(cx, cy, 30, (i) =>
          rect(5.5, 0, 0.1 + random() * 1.3, 0.19, i % 2 ? accent : chalk, 0.26),
        );
        fronds();
        petals(accent, 15);
        break;
      case 'tokyo':
        pavers(1.26, 0.93);
        avenue(true, 4.4, accent, 0.09);
        crossing(19.2, 22, -0.57, 13);
        crossing(21, 8.6, 0.57, 13);
        for (const x of [6, 30]) {
          pool(x, 14, 10, x < 10 ? '#1299ef' : '#ff40a4', 0.26);
          for (let i = 0; i < 32; i++)
            rect(
              x + random() * 4,
              random() * 26,
              0.08 + random() * 0.2,
              random() * 3.2,
              accent,
              random() * 0.09,
            );
        }
        petals(accent, 43);
        break;
      case 'paris':
        // Fan-set cobbles. Keep individual stone edges quiet behind combat.
        pavers(0.84, 0.53);
        for (let r = 2; r < 23; r += 0.5) {
          c.beginPath();
          c.arc(cx, cy, r, 0, TAU);
          stroke(ink, 0.21, 0.041);
        }
        for (const r of [5, 5.23, 9.7, 9.81, 13.5, 13.8]) rim(cx, cy, r, accent, 0.09);
        radial(cx, cy, 16, (i) => {
          line([4.7, -0.68, i % 2 ? 8.7 : 6.8, 0, 4.7, 0.68], gold, 0.2, 0.05);
          rect(10, 0, 3.4, 0.08, accent, 0.22);
        });
        petals('#ffb06e', 27);
        break;
      case 'rome':
        pavers(1.45, 0.88, true, 0.16);
        for (const r of [5.16, 8.84, 12.2, 15.9]) {
          rim(cx, cy, r, ink, 0.74, 0.39);
          rim(cx, cy, r - 0.37, gold);
          rim(cx, cy, r + 0.37, gold);
          radial(cx, cy, Math.ceil(r * 7), (i) =>
            rect(r - 0.24, -0.32, 0.48, 0.64, i % 2 ? accent : chalk, i % 2 ? 0.17 : 0.084),
          );
        }
        pool(cx, cy, 10, '#ff843b', 0.24);
        break;
      case 'london':
        pavers(1.34, 0.85);
        avenue(false, 4.25, gold);
        crossing(9.5, 15, Math.PI / 2, 8);
        crossing(29.5, 15, -Math.PI / 2, 8);
        for (let i = 0; i < 10; i++) {
          const x = 11.7 + i * 1.65;
          line([x, 18.3, x + 0.88, 17.92, x + 1.65, 18.3], chalk, 0.34, 0.08);
        }
        drizzle();
        break;
      case 'venice':
        pavers(1.1, 1.1, false, Math.PI / 4);
        place(20, 15, Math.PI / 4, () => {
          for (let i = -6; i <= 6; i++) {
            for (const angle of [0, Math.PI / 2]) {
              place(0, 0, angle, () => {
                rect(-26, i * 4.4 - 0.18, 52, 0.36, chalk, 0.095);
                rect(-26, i * 4.4 - 0.025, 52, 0.05, accent, 0.35);
              });
            }
          }
        });
        rosette(cx, cy, 5.6, 12, gold);
        for (const y of [0, 30]) pool(20, y, 13, '#32c5f6', 0.15);
        break;
      case 'depot':
        pavers(1.83, 1.04);
        for (const rail of map.hazards) {
          platform(rail.x);
          const x = rail.x + (rail.x < cx ? -3.4 : 2.7);
          rect(x, 0, 0.7, 30, gold, 0.21);
          for (let y = 0; y < 30; y += 0.21) rect(x + 0.08, y, 0.54, 0.053, ink, 0.37);
        }
        drizzle();
        break;
      case 'seoul':
        tessellate();
        for (const s of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            const x = 20 + s * (8 + 0.3 * i);
            line(
              [x, 0, x, 6, x + s * 4, 10, x + s * 4, 20, x, 24, x, 30],
              i === 1 ? '#5fe4fe' : accent,
              0.35,
              i === 1 ? 0.095 : 0.05,
            );
          }
          pool(20 + s * 10, 16, 9, s === 1 ? '#dc42dc' : '#4071ff', 0.25);
        }
        radial(cx, cy, 32, () => rect(4.1, 0, 0.45 + random() * 1.65, 0.31, accent, 0.23));
        break;
      case 'miami':
        pavers(2.5, 1.26, false);
        avenue(false, 3.62, '#4ee4de');
        for (const y of [4, 26]) {
          for (let x = 0; x <= 40; x += 5) {
            for (let i = 0; i < 5; i++) {
              c.beginPath();
              c.arc(x, y, 1.1 + i * 0.34, y > 15 ? Math.PI : 0, y > 15 ? TAU : Math.PI);
              stroke(i % 2 ? '#61eaca' : accent, 0.29, 0.063);
            }
          }
        }
        pool(10, 10, 12, '#08b2dc', 0.29);
        pool(31, 18, 12, '#e450b0', 0.23);
        fronds();
        break;
      case 'cairo':
        pavers(2.77, 1.97);
        for (const y of [3.3, 26.7]) {
          rect(0, y - 0.83, 40, 1.66, ink, 0.32);
          for (let i = 0; i < 40; i += 2) {
            line(
              [i, y + 0.69, i + 1, y - 0.69, i + 2, y + 0.69],
              i % 4 ? '#6ad9d5' : gold,
              0.4,
              0.081,
            );
          }
        }
        for (let i = 0; i < 17; i++) wave(8 + i, 2.16, 0.32, 0.11 * i, gold, 0.08, 0.09);
        radial(cx, cy, 24, () => line([3, -0.21, 8.9, 0, 3, 0.21], gold, 0.13, 0, true));
        break;
      case 'rio':
        for (let i = -1; i <= 10; i++) {
          wave(i * 3.3, 0.84, 1.14, 0, ink, 0.4, 1.28);
          wave(i * 3.3 + 0.87, 0.84, 1.14, 0, chalk, 0.19, 0.41);
        }
        pavers(0.61, 0.44);
        fronds();
        petals('#ffe456', 22);
        break;
      case 'manhattan':
        pavers(1.69, 1.26, false);
        avenue(true, 4.45, gold);
        avenue(false, 4.9, gold);
        for (const side of [-1, 1]) {
          crossing(20 + side * 6.9, 15, (-side * Math.PI) / 2, 9);
          crossing(20, 15 + side * 7.3, side < 0 ? Math.PI : 0, 8);
          for (let i = 0; i < 6; i++) rect(20 + side * 10.5, i * 5, 0.08, 2.5, chalk, 0.36);
        }
        drizzle();
        break;
      case 'santorini':
        pavers(1.78, 1.26, true, -0.36);
        for (const y of [5, 25]) {
          rect(0, y - 0.94, 40, 1.88, '#418ef2', 0.27);
          for (let x = -1; x < 40; x += 2) {
            line(
              [
                x,
                y - 0.65,
                x + 1.69,
                y - 0.65,
                x + 1.69,
                y + 0.31,
                x + 0.72,
                y + 0.31,
                x + 0.72,
                y - 0.05,
                x + 1.35,
                y - 0.05,
              ],
              chalk,
              0.34,
              0.16,
            );
            line([x + 0.31, y - 0.29, x + 0.31, y + 0.65, x + 2, y + 0.65], chalk, 0.34, 0.16);
          }
        }
        petals('#fc83c5', 36);
        break;
      case 'jaipur':
        pavers(2, 2, false);
        for (let x = 0; x <= 40; x += 4) {
          for (let y = 0; y <= 32; y += 4) {
            place(x, y, 0, () => {
              radial(0, 0, 2, (i) => {
                c.rotate((i * Math.PI) / 4);
                line(
                  [-1.36, -1.36, 1.36, -1.36, 1.36, 1.36, -1.36, 1.36, -1.36, -1.36],
                  gold,
                  0.18,
                  0.055,
                );
              });
              rosette(0, 0, 1.16, 8, accent);
            });
          }
        }
        petals('#ffbb79', 26);
        break;
      case 'reykjavik':
        tessellate();
        for (let i = 0; i < 12; i++)
          wave(6 + i * 1.23, 2.1, 0.39, i * 0.35, i % 2 ? '#66c6ed' : accent, 0.046, 1.2);
        for (let i = 0; i < 38; i++) {
          const x = random() * 40,
            y = random() * 30;
          pool(x, y, 2.3, '#98d5eb', 0.091);
          for (let j = 0; j < 23; j++)
            oval(x + random() * 2, y + random() * 0.72, 0.07, 0.044, '#d5faff', 0.21);
        }
        break;
      case 'sydney':
        pavers(4.8, 0.49);
        for (let x = 0; x <= 40; x += 4.8) {
          rect(x - 0.07, 0, 0.14, 30, ink, 0.4);
          for (let y = 0.25; y < 30; y += 0.49) oval(x, y, 0.04, 0.04, chalk, 0.32);
        }
        rim(20, 15, 7.24, accent, 0.11);
        rim(20, 15, 7.44, chalk);
        radial(20, 15, 16, (i) => {
          const length = i % 2 ? 3.8 : 6.6;
          line([0, 0, 0.77, 1.77, 0, length, -0.77, 1.77, 0, 0], chalk, 0.33, 0.063);
          line([0, 0, 0.77, 1.77, 0, length], accent, 0.21, 0, true);
        });
        break;
      case 'mexico':
        pavers(1.61, 1.61, false, Math.PI / 4);
        for (const x of [5.5, 20, 34.5]) {
          for (const y of [5, 15, 25]) {
            const r = x === 20 ? 3.9 : 2.5;
            radial(x, y, 18, (i) =>
              oval(0, r * 0.74, r * 0.107, r * 0.29, i % 2 ? gold : '#ff695e', 0.21),
            );
            rosette(x, y, r * 0.64, 9, gold);
          }
        }
        petals(gold, 46);
        break;
    }
  }

  function tyreMarks(x: number, y: number, angle: number) {
    place(x, y, angle, () => {
      for (const wheel of [-1.08, 1.08]) {
        for (let i = 0; i < 64; i++) {
          const px = (i - 32) * 0.135;
          const py = wheel + px * px * 0.048;
          const fade = Math.sin((i * Math.PI) / 64);
          rect(px, py, 0.14, 0.28, ink, 0.36 * fade);
          rect(px, py + 0.035, 0.105, 0.21, ink, 0.26 * fade);
          rect(px, py + 0.105, 0.12, 0.032, trim, 0.22 * fade);
        }
      }
    });
  }
  function weathering() {
    const street = ['london', 'miami', 'tokyo', 'manhattan'].includes(map.id);
    const brokenStone = ['cairo', 'bali', 'rome', 'depot', 'reykjavik', 'rio'].includes(map.id);
    if (street) {
      const vertical = map.id === 'tokyo';
      tyreMarks(vertical ? 21 : 13, vertical ? 9 : 14, vertical ? 1.68 : -0.17);
      tyreMarks(vertical ? 19 : 28, vertical ? 21 : 16, vertical ? 1.3 : 2.94);
      for (const side of [-1, 1]) {
        const x = 20 + (vertical ? 2 : 12) * side,
          y = 15 + (vertical ? 9 : 2) * side;
        place(x, y, -0.44, () => {
          oval(0, 0, 0.66, 0.66, ink, 0.69);
          rim(0, 0, 0.59, trim, 0.073, 0.56);
          for (let i = -3; i <= 3; i++) {
            const half = Math.sqrt(0.23 - i * i * 0.015);
            rect(-half, i * 0.116, 2 * half, 0.042, trim, 0.57);
          }
        });
      }
    }
    if (brokenStone || street) {
      for (let i = 0; i < 34; i++) {
        place(random() * 40, random() * 30, random() * TAU, () => {
          const length = 0.5 + random() * 2.1;
          const points = [
            0,
            0,
            length * 0.33,
            -0.25,
            length * 0.44,
            -0.12,
            length * 0.65,
            -0.18,
            length,
            0.08,
          ];
          line(points, ink, 0.53, 0.056);
          line([length * 0.33, -0.25, length * 0.44, -0.4, length * 0.73, -0.53], ink, 0.47, 0.029);
          for (let j = 0; j < 13; j++) {
            const px = random() * length,
              py = random() * 0.84 - 0.53;
            rect(px, py, 0.118, 0.071, ink, 0.38);
            rect(px, py, 0.079, 0.03, chalk, 0.22);
          }
        });
      }
    }

    // A small repeating grain plate avoids reading or touching millions of
    // pixels in the full floor texture. Rough stone has a coarser tooth.
    const noise = surface(173, 173, 1);
    const tile = noise.createImageData(173, 173);
    for (let i = 0; i < tile.data.length; i += 4) {
      const value = Math.floor(random() * 256);
      tile.data[i] = tile.data[i + 1] = tile.data[i + 2] = value;
      tile.data[i + 3] = 255;
    }
    noise.putImageData(tile, 0, 0);
    const grain = c.createPattern(noise.canvas, 'repeat');
    if (grain) {
      const scale = street || brokenStone ? 14 : 22;
      c.save();
      c.scale(1 / scale, 1 / scale);
      c.globalCompositeOperation = 'overlay';
      c.globalAlpha = street || brokenStone ? 0.36 : 0.23;
      c.fillStyle = grain;
      c.fillRect(0, 0, 40 * scale, 30 * scale);
      c.restore();
    }
  }

  function ground() {
    rect(0, 0, 40, 30, floor);
    decoration();

    // Slight changes in reflected light and wear break up the even tile grid.
    for (let i = 0; i < 75; i++) {
      pool(random() * 40, random() * 30, 0.5 + random() * 4, i % 3 ? ink : trim, 0.103);
    }
    for (let i = 0; i < 3650; i++) {
      rect(
        random() * 40,
        random() * 30,
        0.035 + random() * 0.086,
        0.029 + random() * 0.046,
        i % 3 ? ink : chalk,
        random() * 0.18,
      );
    }
    for (let i = 0; i < 42; i++) {
      const x = random() * 40,
        y = random() * 30,
        angle = random() * TAU;
      place(x, y, angle, () => {
        for (let n = 0; n < 12; n++) {
          rect(random() - 0.5, 0.29 * random(), random() * 0.77, 0.029, chalk, random() * 0.14);
        }
      });
    }
    // Cool skylight on one side, warm reflected light on the opposite edge.
    pool(5, 4, 21, '#b2d8ff', 0.08);
    pool(35, 26, 19, accent, 0.086);
    reflections();
    weathering();
    rect(0, 0, 40, 30, ink, 0.22);

    for (const { x, y, w, h, prop } of map.blocks) {
      const depth = prop === 0 ? 0.15 : prop === 1 ? 0.104 : 0.063;
      const left = x - w / 2,
        top = y - h / 2;
      // Tight contact occlusion only. Cast shadows come from the prop meshes.
      for (let i = 0; i < 5; i++) {
        const pad = i * 0.068;
        rect(left - pad + depth * 0.55, top - pad + depth, w + pad * 2, h + pad * 2, ink, 0.08);
      }
      rect(left - 0.048, top - 0.031, w + 0.096, h + 0.068, ink, 0.45);
    }

    place(20, 15, 0, () => {
      c.scale(20, 15);
      const vignette = c.createRadialGradient(0, 0, 0.56, 0, 0, 1.36);
      vignette.addColorStop(0, ink + '00');
      vignette.addColorStop(1, ink);
      rect(-1, -1, 2, 2, vignette, 0.62);
    });
    for (const { x, y } of map.portals) pool(x, y, 3.3, accent, 0.19);
  }

  function outer() {
    c.translate(36, 36);
    const coastal = [
      'bangkok',
      'bali',
      'moon',
      'venice',
      'miami',
      'rio',
      'santorini',
      'sydney',
      'reykjavik',
    ].includes(map.id);
    rect(-36, -36, 112, 102, ink);
    pool(20, 15, 48, coastal ? '#0e5168' : trim, coastal ? 0.76 : 0.32);
    if (coastal) {
      for (let i = 0; i < 1450; i++) {
        const x = random() * 80 - 20,
          y = random() * 62 - 16;
        line([x, y, x + 0.3, y - 0.14, x + 0.7 + random(), y], '#70cbdd', random() * 0.17, 0.105);
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const d = i * 2.42 + 0.61;
        line([-d, -d, 40 + d, -d, 40 + d, 30 + d, -d, 30 + d, -d, -d], ink, 0.32, 0.18);
      }
    }
    for (const p of map.portals) pool(p.x, p.y, 6, accent, 0.12);
    rect(-0.57, -0.4, 41.27, 31.48, ink, 0.85);
  }
  return { ground, outer };
}

export function buildFloor(scene: THREE.Scene, map: Arena): void {
  const back = surface(112, 102, 7);
  painter(back, map).outer();
  plane(scene, back, 112, 102, -0.23);
  const ctx = surface(40, 30, 48);
  painter(ctx, map).ground();
  plane(scene, ctx, 40, 30, 0);
}
