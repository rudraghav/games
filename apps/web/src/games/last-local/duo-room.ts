import type { StartMessage } from './duo-bytes';
import type { DuoSession } from './duo-client';
import { crewTalk, hostRun, joinRun, lostReason, type Crew } from './duo-crew';
import { crewSize } from './duo-sim';
import type { Pace } from './duo-wire';
import icons from '../arcade-kit/icons.json';
import { crew as colours } from './operator-art';
import type { SimState } from './sim-model';
import type { Gun } from './types';
import { gunArt } from './weapon-art';

type Callbacks = {
  start(s: SimState, session: DuoSession): void;
  /** The run stopped before it was over. Come back here and say why. */
  stopped(reason: string): void;
  pause(value: boolean): void;
  unlock(): void;
};
const paces: { id: Pace; name: string }[] = [
  { id: 'classic', name: 'Classic' },
  { id: 'swarm', name: 'Swarm' },
  { id: 'siege', name: 'Siege' },
];

/**
 * Where friends from one party gather before a run and return after it. Names come from other
 * people, so they are only ever set as text.
 */
export function waitingRoom(el: HTMLElement, crew: Crew, first: Gun, callbacks: Callbacks) {
  const { link } = crew;
  const hosting = crew.host === link.self;
  const talk = crewTalk(crew, first);
  let gun = first;
  let pace: Pace = 'swarm';
  let match = 0;
  let ended = '';
  let problem = '';
  let refresh: (() => void) | undefined;
  let session: DuoSession | undefined;

  // The member list can drop someone before the link says they left, so remember who was here.
  const names = new Map<string, string>();
  function meet() {
    for (const member of crew.members()) names.set(member.link, member.name);
  }
  meet();
  const nameOf = (who: string) => names.get(who) ?? 'A friend';
  const ready = () => crew.members().filter((member) => talk.gunOf(member.link));
  const hostName = () => nameOf(crew.host);

  function finish(reason: string) {
    if (ended) return;
    ended = reason;
    refresh?.();
  }
  const off = [
    link.onLeave((who) => {
      if (who === crew.host) finish(hostName() + ' left, so this run is closed.');
    }),
    link.onLost((closed) => finish(lostReason(closed))),
    talk.subscribe(() => {
      meet();
      refresh?.();
    }),
  ];

  function begin(run: { s: SimState; session: DuoSession }) {
    session?.close();
    session = run.session;
    callbacks.start(run.s, run.session);
  }
  function start() {
    // The host is always the first member, so they always have the first seat.
    const seats = ready().slice(0, crewSize);
    if (ended || !hosting || seats.length < 2) return;
    callbacks.unlock();
    problem = '';
    match = (match + 1) % 256;
    crew.playing(true);
    begin(
      hostRun({
        link,
        seats: seats.map((seat) => ({ ...seat, gun: talk.gunOf(seat.link)! })),
        pace,
        seed: Math.floor(Math.random() * 4294967295),
        match,
        onPause: callbacks.pause,
      }),
    );
  }
  talk.onStart((message: StartMessage) => {
    const run = joinRun({
      link,
      host: crew.host,
      start: message,
      nameOf,
      onPause: callbacks.pause,
      onError(reason) {
        session = undefined;
        problem = reason;
        callbacks.stopped(reason);
      },
    });
    if (run) begin(run);
  });

  function show(header: string) {
    session = undefined;
    if (hosting && crew.busy()) crew.playing(false);
    el.innerHTML = `<div class="ll-panel ll-duo ll-crew">
      ${header}
      <div class="ll-duo-kit"><div>${gunArt(gun)}</div><div><small>You bring</small><b>${gun.name}</b></div>
        <button data-action="armory">Change gun</button></div>
      <ol class="ll-seats" aria-label="Team"></ol>
      <div class="ll-crew-size">
        <h3 id="ll-size">Horde size</h3>
        <div class="ll-ways" role="group" aria-labelledby="ll-size">${paces
          .map(({ id, name }) => `<button data-size="${id}">${name}</button>`)
          .join('')}</div>
      </div>
      <p role="status"></p>
      <p role="alert"></p>
      <button class="ll-start" data-crew="start">${icons.Play} Start</button>
      <button class="ll-start" data-action="close" hidden>Back to party</button>
      <small class="ll-crew-help">Stay beside a downed friend for 1.5 seconds to revive them. The run ends when everyone is down.</small>
    </div>`;
    const get = <T extends HTMLElement>(q: string) => el.querySelector<T>(q)!;
    const list = get('.ll-seats');
    const begin = get<HTMLButtonElement>('[data-crew=start]');
    const status = get('[role=status]');
    const alert = get('[role=alert]');
    const size = get('.ll-crew-size');
    size.hidden = !hosting;
    const back = get('.ll-start[data-action=close]');
    const team = [list, size, get('.ll-duo-kit'), get('.ll-crew-help')];
    begin.addEventListener('click', start);
    size.addEventListener('click', (event) => {
      const id = (event.target as Element).closest<HTMLElement>('[data-size]')?.dataset.size;
      pace = paces.find((option) => option.id === id)?.id ?? pace;
      refresh?.();
    });

    refresh = () => {
      const members = crew.members();
      const here = ready();
      const stale = here.some((member) => talk.mismatch(member.link));
      const rows = members.slice(0, crewSize).map((member, i) => {
        const row = document.createElement('li');
        const dot = document.createElement('i');
        dot.style.background = colours[i];
        const name = document.createElement('bdi');
        name.textContent = member.link === link.self ? 'You' : member.name;
        const note = document.createElement('small');
        const brings = talk.gunOf(member.link)?.name ?? 'Connecting…';
        note.textContent = member.link === crew.host ? brings + ' · Host' : brings;
        row.append(dot, name, note);
        return row;
      });
      if (members.length < crewSize) {
        const open = document.createElement('li');
        open.className = 'll-seat-open';
        const left = crewSize - members.length;
        open.textContent = left === 1 ? '1 place open' : left + ' places open';
        rows.push(open);
      }
      list.replaceChildren(...rows);
      for (const option of size.querySelectorAll<HTMLElement>('[data-size]'))
        option.setAttribute('aria-pressed', String(option.dataset.size === pace));
      const away = !hosting && crew.busy();
      const text = ended
        ? ''
        : stale
          ? 'Someone has an older copy of the game. Ask everyone to reload the page.'
          : away
            ? 'The team is playing. You can join the next run.'
            : !hosting
              ? `Waiting for ${hostName()} to start.`
              : here.length < 2
                ? 'Friends at the party can join from the arcade.'
                : `${here.length} players ready.`;
      if (status.textContent !== text) status.textContent = text;
      const trouble = ended || problem;
      if (alert.textContent !== trouble) alert.textContent = trouble;
      begin.hidden = !hosting || !!ended;
      // Nothing here can be used once the team has closed, so only the way out is left.
      if (ended && back.hidden) {
        for (const part of team) part.hidden = true;
        back.hidden = false;
        back.focus({ preventScroll: true });
      }
      begin.disabled = stale || here.length < 2;
    };
    refresh();
  }

  return {
    show,
    bring(next: Gun) {
      gun = next;
      talk.bring(next);
    },
    get gun() {
      return gun;
    },
    dispose() {
      refresh = undefined;
      for (const stop of off) stop();
      session?.close();
      talk.close();
    },
  };
}
