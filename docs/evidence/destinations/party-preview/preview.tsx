// Compiled in memory relative to the actual PartyFloor. Only the pulse, party
// controls and sample prompt below are local stand-ins for the hosted service.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DefaultLoadingManager } from 'three';
import { Button, Modal } from '@games/ui';
import {
  Check,
  DoorOpen,
  Lock,
  Unlock,
  UserPlus,
  UserMinus,
  Shuffle,
  ArrowLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { destinations, type Destination } from '@/shared/lounge-path';
import { places } from './model/destinations';
import { paintHorizon } from './scenery';
import PartyFloor from './PartyFloor';
import { Visitors, admit, friends, indexFor, you } from 'local:visitors';

DefaultLoadingManager.setURLModifier((path) => assets[path] || path);

function View({ zone }: { zone: Destination }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) paintHorizon(canvas.current, zone);
  }, [zone]);
  return <canvas aria-hidden ref={canvas} width={360} height={144} />;
}

const prompts = [
  ['Have a rooftop dinner during a monsoon', 'Have a midnight picnic under shooting stars'],
  ['Hear every song for the first time again', 'Remember every dream you’ve ever had'],
  ['Spend one day exploring the ocean floor', 'Spend one night looking down at Earth'],
  ['Host a party in a train carriage', 'Host a party in an old lighthouse'],
];

function Intermission({ zone }: { zone: Destination }) {
  const [index, setIndex] = useState(0);
  const [choice, choose] = useState<number | null>(null);
  return (
    <main className="demo-table">
      <article>
        <View zone={zone} />
        <div className="demo-content">
          <p className="eyebrow">Sample icebreaker · {places[zone].name}</p>
          <h1>Would you rather…</h1>
          {prompts[index].map((option, i) => (
            <button key={option} aria-pressed={choice === i} onClick={() => choose(i)}>
              <span>{i === choice ? <Check size={16} /> : i === 0 ? 'A' : 'B'}</span>
              {option}
            </button>
          ))}
          <small>Your choice stays on this device. Multiplayer games run in the app.</small>
          <div className="demo-row">
            <a className="button button--primary button--md" href="#party">
              <ArrowLeft size={16} />
              Back to party
            </a>
            <Button
              variant="secondary"
              onClick={() => {
                choose(null);
                setIndex((index + 1) % prompts.length);
              }}
            >
              <Shuffle size={16} /> New prompt
            </Button>
          </div>
        </div>
      </article>
    </main>
  );
}

function Preview() {
  const [zone, setZone] = useState<Destination>('garden');
  const [locked, lock] = useState(false);
  const [extra, setExtra] = useState(false);
  const [asGuest, role] = useState(false);
  const [show, open] = useState(false);
  const [note, announce] = useState('');
  const [game, play] = useState(location.hash === '#game');
  const cast = useMemo(() => new Visitors(zone), [zone, asGuest, game]);
  useEffect(() => {
    const navigate = () => {
      open(false);
      play(location.hash === '#game');
    };
    addEventListener('hashchange', navigate);
    return () => removeEventListener('hashchange', navigate);
  }, []);
  const controls = () => {
    announce('');
    open(true);
  };
  const switchRole = () => {
    role(!asGuest);
    open(false);
  };
  return (
    <>
      <div className="demo-bar">
        <strong>Offline · Simulated guests</strong>
        <span>Tap to walk or use the arrow keys. Turn on sound to hear the room.</span>
        {!game && (
          <button aria-haspopup="dialog" onClick={controls}>
            <SlidersHorizontal size={15} aria-hidden />
            {asGuest ? 'Guest' : 'Host'}
            <span> settings</span>
          </button>
        )}
      </div>
      {game ? (
        <Intermission zone={zone} />
      ) : (
        <PartyFloor
          key={zone + asGuest}
          zone={zone}
          self={you}
          index={indexFor(zone)}
          ownerId={asGuest ? friends[0].id : you.id}
          locked={locked}
          gameName="Would you rather"
          gameHref="#game"
          onControls={controls}
          onRevision={() => {}}
          onFailure={controls}
          pulse={async (body, signal) => {
            signal.throwIfAborted();
            return cast.read(
              body,
              performance.now(),
              asGuest,
              extra,
              matchMedia('(prefers-reduced-motion: reduce)').matches,
            );
          }}
        />
      )}
      {show && (
        <Modal
          open
          onOpenChange={open}
          title={asGuest ? 'Visiting Mira’s party' : 'Your house party'}
          description="Offline preview with simulated guests. No invitations are sent."
        >
          <div className="demo-options">
            {asGuest ? (
              <p>
                Mira is hosting in the {places[zone].name}. Use <strong>Find host</strong> to walk
                over. Only the host can change spaces or lock the door.
              </p>
            ) : (
              <>
                <h3>Take everyone somewhere</h3>
                <div className="demo-places">
                  {destinations.map((id) => (
                    <button
                      key={id}
                      aria-pressed={zone === id}
                      onClick={() => {
                        setZone(id);
                        open(false);
                      }}
                    >
                      <View zone={id} />
                      <span>
                        <strong>{places[id].name}</strong>
                        <small>{places[id].act}</small>
                      </span>
                      {zone === id && <Check size={16} aria-label="Current space" />}
                    </button>
                  ))}
                </div>
                <h3>Try the door</h3>
                <div className="demo-row">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      lock(!locked);
                      announce(
                        locked
                          ? 'New guests can join again.'
                          : 'The door is locked. Everyone inside can stay.',
                      );
                    }}
                  >
                    {locked ? <Unlock size={16} /> : <Lock size={16} />}{' '}
                    {locked ? 'Unlock' : 'Lock'} door
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const result = admit(extra, locked);
                      setExtra(result.here);
                      announce(result.note);
                    }}
                  >
                    {extra ? <UserMinus size={16} /> : <UserPlus size={16} />}{' '}
                    {extra ? 'Tara leaves' : 'Tara arrives'}
                  </Button>
                </div>
                <small role="status">{note || 'Lock the door, then try bringing Tara in.'}</small>
              </>
            )}
            <div className="demo-row">
              <Button onClick={() => open(false)}>
                <DoorOpen size={16} />
                Back to party
              </Button>
              <Button variant="ghost" onClick={switchRole}>
                Try {asGuest ? 'host' : 'guest'} view
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById('app')!).render(<Preview />);
