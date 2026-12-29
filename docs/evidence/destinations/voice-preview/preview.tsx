import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DefaultLoadingManager } from 'three';
import { Button, Modal } from '@games/ui';
import { Check, Headphones, RotateCcw } from 'lucide-react';
import { destinations, type Destination } from '@/shared/lounge-path';
import { places } from './model/destinations';
import { paintHorizon } from './scenery';
import PartyFloor from './PartyFloor';
import { friends, indexFor, you } from 'local:visitors';
import { Rehearsal } from 'local:cast';
import { voice } from 'local:relay';

DefaultLoadingManager.setURLModifier((path) => assets[path] || path);

function View({ zone }: { zone: Destination }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) paintHorizon(canvas.current, zone);
  }, [zone]);
  return <canvas aria-hidden ref={canvas} width={360} height={144} />;
}

function SoundCheck({ zone }: { zone: Destination }) {
  const [answer, choose] = useState('');
  return (
    <main className="demo-table">
      <article>
        <View zone={zone} />
        <div className="demo-content">
          <p className="eyebrow">Sound check · {places[zone].name}</p>
          <h1>Whose tune went down in pitch?</h1>
          {friends.slice(0, 2).map(({ name }, i) => (
            <button key={name} aria-pressed={answer === name} onClick={() => choose(name)}>
              <span>{i === 0 ? 'A' : 'B'}</span> {name}
            </button>
          ))}
          <p role="status">
            {!answer
              ? 'Voice stopped when you left the party. Go back and join again to listen.'
              : answer === 'Dev'
                ? 'Yes! Dev plays three low, descending notes.'
                : 'Mira’s chimes go up. Try again.'}
          </p>
          <a href="#party" className="button button--primary button--md">
            Back to party
          </a>
        </div>
      </article>
    </main>
  );
}

function Preview() {
  const [game, play] = useState(location.hash === '#game');
  const [zone, setZone] = useState<Destination>('garden');
  const [visit, restart] = useState(0);
  const [help, open] = useState(false);
  const cast = useMemo(() => new Rehearsal(zone), [zone, visit, game]);
  function enter(place: Destination) {
    open(false);
    setZone(place);
    restart((n) => n + 1);
  }
  useEffect(() => {
    const navigate = () => {
      open(false);
      play(location.hash === '#game');
    };
    addEventListener('hashchange', navigate);
    return () => removeEventListener('hashchange', navigate);
  }, []);
  return (
    <>
      <div className="demo-bar">
        <strong>Offline rehearsal · Simulated mic</strong>
        {!game && (
          <>
            <span>Join voice with the headphones button. Walk to Mira, then Dev.</span>
            <button aria-haspopup="dialog" onClick={() => open(true)}>
              <Headphones size={16} aria-hidden /> Guide
            </button>
          </>
        )}
      </div>
      {game ? (
        <SoundCheck zone={zone} />
      ) : (
        <PartyFloor
          key={visit}
          zone={zone}
          self={you}
          index={indexFor(zone)}
          ownerId={you.id}
          locked
          gameName="Sound check"
          gameHref="#game"
          onControls={() => open(true)}
          onRevision={() => {}}
          onFailure={() => open(true)}
          voice={voice}
          pulse={async (body, signal) => {
            signal.throwIfAborted();
            return cast.read(
              body,
              performance.now(),
              matchMedia('(prefers-reduced-motion: reduce)').matches,
            );
          }}
        />
      )}
      {help && (
        <Modal
          open
          onOpenChange={open}
          title="A voice rehearsal"
          description="Everyone here is simulated. No microphone access, recording or internet connection."
        >
          <div className="demo-options">
            <p>
              Walk over to Mira. Open <strong>Party voice</strong> with the headphones button and join
              to hear her. Close the panel and tap Dev to hear his tune replace hers.
            </p>
            <p>
              Choose <strong>Gather everyone</strong> for a duet. Mute a guest, or test the
              simulated mic and hold to add a note of your own.
            </p>
            <h3>Restart in a space</h3>
            <div className="demo-places">
              {destinations.map((place) => (
                <button key={place} aria-pressed={place === zone} onClick={() => enter(place)}>
                  <View zone={place} />
                  <span>
                    <strong>{places[place].name}</strong>
                    <small>{places[place].act}</small>
                  </span>
                  {zone === place && <Check size={16} aria-label="Current space" />}
                </button>
              ))}
            </div>
            <small>Switching spaces ends voice. You can join again when you arrive.</small>
            <div className="demo-row">
              <Button onClick={() => open(false)}>Back to party</Button>
              <Button variant="secondary" onClick={() => enter(zone)}>
                <RotateCcw size={16} aria-hidden /> Reset
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById('app')!).render(<Preview />);
