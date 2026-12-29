import { clear } from './sim-geometry';
import { held, type SimState } from './sim-model';
import type { Cue, Input, Point } from './types';

export type TouchOptions = {
  size: 'small' | 'medium' | 'large';
  position: 'floating' | 'low' | 'high';
  autoFire: boolean;
  /** The player chose. Until then a score run starts with auto fire and other runs do not. */
  firePicked?: boolean;
  autoGuns?: boolean;
  autoAmmo?: boolean;
  haptics: boolean;
};

// Explicitly whitelist saved values. These also drive the settings preview.
export function touchOptions(saved?: Partial<TouchOptions> | null): TouchOptions {
  return {
    size: saved?.size === 'small' || saved?.size === 'large' ? saved.size : 'medium',
    position: saved?.position === 'low' || saved?.position === 'high' ? saved.position : 'floating',
    autoFire: saved?.autoFire === true,
    // Before this flag existed, only a choice could have turned it on.
    ...(saved?.firePicked === true || saved?.autoFire === true ? { firePicked: true } : {}),
    ...(typeof saved?.autoGuns === 'boolean' ? { autoGuns: saved.autoGuns } : {}),
    ...(typeof saved?.autoAmmo === 'boolean' ? { autoAmmo: saved.autoAmmo } : {}),
    haptics: saved?.haptics === true,
  };
}

export function stickScale(options: TouchOptions) {
  return options.size === 'small' ? 0.8 : options.size === 'large' ? 1.24 : 1;
}

// All distances are in CSS pixels. Bound fixed centres between the top HUD
// and the action buttons, including when a phone has a large safe area.
export function stickGeometry(
  options: TouchOptions,
  width: number,
  height: number,
  bottom: number,
  leftInset: number,
  rightInset: number,
  top: number,
) {
  const radius = 45 * stickScale(options);
  const lift = options.position === 'high' ? Math.min(94, height * 0.14) : 0;
  const inset = options.position === 'high' ? 39 : 25;
  const x = (edge: number) => Math.min(width / 2 - radius - 6, edge + radius + inset);
  return {
    left: x(leftInset),
    right: x(rightInset),
    floor: Math.max(
      bottom + radius + 8,
      Math.min(height - top - radius - 8, bottom + radius + 8 + lift),
    ),
  };
}

type Camera = { width: number; height: number; project(p: Point, lift: number): Point };

// Auto fire is an input helper only. It receives the same projected targets as
// manual play and emits an ordinary trigger and heading, never hits or damage.
export function autoTarget() {
  let last: number | undefined;
  return (s: SimState, input: Input, camera: Camera, active: boolean) => {
    if (
      !active ||
      input.assist ||
      input.fire ||
      input.swap ||
      input.cycle ||
      input.reload ||
      input.interact ||
      s.intermission ||
      s.over ||
      s.player.hp <= 0
    ) {
      last = undefined;
      return;
    }
    const p = s.player;
    const gun = held(s).gun,
      range = gun.range;
    let score = range * range;
    let chosen: SimState['enemies'][number] | undefined;
    for (const enemy of s.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - p.x,
        dy = enemy.y - p.y;
      const distance = dx * dx + dy * dy;
      // Prefer the previous target on close ties to avoid jitter in a crowd.
      const cost = distance * (last === enemy.id ? 0.8 : 1);
      if (distance < 0.0001 || distance > range * range || cost > score) continue;
      const screen = camera.project(enemy, 0.7);
      if (
        screen.x < 0 ||
        screen.y < 0 ||
        screen.x > camera.width ||
        screen.y > camera.height ||
        !clear(p, enemy, s.nav.walls)
      )
        continue;
      score = cost;
      chosen = enemy;
    }
    last = chosen?.id;
    if (!chosen) return;
    let dx = chosen.x - p.x,
      dy = chosen.y - p.y;
    // Lead a crossing runner for a short flight. A close target remains
    // point-blank, and a prediction across cover must never pull the aim.
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > 1.5 && (chosen.vx || chosen.vy) && !chosen.frozen && !chosen.windup) {
      const t = Math.min(
        0.16,
        distance / gun.speed,
        0.9 / Math.max(1, Math.hypot(chosen.vx, chosen.vy)),
      );
      const lead = { x: chosen.x + chosen.vx * t, y: chosen.y + chosen.vy * t };
      const point = camera.project(lead, 0.7);
      if (
        point.x >= 0 &&
        point.y >= 0 &&
        point.x <= camera.width &&
        point.y <= camera.height &&
        (lead.x - p.x) ** 2 + (lead.y - p.y) ** 2 <= range * range &&
        clear(p, lead, s.nav.walls) &&
        clear(chosen, lead, s.nav.walls)
      ) {
        dx = lead.x - p.x;
        dy = lead.y - p.y;
      }
    }
    const scale = 1 / Math.sqrt(dx * dx + dy * dy);
    input.ax = dx * scale;
    input.ay = dy * scale;
    input.fire = true;
  };
}

export function vibration() {
  let next = 0;
  return (cue: Cue, now: number) => {
    const duration =
      cue.type === 'hurt'
        ? 32
        : cue.type === 'dash'
          ? 19
          : cue.signal === 'quick' || cue.type === 'pickup'
            ? 13
            : cue.type === 'shot'
              ? 7
              : 0;
    if (!duration || now < next || typeof navigator.vibrate !== 'function') return;
    next = now + (cue.type === 'shot' ? 170 : 95);
    try {
      navigator.vibrate(duration);
    } catch {
      // Some embedded browsers expose the API but disallow vibration.
    }
  };
}

export function pickupHelp(options: TouchOptions, touch: boolean) {
  const take = touch ? 'Tap Take' : 'Press E';
  if (options.autoGuns === false) {
    return options.autoAmmo === false
      ? take + ' near guns or ammo'
      : take + ' for guns. Walk over ammo';
  }
  return options.autoAmmo === false
    ? 'Walk over guns. ' + take + ' for ammo'
    : 'Walk over guns and ammo';
}

export function touchPanel(
  header: string,
  options: TouchOptions,
  assist: boolean,
  supported: boolean,
  team = false,
) {
  const choices = (label: string, key: 'position' | 'size', labels: Record<string, string>) =>
    `<div class="ll-stick-options"><b>${label}</b><div role="group" aria-label="${label}">${Object.entries(
      labels,
    )
      .map(
        ([id, name]) =>
          `<button data-stick="${key}" data-value="${id}" aria-pressed="${options[key] === id}">${name}</button>`,
      )
      .join('')}</div></div>`;
  return `<div class="ll-panel ll-prefs ll-tuning">${header}
    <div class="ll-touch-grid">
      <div>
        <div class="ll-pad-preview" data-size="${options.size}" data-position="${options.position}" aria-hidden="true"><i></i><span>+</span><i></i></div>
        ${choices('Stick size', 'size', { small: 'Small', medium: 'Medium', large: 'Large' })}
        ${choices('Position', 'position', { floating: 'Floating', low: 'Low', high: 'High' })}
        <p>Floating sticks follow your thumbs. Low and High keep the centres fixed.</p>
      </div>
      <div class="ll-touch-toggles">
        <label><input type="checkbox" data-opt="assist" ${assist ? 'checked' : ''}>Gentle aim assist</label>
        <p>Nudge right-stick shots toward nearby targets.</p>
        <label><input type="checkbox" data-opt="autoFire" ${options.autoFire ? 'checked' : ''}>Automatic fire</label>
        <p>Press G during play. On touch, hold the move stick. Use the arrows or right stick to take over.</p>
        ${
          team
            ? '<p>Team runs share supplies. Walk over ammo and press E or tap Take to trade guns.</p>'
            : `
        <label><input type="checkbox" data-opt="autoGuns" ${options.autoGuns !== false ? 'checked' : ''}>Collect guns</label>
        <label><input type="checkbox" data-opt="autoAmmo" ${options.autoAmmo !== false ? 'checked' : ''}>Collect ammo</label>
        <p>Solo runs only. Walk over supplies to collect them. Turn off to use E or tap Take.</p>`
        }
        ${supported ? `<label><input type="checkbox" data-opt="haptics" ${options.haptics ? 'checked' : ''}>Haptics</label><p>Short pulses for shots, hits and dodges.</p>` : ''}
      </div>
    </div>
    <button class="ll-start" data-action="close">Done</button></div>`;
}
