import { held, type SimState } from './sim-model';
import type { Cue, Point, Slot } from './types';
import type { View } from './world';

// A short magazine still gets a one-round warning, but a single-shot
// launcher should never look empty immediately after reloading.
export function runningLow(g: Slot) {
  return g.ammo < g.gun.mag && g.ammo <= Math.ceil(g.gun.mag / 5);
}

export function impactBearing(f: Cue, squash: number) {
  if (!f.to || f.type !== 'hurt') return;
  const dx = f.to.x - f.x,
    dy = (f.to.y - f.y) * squash;
  if (dx || dy) return Math.atan2(dy, dx);
}

export function combatFeedback(c: CanvasRenderingContext2D) {
  let hit: Cue | undefined,
    time = 0;
  return {
    clear() {
      hit = undefined;
    },
    add(f: Cue, at: number) {
      if (f.type !== 'hurt') return;
      hit = f;
      time = at;
    },
    draw(s: SimState, v: View, hero: Point, still: boolean) {
      const p = s.player;
      if (p.hp <= 0) return;
      // A floor ring can be completely occluded by a pack in 3D. Only
      // reinforce the upper silhouette when a body overlaps the player.
      if (
        !s.map.overhead &&
        s.enemies.some(
          (e) => Math.abs(e.x - p.x) < e.radius + 0.82 && Math.abs(e.y - p.y) < e.radius + 1.08,
        )
      ) {
        const r = Math.max(v.scale * 0.58, 13);
        c.save();
        c.translate(hero.x, hero.y);
        const aim = v.bend(p, Math.cos(p.angle), Math.sin(p.angle), 1.04);
        c.rotate(Math.atan2(aim.y, aim.x));
        c.beginPath();
        for (const sign of [-1, 1]) {
          c.moveTo(Math.cos(0.88) * r, sign * Math.sin(0.88) * r);
          c.arc(0, 0, r, sign * 0.88, sign * 2.29, sign < 0);
        }
        c.lineWidth = 4;
        c.strokeStyle = '#140f1a';
        c.stroke();
        c.lineWidth = 1.7;
        c.strokeStyle = p.hp <= p.maxHp * 0.25 ? '#ff7955' : '#ffdd85';
        c.stroke();
        c.restore();
      }
      const age = s.time - time;
      if (hit && age >= 0 && age < 0.56) {
        const raw = impactBearing(hit, v.lens ? 1 : v.squash);
        const way = raw !== undefined && v.lens && v.bend(p, Math.cos(raw), Math.sin(raw), 1.04);
        const bearing = way ? Math.atan2(way.y, way.x) : raw;
        if (bearing !== undefined) {
          // Draw the side of the actual hit, never the subsequent position
          // of a moving attacker. A blocked strike produces no damage cue.
          const r = Math.max(34, v.scale * 1.24);
          c.save();
          c.translate(hero.x, hero.y);
          c.rotate(bearing);
          c.globalAlpha = still ? 1 : Math.min(1, (0.56 - age) * 3);
          c.beginPath();
          c.arc(0, 0, r, -0.43, -0.14);
          c.moveTo(r * Math.cos(0.14), r * Math.sin(0.14));
          c.arc(0, 0, r, 0.14, 0.43);
          c.lineCap = 'round';
          c.strokeStyle = '#250d13';
          c.lineWidth = 6;
          c.stroke();
          c.strokeStyle = '#ff6749';
          c.lineWidth = 3;
          c.stroke();
          c.beginPath();
          c.moveTo(r + 6, 0);
          c.lineTo(r - 6, -6);
          c.lineTo(r - 4, 0);
          c.lineTo(r - 6, 6);
          c.closePath();
          c.lineWidth = 3;
          c.strokeStyle = '#3d0d0c';
          c.stroke();
          c.fillStyle = '#ffb38a';
          c.fill();
          c.restore();
        }
      }
      const g = held(s);
      if (p.reload || !runningLow(g)) return;
      // Only the last fifth of the clip. Group large belts into five
      // marks. A pistol with three rounds left shows three actual marks.
      const threshold = Math.ceil(g.gun.mag / 5);
      const n = Math.min(5, threshold);
      const left = Math.ceil((n * g.ammo) / threshold);
      const x = Math.round(hero.x - n * 3);
      const y = Math.round(v.project(p).y + Math.max(22, v.scale * 0.96) + 4);
      c.save();
      c.fillStyle = '#080f19e8';
      c.fillRect(x - 2, y - 2, n * 6 + 3, 11);
      for (let i = 0; i < n; i++) {
        c.fillStyle = i >= left ? '#585456' : g === p.primary && !g.reserve ? '#ff795f' : '#ffd178';
        c.fillRect(x + i * 6, y, 4, 7);
      }
      c.restore();
    },
  };
}
