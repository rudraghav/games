import { truckBed } from './TruckSpecs';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@games/ui';
import {
  ArrowLeft,
  Camera,
  CarFront,
  ChevronDown,
  CircleUserRound,
  DoorOpen,
  Download,
  House,
  Images,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  Mouse,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
  X,
} from 'lucide-react';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource-variable/inter';
import './style.css';
import { playerFromParent, type Design, type Player } from './api';
import { deviceLibrary } from './device';
import { Comparison, PhotoTools, neutralPhoto } from './Inspection';
import { roomPreset } from './room';
import { entryId, specOf } from './specs';
import { Picker } from './Picker';
import { Collection } from './Collection';
import { RoomControls } from './RoomControls';
import type { TyreProbe } from './TyreClearance';
import type { WingProbe } from './WingSearch';
import type { AeroKey } from './AeroFields';
import type { Pane } from './WindowFields';
import { CarControls } from './CarControls';
import {
  carById,
  availableTab,
  doorLabel,
  factory,
  paintable,
  readCar,
  readRoom,
  freshRoom,
  type Layout,
  type Car,
  type RoomTab,
  type Panel,
  type Tab,
  type Shot,
  type ShownCar,
} from './model';
import { reference, useEditor } from './edit';

const Stage = lazy(() => import('./Stage').then((m) => ({ default: m.Stage })));
const fail = (err: unknown) =>
  err instanceof Error ? err.message : 'Unable to connect to the garage.';
const loading = (
  <span className="loading">
    <LoaderCircle className="spin" />
    Opening garage…
  </span>
);
function Logo() {
  return (
    <div className="logo" aria-label="Bay 06">
      <img width={35} src="./logo.svg" alt="" />
      BAY<span>06</span>
    </div>
  );
}
function Modal({
  children,
  title,
  close,
  small = false,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  small?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={small ? 'compact' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <div className="dialog-inner">
        <div className="split dialog-head">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Credit() {
  const [list, put] = useState<
    { id: string; title: string; source: string; artist: string; license?: string }[]
  >([]);
  useEffect(() => {
    void Promise.all(
      ['models', 'fleet', 'scans', 'studies'].map((name) =>
        fetch('./cars/' + name + '.json').then((r) => r.json()),
      ),
    )
      .then((lists) => put(lists.flatMap((v) => v.cars)))
      .catch(() => {});
  }, []);
  return (
    <details>
      <summary>Model credits & licences</summary>
      <p>
        Adapted, segmented and compressed for this garage. Years and trims are representative.
        Derived trims use a shared body and estimated wheels, dimensions and finishes.
      </p>
      <p>
        Specs adapted from{' '}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://github.com/gor3a/vehicle-makes-models"
        >
          vehicle-makes-models
        </a>{' '}
        and{' '}
        <a target="_blank" rel="noopener noreferrer" href="https://www.autoevolution.com/">
          autoevolution.com
        </a>{' '}
        under{' '}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://opendatacommons.org/licenses/odbl/1-0/"
        >
          ODbL 1.0
        </a>
        .{' '}
        <a target="_blank" rel="noopener noreferrer" href="./specs/notice.json">
          Source and changes
        </a>
        {' · '}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="./specs/derivatives.json"
          download="derivatives.json"
        >
          Download the data
        </a>
      </p>
      <p>
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6"
        >
          Ferrari 458
        </a>{' '}
        by vicent091036 via Three.js
      </p>
      {list
        .filter((c) => c.id !== '458')
        .map((c) => (
          <p key={c.id}>
            <a target="_blank" rel="noopener noreferrer" href={c.source}>
              {c.title}
            </a>{' '}
            by {c.artist.split(' (')[0]} · {c.license?.split(' (')[0] || 'CC BY 4.0'}
          </p>
        ))}
      <p>
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://creativecommons.org/licenses/by/4.0/"
        >
          CC BY 4.0
        </a>{' '}
        ·{' '}
        <a target="_blank" rel="noopener noreferrer" href="./cars/models.json">
          Original sources
        </a>{' '}
        ·{' '}
        <a target="_blank" rel="noopener noreferrer" href="./cars/fleet.json">
          Fleet sources and changes
        </a>{' '}
        ·{' '}
        <a target="_blank" rel="noopener noreferrer" href="./cars/scans.json">
          Scan credits
        </a>{' '}
        ·{' '}
        <a target="_blank" rel="noopener noreferrer" href="./cars/studies.json">
          Artist studies
        </a>
      </p>
      <p>
        <a target="_blank" rel="noopener noreferrer" href="./scene/SOURCES.txt">
          Poly Haven lighting and textures
        </a>{' '}
        ·{' '}
        <a target="_blank" rel="noopener noreferrer" href="./draco/LICENSE.txt">
          Draco
        </a>{' '}
        ·{' '}
        <a target="_blank" rel="noopener noreferrer" href="./NOTICES.txt">
          Software & fonts
        </a>
      </p>
    </details>
  );
}
function SaveForm({
  name,
  current,
  submit,
  garage,
}: {
  name: string;
  current: boolean;
  submit: (name: string, asCopy: boolean) => Promise<void>;
  garage: boolean;
}) {
  const [label, set] = useState(name),
    [err, error] = useState(''),
    [busy, wait] = useState(false);
  async function go(asCopy: boolean) {
    wait(true);
    error('');
    try {
      await submit(label.trim(), asCopy);
    } catch (e) {
      error(fail(e));
    } finally {
      wait(false);
    }
  }
  return (
    <form
      className="save-form"
      onSubmit={(e) => {
        e.preventDefault();
        void go(false);
      }}
    >
      <label>
        {garage ? 'Garage name' : 'Build name'}
        <input required value={label} maxLength={64} onChange={(e) => set(e.target.value)} />
      </label>
      <p>
        <LockKeyhole size={15} />
        Saved only in this browser on this device.
      </p>
      {garage && (
        <p>
          Only cars assigned from saved builds are linked to the garage. Save the current car
          separately.
        </p>
      )}
      {err && <p role="alert">{err}</p>}
      <Button type="submit" className="primary" pending={busy} disabled={!label.trim()}>
        {current ? 'Save new version' : garage ? 'Save garage' : 'Save build'}
      </Button>
      {current && (
        <button
          type="button"
          className="secondary"
          disabled={busy || !label.trim()}
          onClick={() => void go(true)}
        >
          Save as copy
        </button>
      )}
    </form>
  );
}
const angles = ['Free', 'Front', 'Side', 'Rear', 'Top'] as const;
function Views({ view, aim, room }: { view: Shot; aim: (v: Shot) => void; room: boolean }) {
  const a: readonly Shot[] = room ? ['Room', 'Free', 'Side', 'Top'] : angles;
  return (
    <div className="views">
      {a.map((v) => (
        <button
          key={v}
          aria-pressed={view === v || (view === 'Right' && v === 'Side')}
          onClick={() => aim(v)}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
type Page = 'Cars' | 'My builds' | 'Save' | 'Account' | 'Reset';
function Garage({ player }: { player: Player }) {
  const { state, edit, history, markSaved } = useEditor(player.id);
  const api = useMemo(() => deviceLibrary(player.id), [player.id]);
  const { doc } = state,
    { car, layout } = doc,
    info = carById(car.model),
    spec = specOf(car),
    year = spec?.year ?? info.year;
  const [split, compare] = useState<number | null>(null);
  const [selectedLayer, setLayer] = useState(0);
  const [glazing, setGlazing] = useState<{
    id: string;
    areas: readonly Pane[];
    frameAreas: readonly Pane[];
  }>();
  const layerAt = Math.max(0, Math.min(car.layers.length - 1, selectedLayer));
  const [cameraOptions, setCameraOptions] = useState(neutralPhoto);
  const [roomTab, setRoomTab] = useState<RoomTab>('Room');
  const [garage, mode] = useState(false),
    [photo, shoot] = useState(false);
  const [page, modal] = useState<Page | null>(null),
    [toast, ping] = useState('');
  const [designs, library] = useState<Design[]>([]);
  const [libraryError, setLibraryError] = useState('');
  // A dial sweep belongs to this view, never to the editable design.
  const [testSpeed, setTestSpeed] = useState<number | null>(null);
  const [rearView, setRearView] = useState(false);
  const [shot, setShot] = useState<Shot>('Free'),
    [reset, cut] = useState(0);
  const [part, setPart] = useState<AeroKey>('frontBumper');
  const [tab, setTab] = useState<Tab>('Paint'),
    [panel, setPanel] = useState<Panel>('Body');
  const [selected, select] = useState(''),
    [snap, setSnap] = useState(false);
  const tyreProbe = useRef<TyreProbe | null>(null);
  const wingProbe = useRef<WingProbe | null>(null);
  const take = useRef(() => {}),
    scroll = useRef<HTMLDivElement>(null),
    timer = useRef(0);
  const stamping =
    tab === 'Decals' &&
    !garage &&
    !photo &&
    split === null &&
    !!car.layers[layerAt] &&
    !car.layers[layerAt].hidden;
  const current = garage ? doc.roomRef : doc.carRef;
  const title = garage
    ? { night: 'After dark', workshop: 'Workshop', studio: 'Studio' }[layout.room.preset]
    : (spec?.model ?? info.name);
  function notify(message: string) {
    ping(message);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => ping(''), 3200);
  }
  function refresh() {
    void api
      .designs()
      .then((items) => {
        setLibraryError('');
        library(items);
      })
      .catch((e) => setLibraryError(fail(e)));
  }
  useEffect(() => {
    refresh();
    return () => window.clearTimeout(timer.current);
  }, []);
  function aim(s: Shot) {
    setTestSpeed(null);
    if (s === 'Wheels' || s === 'Rear wheels') setRearView(s === 'Rear wheels');
    setShot(s);
    cut((n) => n + 1);
  }
  function transition(room: boolean) {
    compare(null);
    setLayer(0);
    setRoomTab('Room');
    mode(room);
    select('');
    aim(room ? 'Room' : 'Free');
    setPanel('Body');
    setPart('frontBumper');
    setTab('Paint');
    scroll.current?.scrollTo(0, 0);
  }
  const change = (patch: Partial<Car>) =>
    edit(
      { car: { ...car, ...patch } },
      Object.keys(patch).length === 1 &&
        !['doors', 'hood', 'boot', 'lamps', 'layers'].includes(Object.keys(patch)[0])
        ? patch.rearWheels && car.rearWheels
          ? 'rearWheels.' +
            (Object.keys(patch.rearWheels) as (keyof typeof patch.rearWheels)[]).find(
              (key) => patch.rearWheels?.[key] !== car.rearWheels?.[key],
            )
          : patch.lighting
            ? 'lighting.' +
              (Object.keys(patch.lighting) as (keyof Car['lighting'])[]).find(
                (key) => patch.lighting?.[key] !== car.lighting[key],
              )
            : patch.cargo
              ? 'cargo.' +
                (Object.keys(patch.cargo) as (keyof Car['cargo'])[]).find(
                  (key) => patch.cargo?.[key] !== car.cargo[key],
                )
              : Object.keys(patch)[0]
        : '',
    );
  function inspectPart(key: AeroKey) {
    setPart(key);
    aim('Part detail');
  }
  function pick(t: Tab, p?: Panel, target?: AeroKey, rear = false) {
    if (photo || garage || !availableTab(info, t)) return;
    setTestSpeed(null);
    setTab(t);
    setPanel(p && paintable(car.model).includes(p) ? p : 'Body');
    scroll.current?.scrollTo(0, 0);
    if (!truckBed(car.model) && ['Cabin', 'Engine', 'Boot'].includes(t)) {
      change({
        doors: !!doorLabel(info) && t === 'Cabin',
        hood: info.open && t === 'Engine',
        boot: t === 'Boot',
      });
    } else if (car.doors || car.hood || (car.boot && !truckBed(car.model)))
      change({ doors: false, hood: false, boot: false });
    if (t === 'Wheels' && rear) aim('Rear wheels');
    else if (target) inspectPart(target);
    else if (!p)
      aim(
        t === 'Wheels' || t === 'Cabin' || t === 'Engine' || t === 'Boot'
          ? t
          : t === 'Decals' || t === 'Stance'
            ? 'Side'
            : 'Free',
      );
  }
  function travel(dir: 'past' | 'future') {
    const previous = state[dir].at(-1);
    if (!previous) return;
    if (entryId(previous.car) !== entryId(car)) transition(false);
    history(dir);
    select('');
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (page || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
        return;
      if (e.key === 'Escape') shoot(false);
      if (!photo && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        travel(e.shiftKey ? 'future' : 'past');
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const lighting = useMemo(() => {
    const room =
      !garage && photo && cameraOptions.backdrop !== 'My garage'
        ? roomPreset(cameraOptions.backdrop === 'Studio' ? 'studio' : 'night')
        : layout.room;
    return photo && cameraOptions.lightRig !== 'As set'
      ? { ...room, lightRig: cameraOptions.lightRig }
      : room;
  }, [layout.room, photo, garage, cameraOptions.backdrop, cameraOptions.lightRig]);
  const carsShown = useMemo(() => {
    const result: ShownCar[] = [];
    layout.carIds.forEach((id, i) => {
      if (i === 0 && (!garage || !id)) {
        result.push({ car, spot: layout.display[0] });
        return;
      }
      const saved = designs.find((d) => d.id === id && d.kind === 'car');
      if (saved) result.push({ car: readCar(saved.body), spot: layout.display[i] });
    });
    return result;
  }, [layout, designs, car, garage]);
  const setLayout = (patch: Partial<Layout>) => edit({ layout: { ...layout, ...patch } });
  function move(id: string, x: number, z: number) {
    const grid = (v: number) => (snap ? Math.round(v * 4) / 4 : +v.toFixed(2));
    setLayout({
      room: {
        ...layout.room,
        props: layout.room.props.map((p) => (p.id === id ? { ...p, x: grid(x), z: grid(z) } : p)),
      },
    });
  }
  function open(d: Design, asCopy = false) {
    const ref = asCopy ? undefined : reference(d);
    if (d.kind === 'car') edit({ car: readCar(d.body), carRef: ref });
    else edit({ layout: readRoom(d.body), roomRef: ref });
    transition(d.kind === 'room');
    modal(null);
    refresh();
  }
  async function save(name: string, asCopy: boolean) {
    const id = asCopy ? undefined : current?.id,
      revision = asCopy ? undefined : current?.revision;
    const item = await api.save({
      kind: garage ? 'room' : 'car',
      name,
      body: garage ? layout : car,
      id,
      revision,
    });
    markSaved(item);
    setLibraryError('');
    library((ds) => [item, ...ds.filter((d) => d.id !== item.id)]);
    modal(null);
    notify('Saved ' + item.name + ' · Version ' + item.revision);
  }
  const close = () => {
    ping('');
    modal(null);
  };
  return (
    <main className={'garage' + (photo ? ' photo' : '')}>
      <header>
        <Logo />
        {!photo ? (
          <>
            <nav>
              <button onClick={() => modal('Cars')}>
                <CarFront />
                Cars
                <ChevronDown className="chev" />
              </button>
              <button aria-pressed={garage} onClick={() => transition(!garage)}>
                <House />
                {garage ? 'Edit car' : 'Garage'}
              </button>
              <button
                onClick={() => {
                  modal('My builds');
                  refresh();
                }}
              >
                <Images />
                My builds
              </button>
              <a target="_top" href="/">
                <ArrowLeft />
                Back to Games
              </a>
            </nav>
            <div className="tools">
              <button
                className="icon"
                title="Photo mode"
                aria-label="Photo mode"
                onClick={() => shoot(true)}
              >
                <Camera />
              </button>
              <Button className="primary" onClick={() => modal('Save')}>
                <Save />
                Save
              </Button>
              <button
                title={player.name}
                aria-label="Account"
                className="profile icon"
                onClick={() => modal('Account')}
              >
                <CircleUserRound />
              </button>
            </div>
          </>
        ) : (
          <div className="tools">
            <Button className="primary" onClick={() => take.current()}>
              <Download />
              Export PNG
            </Button>
            <button onClick={() => shoot(false)}>
              <X />
              Close
            </button>
          </div>
        )}
      </header>
      <div className="studio">
        <div className="scene">
          <Suspense fallback={loading}>
            <Stage
              cars={carsShown}
              testSpeed={shot === 'Driver' && !photo && !garage ? testSpeed : null}
              tyreProbe={tyreProbe}
              wingProbe={wingProbe}
              stamping={
                stamping
                  ? {
                      index: layerAt,
                      put(point) {
                        if (!point) {
                          notify('Choose a painted panel or a supported window.');
                          return;
                        }
                        change({
                          layers: car.layers.map((l, i) =>
                            i === layerAt ? { ...l, ...point } : l,
                          ),
                        });
                      },
                    }
                  : undefined
              }
              split={!photo && !garage ? split : null}
              photo={photo ? cameraOptions : undefined}
              room={lighting}
              shot={shot}
              reset={reset}
              selected={photo ? '' : selected}
              placing={garage && !photo}
              part={part}
              onGlazing={setGlazing}
              onPick={pick}
              onSelect={select}
              onMove={move}
              camera={(f) => (take.current = f)}
            />
          </Suspense>
          {!photo && (
            <div className="caption">
              <div>{garage ? 'Garage' : (year ? year + '  /  ' : '') + info.make}</div>
              <h1>{title}</h1>
              <span>
                {garage
                  ? current?.name
                  : spec
                    ? [spec.engine, spec.drive, 'Derived trim'].filter(Boolean).join(' · ')
                    : info.edition === 'Standard'
                      ? info.type
                      : info.edition}
              </span>
            </div>
          )}
          {photo ? (
            <PhotoTools value={cameraOptions} set={setCameraOptions} garage={garage} />
          ) : (
            !garage && <Comparison value={split} set={compare} />
          )}
          <div className="hud">
            <Views view={shot} aim={aim} room={garage} />
            {!photo && !garage && (
              <div className="quick">
                {doorLabel(info) && (
                  <button
                    title={doorLabel(info)}
                    aria-label={doorLabel(info)}
                    aria-pressed={car.doors}
                    onClick={() => change({ doors: !car.doors })}
                  >
                    <DoorOpen />
                  </button>
                )}
                <button
                  title="Headlights"
                  aria-label="Headlights"
                  aria-pressed={car.lamps}
                  onClick={() => change({ lamps: !car.lamps })}
                >
                  <Lightbulb />
                </button>
              </div>
            )}
          </div>
          {!photo && (
            <div className="guidance">
              <Mouse size={14} />
              Drag to orbit <b /> Scroll to zoom <b />{' '}
              {garage
                ? 'Drag props to move'
                : stamping
                  ? 'Click the car to place the decal'
                  : 'Select a part to edit'}
            </div>
          )}
          {toast && !page && <output className="toast">{toast}</output>}
        </div>
        {!photo && (
          <aside>
            <div className="rail" ref={scroll}>
              {garage ? (
                <RoomControls
                  tab={roomTab}
                  setTab={setRoomTab}
                  layout={layout}
                  change={setLayout}
                  designs={designs}
                  activeCarId={doc.carRef?.id ?? ''}
                  selected={selected}
                  setSelected={select}
                  notify={notify}
                  snap={snap}
                  setSnap={setSnap}
                />
              ) : (
                <CarControls
                  rearView={rearView}
                  areas={glazing?.id === car.model ? glazing.areas : []}
                  frameAreas={glazing?.id === car.model ? glazing.frameAreas : []}
                  shot={shot}
                  testSpeed={testSpeed}
                  preview={(speed) => {
                    if (speed !== null && shot !== 'Driver') aim('Driver');
                    setTestSpeed(speed);
                  }}
                  key={entryId(car)}
                  car={car}
                  tyreProbe={tyreProbe}
                  wingProbe={wingProbe}
                  layerAt={layerAt}
                  setLayer={setLayer}
                  change={change}
                  tab={tab}
                  panel={panel}
                  part={part}
                  inspectPart={inspectPart}
                  pick={pick}
                  setPanel={setPanel}
                  aim={aim}
                />
              )}
            </div>
            <footer>
              <button onClick={() => travel('past')} disabled={!state.past.length}>
                <Undo2 />
                Undo
              </button>
              <button onClick={() => travel('future')} disabled={!state.future.length}>
                <Redo2 />
                Redo
              </button>
              <button onClick={() => modal('Reset')}>
                <RotateCcw />
                Reset
              </button>
            </footer>
          </aside>
        )}
      </div>
      {page && (
        <Modal
          title={
            page === 'Save'
              ? garage
                ? 'Save garage'
                : 'Save build'
              : page === 'Cars'
                ? 'Select a car'
                : page === 'Account'
                  ? player.name
                  : page === 'Reset'
                    ? 'Reset ' + (garage ? 'garage' : 'car') + '?'
                    : page
          }
          close={close}
          small={['Save', 'Account', 'Reset'].includes(page)}
        >
          {page === 'Cars' && (
            <Picker
              current={entryId(car)}
              choose={(id) => {
                if (id !== entryId(car)) edit({ car: factory(id), carRef: undefined });
                transition(false);
                close();
              }}
            />
          )}
          {page === 'Save' && (
            <SaveForm
              name={
                current?.name ??
                (garage
                  ? title
                  : [info.make, title, spec?.engine].filter(Boolean).join(' ').slice(0, 64))
              }
              current={!!current}
              submit={save}
              garage={garage}
            />
          )}
          {page === 'My builds' && libraryError && (
            <div className="account">
              <p role="alert">{libraryError}</p>
              <Button className="secondary" onClick={refresh}>
                Retry
              </Button>
            </div>
          )}
          {page === 'My builds' && !libraryError && (
            <Collection designs={designs} onOpen={open} library={api} notify={notify} />
          )}
          {page === 'Account' && (
            <div className="account">
              <p>
                My builds keeps your cars and garages in this browser. Clearing site data removes
                them. They do not sync across devices.
              </p>
              <Credit />
            </div>
          )}
          {page === 'Reset' && (
            <div className="account">
              <p>Your saved versions will stay in My builds.</p>
              <Button
                className="primary"
                onClick={() => {
                  if (garage) setLayout(freshRoom());
                  else change(factory(entryId(car)));
                  transition(garage);
                  close();
                }}
              >
                Restore defaults
              </Button>
            </div>
          )}
        </Modal>
      )}
    </main>
  );
}
function App() {
  const [player, setPlayer] = useState<Player>();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const parent = window.parent;
    const origin = location.origin;
    const ready = () => parent.postMessage({ type: 'bay06:ready' }, origin);
    // A cached frame can mount before the parent installs its listener.
    const retry = window.setTimeout(ready, 750);
    const timeout = window.setTimeout(() => setTimedOut(true), 10000);
    function stop() {
      window.clearTimeout(retry);
      window.clearTimeout(timeout);
      window.removeEventListener('message', receive);
    }
    function receive(event: MessageEvent) {
      const user = playerFromParent(event, parent, origin);
      if (!user) return;
      stop();
      setPlayer(user);
    }
    window.addEventListener('message', receive);
    ready();
    return stop;
  }, []);
  if (player) return <Garage key={player.id} player={player} />;
  if (!timedOut) return loading;
  return (
    <div className="loading">
      Couldn’t confirm your account.{' '}
      <a target="_top" href="/bay06">
        Reopen Bay 06
      </a>
    </div>
  );
}
if (window.parent === window) location.replace('/bay06');
else createRoot(document.getElementById('root')!).render(<App />);
