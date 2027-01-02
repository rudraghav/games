import { stations } from './map';
import type { Gun, Player, World } from './model';
import { clearPath } from './geometry';

export const guns = {
  rifle: { name: 'Switchback', size: 24, spare: 144, reload: 1.65, delay: 0.115, power: 39 },
  shotgun: { name: 'Gatecrasher', size: 7, spare: 56, reload: 2.15, delay: 0.69, power: 46 },
  pistol: { name: 'Keepsake', size: 10, spare: 0, reload: 1.1, delay: 0.235, power: 28 },
};
export const maxHealth = (p: Player) => (p.perk ? 150 : 100);
export const ammo = (p: Player) => (p.gun === 'pistol' ? p.pistol : p.mag);
export const clip = (p: Player) =>
  (guns[p.gun].size * (p.upgraded && p.gun !== 'pistol' ? 1.5 : 1)) | 0;
export function equip(p: Player, gun: Gun) {
  p.gun = gun;
  p.reload = 0;
  p.cooldown = 0.24;
}

export function offer(w: World, p: Player) {
  const site = stations.find(
    (s) =>
      Math.hypot(s.x - p.x, s.z - p.z) < 2.2 &&
      Math.abs(('y' in s ? s.y : 0) - p.y) < 1 &&
      (s.id === 'gate' || clearPath(p.x, p.z, s.x, s.z, p.y + 1.4, p.y + 1.2, w.gate)),
  );
  if (!site || !p.hp) return;
  switch (site.id) {
    case 'gate':
      if (!w.gate && p.x < -15)
        return {
          title: 'Open roof stairs',
          cost: 50,
          buy: () => {
            w.gate = true;
          },
        };
      break;
    case 'perk':
      if (!p.perk)
        return {
          title: 'Armour · 150 health',
          cost: 100,
          buy: () => {
            p.perk = true;
            p.hp = maxHealth(p);
          },
        };
      break;
    case 'ammo':
      if (p.reserve < guns[p.primary].spare)
        return {
          title: 'Refill ammunition',
          cost: 30,
          buy: () => {
            p.reserve = guns[p.primary].spare;
          },
        };
      break;
    case 'shotgun':
      if (!p.forge && p.primary !== 'shotgun')
        return {
          title: 'Trade rifle for shotgun',
          cost: 110,
          buy: () => {
            p.primary = 'shotgun';
            equip(p, p.primary);
            p.upgraded = false;
            p.mag = clip(p);
            p.reserve = guns.shotgun.spare;
          },
        };
      break;
    case 'forge':
      if (p.forge < 0)
        return {
          title: 'Take forged ' + guns[p.primary].name,
          cost: 0,
          buy: () => {
            p.forge = 0;
            p.upgraded = true;
            equip(p, p.primary);
            p.mag = clip(p);
            p.reserve = guns[p.primary].spare;
          },
        };
      if (!p.upgraded && !p.forge)
        return {
          title: 'Forge ' + guns[p.primary].name + ' · leave for 6s',
          cost: 200,
          buy: () => {
            p.forge = 6;
            equip(p, 'pistol');
          },
        };
  }
}
export function interact(w: World, p: Player) {
  const action = offer(w, p);
  if (action && p.cash >= action.cost) {
    p.cash -= action.cost;
    action.buy();
  }
}
