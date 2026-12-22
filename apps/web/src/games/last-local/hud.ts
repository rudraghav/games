import { pointToAmmo } from './field-guide';
import { drawCache } from './cache-art';
import type { splatter } from './splatter';
import { powerTrace } from './special-art';
import type { Mob } from './sim-model';
import type { Cue, Point } from './types';
import type { controls as createControls, Thumb } from './input';
import { yardRadar } from './yard-radar';
import { phase, type SimState } from './simulation';
import { clamp } from './sim-geometry';
import type { View } from './world';
import { drawElite } from './elites-art';
import { drawLoot } from './loot';
import { treatments, type Treatment } from './direction';
import { combatVfx, sightLine } from './combat-vfx';
import { reloadMeter } from './sim-ballistics';
import { BOSS_RUSH_RANGE, BOSS_SHOT_RANGE, bossRushing, bossWarnings } from './bosses';

const ink = '#101218',
  white = '#f6f2e6',
  gold = '#ffc967';
export function effects(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  const combat = combatVfx(c);
  const edgeCounts = new Uint8Array(48);
  let quickUntil = 0;
  let defeat: (Point & { text: string; color: string; until: number }) | undefined;
  const coarse = window.matchMedia('(pointer:coarse)');
  const circle = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
  };
  const line = (x: number, y: number, x2: number, y2: number) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
  };
  const pill = (x: number, y: number, txt: string, color: string) => {
    c.font = 'bold 12px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(txt).width + 16;
    c.fillStyle = '#0a1018df';
    c.beginPath();
    c.rect(x - w / 2, y - 10, w, 20);
    c.fill();
    c.fillStyle = color;
    c.fillText(txt, x, y + 0.4);
  };
  const telegraph = (v: View, s: SimState, en: Mob) => {
    const boss = en.kind === 'boss';
    const rush = boss ? bossRushing(s.map, en) : en.kind === 'charger' || en.strain === 'sprinter';
    const angles = boss ? bossWarnings(s.map, en) : [en.angle];
    const range = rush
      ? boss
        ? BOSS_RUSH_RANGE
        : en.strain === 'sprinter'
          ? 4.5
          : 6.5
      : BOSS_SHOT_RANGE;
    const height = rush ? 0 : 1.04;
    const origin = v.project(en, height);
    const ground = v.project(en);
    const radius = en.radius * v.scale * 1.32;
    c.save();
    c.lineCap = 'round';
    c.beginPath();
    c.ellipse(ground.x, ground.y, radius, radius * v.squash, 0, 0, 2 * Math.PI);
    c.strokeStyle = ink;
    c.lineWidth = 4.5;
    c.stroke();
    c.strokeStyle = '#ff7053';
    c.lineWidth = 2.5;
    c.stroke();

    // Keep lanes fixed to the locked attack direction until it releases.
    // A rush is drawn on the ground, a volley at the projectile's height.
    const stretch = rush ? v.squash : 1;
    c.scale(1, stretch);
    c.beginPath();
    for (const angle of angles) {
      // Use the same clearance tolerance as a body sliding past an edge.
      const target = sightLine(s, en, angle, range, rush ? 0.42 - 1e-6 : 0);
      const end = v.project(target, height);
      c.moveTo(origin.x, origin.y / stretch);
      c.lineTo(end.x, end.y / stretch);
    }
    c.strokeStyle = rush ? '#ff492d29' : '#320c11a8';
    c.lineWidth = rush ? 2 * (en.radius + s.player.radius + 0.06) * v.scale : 4;
    c.stroke();
    c.setLineDash(rush ? [10, 5] : [5, 6]);
    c.strokeStyle = rush ? '#ffad75' : '#ff7358';
    c.lineWidth = rush ? 3 : 1.75;
    c.stroke();
    c.restore();
  };

  const bossPointer = (v: View, origin: Point, target: Point, touch: boolean) => {
    const { width: w, height: h } = v;
    const top = Math.min(h * 0.32, w <= 740 ? 168 : 145);
    const x = clamp(target.x, 28, w - 28);
    const y = clamp(target.y, top, h - (touch && (x < 150 || x > w - 150) ? 155 : 71));
    const angle = Math.atan2(target.y - origin.y, target.x - origin.x);
    // Keep the crown upright. Only the outer arrow rotates with the bearing.
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(25, 0);
    c.lineTo(14, -7);
    c.lineTo(14, 7);
    c.closePath();
    c.fillStyle = '#ff785e';
    c.strokeStyle = ink;
    c.lineJoin = 'round';
    c.lineWidth = 3;
    c.stroke();
    c.fill();
    c.rotate(-angle);
    circle(0, 0, 13);
    c.fillStyle = ink;
    c.fill();
    c.strokeStyle = '#ff785e';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#ffc091';
    c.beginPath();
    c.moveTo(-7, -4);
    c.lineTo(-3, 0);
    c.lineTo(0, -6);
    c.lineTo(3, 0);
    c.lineTo(7, -4);
    c.lineTo(5, 5);
    c.lineTo(-5, 5);
    c.closePath();
    c.fill();
    c.restore();
  };

  return {
    clear() {
      quickUntil = 0;
      defeat = undefined;
      combat.clear();
    },
    add(f: Cue, at: number) {
      if (f.type === 'kill' && f.text && !f.text.startsWith('+')) {
        defeat = { x: f.x, y: f.y, text: f.text, color: f.color ?? gold, until: at + 0.8 };
      }
      if (f.signal === 'quick') quickUntil = at + 0.58;
      combat.add(f, at);
    },
    draw(
      v: View,
      s: SimState,
      controls: ReturnType<typeof createControls>,
      look: Treatment,
      still: boolean,
      stains?: ReturnType<typeof splatter>,
      arcade = false,
      blood = true,
      stickFloor = 135,
      stickLeft = 79,
      stickRight = 79,
    ) {
      const { width: w, height: h, scale: u } = v,
        d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3600000 / Math.max(1, w * h)));
      if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
        canvas.width = Math.round(w * d);
        canvas.height = Math.round(h * d);
      }
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clearRect(0, 0, w, h);
      const t = still ? 0 : s.time,
        m = s.map,
        p = s.player;
      c.save();
      if (!arcade) stains?.draw(c, v, s, still, false, blood, 'ground');
      stains?.draw(c, v, s, still, arcade, blood, 'air');
      powerTrace(c, v, s, still);
      const hero = v.project(p, 1.04);
      const { left, right, cursor, scale: stickSize = 1 } = controls.sticks();
      const touch = controls.onTouch(coarse.matches);
      const compact = h <= 660 && w >= 520 && w > h;
      // A label is optional. Keep it off targets, held thumbs and the status bar.
      const spaceFor = (x: number, y: number, half: number) => {
        if (x < half + 4 || x > w - half - 4 || y < (compact ? 69 : 105) || y > h - 16)
          return false;
        if (Math.abs(x - hero.x) < half + u && Math.abs(y - hero.y) < u * 1.35) return false;
        if (
          touch &&
          (Math.hypot(x - (left?.x ?? stickLeft), y - (left?.y ?? h - stickFloor)) <
            half + 50 * stickSize ||
            Math.hypot(x - (right?.x ?? w - stickRight), y - (right?.y ?? h - stickFloor)) <
              half + 50 * stickSize)
        )
          return false;
        if (y > h - 82 && (x < half + 124 || x > w - half - 86)) return false;
        if (
          s.enemies.some((e) => {
            if (Math.abs(e.x - v.x - (x - w / 2) / u) * u > half + u) return false;
            const pos = v.project(e, 1.04);
            return Math.abs(y - pos.y) < u * (e.radius + 0.47) + 10;
          })
        )
          return false;
        return true;
      };
      for (const z of m.hazards) {
        const condition = phase(z, s.time);
        if (condition === 'off') continue;
        const { x, y } = v.project(z),
          a = u * z.w,
          b = u * z.h * v.squash;
        const safe = ['heal', 'haste', 'fog'].includes(z.kind),
          warn = condition === 'warn';
        const col = safe ? '#7ae6b2' : warn ? gold : '#ff654c';
        c.fillStyle = col + (warn ? '14' : safe && arcade ? '15' : '34');
        c.strokeStyle = col;
        c.lineWidth = 1.5;
        c.setLineDash(warn ? [5, 6] : []);
        c.fillRect(x - a / 2, y - b / 2, a, b);
        c.strokeRect(x - a / 2, y - b / 2, a, b);
        c.setLineDash([]);
        const top = safe ? y - b / 2 : Math.max(y - b / 2, compact ? 73 : 108);
        if (!safe && y + b / 2 >= top && top < h - 18 && x + a / 2 > 0 && x - a / 2 < w)
          pill(clamp(x, 63, w - 63), top, '! ' + m.eventName, col);
        else if (safe && spaceFor(x, top, 66)) pill(x, top, '+ ' + m.eventName, col);
      }
      const grad = c.createRadialGradient(
        w / 2,
        h / 2,
        h * 0.19,
        w / 2,
        h / 2,
        Math.hypot(w, h) / 1.85,
      );
      grad.addColorStop(0, '#02040800');
      grad.addColorStop(1, p.hit > 0 && !still ? '#ba180d91' : '#03071485');
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      if (!still) {
        const rain = look === 'rain',
          embers = look === 'ember',
          mist = look === 'jade';
        c.strokeStyle = treatments[look].dust;
        c.fillStyle = c.strokeStyle;
        if (mist) {
          for (let i = 0; i < 3; i++) {
            const x = w * (0.5 + 0.5 * Math.sin(t * 0.18 + i * 1.2)),
              y = h * (i % 2);
            const fog = c.createRadialGradient(x, y, 0, x, y, w * 0.38);
            fog.addColorStop(0, '#abc8cb21');
            fog.addColorStop(1, '#abc8cb00');
            c.fillStyle = fog;
            c.fillRect(0, 0, w, h);
          }
        }
        if (look === 'vhs') {
          c.fillStyle = '#0b0a1d22';
          for (let j = 0; j < h; j += 4) c.fillRect(0, j, w, 1);
        }
        c.fillStyle = treatments[look].dust;
        c.lineWidth = 0.8;
        for (let i = 0; i < (rain ? 120 : 38); i++) {
          const yr = (i * 0.1532 + t * (rain ? 1.06 : 0.064) * (1 + 0.1 * (i % 3))) % 1;
          const x = ((i * 0.618 - randomSlope(i) * yr + 1) % 1) * w,
            y = (embers ? 1 - yr : yr) * h;
          c.globalAlpha = rain ? 0.25 : 0.22 + 0.2 * Math.sin(i + 2 * t);
          if (rain) line(x, y, x - 3, y + 12);
          else if (look !== 'vhs') c.fillRect(x, y, 1.4, embers ? 2.5 : 1.4);
        }
        c.globalAlpha = 1;
      }
      if (m.id !== 'field') {
        const label = (q: Point, title: string, color: string, high: number) => {
          const { x, y } = v.project(q, high);
          const captionY = y - (s.map.overhead ? u * 0.69 : 0);
          if (
            spaceFor(x, captionY - 15, title.length * 3.7 + 9) &&
            (Math.hypot(q.x - p.x, q.y - p.y) > 1.1 || (q === m.press && s.forging))
          )
            pill(x, captionY - 15, title, color);
        };
        label(
          m.press,
          s.forging ? (s.forgeTime ? 'Forge ' + Math.ceil(s.forgeTime) + 's' : 'Collect') : 'Forge',
          gold,
          1.9,
        );
        if (s.forging || (p.scrap >= 200 && p.primary && !p.primary.upgraded)) {
          const { x, y } = v.project(m.press, 1.9);
          if (x < 25 || y < 38 || x > w - 25 || y > h - 10) {
            const sx = clamp(x, 50, w - 50),
              sy = clamp(y, Math.min(h * 0.29, 113), h - 47);
            const direction = Math.atan2(y - sy, x - sx);
            c.save();
            c.translate(sx, sy);
            c.rotate(direction);
            c.fillStyle = gold;
            c.beginPath();
            c.moveTo(39, 0);
            c.lineTo(30, -5);
            c.lineTo(30, 5);
            c.closePath();
            c.fill();
            c.restore();
            pill(sx, sy, 'Forge', gold);
          }
        }
        label(m.shop, 'Shop', '#7ee7d2', 1.8);
        if (!s.gateOpen) label(m.gate, 'Gate · 50', white, 1.4);
        drawCache(c, v, s, arcade, still);
      }
      drawLoot(c, v, s, still, arcade, left, right);
      const showRadar =
        !!s.map.overhead &&
        w >= 780 &&
        w > h &&
        h <= 660 &&
        !s.enemies.some((e) => e.kind === 'boss');
      const hiddenBosses: Point[] = [];
      const crowded = s.enemies.length > 42;
      const clusters = !showRadar && (m.overhead ? s.enemies.length > 18 : crowded);
      if (clusters) edgeCounts.fill(0);
      for (const en of s.enemies) {
        const point = v.project(en, 1.32);
        const { x, y } = point;
        if (en.elite || (en.ralliedUntil && en.ralliedUntil > s.time)) drawElite(c, v, en);
        if (en.windup > 0 && !en.elite) telegraph(v, s, en);
        if (en.plate && x > -20 && y > -20 && x < w + 20 && y < h + 20) {
          const r = en.radius * u * 1.38;
          c.beginPath();
          c.arc(x, y, r, en.angle - Math.PI / 3, en.angle + Math.PI / 3);
          c.strokeStyle = '#0b1824';
          c.lineWidth = 4;
          c.stroke();
          c.strokeStyle = en.hit > 0 && !still ? '#ffdc92' : '#91d2f6';
          c.lineWidth = 2;
          c.stroke();
        }
        if (en.kind === 'boss') {
          if (x < 12 || y < 12 || x > w - 12 || y > h - 12) hiddenBosses.push(point);
          continue;
        }
        if (x < 0 || y < 0 || x > w || y > h) {
          if (showRadar) continue;
          if (clusters) {
            // Aggregate off-screen packs by bearing. A thick stripe means
            // several threats, avoiding a wall of dots at the screen edges.
            const side = x < 0 ? 0 : x > w ? 1 : y < 0 ? 2 : 3;
            const t = side < 2 ? y / h : x / w;
            edgeCounts[12 * side + clamp(Math.floor(t * 12), 0, 11)]++;
            continue;
          }
          c.fillStyle = '#e37764c9';
          circle(clamp(x, 8, w - 8), clamp(y, 8, h - 8), 3.5);
          c.fill();
        } else if (en.hp < en.maxHp) {
          // Keep the front rank, fresh hits and threats legible during
          // penetrations without plastering the whole wave in red bars.
          if (en.champion) continue;
          const heavy = en.kind === 'brute' || !!en.elite;
          if (
            crowded &&
            !heavy &&
            !en.hit &&
            !en.windup &&
            (en.x - p.x) ** 2 + (en.y - p.y) ** 2 > 4.2 ** 2
          )
            continue;
          const bw = heavy ? 32 : crowded ? 16 : 24;
          const y0 = y - u * en.radius * (s.map.overhead ? 1.6 : 0.78);
          c.fillStyle = ink;
          c.fillRect(x - bw / 2 - 1, y0 - 1, bw + 2, 5);
          c.fillStyle = en.frozen > 0 ? '#7dc7ff' : en.burn > 0 ? '#ffa057' : '#ff7657';
          c.fillRect(x - bw / 2, y0, (bw * en.hp) / en.maxHp, 3);
        }
      }
      if (clusters) {
        for (let i = 0; i < edgeCounts.length; i++) {
          const count = edgeCounts[i];
          if (!count) continue;
          const side = Math.floor(i / 12),
            fraction = ((i % 12) + 0.5) / 12;
          const size = Math.min(20, 3 + count * 2);
          c.fillStyle = count >= 4 ? '#ff805d' : '#ef816bb0';
          if (side < 2) c.fillRect(side ? w - 5 : 2, h * fraction - size / 2, 3, size);
          else c.fillRect(w * fraction - size / 2, side === 3 ? h - 5 : 2, size, 3);
        }
      }
      combat.draw(v, s, still, right ? undefined : cursor);
      if (m.id === 'field' && p.hp > 0) pointToAmmo(c, v, s);
      if (s.partner) mateDirection(c, v, s.partner, compact);
      if (defeat && defeat.until > s.time) {
        const at = v.project(defeat, 1.8);
        pill(
          at.x,
          at.y - (still ? 0 : (0.8 - defeat.until + s.time) * 20),
          defeat.text,
          defeat.color,
        );
      }
      for (const boss of hiddenBosses) bossPointer(v, hero, boss, touch);
      const marker = v.project(p, arcade ? 2.25 : 1.9);
      if (s.map.overhead) marker.y -= u * 0.8;
      if (s.map.overhead && p.hp > 0) {
        // Two broken arcs protect the operator's silhouette against gore and
        // muzzle flashes. The gap faces the aim vector even when backpedalling.
        c.save();
        c.translate(hero.x, hero.y);
        c.rotate(p.angle);
        const radius = Math.max(14, u * 0.71);
        c.beginPath();
        for (const side of [-1, 1]) {
          c.moveTo(Math.cos(0.59) * radius, side * Math.sin(0.59) * radius);
          c.arc(0, 0, radius, 0.59 * side, 2.51 * side, side < 0);
        }
        c.strokeStyle = '#070d15cc';
        c.lineWidth = 3.6;
        c.stroke();
        c.strokeStyle = p.hp <= 25 ? '#ff8263' : '#ffde8b';
        c.lineWidth = 1.45;
        c.stroke();
        c.restore();
      } else if (!s.map.overhead) {
        c.fillStyle = ink;
        c.beginPath();
        c.moveTo(marker.x - 8, marker.y - 12);
        c.lineTo(marker.x + 8, marker.y - 12);
        c.lineTo(marker.x, marker.y - 2);
        c.closePath();
        c.fill();
        c.fillStyle = gold;
        c.beginPath();
        c.moveTo(marker.x - 6, marker.y - 11);
        c.lineTo(marker.x + 6, marker.y - 11);
        c.lineTo(marker.x, marker.y - 4);
        c.fill();
      }
      if (p.invulnerable > 0.65) {
        c.strokeStyle = '#78d9ff';
        c.lineWidth = 2;
        circle(hero.x, hero.y, u * 0.84);
        c.stroke();
      }
      if (p.dashCooldown > 0 && p.hp > 0) {
        const floor = v.project(p);
        const progress = clamp(1 - p.dashCooldown / p.dashPeriod, 0, 1);
        const arc = (fraction: number, width: number, color: string) => {
          c.beginPath();
          c.ellipse(
            floor.x,
            floor.y,
            u * 0.88,
            u * 0.88 * v.squash,
            0,
            2.32,
            2.32 - 1.5 * fraction,
            true,
          );
          c.lineWidth = width;
          c.strokeStyle = color;
          c.stroke();
        };
        arc(1, 5, ink);
        arc(progress, 2.5, '#7fe6e4');
      }
      if ((p.reload > 0 || quickUntil > s.time) && p.hp > 0) {
        const x = clamp(marker.x, 66, w - 66);
        const y =
          marker.y < (h <= 490 ? 101 : 151) ? v.project(p).y + u * 0.85 + 13 : marker.y - 26;
        const green = '#7af3ba';
        if (!p.reload) pill(x, y, 'Quick reload', green);
        else {
          const { progress, start, end, ready, available } = reloadMeter(s);
          const seconds = (Math.ceil(p.reload * 10) / 10).toFixed(1);
          const label = ready
            ? touch
              ? 'Tap ammo now'
              : 'Press R now'
            : 'Reload ' + seconds + 's';
          pill(x, y, label, ready ? green : white);
          const left = x - 50;
          c.fillStyle = ink;
          c.fillRect(left - 2, y + 9, 104, 10);
          c.fillStyle = '#444a53';
          c.fillRect(left, y + 11, 100, 6);
          c.fillStyle = gold;
          c.fillRect(left, y + 11, 100 * progress, 6);
          if (available && progress <= end) {
            c.fillStyle = green;
            c.fillRect(left + 100 * start, y + 11, 100 * (end - start), 6);
          }
          // A contrasting moving tick keeps the target legible on pale floors.
          const tick = Math.round(left + 100 * progress);
          c.fillStyle = ink;
          c.fillRect(tick - 3, y + 7, 6, 14);
          c.fillStyle = white;
          c.fillRect(tick - 1, y + 8, 2, 12);
        }
      }
      const stick = (b: Thumb | undefined, x: number, y: number, aim: boolean) => {
        if (b) {
          x = b.x;
          y = b.y;
        }
        const dx = b?.dx || 0,
          dy = b?.dy || 0;
        const accent = aim ? '#ffdb91' : '#fbf3de';
        c.fillStyle = '#090b1430';
        c.strokeStyle = accent + '87';
        c.lineWidth = 1.4;
        circle(x, y, 45 * stickSize);
        c.fill();
        c.stroke();
        c.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI * 0.5;
          c.beginPath();
          c.arc(x, y, 42 * stickSize, a - 0.17, a + 0.17);
          c.stroke();
        }
        if (b && Math.hypot(dx, dy) > 6) {
          const a = Math.atan2(dy, dx);
          c.strokeStyle = accent;
          c.beginPath();
          c.arc(x, y, 45 * stickSize, a - 0.32, a + 0.32);
          c.stroke();
        }
        c.fillStyle = b ? (aim ? '#ffbd586e' : '#ffffff56') : '#f0efed26';
        c.lineWidth = 1.5;
        circle(x + dx, y + dy, 18 * stickSize);
        c.fill();
        c.stroke();
        c.fillStyle = accent + 'ab';
        circle(x + dx, y + dy, 3);
        c.fill();
      };
      if (showRadar) yardRadar(c, v, s);
      if (touch) {
        stick(left, stickLeft, h - stickFloor, false);
        stick(right, w - stickRight, h - stickFloor, true);
        if (s.time < 6 && s.wave === 1 && !left && !right && !s.run.volleys) {
          const hintY = h - stickFloor - (s.map.overhead ? 28 : 57) * stickSize;
          pill(stickLeft, hintY, 'Move', white);
          pill(w - stickRight, hintY, 'Aim & fire', gold);
        }
      }
      c.restore();
    },
  };
}
function randomSlope(i: number) {
  return 0.08 + 0.06 * Math.sin(i * 15);
}

// A directional tag stays inside the usable area, away from the edge
// reserved for the pause button and dodge stick. The diamond matches radar.
function mateDirection(
  c: CanvasRenderingContext2D,
  v: View,
  mate: SimState['player'],
  compact: boolean,
) {
  const { x, y } = v.project(mate);
  const tx = clamp(x, 24, v.width - 24),
    ty = clamp(y, compact ? 81 : 123, v.height - 92);
  if (Math.abs(x - tx) < 19 && Math.abs(y - ty) < 19) return;
  const angle = Math.atan2(y - ty, x - tx);
  const color = mate.hp > 0 ? '#74efda' : '#ffb298';
  c.save();
  c.translate(tx, ty);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(19, 0);
  c.lineTo(9, -6);
  c.lineTo(9, 6);
  c.closePath();
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = color;
  c.fill();
  c.rotate(Math.PI / 4 - angle);
  c.fillStyle = ink;
  c.fillRect(-8, -8, 16, 16);
  c.fillStyle = color;
  if (mate.hp > 0) c.fillRect(-5, -5, 10, 10);
  else {
    c.rotate(-Math.PI / 4);
    c.fillRect(-6, -2, 12, 4);
    c.fillRect(-2, -6, 4, 12);
  }
  c.restore();
}
