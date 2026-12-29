import { cue, type SimState } from './sim-model';
import type { Player, Slot } from './types';

// A solo run owns one slot per weapon ID. Existing local team games and
// the private two-seat protocol retain their shared floor trades.
export function configureGear(p: Player, options: { autoGuns?: boolean; autoAmmo?: boolean }) {
  p.stowed ??= [];
  p.autoGuns = options.autoGuns !== false;
  p.autoAmmo = options.autoAmmo !== false;
}

/** Fills the magazine from the spare rounds and returns how many went in. */
export function topUp(p: Player, slot: Slot) {
  const room = slot.gun.mag - slot.ammo;
  const amount = slot === p.backup ? room : Math.min(room, slot.reserve);
  slot.ammo += amount;
  if (slot !== p.backup) slot.reserve -= amount;
  return amount;
}

export const empty = (slot: Slot) => !slot.ammo && !slot.reserve;
export const gunName = (slot: Slot) => (slot.upgraded ? slot.gun.evo : slot.gun.name);

export function equip(p: Player, slot: Slot) {
  p.primary = slot;
  // Recovering a dry gun must not interrupt a pistol reload or disable fire.
  if (p.sidearm && empty(slot)) return;
  p.sidearm = empty(slot);
  p.reload = 0;
  p.cooldown = 0.1;
}

export function owned(p: Player, id: string) {
  if (!p.stowed) return;
  if (p.primary?.gun.id === id) return p.primary;
  return p.stowed.find((slot) => slot.gun.id === id);
}

const missing = (slot: Slot) => slot.reserve < slot.gun.reserve;

// Give the selected primary first refusal even when the pistol is drawn.
export function ammoSlot(p: Player) {
  if (p.primary && missing(p.primary)) return p.primary;
  return p.stowed?.find(missing);
}

export function nextPrimary(p: Player, direction: 1 | -1 = 1) {
  const pack = p.stowed;
  if (!pack || !p.primary) return;
  for (let i = direction === 1 ? 0 : pack.length - 1; i >= 0 && i < pack.length; i += direction) {
    if (!empty(pack[i])) return pack[i];
  }
}

// The pause list and in-combat cycle use the same inventory and draw time.
// Selecting a different gun cancels a reload without granting any rounds.
export function drawPrimary(s: SimState, id: string) {
  const p = s.player,
    pack = p.stowed;
  if (!pack || !p.primary || s.partner || s.forging || s.over || p.hp <= 0) return false;
  const next = owned(p, id);
  if (!next || empty(next)) return false;
  const same = next === p.primary;
  if (same && !p.sidearm) return false;
  if (!same) {
    // Rotate so dry primaries retain their place until ammo is found.
    const i = pack.indexOf(next);
    pack.push(p.primary, ...pack.splice(0, i));
    pack.shift();
  }
  const cooldown = p.cooldown;
  equip(p, next);
  p.cooldown = Math.max(cooldown, same ? 0.105 : p.cooldown);
  return true;
}

export function cyclePrimary(s: SimState, direction: 1 | -1) {
  const p = s.player,
    pack = p.stowed;
  if (!pack || !p.primary || s.partner || s.forging) return;
  const next = nextPrimary(p, direction);
  if (!next) {
    cue(s, 'message', p, pack.length ? 'Collect ammo to cycle' : 'Collect a gun to cycle');
    return;
  }
  if (drawPrimary(s, next.gun.id)) cue(s, 'message', p, gunName(next), next.gun.color);
}
