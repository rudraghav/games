import { inHand } from './loadout';
import { roaming } from './sim-geometry';
import { operatorOf, type SimState } from './sim-model';
import type { Cue, Point } from './types';
import type { View } from './world';

type Mark = Point & { angle: number; kind: 'scar' | 'burn' | 'magazine'; light: boolean };
type Canvas = CanvasRenderingContext2D;

// World marks are cosmetic. One bounded ring lasts the whole arena, even
// across wave changes. Clearing a map never touches gameplay randomness.
export function battlefield() {
  const tracks: Mark[] = [];
  let next = 0;
  const flashes: (Point & { born: number; power: number; cool: boolean })[] = [];
  function add(f: Cue, s: SimState) {
    const split = f.contact === 'ice' || f.contact === 'breach';
    const light = split || f.type === 'shot' || f.type === 'blast';
    const mark =
      s.map.overhead &&
      ((f.type === 'blast' && f.blast !== 'vortex') ||
        f.type === 'reload' ||
        (f.type === 'hit' && !f.to && (!f.contact || f.contact === 'ricochet')));
    if (!light && !mark) return;
    const p = operatorOf(s, f.owner);
    const gun = inHand(p).gun;
    const family = f.family ?? gun.family;
    if (light) {
      const cool = split
        ? f.contact === 'ice'
        : f.blast === 'vortex' || ['Arc', 'Ray', 'Rail', 'Frost', 'Laser'].includes(family);
      if (flashes.length >= 8) flashes.shift();
      const heavy = ['Shotgun', 'Scatter', 'Launcher', 'Rail', 'Revolver'].includes(family);
      flashes.push({
        x: f.x,
        y: f.y,
        born: s.time,
        power: f.type === 'blast' ? 2 : split ? 1.55 : heavy ? 1.3 : 1,
        cool,
      });
    }
    if (!mark) return;
    const magazine = f.type === 'reload';
    if (magazine && !['Rifle', 'SMG', 'LMG', 'Pistol', 'Marksman'].includes(gun.family)) return;
    const x = f.x - (magazine ? 0.54 * Math.sin(p.angle) : 0);
    const y = f.y + (magazine ? 0.54 * Math.cos(p.angle) : 0);
    if (!roaming(s) && (x < 0 || x > 40 || y < 0 || y > 30)) return;
    const kind = magazine ? 'magazine' : f.type === 'hit' ? 'scar' : 'burn';
    const last = tracks[(next + 95) % 96];
    if (last && kind === last.kind && Math.abs(last.x - x) + Math.abs(last.y - y) < 0.24) return;
    tracks[next] = {
      x,
      y,
      angle: f.angle ?? p.angle + Math.sin(x * 175 + y * 377),
      kind,
      light: !!(next % 2),
    };
    next = (next + 1) % 96;
  }
  function draw(c: Canvas, v: View, s: SimState, still: boolean) {
    const lit = !still && flashes.length > 0 && s.time - flashes[flashes.length - 1].born < 0.11;
    if (!tracks.length && !lit) return;
    const u = v.scale;
    const hard = s.map.id !== 'field' && s.map.id !== 'farm';
    c.save();
    for (const mark of tracks) {
      const { x, y } = v.project(mark);
      if (x < -u || y < -u || x > v.width + u || y > v.height + u) continue;
      c.save();
      c.translate(x, y);
      c.rotate(mark.angle);
      const near = v.near(mark);
      c.scale((u / 22) * near, (u / 22) * near * (v.lens ? v.squash : 1));
      if (mark.kind === 'magazine') {
        c.fillStyle = '#11151987';
        c.fillRect(-3, -1, 8, 4);
        c.fillStyle = '#212626';
        c.fillRect(-4, -2, 8, 3.7);
        c.fillStyle = '#777668';
        c.fillRect(-3.5, -1.5, 5, 0.85);
        c.fillStyle = '#9f804d';
        c.fillRect(3, -1, 1, 2);
      } else if (mark.kind === 'scar') {
        c.fillStyle = '#110f12bc';
        c.beginPath();
        c.ellipse(0, 0, 2.6, 1.92, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = hard ? '#ceceae70' : '#87795787';
        c.fillRect(-1, 1.5, 3.3, 0.95);
        c.fillRect(-4, -2, 1.5, 1);
        c.fillRect(-2.5, 3, 1, 1.5);
      } else {
        c.scale(mark.light ? 1 : 0.79, mark.light ? 0.84 : 0.93);
        const dusk = c.createRadialGradient(0, 0, 1, 0, 0, 17);
        dusk.addColorStop(0, '#110e15bf');
        dusk.addColorStop(0.5, '#17120e68');
        dusk.addColorStop(1, '#211a1200');
        c.fillStyle = dusk;
        c.fillRect(-17, -17, 34, 34);
        c.strokeStyle = hard ? '#16171e85' : '#321f1687';
        c.lineWidth = 1;
        for (let j = 0; j < 9; j++) {
          c.rotate(2.4);
          c.beginPath();
          c.moveTo(3, 0);
          c.lineTo(7, j % 2 ? -2 : 3);
          c.lineTo(10 + ((j * 7) % 10), (j % 3) + 1);
          c.stroke();
        }
      }
      c.restore();
    }
    if (lit)
      for (const f of flashes) {
        const t = (s.time - f.born) / 0.11;
        if (t < 0 || t >= 1) continue;
        const { x, y } = v.project(f),
          r = u * f.power * 1.8;
        if (x < -r || y < -r || x > v.width + r || y > v.height + r) continue;
        const l = c.createRadialGradient(x, y, 0, x, y, r);
        l.addColorStop(0, f.cool ? '#9deffa' : '#ffdc8c');
        l.addColorStop(0.32, f.cool ? '#7fcce594' : '#f8a14e94');
        l.addColorStop(1, '#f3be7700');
        c.fillStyle = l;
        c.globalAlpha = (s.map.overhead ? 0.46 : 0.24) * (1 - t) ** 2;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    c.restore();
  }
  return {
    add,
    draw,
    clear() {
      tracks.length = flashes.length = next = 0;
    },
    count: () => tracks.length,
  };
}
