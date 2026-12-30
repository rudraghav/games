'use client';
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Button } from '@games/ui';
import { setSounds, useSoundsOn } from '@/shared/sound';
import type { LoungeWorld } from './lounge-world';
import { places } from './model/destinations';
import {
  stops,
  nearStop,
  placeAt,
  type HouseTable,
  type HouseStop,
  type Stop,
  type Venue,
} from './model/venues';
import type { Drink } from './model/drinks';
import { isTopDown } from './model/top-down';
import type { DanceStep } from './model/party-dance';
import { tableLine, type HouseSession } from './model/house-tables';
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
const PartyGame = lazy(() => import('./commons-games/PartyGame'));
/** Friends at the house tables. Only a party has them; a visit on your own plays the house. */
export interface HouseGuests {
  session: HouseSession;
  people: { id: string; name: string }[];
}
const noTables = () => () => undefined;
const nobody = () => null;
const tableIds: Stop['id'][] = ['pong', 'flip', 'pool', 'darts'];
export const isTable = (id: Stop['id']): id is HouseTable => tableIds.includes(id);
export type Activity = Stop | 'guide' | null;
export function guideTitle(zone: Venue) {
  if (isTopDown(zone)) return 'Places';
  return zone === 'frat' ? 'House games' : 'Festival map';
}
// A walk can still be in progress when the guide reopens. Subscribe only
// while this label is visible, and re-render on room changes, not every step.
export function useWhere<T extends string>(world: LoungeWorld, read: () => T) {
  return useSyncExternalStore((notify) => world.onSpatialChange(notify), read, read);
}
function CurrentRoom({ zone, world }: { zone: Venue; world: LoungeWorld }) {
  return <strong>{useWhere(world, () => placeAt(zone, world.position))}</strong>;
}
/** One place, and what its buttons do. Away from it, the second button says that it also walks. */
function Place({
  zone,
  world,
  stop,
  number,
  sound,
  go,
  line,
  overview,
}: {
  zone: Venue;
  world: LoungeWorld;
  stop: Stop;
  number: number | null;
  sound: boolean;
  go: (stop: Stop, act: boolean) => void;
  /** Who is at this table, in place of what it is. */
  line?: string;
  overview: boolean;
}) {
  const here = useWhere(world, () => (nearStop(world.position, stop) ? 'here' : '')) === 'here';
  const { id, name } = stop;
  const music = id === 'palace' || id === 'canopy';
  const above = isTopDown(zone);
  const verb =
    stop.action ??
    verbs[id] ??
    (zone === 'frat' ? 'Play' : id === 'chai' ? 'Get chai' : 'Listen');
  // Being at some places is the whole of it: you step on the carousel, or into the sea.
  const act = above ? Boolean(stop.action) && (id !== 'telescope' || overview) : true;
  const label = here ? verb : 'Go and ' + verb.toLowerCase();
  const joint = above || id === 'chai' ? null : verbs[id] ? ' · ' : music ? ' at ' : ' ';
  return (
    <article data-here={here || undefined}>
      <div>
        {number && (
          <strong>
            {number} · {name}
          </strong>
        )}
        <small>{line ?? stop.detail}</small>
      </div>
      {here ? (
        <span className="venue-here">You’re here</span>
      ) : (
        <Button variant="secondary" aria-label={'Walk to ' + name} onClick={() => go(stop, false)}>
          Walk
        </Button>
      )}
      {!act || (here && music && sound) ? null : (
        <Button
          aria-label={joint === null ? label : label + joint + name}
          onClick={() => go(stop, true)}
        >
          {label}
        </Button>
      )}
    </article>
  );
}
export function VenueGuide({
  zone,
  world,
  instant,
  activity,
  close,
  onServe,
  onDance,
  onOverview,
  music,
  house,
}: {
  zone: Venue;
  world: LoungeWorld;
  instant: boolean;
  activity: NonNullable<Activity>;
  close: () => void;
  onServe: (drink: Drink) => void;
  onDance?: (step: DanceStep | null) => void;
  /** Look at the whole space from the telescope. The list has no map to look at. */
  onOverview?: () => void;
  /** The party's own decks, in place of a turntable only you can hear. */
  music?: ReactNode;
  house?: HouseGuests;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const guideId = useId();
  // From above, the button where you stand has already said what it does. Go straight to it.
  const direct =
    activity !== 'guide' &&
    isTopDown(zone) &&
    activity.action &&
    nearStop(world.position, activity)
      ? activity
      : null;
  const [visit, setVisit] = useState<Stop | null>(direct && !isTable(direct.id) ? direct : null);
  const tables = useSyncExternalStore(
    house?.session.subscribe ?? noTables,
    house?.session.snapshot ?? nobody,
    nobody,
  );
  const [solo, setSolo] = useState<HouseTable | null>(
    direct && isTable(direct.id) ? direct.id : null,
  );
  const game = house ? (tables?.open ?? null) : solo;
  const browsing = !visit && !game;
  const directory = zone === 'frat' && activity === 'guide' && browsing;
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
  // Close before React removes the dialog: only then does the browser put focus back on the
  // button that opened it.
  useLayoutEffect(() => {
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
          if (house) house.session.look(stop.id);
          else setSolo(stop.id);
          return;
        case 'palace':
        case 'canopy':
          if (!sound) setSounds(true);
          break;
        case 'chai':
          serve('chai');
          return;
        case 'telescope':
          onOverview?.();
          break;
        default:
          setVisit(stop);
          return;
      }
    }
    close();
  }
  // A friend may be waiting for your throw. Standing up from that game asks first.
  function leave() {
    if (!house || house.session.exit()) close();
  }
  return (
    <dialog
      className={game ? 'venue-game' : 'venue-guide'}
      ref={dialog}
      aria-modal="true"
      aria-label={game ? 'House game' : title}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      {game ? (
        <Suspense fallback={<Button onClick={close}>Back to {places[zone].name}</Button>}>
          {house ? (
            <PartyGame game={game} {...house} onExit={leave} />
          ) : (
            <HouseGame game={game} onExit={close} />
          )}
        </Suspense>
      ) : (
        <>
          <div className={directory ? 'venue-directory' : undefined}>
            <header>
              <h2>{title}</h2>
              {visit && activity === 'guide' && (
                <Button variant="secondary" onClick={() => setVisit(null)}>
                  All places
                </Button>
              )}
              <Button variant="secondary" onClick={close}>
                Close
              </Button>
            </header>
            {browsing && (
              <div className="venue-locator">
                <div>
                  <small>You’re in</small>
                  <CurrentRoom zone={zone} world={world} />
                </div>
                {directory && (
                  <select
                    aria-label="Jump to a house section"
                    value=""
                    onChange={(e) => {
                      const target = document.getElementById(e.currentTarget.value);
                      if (!target) return;
                      target.focus({ preventScroll: true });
                      target.scrollIntoView({ block: 'start' });
                    }}
                  >
                    <option value="" disabled>
                      Jump to…
                    </option>
                    {sections.map(([label], i) => (
                      <option key={label} value={guideId + i}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
          {visit ? (
            <Suspense fallback={<p>Getting ready…</p>}>
              <HouseActivities
                id={visit.id === 'camp' ? 'firepit' : (visit.id as HouseStop)}
                dance={dance}
                shared={!!onDance}
                music={music}
                step={world.danceStep(world.selfId)}
                serve={serve}
              />
            </Suspense>
          ) : (
            <>
              <p>
                You stay where you are while you look.
                {activity !== 'guide' || isTopDown(zone)
                  ? ''
                  : zone === 'frat'
                    ? house
                      ? ' Play a friend, the house, or take turns on this device.'
                      : ' Play against the house or take turns on this device.'
                    : music
                      ? ' Both stages play the party’s record.'
                      : ' The music changes as you walk between the two stages.'}
              </p>
              {failed && <p role="alert">Path blocked. Try again from the centre.</p>}
              {sections.map(([section, ids], i) => (
                <section key={section}>
                  {section && (
                    <h3 id={guideId + i} tabIndex={-1}>
                      {section}
                    </h3>
                  )}
                  {stops[zone]
                    .filter((s) => ids.includes(s.id))
                    .map((s) => (
                      <Place
                        key={s.id}
                        zone={zone}
                        world={world}
                        stop={s}
                        number={activity === 'guide' ? stops[zone].indexOf(s) + 1 : null}
                        sound={sound}
                        go={go}
                        overview={Boolean(onOverview)}
                        line={
                          house && isTable(s.id)
                            ? tableLine(
                                tables?.tables.find((t) => t.table === s.id),
                                house.session.self,
                                house.people,
                              )
                            : undefined
                        }
                      />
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
