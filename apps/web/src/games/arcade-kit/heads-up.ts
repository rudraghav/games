import icons from './icons.json';

const touchButtons = {
  aim: ['Aim down sights', icons.Locate],
  fire: ['Fire', icons.Crosshair],
  swap: ['Switch weapon', icons.Repeat2],
  reload: ['Reload', icons.RotateCcw],
} as const;
export type TouchButton = keyof typeof touchButtons;

/** The readouts of a first-person game: how you are, what you hold and what you can do here. */
export const headsUpMarkup = (buttons: readonly TouchButton[]) => `<div class="fp-hud" hidden>
 <div class="fp-bleed"></div><div class="fp-direction"></div>
 <div class="fp-wave"><b></b><span></span></div>
 <button class="fp-pause" aria-label="Pause" data-go="pause">${icons.Pause}</button>
 <div class="fp-party"></div>
 <div class="fp-life"><strong>${icons.Heart}<b></b></strong><meter min="0" aria-label="Health"></meter><meter class="fp-breath" min="0" max="1" aria-label="Breath" hidden></meter><div></div></div>
 <div class="fp-gun"><div></div><b></b> <span></span></div>
 <div class="fp-sight"></div>
 <div class="fp-news"></div>
 <div class="fp-call"></div>
 <button data-control="use" class="fp-use" hidden></button>
 <div class="fp-controls">
  <div class="fp-ring" data-control="walk"><div class="fp-pad"></div></div>
  ${buttons.map((id) => `<button data-control="${id}" aria-label="${touchButtons[id][0]}">${touchButtons[id][1]}</button>`).join('\n  ')}
 </div>
</div>`;

export type Readout = {
  /** The wave or round, and what is left of it. */
  wave: string;
  left: string;
  health: number;
  maxHealth: number;
  /** Breath left for sprinting, 0 to 1. Leave it out where there is no limit. */
  breath?: number;
  purse: string;
  gun: string;
  rounds: number;
  reserve: number | string;
  aim: boolean;
  /** Extra space between the crosshair's ticks, in pixels. */
  spread?: number;
  hit?: 'body' | 'head';
  /** Redness at the edges, 0 to 1, and how strongly the arc shows where a blow came from. */
  hurt: number;
  blow: number;
  /** Where the blow came from: 0 is ahead, and angles grow to the right. */
  blowFrom: number;
  /** What the use control does here. */
  offer?: { text: string; can: boolean };
  /** Short news for the middle of the screen. */
  news?: string;
  call?: string;
  party?: string;
};

export function headsUp(root: HTMLElement) {
  const get = (name: string) => root.querySelector<HTMLElement>(`.fp-${name}`)!;
  const words = {
    wave: get('wave b'),
    left: get('wave span'),
    health: get('life b'),
    purse: get('life div'),
    gun: get('gun div'),
    rounds: get('gun b'),
    reserve: get('gun span'),
    party: get('party'),
    news: get('news'),
    call: get('call'),
    offer: get('use'),
  };
  const health = get('life meter') as HTMLMeterElement,
    breath = get('breath') as HTMLMeterElement,
    sight = get('sight'),
    bleed = get('bleed'),
    blow = get('direction');
  function write(el: HTMLElement, text: string) {
    if (el.textContent !== text) el.textContent = text;
  }
  return (r: Readout) => {
    write(words.wave, r.wave);
    write(words.left, r.left);
    write(words.health, String(Math.ceil(r.health)));
    write(words.purse, r.purse);
    write(words.gun, r.gun);
    write(words.rounds, String(r.rounds));
    write(words.reserve, ` / ${r.reserve}`);
    write(words.party, r.party ?? '');
    write(words.news, r.news ?? '');
    write(words.call, r.call ?? '');
    health.max = r.maxHealth;
    health.value = r.health;
    breath.hidden = r.breath === undefined;
    breath.value = r.breath ?? 0;
    bleed.style.opacity = String(Math.min(1, r.hurt));
    blow.style.transform = `rotate(${r.blowFrom}rad)`;
    blow.style.opacity = String(r.blow);
    sight.classList.toggle('hit', !!r.hit);
    sight.classList.toggle('head', r.hit === 'head');
    sight.classList.toggle('aim', r.aim && !r.hit);
    sight.style.setProperty('--spread', `${Math.round(r.spread ?? 0)}px`);
    words.offer.hidden = !r.offer;
    if (r.offer) {
      words.offer.setAttribute('aria-disabled', String(!r.offer.can));
      write(words.offer, r.offer.text);
    }
  };
}
