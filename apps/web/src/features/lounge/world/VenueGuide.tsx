'use client';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '@games/ui';
import { setSounds, useSoundsOn } from '@/shared/sound';
import type { LoungeWorld } from './lounge-world';
import {
  stops,
  nearStop,
  type HouseTable,
  type HouseStop,
  type Stop,
  type Venue,
} from './model/venues';
import type { Drink } from './model/drinks';
import type { DanceStep } from './model/party-dance';
import { houseRoom } from './model/house';
import './venue.css';
const HouseActivities = lazy(() => import('./HouseActivities'));
const houseSections: [string, Stop['id'][]][] = [
  ['Downstairs', ['bar', 'dj', 'dancefloor']],
  ['Game rooms', ['pong', 'flip', 'pool']],
  ['Upstairs', ['loft', 'darts']],
  ['Backyard', ['firepit']],
];
const verbs: Partial<Record<Stop['id'], string>> = {
  bar: 'Mix',
  firepit: 'Toast',
  camp: 'Toast',
  loft: 'Listen',
  dj: 'Listen',
  dancefloor: 'Dance',
};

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
  onServe,
  onDance,
}: {
  zone: Venue;
  world: LoungeWorld;
  instant: boolean;
  activity: NonNullable<Activity>;
  close: () => void;
  onServe: (drink: Drink) => void;
  onDance?: (step: DanceStep | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [visit, setVisit] = useState<Stop | null>(null);
  const [game, setGame] = useState<HouseTable | null>(null);
  const [failed, setFailed] = useState(false);
  const sound = useSoundsOn();
  const sections: typeof houseSections =
    activity !== 'guide'
      ? [['', [activity.id]]]
      : zone === 'frat'
        ? houseSections
        : [['', stops[zone].map((s) => s.id)]];
  const title = visit?.name ?? (activity === 'guide' ? guideTitle(zone) : activity.name);
  useEffect(() => {
    if (visit || game) dialog.current?.scrollTo(0, 0);
  }, [visit, game]);
  function serve(drink: Drink) {
    world.hold(drink);
    onServe(drink);
    close();
  }
  function dance(step: DanceStep | null) {
    if (onDance) onDance(step);
    else world.setDancers(step ? new Map([[world.selfId, step]]) : new Map(), (now) => now / 500);
    close();
  }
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
          serve('chai');
          return;
        default:
          setVisit(stop);
          return;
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
          {visit ? (
            <Suspense fallback={<p>Getting ready…</p>}>
              <HouseActivities
                id={visit.id === 'camp' ? 'firepit' : (visit.id as HouseStop)}
                dance={dance}
                shared={!!onDance}
                step={world.danceStep(world.selfId)}
                serve={serve}
              />
            </Suspense>
          ) : (
            <>
              <p>
                {zone === 'frat'
                  ? houseRoom(world.position.x, world.position.z) +
                    ' · Walk to a room or start an activity. Play against the house or take turns here.'
                  : 'Walk between stages to change the mix. Head south for the campfire and chai.'}
              </p>
              {failed && <p role="alert">Path blocked. Try again from the centre.</p>}
              {sections.map(([section, ids]) => (
                <section key={section}>
                  {section && (
                    <h3 style={{ color: '#ffd18d', margin: '16px 0 8px', fontSize: 16 }}>
                      {section}
                    </h3>
                  )}
                  {stops[zone]
                    .filter((s) => ids.includes(s.id))
                    .map((s) => (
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
                        <Button
                          aria-label={
                            verbs[s.id]
                              ? verbs[s.id] + ' · ' + s.name
                              : zone === 'frat'
                                ? 'Play ' + s.name
                                : s.id === 'chai'
                                  ? 'Get chai'
                                  : 'Listen at ' + s.name
                          }
                          onClick={() => go(s, true)}
                        >
                          {verbs[s.id] ??
                            (zone === 'frat'
                              ? 'Play'
                              : s.id === 'chai'
                                ? 'Get chai'
                                : sound
                                  ? 'Listen'
                                  : 'Sound on')}
                        </Button>
                      </article>
                    ))}
                </section>
              ))}
              {sound && (
                <Button variant="secondary" onClick={() => setSounds(false)}>
                  Mute game sounds
                </Button>
              )}
            </>
          )}
        </>
      )}
    </dialog>
  );
}
