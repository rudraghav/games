import { connectDuo, type DuoSession } from './duo-client';
import { createDuo, partnerBot, stepDuo } from './duo-sim';
import { heldInput } from './simulation';
import { validInvite, type Pace } from './duo-wire';
import { guns } from './weapons';
import { gunArt } from './weapon-art';
import type { SimState } from './sim-model';
import type { Gun, Input } from './types';
import icons from '../arcade-kit/icons.json';

export function inviteCode(value: string) {
  const key = value.trim().split('#duo=').pop()!.toUpperCase().replace(/[\s-]/g, '');
  return validInvite.test(key) ? key : '';
}

export function networkEnabled() {
  return (
    !!document.querySelector('meta[name="last-local-duo"][content="enabled"]') &&
    /^https?:$/.test(location.protocol)
  );
}

// Unranked practice is available with no server, including the portable file.
// A human invite never falls back to a bot on a failed connection.
export function practicePair(weapon: Gun, pace: Pace, seed: number) {
  const second = guns.find((g) => g.family === 'Rifle' && g.id !== weapon.id)!;
  const squad = createDuo([weapon, second], seed, pace);
  let frames = 0,
    partner: Input;
  let stopped = false;
  const session: DuoSession = {
    sample(s, input, dt) {
      if (stopped || s.over) return;
      if (frames++ % 6 === 0) partner = partnerBot(squad);
      stepDuo(squad, [input, partner], dt);
      partner = heldInput(partner);
      s.cues = s.cues.filter(
        (c) => c.owner !== 1 || !['pickup', 'hurt', 'message'].includes(c.type),
      );
    },
    close() {
      stopped = true;
    },
    pause(value) {
      stopped = value;
    },
  };
  return { s: squad.s, session };
}

type Callbacks = {
  start(s: SimState, session: DuoSession): void;
  error(message: string): void;
  pause(value: boolean): void;
  unlock(): void;
};
export function lobby(el: HTMLElement, callbacks: Callbacks) {
  let session: DuoSession | undefined;
  let cancel: AbortController | undefined;
  let epoch = 0;
  const dispose = () => {
    epoch++;
    cancel?.abort();
    cancel = undefined;
    session?.close();
    session = undefined;
  };
  function show(header: string, gun: Gun, pace: Pace, invitation: string, problem = '') {
    dispose();
    const generation = epoch;
    const online = networkEnabled();
    cancel = new AbortController();
    const opts = { signal: cancel.signal };
    const partnerButton = '<button data-pair="bot">' + icons.Gamepad2 + ' Play with bot</button>';
    const paceTitle = pace[0].toUpperCase() + pace.slice(1);
    el.innerHTML = `<div class="ll-panel ll-duo">
      ${header}
      <div class="ll-duo-kit">${gunArt(gun)}<div><small>Open Field · ${paceTitle}</small><b>${gun.name}</b></div></div>
      <p>Cover each other. Stay beside a downed teammate for <b>1.5s</b> to revive them. Both down ends the run.</p>
      <div class="ll-duo-pick">
      ${
        online
          ? `<div class="ll-duo-options"><button data-pair="host" class="ll-start">${icons.Radar} Host a run</button>${partnerButton}</div>
      <form><label for="ll-code">Join a friend</label><div><input id="ll-code" type="text" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" maxlength="400" placeholder="Invite code or link" /><button type="submit">Join ${icons.MoveRight}</button></div>
      <small>The host sets the horde size.</small></form>`
          : `<button data-pair="bot" class="ll-start">${icons.Gamepad2} Play with bot</button>
       <small>This edition supports offline practice. Friend invites require the co-op server.</small>`
      }
      </div>
      <div class="ll-duo-wait" hidden>
        <p role="status">Connecting…</p>
        <div hidden><small>Private invite · 10 minutes</small><output></output>
          <button data-copy>${icons.MoveRight} Copy invite link</button></div>
        <button data-action="close">Cancel</button>
      </div>
      <p role="alert"></p>
    </div>`;
    const get = (q: string) => el.querySelector<HTMLElement>(q)!;
    const error = get('[role=alert]'),
      wait = get('.ll-duo-wait'),
      pick = get('.ll-duo-pick');
    error.textContent = problem;
    const input = el.querySelector<HTMLInputElement>('#ll-code');
    if (input) input.value = invitation;
    const copy = get('[data-copy]');
    let currentKey = '';
    function resetInvite() {
      currentKey = '';
      get('[role=status]').textContent = 'Connecting…';
      get('.ll-duo-wait div').hidden = true;
      get('output').textContent = '';
      copy.innerHTML = icons.MoveRight + ' Copy invite link';
    }
    copy.addEventListener(
      'click',
      async () => {
        const code = currentKey;
        if (!code) return;
        const url = new URL(location.pathname, location.origin);
        url.hash = 'duo=' + code;
        try {
          await navigator.clipboard.writeText(url.href);
          if (code === currentKey) copy.textContent = 'Link copied';
        } catch {
          if (code === currentKey) copy.textContent = 'Select and copy the code above';
        }
      },
      opts,
    );
    const begin = (mode: 'host' | 'join' | 'bot') => {
      if (generation !== epoch || session || pick.hidden) return;
      const code = inviteCode(input?.value ?? '');
      if (mode === 'join' && !code) {
        error.textContent = 'Enter the 12-character code or paste the invite link.';
        input?.focus();
        return;
      }
      resetInvite();
      callbacks.unlock();
      pick.hidden = true;
      wait.hidden = false;
      error.textContent = '';
      const start = (s: SimState) => {
        if (epoch !== generation || !session) return;
        const started = session;
        session = undefined;
        // Hand ownership to the game. The lobby listener is no longer needed.
        cancel?.abort();
        cancel = undefined;
        callbacks.start(s, started);
      };
      if (mode === 'bot' && !online) {
        const practice = practicePair(gun, pace, Math.floor(Math.random() * 4294967295));
        session = practice.session;
        start(practice.s);
        return;
      }
      const fail = (reason: string) => {
        if (generation !== epoch) return;
        if (!session || !el.contains(wait)) callbacks.error(reason);
        else {
          session.close();
          session = undefined;
          resetInvite();
          wait.hidden = true;
          pick.hidden = false;
          error.textContent = reason;
        }
      };
      try {
        session = connectDuo({
          mode,
          gun,
          pace,
          code: mode === 'join' ? code : undefined,
          onInvite(key) {
            if (generation !== epoch || !validInvite.test(key)) return;
            get('[role=status]').textContent = 'Waiting for your teammate…';
            get('.ll-duo-wait div').hidden = false;
            get('output').textContent = key.match(/.{4}/g)!.join(' ');
            currentKey = key;
            copy.focus();
          },
          onStart: start,
          onError: fail,
          onPause: (value) => {
            if (epoch === generation) callbacks.pause(value);
          },
        });
      } catch {
        fail('Could not open the connection. Try again.');
      }
    };
    get('[data-pair=bot]').addEventListener('click', () => begin('bot'), opts);
    if (online) {
      get('[data-pair=host]').addEventListener('click', () => begin('host'), opts);
      get('form').addEventListener(
        'submit',
        (event) => {
          event.preventDefault();
          begin('join');
        },
        opts,
      );
    }
  }
  return { show, dispose };
}
