import type { Arena, Cue, Gun, Point, Contact } from './types';

import {
  grit,
  notes,
  renderTake,
  sampleRate,
  tone,
  type Layer,
  deathCry,
  crunch,
} from './sound-synthesis';
import { payloadFor } from './forge-volley';
import { shot, reload, reflections, strike } from './sound-weapons';
import { soundscape } from './sound-scene';
export { sampleRate };

const effects = {
  hit: [grit(1230, 0.106, 0.87), tone(268, 71, 0.09, 0.39), grit(4410, 0.047, 0.38)],
  kill: [
    tone(228, 53, 0.21, 0.59),
    grit(1140, 0.2, 0.91),
    grit(3100, 0.059, 0.51),
    tone(704, 355, 0.071, 0.22, 0.045),
    grit(2370, 0.072, 0.46, 0.053),
  ],
  link: [tone(980, 410, 0.08, 0.13), grit(5700, 0.066, 0.18)],
  blast: [grit(720, 0.34, 1.22), tone(165, 34, 0.3, 0.65)],
  hurt: [tone(144, 46, 0.25, 0.64), tone(206, 74, 0.26, 0.33), grit(750, 0.21, 0.72)],
  dash: [grit(1150, 0.18, 0.94), grit(4700, 0.12, 0.39, 0.061), tone(171, 540, 0.166, 0.21)],
  pickup: [tone(740, 1480, 0.135, 0.23)],
  buy: notes([440, 659], 0.07, 0.21),
  mod: [...notes([587, 880, 1175], 0.065, 0.28), tone(147, 294, 0.23, 0.23)],
  upgrade: [...notes([294, 440, 587, 880, 1175]), grit(2800, 0.32, 0.38)],
  wave: [tone(184, 73, 0.45, 0.42), ...notes([294, 440, 587], 0.115)],
  extract: [...notes([294, 370, 440, 587, 740, 880], 0.1, 0.48), tone(147, 147, 0.88, 0.26)],
  over: [294, 220, 147, 73].map((v, i) => tone(v, v * 0.7, 0.72, 0.34, i * 0.16)),
} satisfies Record<Exclude<Cue['type'], 'shot' | 'message' | 'reload'>, Layer[]>;

// Short, wordless windups leave a gap before impact. The whistle, two-note
// brass call and shield latch also need to read on a single phone speaker.
const signals = {
  mortar: [
    tone(207, 69, 0.16, 0.37),
    grit(940, 0.13, 0.46),
    tone(780, 2100, 0.42, 0.21, 0.053),
    tone(796, 2160, 0.35, 0.082, 0.056),
  ],
  caller: [330, 277].flatMap((hz, i) => [
    tone(hz * 0.95, hz, 0.28, 0.26, i * 0.157),
    tone(hz * 1.95, hz * 2, 0.24, 0.157, i * 0.157),
    tone(hz * 2.95, hz * 3, 0.16, 0.1, i * 0.157),
  ]),
  guard: [
    grit(5300, 0.055, 0.42),
    tone(1680, 1610, 0.12, 0.16),
    grit(3150, 0.086, 0.45, 0.091),
    tone(816, 780, 0.23, 0.23, 0.091),
    tone(245, 110, 0.24, 0.26, 0.092),
  ],
  quick: [
    grit(5200, 0.054, 0.48),
    tone(870, 370, 0.055, 0.23),
    grit(2800, 0.062, 0.57, 0.056),
    tone(1320, 1290, 0.17, 0.16, 0.068),
  ],
  contract: [...notes([587, 740, 880], 0.064, 0.31, 0.21), tone(1760, 1760, 0.26, 0.054, 0.13)],
} satisfies Record<NonNullable<Cue['signal']>, Layer[]>;

// Different contours make the two windups identifiable even when the boss is off screen.
const warnings = new Map<string, Layer[]>([
  ...['West breach', 'East breach'].map((label): [string, Layer[]] => [
    label,
    [grit(620, 0.3, 0.92), tone(146, 44, 0.25, 0.62), grit(1400, 0.08, 0.6, 0.055)],
  ]),
  [
    'Boards repaired',
    [tone(102, 81, 0.063, 0.39), grit(1230, 0.08, 0.42), tone(294, 220, 0.1, 0.34, 0.14)],
  ],
  ['Boss incoming', [tone(164, 61, 0.57, 0.5), tone(246, 92, 0.57, 0.34), grit(620, 0.53, 0.65)]],
  ['Boss rush', [tone(125, 625, 0.47, 0.39), tone(131, 663, 0.47, 0.31), grit(1200, 0.36, 0.5)]],
  ['Boss volley', [0, 0.104, 0.208].map((t) => tone(685, 270, 0.159, 0.36, t))],
  [
    'Boss phase 2',
    [tone(194, 52, 0.46, 0.59), tone(260, 69, 0.48, 0.52, 0.186), grit(2200, 0.41, 0.68)],
  ],
]);

// One local signature per map, triggered by the hazard announcement. The quieter scene loop runs beneath it.
const stages: Record<string, Layer[]> = {
  ward: [...notes([440, 660, 880], 0.108, 0.36, 0.25), tone(220, 440, 0.46, 0.25)],
  base: [tone(1552, 358, 0.37, 0.26), grit(1670, 0.43, 0.71), tone(165, 48, 0.34, 0.43, 0.17)],
  farm: [
    grit(810, 0.63, 0.98),
    grit(3450, 0.36, 0.51, 0.17),
    ...[0.018, 0.074, 0.19, 0.301, 0.39, 0.42].map((t) => grit(5100, 0.026, 0.75, t)),
  ],
  hollow: [
    tone(220, 130, 0.89, 0.29),
    tone(227, 127, 0.91, 0.23),
    tone(660, 396, 0.69, 0.16, 0.082),
    grit(1900, 0.63, 0.42, 0.141),
  ],
  wedding: [
    tone(218, 84, 0.32, 0.62),
    grit(1850, 0.12, 0.68),
    tone(520, 308, 0.135, 0.31, 0.155),
    grit(4200, 0.088, 0.54, 0.155),
    tone(188, 77, 0.31, 0.57, 0.237),
    tone(540, 340, 0.14, 0.34, 0.397),
  ],
  dubai: [
    grit(1400, 0.62, 0.8),
    tone(390, 930, 0.125, 0.27, 0.09),
    tone(510, 1090, 0.14, 0.25, 0.22),
  ],
  bali: [grit(1900, 0.52, 0.56), ...notes([784, 988, 1175], 0.14, 0.35, 0.21)],
  moon: [
    tone(248, 40, 0.61, 0.69),
    tone(496, 80, 0.5, 0.28),
    grit(5800, 0.09, 0.52),
    grit(4100, 0.14, 0.44, 0.225),
  ],
  tokyo: [tone(224, 1440, 0.2, 0.24), tone(1230, 140, 0.29, 0.26, 0.125), grit(3400, 0.26, 0.36)],
  paris: notes([1175, 1568, 1760, 2349], 0.072, 0.366, 0.19),
  rome: [
    grit(710, 0.49, 0.91),
    tone(220, 48, 0.21, 0.54),
    grit(1100, 0.29, 0.78, 0.166),
    tone(184, 57, 0.22, 0.39, 0.2),
  ],
  london: [tone(147, 139, 0.67, 0.41), tone(220, 210, 0.67, 0.25), grit(510, 0.68, 0.48)],
  venice: [grit(990, 0.58, 0.77), ...notes([392, 523, 392], 0.15, 0.32, 0.23)],
  yard: [tone(885, 422, 0.17, 0.31), grit(2200, 0.28, 0.54), tone(885, 422, 0.21, 0.29, 0.19)],
  depot: [0, 0.09, 0.256, 0.346].flatMap((t) => [
    grit(1900, 0.12, 0.64, t),
    tone(654, 84, 0.088, 0.3, t),
  ]),
  seoul: [
    ...notes([440, 554, 659, 988], 0.082),
    ...notes([659, 831, 988, 1480], 0.082, 0.26, 0.13),
  ],
  miami: [tone(620, 220, 0.45, 0.22), tone(625, 200, 0.45, 0.19), grit(3600, 0.49, 0.43)],
  cairo: [grit(990, 0.68, 0.86), grit(3200, 0.42, 0.39, 0.16), tone(392, 247, 0.57, 0.23)],
  rio: [0, 0.085, 0.25, 0.37].flatMap((t, i) => [
    tone(i % 2 ? 331 : 194, 91, 0.18, 0.47, t),
    grit(3100, 0.088, 0.53, t),
  ]),
  manhattan: [grit(3800, 0.49, 0.75), tone(167, 660, 0.29, 0.19), grit(1600, 0.31, 0.67, 0.237)],
  santorini: [grit(1260, 0.56, 0.77), tone(587, 784, 0.39, 0.23), tone(784, 659, 0.3, 0.19, 0.25)],
  jaipur: [grit(2800, 0.4, 0.46), ...notes([880, 1175, 1319, 1175], 0.118, 0.25, 0.22)],
  reykjavik: [grit(6100, 0.21, 0.49), ...notes([2349, 1760, 1175], 0.064, 0.47, 0.2)],
  sydney: [grit(1220, 0.7, 0.89), tone(247, 196, 0.37, 0.25), tone(370, 294, 0.33, 0.24, 0.193)],
  mexico: [...notes([523, 659, 784, 1047], 0.135, 0.41, 0.22), grit(2800, 0.16, 0.42)],
  // Short local calls sit above the scene loops. Even staggered pyrotechnics
  // or the slowing wheel use one sample buffer per announcement.
  charminar: [
    tone(560, 1850, 0.31, 0.16),
    ...[0.18, 0.27, 0.445].flatMap((at) => [
      grit(4450, 0.118, 0.71, at),
      tone(296, 71, 0.19, 0.31, at),
      grit(1150, 0.31, 0.67, at + 0.016),
    ]),
  ],
  bangkok: [
    tone(94, 226, 0.49, 0.41),
    tone(188, 452, 0.47, 0.16),
    grit(577, 0.49, 0.74),
    grit(2450, 0.62, 0.78, 0.21),
    tone(261, 81, 0.38, 0.25, 0.4),
  ],
  vegas: [
    ...[0, 0.045, 0.1, 0.165, 0.245, 0.35, 0.49].flatMap((at, i) => [
      grit(4210, 0.061, 0.52, at),
      tone(1120 - i * 71, 631, 0.076, 0.16, at),
    ]),
    tone(1319, 1319, 0.39, 0.19, 0.62),
  ],
  antarctica: [
    grit(600, 1.16, 0.91),
    grit(3240, 0.73, 0.56, 0.13),
    tone(1760, 1568, 0.36, 0.17, 0.113),
    tone(1480, 1319, 0.43, 0.18, 0.39),
  ],
  filmcity: [
    tone(617, 155, 0.107, 0.5),
    grit(3850, 0.11, 0.95),
    grit(1820, 0.18, 0.65, 0.029),
    ...[0.09, 0.18, 0.25, 0.31, 0.36].map((t) => grit(2400, 0.041, 0.42, t)),
    tone(330, 660, 0.18, 0.21, 0.358),
  ],
  singapore: [
    grit(3150, 0.57, 0.61),
    ...notes([988, 1480, 1976, 2469, 2960], 0.061, 0.57, 0.145),
    grit(2100, 0.51, 0.32, 0.285),
  ],
  berlin: [
    tone(251, 48, 0.6, 0.58),
    grit(1660, 0.08, 0.65),
    tone(52, 62, 0.47, 0.29, 0.11),
    ...[0.18, 0.265, 0.34].map((t) => tone(696, 78, 0.095, 0.24, t)),
    grit(5210, 0.19, 0.34, 0.43),
  ],
  kyoto: [
    grit(1720, 0.58, 0.44),
    tone(220, 440, 0.37, 0.175),
    tone(880, 880, 0.76, 0.225, 0.145),
    tone(885, 885, 0.71, 0.126, 0.145),
    tone(1820, 1820, 0.38, 0.093, 0.182),
  ],
};

// Named blasts are deliberate powers. Reserve a slot above automatic combat
// sounds and use an independent gate so a projectile impact can't mask them.
const powerSounds: Record<string, Layer[]> = {
  ward: [
    tone(520, 1980, 0.154, 0.21),
    grit(5700, 0.11, 1.44, 0.122),
    tone(275, 46, 0.27, 0.72, 0.124),
    tone(740, 740, 0.31, 0.23, 0.335),
  ],
  base: [
    grit(5920, 0.072, 1.56),
    tone(411, 58, 0.36, 0.71),
    grit(980, 0.67, 1.3),
    grit(3170, 0.136, 0.75, 0.171),
    tone(167, 42, 0.43, 0.52, 0.182),
  ],
  farm: [
    grit(2110, 0.28, 0.87),
    tone(173, 610, 0.26, 0.4),
    grit(4000, 0.166, 0.83, 0.112),
    tone(1347, 819, 0.39, 0.18, 0.143),
    tone(379, 68, 0.18, 0.49, 0.147),
  ],
  hollow: [
    tone(174, 174, 1.1, 0.31),
    tone(177, 177, 1.1, 0.26),
    tone(417, 417, 0.78, 0.24),
    tone(696, 696, 0.49, 0.175),
    grit(1040, 0.62, 0.78),
  ],
};

function powerSound(id: string) {
  if (powerSounds[id]) return powerSounds[id];
  // Reprise the local event as an echo behind the activation thump.
  const echo = (stages[id] ?? []).map((layer) => ({
    ...layer,
    at: layer.at + 0.055,
    level: layer.level * 0.7,
  }));
  return effects.blast.concat(echo);
}

const siegeCall = [
  tone(111, 330, 0.34, 0.36),
  tone(115, 337, 0.34, 0.26),
  ...[0, 0.139, 0.28].flatMap((t) => [tone(214, 44, 0.245, 0.46, t), grit(1290, 0.156, 0.55, t)]),
  tone(110, 78, 0.49, 0.32, 0.335),
];

const spacing: Partial<Record<Cue['type'], number>> = {
  shot: 0.025,
  hit: 0.078,
  kill: 0.115,
  link: 0.09,
  blast: 0.105,
  pickup: 0.075,
  message: 0.55,
};
const maxVoices = 12;
const voiceLimit: Partial<Record<Cue['type'], number>> = {
  hit: 5,
  kill: 5,
  link: 5,
  blast: 6,
  pickup: 7,
  shot: 9,
  reload: 9,
};

type Location = Pick<Arena, 'id' | 'eventName'>;
const ricochet = [
  grit(5140, 0.051, 0.68),
  tone(1620, 956, 0.093, 0.146),
  tone(2440, 1880, 0.063, 0.094, 0.017),
];

// Keep the attack short. On an armour break the latch and the plate land
// in the same voice so the second sound never crowds out a charge warning.
const impacts: Record<Contact, Layer[]> = {
  ice: [
    grit(7400, 0.13, 0.76),
    tone(3270, 2180, 0.124, 0.19),
    tone(4430, 2620, 0.084, 0.12, 0.031),
    grit(5390, 0.13, 0.52, 0.049),
    tone(190, 61, 0.11, 0.53),
  ],
  breach: [
    grit(4620, 0.08, 0.76),
    tone(703, 220, 0.15, 0.48),
    tone(1280, 407, 0.09, 0.21, 0.036),
    grit(1620, 0.12, 0.69, 0.05),
  ],
  guard: [tone(374, 223, 0.104, 0.57), tone(861, 812, 0.091, 0.21), grit(1710, 0.044, 0.76)],
  plate: [grit(3970, 0.056, 0.65), tone(1730, 1120, 0.097, 0.39), tone(291, 204, 0.08, 0.46)],
  cache: [grit(1260, 0.092, 0.8), tone(290, 75, 0.15, 0.52), grit(2820, 0.089, 0.48, 0.041)],
  ricochet,
};
const splatter = [
  grit(3100, 0.09, 0.56),
  tone(350, 97, 0.067, 0.34, 0.016),
  grit(2150, 0.095, 0.53, 0.055),
  tone(527, 217, 0.039, 0.25, 0.082),
  tone(830, 310, 0.064, 0.18, 0.112),
  grit(4700, 0.086, 0.38, 0.139),
];

// Shared selection and cooldowns for live playback and offline capture. One source
// per accepted cue, including brass, droplet tails, and occasional death vocals.
function mixer<T>(encode: (data: Float32Array) => T, arcade: boolean, blood: boolean) {
  const clips = new Map<string, T>();
  const last = new Map<string, number>();
  let lastCry = -Infinity;
  let deaths = 0;
  let shots = 0,
    contacts = 0,
    kills = 0;
  return (
    time: number,
    active: number,
    cue: Cue,
    gun: Gun,
    upgraded: boolean,
    map?: Location,
    pan = 0,
  ): T | undefined => {
    const type = cue.type;
    const signal = type === 'message' ? cue.signal : undefined;
    const contact = type === 'hit' ? cue.contact : undefined;
    const split = contact === 'ice' || contact === 'breach';
    const power = type === 'blast' && cue.text && map ? map.id : undefined;
    const limit =
      power || signal === 'contract'
        ? 10
        : signal
          ? 11
          : split
            ? 8
            : (voiceLimit[type] ?? maxVoices);
    if (active >= limit) return;
    const siege = type === 'wave' && cue.text?.startsWith('Siege ');
    const key =
      signal ??
      (power
        ? 'power:' + power
        : siege
          ? 'siege'
          : type === 'message'
            ? 'message:' + cue.text
            : type);
    // Allow opposite flanks to warn together, but reuse one mono clip for both.
    const cooldown = split
      ? 'break'
      : signal && Math.abs(pan) > 0.2
        ? key + (pan < 0 ? ':L' : ':R')
        : key;
    if (time - (last.get(cooldown) ?? -Infinity) < (spacing[type] ?? 0.1)) return;
    let announcement;
    if (type === 'message') {
      announcement = signal
        ? signals[signal]
        : map && cue.text === map.eventName
          ? stages[map.id]
          : warnings.get(cue.text ?? '');
      if (!announcement) return;
    }

    const cry = type === 'kill' && time - lastCry > 0.86;
    if (cry) lastCry = time;
    const voice = cry ? deaths++ % 3 : -1;
    // The simulation includes a destination on body hits, but only a
    // contact colour on walls, broken crates and enemy armour.
    const hard = type === 'hit' && cue.color && !cue.to;
    const charged = type === 'shot' && upgraded && cue.color === payloadFor(gun).color;
    let id = key;
    let take = 0;
    if (type === 'shot') {
      id = 'shot:' + gun.id + (charged ? '++' : upgraded ? '+' : '') + ':' + (map?.id ?? '');
      take = shots++ % 4;
    } else if (cue.blast) id = 'blast:' + cue.blast;
    else if (type === 'reload') id = 'reload:' + gun.id;
    else if (type === 'hit') {
      if (contact) id = 'contact:' + contact;
      else if (hard) id = 'ricochet';
      if (cue.family) id += ':' + cue.family;
      if (cue.to || hard) take = contacts++ % 3;
    } else if (cry) id = 'cry:' + voice;
    else if (type === 'kill') take = kills++ % 3;
    id += ':' + take;
    let clip = clips.get(id);
    if (!clip) {
      let layers: Layer[] | undefined;
      if (siege) layers = siegeCall;
      else if (power) layers = powerSound(power);
      else if (cue.blast === 'vortex' || cue.blast === 'both') {
        layers = [
          tone(80, 460, 0.25, 0.35),
          grit(2350, 0.16, 0.31),
          tone(201, 42, 0.23, 0.53, 0.1),
        ];
        if (cue.blast === 'both') layers = layers.concat(effects.blast);
      } else if (type === 'shot') layers = shot(gun, upgraded, arcade);
      else if (type === 'reload') layers = reload(gun);
      else if (type === 'message') layers = announcement;
      else if (contact) layers = impacts[contact];
      else if (hard) layers = ricochet;
      else layers = effects[type];
      if (!layers) return;
      if (type === 'hit' && cue.family) layers = layers.concat(strike(cue.family, !!hard));
      if (charged)
        layers = layers.concat([
          tone(211, 57, 0.24, 0.42),
          tone(568, 1470, 0.095, 0.23, 0.008),
          grit(4200, 0.074, 0.56, 0.044),
        ]);
      if (blood && !hard && !contact && (type === 'kill' || type === 'hit'))
        layers = layers.concat(splatter);
      let pcm = renderTake(layers, id, take);
      if (cry) pcm = deathCry(pcm, voice);
      if (type === 'shot' && map) reflections(pcm, sampleRate, map.id, gun);
      if (arcade && ['shot', 'hit', 'kill', 'blast', 'reload'].includes(type)) crunch(pcm);
      // Leave the muzzle attack and danger signals clear of sustained
      // crowd noise, even when a piercing round lands many hits in a row.
      const trim =
        type === 'hit' ? 0.68 : type === 'kill' || (type === 'blast' && !power) ? 0.8 : 1;
      if (trim < 1) for (let i = 0; i < pcm.length; i++) pcm[i] *= trim;
      clip = encode(pcm);
      if (clips.size >= 64) {
        const oldest = clips.keys().next().value;
        if (oldest !== undefined) clips.delete(oldest);
      }
      clips.set(id, clip);
    }
    last.set(cooldown, time);
    return clip;
  };
}

const volume = 0.65;

export function soundBank(initialArcade = false) {
  let ctx: AudioContext | undefined;
  let output: GainNode | undefined;
  const active = new Map<AudioBufferSourceNode, StereoPannerNode | undefined>();
  let arena: Arena | undefined,
    arcade = initialArcade,
    blood = false;
  let ambience: AudioBufferSourceNode | undefined;
  let loop: AudioBuffer | undefined;
  let awake = false;
  let resuming: Promise<void> | undefined;
  let loopOffset = 0,
    loopStart = 0;
  let mix: ReturnType<typeof mixer<AudioBuffer>> | undefined;

  function encode(samples: Float32Array) {
    if (!ctx) throw new Error('Audio is disabled');
    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);
    return buffer;
  }
  function startScene() {
    if (!awake || !ctx || !output || !arena || ambience) return;
    loop ??= encode(soundscape(arena.id, arcade));
    ambience = ctx.createBufferSource();
    ambience.buffer = loop;
    ambience.loop = true;
    ambience.connect(output);
    loopStart = ctx.currentTime;
    ambience.start(0, loopOffset);
  }
  function stopScene() {
    if (ctx && ambience && loop) {
      const duration = loop.duration;
      loopOffset = (loopOffset + Math.max(0, ctx.currentTime - loopStart)) % duration;
    }
    ambience?.stop();
    ambience?.disconnect();
    ambience = undefined;
  }
  function clearVoices() {
    // onended callbacks can arrive after the next arena has already started.
    // Release their reservations immediately so the new level gets a clean mix.
    for (const [source, panner] of active) {
      source.onended = null;
      source.stop();
      source.disconnect();
      panner?.disconnect();
    }
    active.clear();
    mix = undefined;
  }
  function configure(map: Arena, retro: boolean, wet: boolean) {
    if (arena?.id !== map.id || arcade !== retro) {
      stopScene();
      loop = undefined;
      loopOffset = 0;
    }
    if (arena?.id !== map.id || arcade !== retro || blood !== wet) clearVoices();
    arena = map;
    arcade = retro;
    blood = wet;
    startScene();
  }
  function suspend() {
    awake = false;
    stopScene();
  }
  function unlock() {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    if (!ctx) {
      try {
        ctx = new window.AudioContext({ latencyHint: 'interactive' });
        output = ctx.createGain();
        output.gain.value = volume;
        const limit = ctx.createDynamicsCompressor();
        if (limit.threshold) limit.threshold.value = -12;
        output.connect(limit);
        limit.connect(ctx.destination);
      } catch {
        close();
        return;
      }
    }
    if ((ctx.state === 'suspended' || ctx.state === 'interrupted') && !resuming) {
      const target = ctx;
      resuming = target
        .resume()
        .catch(() => undefined)
        .finally(() => {
          if (ctx === target) resuming = undefined;
        });
    }
    awake = true;
    startScene();
  }

  function play(cue: Cue, gun: Gun, upgraded: boolean, map?: Location, listener?: Point) {
    if (!ctx || !output || (cue.signal && !awake)) return;
    // An opening wave can arrive on the unlock gesture itself. Schedule it
    // alongside the loop while the context wakes, without queuing combat noise.
    const opening = awake && resuming && ctx.state === 'suspended' && cue.type === 'wave';
    if (ctx.state !== 'running' && !opening) return;
    mix ??= mixer(encode, arcade, blood);
    // The fixed camera keeps +X on screen right regardless of weapon facing.
    let pan = 0;
    const incoming = cue.type === 'hurt' && cue.to;
    const contact =
      cue.type === 'kill' || cue.type === 'hit' || cue.type === 'blast' || cue.type === 'link';
    if (
      listener &&
      (cue.signal ||
        incoming ||
        contact ||
        (cue.type === 'shot' &&
          cue.owner !== undefined &&
          Math.hypot(cue.x - listener.x, cue.y - listener.y) > 1)) &&
      cue.signal !== 'contract' &&
      cue.signal !== 'quick' &&
      typeof ctx.createStereoPanner === 'function'
    ) {
      const source = incoming || cue;
      const dx = source.x - listener.x;
      // Nearby bites need a smaller dead zone than distant attack tells.
      pan =
        ((contact ? 0.51 : incoming ? 0.62 : 0.82) * dx) /
        Math.hypot(dx, source.y - listener.y, incoming ? 0.45 : 2);
    }
    const clip = mix(ctx.currentTime, active.size, cue, gun, upgraded, map ?? arena, pan);
    if (!clip) return;
    const source = ctx.createBufferSource();
    source.buffer = clip;
    const panner = pan ? ctx.createStereoPanner() : undefined;
    if (panner) {
      panner.pan.value = pan;
      panner.connect(output);
    }
    source.connect(panner ?? output);
    active.set(source, panner);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      panner?.disconnect();
    };
    source.start();
  }

  function close() {
    suspend();
    loop = undefined;
    loopOffset = 0;
    clearVoices();
    output?.disconnect();
    output = undefined;
    void ctx?.close().catch(() => undefined);
    ctx = undefined;
    resuming = undefined;
  }
  return { configure, unlock, suspend, play, close };
}

// Feed cues in chronological order. No browser dependency; finish returns mono Float32 PCM.
export function soundPreview(map: Arena, arcade: boolean, blood: boolean, seconds: number) {
  const out = new Float32Array(Math.ceil(sampleRate * seconds));
  const loop = soundscape(map.id, arcade);
  for (let i = 0; i < out.length; i++) out[i] = loop[i % loop.length];
  const mix = mixer((data) => data, arcade, blood);
  let ends: number[] = [];
  function play(at: number, cue: Cue, gun: Gun, upgraded: boolean) {
    const offset = Math.round(at * sampleRate);
    if (offset < 0 || offset >= out.length) return;
    ends = ends.filter((end) => end > offset);
    const data = mix(at, ends.length, cue, gun, upgraded, map);
    if (!data) return;
    ends.push(offset + data.length);
    for (let j = 0; j < data.length && offset + j < out.length; j++) out[offset + j] += data[j];
  }
  return { play, finish: () => out.map((x) => Math.tanh(x * volume)) };
}
