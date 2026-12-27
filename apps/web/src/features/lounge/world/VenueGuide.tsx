'use client';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '@games/ui';
import { setSounds, useSoundsOn } from '@/shared/sound';
import type { LoungeWorld } from './lounge-world';
import { stops, nearStop, type HouseTable, type Stop, type Venue } from './model/venues';
import './venue.css';
const HouseGame = lazy(() => import('./commons-games/HouseGame'));
export type Activity = Stop | 'guide' | null;
export function guideTitle(zone: Venue) {
  return zone === 'frat' ? 'House games' : 'Festival map';
}
export function VenueGuide({
  zone,
  world,
  instant,
  activity,
  close,
  chai,
}: {
  zone: Venue;
  world: LoungeWorld;
  instant: boolean;
  activity: NonNullable<Activity>;
  close: () => void;
  chai: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [game, setGame] = useState<HouseTable | null>(null);
  const [failed, setFailed] = useState(false);
  const sound = useSoundsOn();
  const title = activity === 'guide' ? guideTitle(zone) : activity.name;
  useEffect(() => {
    const node = dialog.current!;
    world.releaseKeys();
    node.showModal();
    return () => node.close();
  }, [world]);
  function go(stop: Stop, act: boolean) {
    if (!nearStop(world.position, stop) && !world.walkTo(stop.approach, instant)) {
      setFailed(true);
      return;
    }
    if (act) {
      switch (stop.id) {
        case 'pong':
        case 'flip':
        case 'pool':
        case 'darts':
          setGame(stop.id);
          return;
        case 'palace':
        case 'canopy':
          if (!sound) setSounds(true);
          break;
        case 'chai':
          world.hold('chai');
          chai();
          break;
        case 'camp':
          break;
      }
    }
    close();
  }
  return (
    <dialog
      className={game ? 'venue-game' : 'venue-guide'}
      ref={dialog}
      aria-modal="true"
      aria-label={game ? 'House game' : title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {game ? (
        <Suspense fallback={<Button onClick={close}>Back to Frat House</Button>}>
          <HouseGame game={game} onExit={close} />
        </Suspense>
      ) : (
        <>
          <header>
            <h2>{title}</h2>
            <Button variant="secondary" onClick={close}>
              Close
            </Button>
          </header>
          <p>
            {zone === 'frat'
              ? 'Play against the house or take turns on this device. Scores stay here.'
              : 'Walk between stages to change the mix. Head south for the campfire and chai.'}
          </p>
          {failed && <p role="alert">Path blocked. Try again from the centre.</p>}
          {(activity === 'guide' ? stops[zone] : [activity]).map((s) => (
            <article key={s.id}>
              <div>
                <strong>
                  {activity === 'guide' ? stops[zone].indexOf(s) + 1 + ' · ' : ''}
                  {s.name}
                </strong>
                <small>{s.detail}</small>
              </div>
              <Button
                variant="secondary"
                aria-label={'Walk to ' + s.name}
                onClick={() => go(s, false)}
              >
                {s.id === 'camp' ? 'Visit camp' : 'Walk'}
              </Button>
              {s.id !== 'camp' && (
                <Button
                  aria-label={
                    zone === 'frat'
                      ? 'Play ' + s.name
                      : s.id === 'chai'
                        ? 'Get chai'
                        : 'Listen at ' + s.name
                  }
                  onClick={() => go(s, true)}
                >
                  {zone === 'frat'
                    ? 'Play'
                    : s.id === 'chai'
                      ? 'Get chai'
                      : sound
                        ? 'Listen'
                        : 'Sound on'}
                </Button>
              )}
            </article>
          ))}
          {zone === 'dunes' && sound && (
            <Button variant="secondary" onClick={() => setSounds(false)}>
              Mute game sounds
            </Button>
          )}
        </>
      )}
    </dialog>
  );
}
