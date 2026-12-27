import { crossing } from './sim-geometry';
import { drop } from './sim-market';
import { cue, type SimState } from './sim-model';
import type { Point } from './types';

type Style = 'parcel' | 'trunk' | 'crate' | 'cooler';
type Supply = Point & { name: string; style: Style };
function spot(name: string, style: Style, x: number, y: number): Supply {
  return { name, style, x, y };
}

// Hand-placed just outside the first event area. Revisit the same landmark
// each wave without drawing from the combat random stream.
const supplies: Record<string, Supply> = {
  wedding: spot('Mithai box', 'parcel', 26, 19),
  dubai: spot('Aquarium kit', 'cooler', 12.5, 18.5),
  bali: spot('Fisher’s chest', 'crate', 15, 14),
  moon: spot('DJ flight case', 'trunk', 13.5, 10),
  tokyo: spot('Manga bundle', 'parcel', 20.5, 22),
  paris: spot('Picnic hamper', 'crate', 13.5, 19),
  rome: spot('Gladiator kit', 'trunk', 18, 12.5),
  london: spot('Royal parcel', 'parcel', 10.5, 14),
  venice: spot('Gondola cargo', 'crate', 16, 18.5),
  ward: spot('Plasma case', 'cooler', 16, 19),
  base: spot('Air drop', 'trunk', 17, 11),
  farm: spot('Seed crate', 'crate', 25, 19),
  hollow: spot('Burial parcel', 'parcel', 17, 11),
  yard: spot('Signal locker', 'trunk', 13, 17.6),
  depot: spot('Platform trunk', 'trunk', 11, 22),
  seoul: spot('Fan mail', 'parcel', 16, 18.5),
  miami: spot('Beach cooler', 'cooler', 16.5, 16.5),
  cairo: spot('Spice crate', 'crate', 21.5, 22),
  rio: spot('Costume trunk', 'trunk', 24.5, 12),
  manhattan: spot('Stage props', 'trunk', 24, 14),
  santorini: spot('Harbour catch', 'cooler', 15, 12.5),
  jaipur: spot('Silk parcel', 'parcel', 9.5, 16),
  reykjavik: spot('Glacier samples', 'cooler', 27.5, 15),
  sydney: spot('Orchestra case', 'trunk', 25.5, 11.5),
  mexico: spot('Marigold basket', 'crate', 11, 21.5),
  charminar: spot('Bangle box', 'parcel', 25.5, 7.5),
  bangkok: spot('Mango crate', 'crate', 10, 16),
  vegas: spot('Chip case', 'trunk', 20.5, 21),
  antarctica: spot('Polar rations', 'cooler', 15, 13.5),
  filmcity: spot('Film reels', 'trunk', 18, 17.5),
  singapore: spot('Orchid crate', 'crate', 15.5, 15),
  berlin: spot('Vinyl case', 'trunk', 15.5, 14.5),
  kyoto: spot('Tea parcel', 'parcel', 10.5, 15.5),
};

export const cacheName = (mapId: string) => supplies[mapId]?.name ?? 'Supply cache';
export const cacheStyle = (mapId: string) => supplies[mapId]?.style ?? 'crate';

export function setupCache(s: SimState) {
  const spot = supplies[s.map.id];
  if (!spot || s.wave < 1 || s.supplyCache?.wave === s.wave) return;
  s.supplyCache = { x: spot.x, y: spot.y, wave: s.wave, opened: false };
}

// Only inspect the segment the round actually traversed. A break has no
// impulse, explosion or effect on the continuing round.
export function hitCache(s: SimState, from: Point & { family?: string }, to: Point) {
  const box = s.supplyCache;
  if (!box || box.opened || box.wave !== s.wave || s.over) return;
  if (from.x === to.x && from.y === to.y) return;
  if (
    crossing(from, to.x - from.x, to.y - from.y, { x: box.x, y: box.y, w: 1.2, h: 1 }) === Infinity
  )
    return;
  box.opened = true;
  const { hp, maxHp, primary } = s.player;
  const kind =
    hp < maxHp ? 'health' : primary && primary.reserve < primary.gun.reserve ? 'ammo' : 'scrap';
  drop(s, box, kind);
  const impact = cue(s, 'hit', box, cacheName(s.map.id) + ' · ' + kind, '#e4b35c');
  impact.contact = 'cache';
  impact.family = from.family;
  impact.angle = Math.atan2(to.y - from.y, to.x - from.x);
}
