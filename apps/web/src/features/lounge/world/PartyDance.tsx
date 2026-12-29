'use client';

import { useEffect, useRef } from 'react';
import {
  ArrowUpDown,
  Check,
  Drum,
  Footprints,
  RotateCw,
  Square,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { Avatar, Button, Modal } from '@games/ui';
import { setSounds } from '@/shared/sound';
import type { Destination } from '@/shared/lounge-path';
import { DanceAudio } from './dance-audio';
import { dancePose } from './model/dance-pose';
import { moves, moving, type DanceSession, type DanceStep } from './model/party-dance';
import type { Guest } from './model/party-visit';

type Props = {
  zone: Destination;
  guests: Guest[];
  selfId: string;
  reduced: boolean;
  sound: boolean;
  session: DanceSession;
  state: ReturnType<DanceSession['snapshot']>;
  dismiss: () => void;
  join: (id: string) => void;
  cheer: () => void;
  pending: boolean;
  /** The record everyone is dancing to. Without one, dancers make their own beat. */
  record?: string;
};

const steps = [
  ['sway', Waves],
  ['bounce', ArrowUpDown],
  ['spin', RotateCw],
] as const;

function Dancer({
  guest,
  step,
  you,
  beat,
  reduced,
}: {
  guest: Guest;
  step: DanceStep | null;
  you: boolean;
  beat: DanceSession['beat'];
  reduced: boolean;
}) {
  const portrait = useRef<HTMLDivElement>(null);
  const orbit = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = portrait.current;
    const ring = orbit.current;
    if (!node || !ring || !step || reduced) return;
    let frame = 0;
    function animate(now: number) {
      if (!node || !ring || !step) return;
      const pose = dancePose(step, beat(now), false, false);
      node.style.transform =
        'translate(' +
        pose.side * 52 +
        'px,' +
        -pose.rise * 55 +
        'px) rotate(' +
        pose.lean +
        'rad) scale(' +
        pose.size +
        ')';
      ring.style.transform = 'rotate(' + pose.ornament + 'rad)';
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      node.style.removeProperty('transform');
      ring.style.removeProperty('transform');
    };
  }, [step, beat, reduced]);
  return (
    <div className="dance-guest" data-active={Boolean(step)}>
      <div className="dance-face" ref={portrait}>
        <span aria-hidden ref={orbit} />
        <Avatar name={guest.name} seed={guest.avatar} frame={guest.frame} photo={guest.photo} />
      </div>
      <strong>{you ? 'You' : guest.name}</strong>
      <small>{step ? moves[step] : 'Watching'}</small>
    </div>
  );
}

export default function PartyDance({
  zone,
  guests,
  selfId,
  reduced,
  sound,
  session,
  state,
  dismiss,
  join,
  cheer,
  pending,
  record,
}: Props) {
  const me = guests.find((g) => g.id === selfId);
  const friends = guests.filter((g) => g.id !== selfId && g.dance);
  const listening = state.audio === 'on';
  const starting = state.audio === 'starting';
  function toggleBeat() {
    if (listening || starting) {
      session.mute();
      return;
    }
    if (!sound) setSounds(true);
    void session.hear(new DanceAudio(zone));
  }
  return (
    <Modal
      open
      title="Dance together"
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <div className="dance-panel">
        <div className="dance-stage" data-zone={zone}>
          {me && <Dancer guest={me} step={state.step} reduced={reduced} beat={session.beat} you />}
          {friends.slice(0, 3).map((guest) => (
            <Dancer
              key={guest.id}
              guest={guest}
              step={guest.dance}
              reduced={reduced}
              beat={session.beat}
              you={false}
            />
          ))}
        </div>
        <div className="dance-choices" role="group" aria-label="Choose a step">
          {steps.map(([step, Icon]) => (
            <Button
              key={step}
              variant="secondary"
              aria-pressed={step === state.step}
              onClick={() => session.choose(step)}
            >
              {step === state.step ? <Check size={16} /> : <Icon size={16} />}
              {moves[step]}
            </Button>
          ))}
        </div>
        <div className="dance-status">
          <span role="status">
            {state.step ? moving[state.step] + ' with the beat' : 'Pick a step to dance in place.'}
          </span>
          {state.step && (
            <Button variant="secondary" size="sm" onClick={() => session.choose(null)}>
              <Square size={14} /> Stop dancing
            </Button>
          )}
        </div>
        <div className="dance-sound">
          {record ? (
            <Button variant="secondary" onClick={() => setSounds(!sound)}>
              {sound ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {sound ? 'Mute for me' : 'Turn on sound'}
            </Button>
          ) : (
            <Button variant="secondary" aria-pressed={listening} onClick={toggleBeat}>
              {listening ? <VolumeX size={16} /> : <Drum size={16} />}
              {starting
                ? 'Starting… Cancel'
                : listening
                  ? 'Mute beat'
                  : sound
                    ? 'Hear beat'
                    : 'Turn on sounds & beat'}
            </Button>
          )}
          <small>
            {record
              ? 'Everyone is dancing to ' + record + '.'
              : state.audio === 'failed'
                ? 'Couldn’t start audio. Try again.'
                : !state.step && !friends.length
                  ? 'Pick a step to start the rhythm. Other guests choose whether to listen.'
                  : 'The beat gets louder near dancers. Only you control what you hear.'}
          </small>
        </div>
        {friends.length > 0 && (
          <div className="dance-partners">
            <div className="dance-cheer">
              <h3>Dancing now · {friends.length}</h3>
              <Button size="sm" variant="secondary" disabled={pending} onClick={cheer}>
                {pending ? 'Sending…' : 'Cheer'}
              </Button>
            </div>
            <p>Walk over and match a friend’s step.</p>
            <ul>
              {friends.map((friend) => (
                <li key={friend.id}>
                  <button
                    type="button"
                    aria-label={'Dance with ' + friend.name}
                    onClick={() => join(friend.id)}
                  >
                    <Avatar
                      name={friend.name}
                      seed={friend.avatar}
                      frame={friend.frame}
                      photo={friend.photo}
                      size="sm"
                    />
                    <span>
                      <strong>{friend.name}</strong>
                      <small>{friend.dance && moving[friend.dance]}</small>
                    </span>
                    <Footprints size={16} />
                    Join
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
