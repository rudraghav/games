'use client';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, DoorOpen, LayoutList, Map as MapIcon, Minus, Plus, Send, X } from 'lucide-react';
import { Avatar, Button, Modal } from '@games/ui';
import { gameById } from '@games/api-client/catalog';
import { gamePath } from '@/shared/game-paths';
import { rememberedPlayer } from '@/shared/player-preferences';
import { useMediaQuery } from '@/shared/use-media-query';
import { GameLibrary } from '../GameLibrary';
import { BroadcastPresence, CHAT_LIMIT } from './sim/presence';
import { LoungeWorld, type Direction, type Person } from './sim/world';
import { createOverlayRegistry, WorldOverlay } from './overlay';
import type { ScenePick, SceneStats } from './SalonScene';
import { ZOOM_MAX, ZOOM_MIN } from './zoom';
import './lounge-world.css';

const SalonScene = lazy(() => import('./SalonScene'));

type Selection = { kind: 'table'; id: string } | { kind: 'person'; id: string } | { kind: 'portal' } | null;

const keyDirections: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
  W: 'up',
  S: 'down',
  A: 'left',
  D: 'right',
};

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function typingInto(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || Boolean(target.closest('[role="dialog"]')))
  );
}

function seatsLine(seated: number, seats: number) {
  return `${seated} of ${seats} seats taken`;
}

interface Snapshot {
  people: Person[];
  tables: { id: string; gameId: string; name: string; seats: number; seated: number }[];
  nearby: string | null;
}

function snapshot(world: LoungeWorld): Snapshot {
  const now = performance.now();
  return {
    people: world.people(now),
    tables: world.tables().map(({ table, seated }) => ({
      id: table.id,
      gameId: table.gameId,
      name: gameById(table.gameId).name,
      seats: table.seats.length,
      seated,
    })),
    nearby: world.nearbyTable()?.id ?? null,
  };
}

/**
 * The lounge preview: one zone of the social lounge (the Persian salon) with a tilted top-down
 * map, simulated guests, presence between tabs, chat bubbles, moderation stubs and a list view.
 * Prototype only; see docs/LOUNGE.md.
 */
export default function LoungePreview() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [world] = useState(() => {
    const remembered = rememberedPlayer();
    const id = crypto.randomUUID();
    const crowd = Math.max(0, Math.min(63, Number(params.get('crowd') ?? 49) || 0));
    return new LoungeWorld({
      seed: Number(params.get('seed') ?? 1129) || 1129,
      crowd,
      identity: {
        id,
        name: remembered?.name || `Guest ${id.slice(0, 4).toUpperCase()}`,
        avatar: remembered?.avatar ?? 0,
        frame: params.get('frame'),
      },
      channel: new BroadcastPresence('lounge-preview:persian-salon:1'),
    });
  });
  const [registry] = useState(createOverlayRegistry);
  const [canMap] = useState(() => params.get('webgl') !== '0' && webglAvailable());
  const [view, setView] = useState<'map' | 'list'>(canMap && params.get('view') !== 'list' ? 'map' : 'list');
  const [fallback, setFallback] = useState<string | null>(
    canMap ? null : 'This device cannot draw the map, so the salon is shown as a list.',
  );
  const [state, setState] = useState(() => snapshot(world));
  const [selection, setSelection] = useState<Selection>(null);
  const [reportFor, setReportFor] = useState<string | null>(null);
  const [quickJoin, setQuickJoin] = useState(false);
  const [draft, setDraft] = useState('');
  // About 11 units across a phone; a wide screen sees most of the room.
  const zoom = useRef(
    Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, window.innerWidth / 30, Math.min(window.innerWidth / 11, 40))),
  );
  const stats = useRef<SceneStats>({ fps: [], drawCalls: 0, textures: 0, textureBytes: 0, dpr: 0 });
  const mapRef = useRef<HTMLDivElement>(null);

  // Presence: join this zone instance for as long as the page is open.
  useEffect(() => {
    world.connect();
    const leave = () => world.disconnect();
    window.addEventListener('pagehide', leave);
    (window as unknown as { __lounge?: unknown }).__lounge = { world, stats: stats.current };
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [world]);

  // In the list view nothing draws, so the world ticks here instead.
  useEffect(() => {
    if (view !== 'list') return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      world.tick(now, (now - last) / 1000);
      last = now;
    }, 100);
    return () => window.clearInterval(timer);
  }, [view, world]);

  // React only re-reads the world twice a second: who is here, table counts, what is near.
  useEffect(() => {
    let version = -1;
    const timer = window.setInterval(() => {
      if (world.version === version) return;
      version = world.version;
      setState(snapshot(world));
    }, 500);
    return () => window.clearInterval(timer);
  }, [world]);

  // Walking with the keyboard: arrows or WASD anywhere outside a field or dialog.
  useEffect(() => {
    if (view !== 'map') return;
    const down = (event: KeyboardEvent) => {
      if (typingInto(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const direction = keyDirections[event.key];
      if (direction) {
        event.preventDefault();
        world.keys.add(direction);
      }
    };
    const up = (event: KeyboardEvent) => {
      const direction = keyDirections[event.key];
      if (direction) world.keys.delete(direction);
    };
    const blur = () => world.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      world.keys.clear();
    };
  }, [view, world]);

  const onPick = useCallback(
    (pick: ScenePick) => {
      if (pick.kind === 'floor') {
        setSelection(null);
        world.walkTo(pick.point, reducedMotion);
        return;
      }
      if (pick.kind === 'table') world.approach(pick.id, reducedMotion);
      setSelection(pick.kind === 'portal' ? { kind: 'portal' } : { kind: pick.kind, id: pick.id });
    },
    [world, reducedMotion],
  );
  const onSlow = useCallback(() => {
    // Measurements and browser tests on software rendering keep the map with ?fallback=off.
    if (params.get('fallback') === 'off') return;
    setFallback('The map was running slowly on this device, so the salon is shown as a list.');
    setView('list');
  }, [params]);

  function changeZoom(factor: number) {
    zoom.current = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom.current * factor));
  }

  function submitChat(event: FormEvent) {
    event.preventDefault();
    if (world.say(draft, performance.now())) setDraft('');
  }

  const people = state.people.filter((person) => !world.blocked.has(person.id));
  const selectedPerson =
    selection?.kind === 'person' ? (state.people.find((person) => person.id === selection.id) ?? null) : null;
  const selectedTable = selection?.kind === 'table' ? state.tables.find((table) => table.id === selection.id) : null;
  const nearby = state.tables.find((table) => table.id === state.nearby) ?? null;
  const tableLabels = useMemo(
    () => state.tables.map((table) => ({ id: table.id, label: `${table.name} · ${table.seated} of ${table.seats}` })),
    [state.tables],
  );
  const overlayPeople = useMemo(
    () => state.people.map((person) => ({ id: person.id, name: person.name })),
    [state.people],
  );
  const placeName = (person: Person) => {
    const place = world.placeOf(person);
    const table = state.tables.find((entry) => entry.id === place.tableId);
    if (!table) return 'Walking around';
    return place.sitting ? `Sitting at ${table.name}` : `Near ${table.name}`;
  };
  const reported = state.people.find((person) => person.id === reportFor) ?? null;

  return (
    <div className="lounge-world" data-view={view}>
      <header className="lounge-bar">
        <Link href="/" className="lounge-back" aria-label="Back to games">
          <ArrowLeft size={18} aria-hidden="true" />
          <span className="lounge-back-text">Games</span>
        </Link>
        <div className="lounge-title">
          <h1>Persian salon</h1>
          <p>
            <span className="lounge-count">{people.length}</span> here
          </p>
        </div>
        <div className="lounge-bar-actions">
          <Button variant="secondary" onClick={() => setQuickJoin(true)} aria-haspopup="dialog">
            Quick join
          </Button>
          {canMap ? (
            <Button
              variant="secondary"
              // The visible word is the start of the name, so voice control can say it.
              aria-label={view === 'list' ? 'Map view' : 'List view'}
              onClick={() => {
                setSelection(null);
                setFallback(null);
                setView(view === 'list' ? 'map' : 'list');
              }}
            >
              {view === 'list' ? <MapIcon size={18} aria-hidden="true" /> : <LayoutList size={18} aria-hidden="true" />}
              <span>
                {view === 'list' ? 'Map' : 'List'}
                <span className="lounge-toggle-text"> view</span>
              </span>
            </Button>
          ) : null}
        </div>
      </header>

      {view === 'map' ? (
        <div
          ref={mapRef}
          className="lounge-map"
          tabIndex={0}
          role="application"
          aria-roledescription="map"
          aria-label="Salon map. Arrow keys or W A S D walk; Enter opens the table you are next to."
          onKeyDown={(event) => {
            if (event.key === 'Enter' && nearby) setSelection({ kind: 'table', id: nearby.id });
          }}
        >
          <Suspense fallback={<p className="lounge-loading">Setting out the cushions…</p>}>
            <SalonScene
              world={world}
              overlay={registry}
              reducedMotion={reducedMotion}
              zoom={zoom}
              selectedId={selection?.kind === 'person' ? selection.id : null}
              onPick={onPick}
              onSlow={onSlow}
              stats={stats}
              maxDpr={Math.min(window.devicePixelRatio || 1, Number(params.get('dpr')) || 2)}
              adaptive={params.get('adapt') !== 'off'}
            />
          </Suspense>
          <WorldOverlay registry={registry} people={overlayPeople} tables={tableLabels} selfId={world.self.id} />
          <div className="lounge-zoom" role="group" aria-label="Zoom">
            <button type="button" className="icon-button" aria-label="Zoom in" onClick={() => changeZoom(1.25)}>
              <Plus size={18} aria-hidden="true" />
            </button>
            <button type="button" className="icon-button" aria-label="Zoom out" onClick={() => changeZoom(0.8)}>
              <Minus size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <main className="lounge-list" aria-label="Persian salon as a list">
          {fallback ? (
            <p className="lounge-notice" role="status">
              {fallback}
              {canMap ? (
                <button type="button" className="lounge-text-button" onClick={() => {
                  setFallback(null);
                  setView('map');
                }}>
                  Show the map
                </button>
              ) : null}
            </p>
          ) : null}
          <section aria-labelledby="lounge-tables">
            <h2 id="lounge-tables">Tables</h2>
            <ul className="lounge-rows">
              {state.tables.map((table) => (
                <li key={table.id} className="lounge-row">
                  <div className="lounge-row-text">
                    <strong>{table.name}</strong>
                    <span>{seatsLine(table.seated, table.seats)}</span>
                  </div>
                  <div className="lounge-row-actions">
                    <Link className="button button--secondary button--md" href={gamePath(table.gameId)} aria-label={`Join ${table.name} table`}>
                      Join
                    </Link>
                    <Link className="button button--ghost button--md" href={`${gamePath(table.gameId)}?mode=bots`} aria-label={`Play ${table.name} now with bots`}>
                      Play now
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="lounge-people">
            <h2 id="lounge-people">People here ({people.length})</h2>
            <ul className="lounge-rows">
              {people.map((person) => (
                <li key={person.id} className="lounge-row">
                  <Avatar name={person.name} seed={person.avatar} frame={person.frame} size="sm" />
                  <div className="lounge-row-text">
                    <strong>{person.kind === 'self' ? `${person.name} (you)` : person.name}</strong>
                    <span>{placeName(person)}</span>
                  </div>
                  {person.kind === 'self' ? null : (
                    <div className="lounge-row-actions">
                      <Button variant="ghost" onClick={() => setSelection({ kind: 'person', id: person.id })} aria-haspopup="dialog">
                        <span>
                          Options<span className="sr-only"> for {person.name}</span>
                        </span>
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </main>
      )}

      <div className="lounge-dock">
        {view === 'map' && nearby && !selection ? (
          <button type="button" className="lounge-nearby" onClick={() => setSelection({ kind: 'table', id: nearby.id })}>
            <span>
              {nearby.name} table · {nearby.seated} of {nearby.seats}
            </span>
            <strong>Open</strong>
          </button>
        ) : null}
        {selectedTable ? (
          <section className="lounge-panel" aria-labelledby="lounge-panel-title" role="dialog" aria-modal="false">
            <div className="lounge-panel-heading">
              <h2 id="lounge-panel-title">{selectedTable.name}</h2>
              <button type="button" className="icon-button" aria-label="Close table" onClick={() => setSelection(null)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <p className="lounge-panel-meta">{seatsLine(selectedTable.seated, selectedTable.seats)}</p>
            <div className="lounge-panel-actions">
              <Link className="button button--primary button--md" href={gamePath(selectedTable.gameId)}>
                Join
              </Link>
              <Link className="button button--secondary button--md" href={`${gamePath(selectedTable.gameId)}?mode=bots`}>
                Play now
              </Link>
            </div>
          </section>
        ) : null}
        {selectedPerson ? (
          <section className="lounge-panel" aria-labelledby="lounge-person-title" role="dialog" aria-modal="false">
            <div className="lounge-panel-heading">
              <div className="lounge-person">
                <Avatar name={selectedPerson.name} seed={selectedPerson.avatar} frame={selectedPerson.frame} />
                <div>
                  <h2 id="lounge-person-title">{selectedPerson.name}</h2>
                  <p className="lounge-panel-meta">{placeName(selectedPerson)}</p>
                </div>
              </div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setSelection(null)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="lounge-panel-actions">
              <Button
                variant="secondary"
                aria-pressed={world.muted.has(selectedPerson.id)}
                onClick={() => {
                  world.mute(selectedPerson.id, !world.muted.has(selectedPerson.id));
                  setState(snapshot(world));
                }}
              >
                {world.muted.has(selectedPerson.id) ? 'Unmute' : 'Mute'}
              </Button>
              <Button
                variant="secondary"
                aria-pressed={world.blocked.has(selectedPerson.id)}
                onClick={() => {
                  world.block(selectedPerson.id, !world.blocked.has(selectedPerson.id));
                  setState(snapshot(world));
                }}
              >
                {world.blocked.has(selectedPerson.id) ? 'Unblock' : 'Block'}
              </Button>
              <Button variant="ghost" onClick={() => setReportFor(selectedPerson.id)} aria-haspopup="dialog">
                Report
              </Button>
            </div>
            {world.blocked.has(selectedPerson.id) ? (
              <p className="lounge-panel-note">You no longer see {selectedPerson.name} or their messages here.</p>
            ) : world.muted.has(selectedPerson.id) ? (
              <p className="lounge-panel-note">You no longer see {selectedPerson.name}’s messages.</p>
            ) : null}
          </section>
        ) : null}
        {selection?.kind === 'portal' ? (
          <section className="lounge-panel" aria-labelledby="lounge-portal-title" role="dialog" aria-modal="false">
            <div className="lounge-panel-heading">
              <h2 id="lounge-portal-title">
                <DoorOpen size={18} aria-hidden="true" /> Doorway
              </h2>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setSelection(null)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <p className="lounge-panel-meta">The tarot tent, quiz hall and party pit open here later. This preview has one room.</p>
          </section>
        ) : null}
        <form className="lounge-chat" onSubmit={submitChat}>
          <label className="sr-only" htmlFor="lounge-chat-input">
            Say something to people near you
          </label>
          <input
            id="lounge-chat-input"
            value={draft}
            maxLength={CHAT_LIMIT}
            autoComplete="off"
            enterKeyHint="send"
            placeholder="Say something nearby"
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit" className="icon-button" aria-label="Say it" disabled={!draft.trim()}>
            <Send size={18} aria-hidden="true" />
          </button>
        </form>
      </div>

      <Modal open={quickJoin} onOpenChange={setQuickJoin} title="Quick join" wide>
        <GameLibrary />
      </Modal>
      <Modal
        open={reported !== null}
        onOpenChange={(open) => {
          if (!open) setReportFor(null);
        }}
        title={reported ? `Report ${reported.name}` : 'Report'}
        description="Prototype: nothing is sent yet."
      >
        <div className="lounge-report">
          <p>
            In the lounge, a report will go to the moderators with the last few messages you saw from this person.
            You can also mute or block them straight away.
          </p>
          <Button variant="secondary" onClick={() => setReportFor(null)}>
            Close
          </Button>
        </div>
      </Modal>
    </div>
  );
}
