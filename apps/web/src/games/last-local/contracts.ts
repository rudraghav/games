import { bossFor } from './bosses';
import { eliteFor } from './elites';
import { inside } from './sim-geometry';
import { phase } from './sim-horde';
import type { SimState } from './sim-model';
import { powerFor } from './special';
import type { Arena, Hazard } from './types';

type Field = {
  kind: 'fire' | 'dodge' | 'visit';
  hazard: Hazard['kind'];
  name: string;
  hint: string;
};
type Task = {
  kind: 'gate' | 'perk' | 'power' | 'streak' | 'kills' | 'forge' | 'elite' | 'boss';
  name: string;
};

function field(name: string, kind: Field['kind'], hazard: Field['hazard'], hint: string): Field {
  return { name, kind, hazard, hint };
}
function task(name: string, kind: Task['kind']): Task {
  return { name, kind };
}

// The three slots are stable across paces. Each stop teaches a local effect,
// then offers two independent combat or equipment goals in any order.
const boards: Record<string, [Field, Task, Task]> = {
  wedding: [
    field('First dance', 'fire', 'haste', 'Fire on the lit dance floor'),
    task('Drum solo', 'power'),
    task('Quiet the band', 'elite'),
  ],
  dubai: [
    field('Live wire', 'dodge', 'shock', 'Dodge in electrified water'),
    task('Express checkout', 'perk'),
    task('Window shopping', 'forge'),
  ],
  bali: [
    field('Low tide', 'visit', 'heal', 'Step into a glowing tidal pool'),
    task('Split the fleet', 'gate'),
    task('Rip current', 'boss'),
  ],
  moon: [
    field('Crowd surf', 'dodge', 'push', 'Dodge in the outward bass pulse'),
    task('Beat match', 'streak'),
    task('Last DJ', 'boss'),
  ],
  tokyo: [
    field('Speed lines', 'fire', 'haste', 'Shoot from a lit alley'),
    task('Splash page', 'power'),
    task('Plot armour', 'elite'),
  ],
  paris: [
    field('In the spotlight', 'fire', 'lure', 'Fire from a lit lawn'),
    task('Café run', 'gate'),
    task('Wrought iron', 'forge'),
  ],
  rome: [
    field('Falling arch', 'dodge', 'blast', 'Dodge inside a red impact zone'),
    task('Gladiator school', 'perk'),
    task('Thumbs down', 'boss'),
  ],
  london: [
    field('London fog', 'dodge', 'fog', 'Dodge in the Thames fog'),
    task('Turn back time', 'power'),
    task('Silence the clock', 'boss'),
  ],
  venice: [
    field('Wake rider', 'dodge', 'push', 'Dodge in the rising water'),
    task('Open the quay', 'gate'),
    task('Bridge patrol', 'elite'),
  ],
  ward: [
    field('Night shift', 'visit', 'heal', 'Stand on a lit triage cross'),
    task('Resuscitate', 'power'),
    task('Open the dispensary', 'gate'),
  ],
  base: [
    field('Incoming', 'dodge', 'blast', 'Dodge in an impact zone as the shell lands'),
    task('Field armourer', 'forge'),
    task('Heavy artillery', 'elite'),
  ],
  farm: [
    field('Firebreak', 'dodge', 'burn', 'Dodge through burning stubble'),
    task('Full bushel', 'streak'),
    task('Farmhand', 'perk'),
  ],
  hollow: [
    field('Graveyard watch', 'fire', 'fog', 'Shoot from inside the mist'),
    task('Exorcism', 'power'),
    task('Silence the bell', 'boss'),
  ],
  yard: [
    field('Third rail','dodge','shock','Dodge on an electrified track'),
    task('Open the workshop','gate'),
    task('Break the siege','boss'),
  ],
  depot: [
    field('Track jumper', 'dodge', 'shock', 'Dodge on a sparking rail'),
    task('Fast local', 'power'),
    task('Heavy industry', 'forge'),
  ],
  seoul: [
    field('Fan chant', 'fire', 'haste', 'Fire from the lit runway'),
    task('Backstage pass', 'gate'),
    task('Cut the mic', 'elite'),
  ],
  miami: [
    field('Hot asphalt', 'dodge', 'burn', 'Dodge on the burning road'),
    task('Sun block', 'perk'),
    task('Chop shop', 'forge'),
  ],
  cairo: [
    field('Desert ambush', 'fire', 'fog', 'Fire from inside the sandstorm'),
    task('Dust to dust', 'kills'),
    task('Clear skies', 'elite'),
  ],
  rio: [
    field('Parade marshal', 'fire', 'lure', 'Shoot from the lit drum line'),
    task('Paper storm', 'power'),
    task('Final float', 'boss'),
  ],
  manhattan: [
    field('Subway rush', 'dodge', 'blast', 'Dodge inside a red steam vent'),
    task('Skip the queue', 'gate'),
    task('Cross town', 'kills'),
  ],
  santorini: [
    field('Tailwind', 'dodge', 'push', 'Dodge in the terrace wind'),
    task('Cliff runner', 'streak'),
    task('Sunset cruise', 'elite'),
  ],
  jaipur: [
    field('Garden walk', 'visit', 'heal', 'Stand in the glowing mist'),
    task('Palace escort', 'perk'),
    task('Crown jewels', 'forge'),
  ],
  reykjavik: [
    field('Ice skater', 'dodge', 'frost', 'Dodge on a frozen patch'),
    task('Deep freeze', 'power'),
    task('Break the ice', 'boss'),
  ],
  sydney: [
    field('Pier pressure', 'fire', 'slow', 'Shoot from the harbour wake'),
    task('Ferry pass', 'gate'),
    task('Curtain call', 'elite'),
  ],
  mexico: [
    field('Firewalker', 'dodge', 'burn', 'Dodge among burning candles'),
    task('Marigold path', 'power'),
    task('Last vigil', 'kills'),
  ],
  charminar: [
    field('West lane', 'fire', 'haste', 'Shoot from the green west lane'),
    task('Bangle run', 'streak'),
    task('Midnight chime', 'boss'),
  ],
  bangkok: [
    field('River crossing', 'fire', 'slow', 'Fire from the active middle channel'),
    task('Pier access', 'gate'),
    task('River patrol', 'elite'),
  ],
  vegas: [
    field('Bet on green', 'fire', 'haste', 'Fire from the green aisle'),
    task('Lucky draw', 'power'),
    task('Cash out', 'forge'),
  ],
  antarctica: [
    field('Radar blind', 'fire', 'fog', 'Fire from the northern fog'),
    task('Cold storage', 'gate'),
    task('Rescue team', 'kills'),
  ],
  filmcity: [
    field('Hit your mark', 'fire', 'lure', 'Shoot from a lit stunt mark'),
    task('Take two', 'power'),
    task('Final cut', 'elite'),
  ],
  singapore: [
    field('Orchid house', 'visit', 'heal', 'Step into green garden mist'),
    task('Green thumb', 'perk'),
    task('Pruning season', 'kills'),
  ],
  berlin: [
    field('Booth takeover', 'fire', 'haste', 'Fire from the lit centre strip'),
    task('Drop the beat', 'streak'),
    task('Closing set', 'boss'),
  ],
  kyoto: [
    field('Green embers', 'visit', 'heal', 'Stand in the green foxfire'),
    task('Lantern bearer', 'power'),
    task('Temple smith', 'forge'),
  ],
};

function describe(a: Arena, swarm: boolean, goal: Field | Task) {
  switch (goal.kind) {
    case 'fire':
    case 'dodge':
    case 'visit':
      return { ...goal, target: 1 };
    case 'gate':
      return { ...goal, target: 1, hint: 'Open the shortcut' };
    case 'perk':
      return { ...goal, target: 1, hint: 'Buy ' + a.perk };
    case 'power':
      return { ...goal, target: 1, hint: 'Use ' + powerFor(a).name };
    case 'streak': {
      const target = swarm ? 18 : 5;
      return { ...goal, target, hint: 'Get a ' + target + '-kill streak' };
    }
    case 'kills': {
      const target = swarm ? 180 : 32;
      return { ...goal, target, hint: 'Kill ' + target + ' enemies' };
    }
    case 'forge':
      return { ...goal, target: 1, hint: 'Collect a forged gun' };
    case 'elite': {
      const target = swarm ? 3 : 2;
      return { ...goal, target, hint: 'Kill ' + target + ' ' + eliteFor(a).name + 's' };
    }
    case 'boss':
      return { ...goal, target: 1, hint: 'Defeat ' + bossFor(a).name };
  }
}

export function contracts(a: Arena, swarm: boolean) {
  if (a.id === 'field') return [];
  return boards[a.id].map((goal) => describe(a, swarm, goal));
}

// Capture after travel has transferred the previous stop's totals.
export function contractStart(s: SimState) {
  return {
    goals: contracts(s.map, s.swarm),
    kills: s.kills,
    bosses: s.run.bosses,
    forged: s.run.forged,
    elites: s.run.elites ?? 0,
  };
}
export type ContractStart = ReturnType<typeof contractStart>;

function progress(s: SimState, start: ContractStart, goal: ContractStart['goals'][number]): number {
  switch (goal.kind) {
    case 'fire':
    case 'dodge':
    case 'visit':
      if (goal.kind === 'dodge' && !s.player.dashTime) return 0;
      if (goal.kind === 'fire' && !s.cues.some((cue) => cue.type === 'shot')) return 0;
      for (const h of s.map.hazards)
        if (h.kind === goal.hazard && inside(s.player, h) && phase(h, s.time) === 'active')
          return 1;
      return 0;
    case 'gate':
      return Number(s.gateOpen);
    case 'perk':
      return Number(s.player.perk);
    case 'power':
      return Number(s.special.usedAt >= 0);
    case 'streak':
      return s.time - s.run.lastKillAt <= 2 ? s.run.streak : 0;
    case 'kills':
      return s.kills - start.kills;
    case 'forge':
      return s.run.forged - start.forged;
    case 'elite':
      return (s.run.elites ?? 0) - start.elites;
    case 'boss':
      return s.run.bosses - start.bosses;
  }
}

// Sample after every fixed step so a short dodge or burst counts once.
export function contractMask(s: SimState, start: ContractStart, claimed = 0) {
  let mask = claimed;
  for (let i = 0; i < start.goals.length; i++) {
    const bit = 1 << i;
    if (mask & bit) continue;
    const goal = start.goals[i];
    if (progress(s, start, goal) >= goal.target) mask |= bit;
  }
  return mask;
}

export function contractProgress(s: SimState, start: ContractStart, claimed = 0) {
  return start.goals.map((goal, i) => {
    const value =
      claimed & (1 << i) ? goal.target : Math.min(goal.target, progress(s, start, goal));
    return { ...goal, value, done: value === goal.target };
  });
}
