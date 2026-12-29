import { cold, heavyRound } from './ice';
import { payloadFor } from './forge-volley';
import { ammoSlot, empty, equip, gunName, owned } from './inventory';
import { guns } from './weapons';
import { tuned } from './upgrades';
import { buildNav, clear, distance, inside } from './sim-geometry';
import { cue, loadGun, random, type SimState } from './sim-model';
import type { Pickup, Point, Slot } from './types';

export function drop(s: SimState, where: Point, kind: Pickup['kind'], saved?: Slot) {
  const item: Pickup = {
    id: ++s.nextId,
    kind,
    x: where.x,
    y: where.y,
    ttl: kind === 'gun' ? 32 : 19,
  };
  if (kind === 'gun') {
    const skip = (s.player.primary ?? s.forging)?.gun.id;
    const index = Math.floor(random(s) * guns.length);
    if (s.map.id === 'field' && !saved) {
      // Offer a different weapon family from both the held gun and nearby choices.
      const families = new Set(s.pickups.map((p) => p.gun?.family));
      families.add(s.player.primary?.gun.family);
      if (s.player.stowed) for (const slot of s.player.stowed) families.add(slot.gun.family);
      for (const mate of s.team ?? []) families.add(mate.primary?.gun.family);
      item.gun =
        guns.slice(index).find((g) => !families.has(g.family)) ??
        guns.find((g) => !families.has(g.family)) ??
        guns[index];
    } else {
      item.gun =
        saved?.gun ?? (guns[index].id === skip ? guns[(index + 1) % guns.length] : guns[index]);
    }
    if (saved) s.gunBag[item.id] = saved;
  }
  s.pickups.push(item);
}

// Find clear floor close to spawn for the initial pickups. Check actual geometry
// rather than assuming a direction is open on each destination.
export function supplies(s: SimState) {
  for (const [kind, angle] of [
    ['gun', -0.65],
    ['ammo', 0.73],
    [s.map.id === 'field' ? 'gun' : 'health', 3.65],
  ] as const) {
    for (let i = 0; i < 24; i++) {
      const a = angle + (i * Math.PI) / 12,
        d = i < 12 ? 3.6 : 2.45;
      const spot = { x: s.player.x + Math.cos(a) * d, y: s.player.y + Math.sin(a) * d };
      if (
        s.nav.walls.some((w) => inside(spot, w, 0.72)) ||
        !clear(spot, s.player, s.nav.walls, 0.32) ||
        distance(spot, s.map.press) < 1.6 ||
        distance(spot, s.map.shop) < 1.6 ||
        s.pickups.some((p) => distance(spot, p) < 1.7)
      )
        continue;
      drop(s, spot, kind);
      // A player starting with a combo weapon can try its follow-up
      // immediately. Reuse the already seeded drop and keep the other choice
      // random. This never affects team loadouts or the wave's RNG position.
      const primary = s.player.primary?.gun;
      if (kind === 'gun' && angle < 0 && !s.team && primary && s.map.id === 'field') {
        const item = s.pickups.at(-1)!;
        const index = guns.indexOf(item.gun!);
        const matches = guns.filter((gun) => {
          if (gun.family === primary.family) return false;
          if (cold(primary)) return heavyRound(gun.family) && !cold(gun);
          if (heavyRound(primary.family)) return gun.family === 'Frost';
          if (primary.effect === 'vortex') return gun.effect === 'splash';
          return primary.effect === 'splash' && gun.effect === 'vortex';
        });
        if (matches.length) item.gun = matches[index % matches.length];
      }
      break;
    }
  }
}

type Action = {
  kind: 'perk' | 'refill' | 'press' | 'gate' | 'gun' | 'ammo';
  text: string;
  price: number;
  item?: Pickup;
};

export function action(s: SimState): Action | undefined {
  const p = s.player,
    m = s.map;
  if (m.id !== 'field' && distance(p, m.press) <= 1.6 && p.primary && !p.primary.upgraded) {
    return { kind: 'press', text: 'Forge ' + p.primary.gun.evo, price: 200 };
  }
  if (m.id !== 'field' && !s.gateOpen && inside(p, m.gate, 1.35))
    return { kind: 'gate', text: 'Open shortcut', price: 50 };
  if (m.id !== 'field' && distance(p, m.shop) <= 1.65) {
    const slot = p.primary;
    const low = slot && slot.reserve < slot.gun.reserve;
    if (!p.perk && (p.scrap >= 100 || !low))
      return { kind: 'perk', text: m.perk + ' + ammo', price: 100 };
    if (low) return { kind: 'refill', text: 'Refill ammo', price: 30 };
  }
  if ((!p.autoGuns && !s.forging) || p.autoAmmo === false) {
    let closest: Pickup | undefined;
    let ammo: Slot | undefined;
    let nearest = 1.45;
    for (const item of s.pickups) {
      if (Math.abs(p.x - item.x) >= nearest || Math.abs(p.y - item.y) >= nearest) continue;
      let target: Slot | undefined;
      if (item.kind === 'gun' && item.gun && !s.forging && !p.autoGuns) {
        target = owned(p, item.gun.id);
        if (target && target.reserve >= target.gun.reserve) continue;
      } else if (item.kind === 'ammo' && p.autoAmmo === false) {
        target = ammoSlot(p);
        if (!target) continue;
      } else continue;
      const d = distance(p, item);
      if (d < nearest && clear(p, item, s.nav.walls)) {
        closest = item;
        ammo = target;
        nearest = d;
      }
    }
    if (closest && ammo)
      return { kind: 'ammo', text: 'Take ammo · ' + gunName(ammo), price: 0, item: closest };
    if (closest?.gun) {
      const saved = s.gunBag[closest.id];
      const label = saved
        ? gunName(saved) + (empty(saved) ? ' · Empty' : ` · ${saved.ammo}/${saved.reserve}`)
        : closest.gun.name;
      return { kind: 'gun', text: 'Take ' + label, price: 0, item: closest };
    }
  }
  return undefined;
}

export function prompt(s: SimState): string {
  const a = action(s);
  return a ? a.text + (a.price ? ' · ' + a.price : '') : '';
}

export function interact(s: SimState) {
  const a = action(s),
    p = s.player;
  if (!a) return;
  if (p.scrap < a.price) {
    cue(s, 'message', p, 'Need ' + (a.price - p.scrap) + ' more scrap');
    return;
  }
  p.scrap -= a.price;
  if (a.kind === 'press') {
    s.forging = p.primary;
    p.primary = null;
    p.sidearm = true;
    p.reload = 0;
    p.cooldown = 0.1;
    s.forgeTime = 6;
    s.forgeGuests = 3;
    s.remaining += 3;
    s.intermission = 0;
    s.untilSpawn = 0;
    cue(s, 'buy', p, 'Forge active · defend for 6s');
  } else if (a.kind === 'gate') {
    s.gateOpen = true;
    s.nav = buildNav(s.map.blocks);
    cue(s, 'buy', p, 'Shortcut open');
  } else if (a.item) {
    if (!takeSupply(s, a.item, true)) return;
    delete s.gunBag[a.item.id];
    s.pickups.splice(s.pickups.indexOf(a.item), 1);
  } else {
    if (a.kind === 'perk') {
      p.perk = true;
      if (s.map.perkKind === 'health') {
        p.maxHp += 45;
        p.hp += 45;
      }
    }
    if (p.primary) {
      p.primary.ammo = p.primary.gun.mag;
      p.primary.reserve = p.primary.gun.reserve;
      if (!p.sidearm) p.reload = 0;
    }
    cue(s, 'buy', p, a.kind === 'perk' ? s.map.perk : 'Ammo full');
  }
}

function takeSupply(s: SimState, item: Pickup, manual: boolean): boolean {
  const p = s.player;
  const gun = item.gun;
  const slot = gun ? owned(p, gun.id) : ammoSlot(p);
  if (slot) {
    const before = slot.reserve;
    if (before >= slot.gun.reserve) return false;
    const rounds = gun
      ? gun.reserve
      : Math.ceil(slot.gun.reserve * (s.swarm ? 0.5 : 0.34) * tuned(s, 'ammo'));
    slot.reserve = Math.min(slot.gun.reserve, before + rounds);
    const label = '+' + (slot.reserve - before) + ' ammo';
    cue(
      s,
      'pickup',
      item,
      slot !== p.primary
        ? gunName(slot) + ' ' + label
        : s.map.id === 'field'
          ? label + (p.sidearm ? ' · Swap to use' : '')
          : 'Ammo',
    );
    return true;
  }
  if (!gun || s.forging) return false;
  const taken = s.gunBag[item.id] ?? loadGun(gun);
  if (!manual && p.stowed) {
    p.stowed.push(taken);
    cue(s, 'pickup', item, 'Packed ' + gunName(taken), gun.color);
  } else {
    if (p.primary) {
      if (p.stowed) p.stowed.push(p.primary);
      else drop(s, item, 'gun', p.primary);
    }
    equip(p, taken);
    cue(s, 'pickup', p, gunName(taken) + (empty(taken) ? ' empty · Pistol' : ''), gun.color);
  }
  return true;
}

function collect(s: SimState, item: Pickup): boolean {
  const p = s.player;
  if (item.kind === 'gun' && (!p.autoGuns || !p.stowed || s.forging || !item.gun)) return false;
  if (item.kind === 'ammo' && p.autoAmmo === false) return false;
  if (item.kind === 'health' && p.hp === p.maxHp) return false;
  const radius = item.kind === 'gun' ? 1.45 : s.swarm ? 1.95 : 1.23;
  if (
    Math.abs(p.x - item.x) > radius ||
    Math.abs(p.y - item.y) > radius ||
    distance(p, item) > radius ||
    !clear(p, item, s.nav.walls)
  )
    return false;
  if (item.kind === 'gun' || item.kind === 'ammo') return takeSupply(s, item, false);
  let label = '';
  if (item.kind === 'health') {
    p.hp = Math.min(p.maxHp, p.hp + Math.round(32 * tuned(s, 'heal')));
    label = 'Health restored';
  }
  if (item.kind === 'shield') {
    p.invulnerable = 4;
    label = 'Shield · 4s';
  }
  if (item.kind === 'scrap') {
    p.scrap += 20;
    label = '+20 scrap';
  }
  cue(s, 'pickup', item, label);
  return true;
}

export function updateMarket(s: SimState, dt: number) {
  if (s.forging) {
    const before = s.forgeTime;
    s.forgeTime = Math.max(0, before - dt);
    if (before > 0 && s.forgeTime === 0)
      cue(s, 'message', s.map.press, 'Collect your gun at the forge');
    if (!s.forgeTime && distance(s.player, s.map.press) < 1.6) {
      const slot = s.forging;
      slot.ammo = slot.gun.mag;
      slot.reserve = slot.gun.reserve;
      slot.upgraded = true;
      s.run.forged++;
      equip(s.player, slot);
      s.forging = null;
      cue(
        s,
        'upgrade',
        s.player,
        slot.gun.evo + ' · Quick reload for ' + payloadFor(slot.gun).name,
        slot.gun.color,
      );
    }
  }
  let kept = 0;
  for (const item of s.pickups) {
    item.ttl -= dt;
    if (item.ttl <= 0 || collect(s, item)) delete s.gunBag[item.id];
    else s.pickups[kept++] = item;
  }
  s.pickups.length = kept;
}
