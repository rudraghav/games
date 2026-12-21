import { useState, useEffect, useRef, useLayoutEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { DefaultLoadingManager } from 'three';
import { ArrowRight, Check, Columns2, CircleHelp, PanelTop, Users } from 'lucide-react';
import { Avatar, Button, Modal } from '@games/ui';
import { gameById } from '@games/api-client/catalog';
import { destinations, type Destination } from '@/shared/lounge-path';
import { setSounds } from '@/shared/sound';
import { useMediaQuery } from '@/shared/use-media-query';
import { places } from './model/destinations';
import { paintHorizon } from './scenery';
import PartyFloor from './PartyFloor';
import { PartyHouse, guests, names, indexFor } from 'local:shared-party';
import { Game } from 'local:shared-game';
import { voice, listen, useRoster } from 'local:relay';

const source = document.currentScript!.textContent!;
const css = document.querySelector('style')!.textContent!;
DefaultLoadingManager.setURLModifier((path) => assets[path] || path);

type Seat = { id: string; party: PartyHouse; guide: () => void };
function Floor({ party, id, guide }: Seat) {
  const [playing, show] = useState(false);
  // Optional loopback latency rehearsal. The parent owns every simulated seat.
  const transit = party.transit;
  const [listenForChange] = useState(() => (wake: () => void) =>
    party.listen(id, transit ? () => window.setTimeout(wake, transit) : wake),
  );
  const [attempt, retry] = useState(0);
  const self = guests.find((g) => g.id === id)!;
  const zone = party.zone;
  const tables = party.tables;
  const game = tables.view(id).find((t) => t.joined)!;
  const enter = (next: boolean) => {
    party.atGame(id, next);
    show(next);
  };
  const [voiceDoor] = useState(() => ({
    async join(signal: AbortSignal, scope: string | null = null) {
      signal.throwIfAborted();
      const token = party.joinVoice(id, scope);
      try {
        return await voice.join(signal, token);
      } catch (error) {
        party.leaveVoice(id, token);
        throw error;
      }
    },
    async leave(token: string) {
      party.leaveVoice(id, token);
      await voice.leave(token);
    },
  }));
  useEffect(() => {
    const mute = () => {
      setSounds(false);
      listen(false);
    };
    const resume = () => listen(true);
    window.addEventListener('seat-hidden', mute);
    window.addEventListener('seat-shown', resume);
    return () => {
      window.removeEventListener('seat-hidden', mute);
      window.removeEventListener('seat-shown', resume);
    };
  }, []);
  if (playing) return <Game id={id} tables={tables} back={() => enter(false)} names={names} />;
  return (
    <PartyFloor
      key={attempt}
      self={self}
      index={indexFor(id, zone)}
      zone={zone}
      locked
      ownerId={guests[0].id}
      gameName={gameById(game.gameId).name}
      gameHref="#game"
      onControls={guide}
      onFailure={guide}
      onRevision={() => {}}
      danceEnabled
      voice={voiceDoor}
      circleAction={async (cmd, expected, signal) => {
        signal.throwIfAborted();
        return party.act(id, cmd, expected);
      }}
      listenForChange={listenForChange}
      pulse={async (body, signal) => {
        signal.throwIfAborted();
        if (!transit) return party.pulse(id, body);
        await new Promise((resolve) => window.setTimeout(resolve, transit));
        signal.throwIfAborted();
        const data = party.pulse(id, body);
        await new Promise((resolve) => window.setTimeout(resolve, transit));
        signal.throwIfAborted();
        return data;
      }}
      tableActions={{
        open: async (slot, gameId, capacity) => {
          tables.open(id, slot, gameId, capacity);
          enter(true);
        },
        join: async (target) => {
          tables.join(id, target);
          enter(true);
        },
        leave: async (target) => {
          if (game.id === target) {
            tables.join(id, tables.mainId);
            retry((n) => n + 1);
          }
        },
        close: async (target) => {
          tables.close(id, target);
          retry((n) => n + 1);
        },
        visit: (table) => {
          if (tables.view(id).some((t) => t.id === table.id && t.joined)) enter(true);
        },
      }}
    />
  );
}

function Player(seat: Seat) {
  const revision = useSyncExternalStore(seat.party.subscribe, seat.party.snapshot);
  return <Floor {...seat} key={revision} />;
}

// Each embedded app has an independent viewport, keyboard handling, audio
// settings, renderer and dialog stack. Only this file's in-memory host is shared.
function Screen({ seat, index, visible }: { seat: Seat; index: number; visible: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const started = useRef(false);
  useLayoutEffect(() => {
    const frame = ref.current!;
    const win = frame.contentWindow!;
    if (!visible) {
      if (started.current) {
        win.dispatchEvent(new win.Event('seat-hidden'));
        win.dispatchEvent(new win.Event('blur'));
      }
      return;
    }
    if (started.current) {
      win.dispatchEvent(new win.Event('resize'));
      win.dispatchEvent(new win.Event('seat-shown'));
      return;
    }
    const doc = win.document;
    doc.documentElement.lang = 'en';
    doc.title = names[seat.id] + ' at the party';
    Object.assign(win, { localSeat: seat, assets, sounds });
    const styles = doc.createElement('style');
    styles.textContent = css;
    doc.head.append(styles);
    const app = doc.createElement('div');
    app.id = 'app';
    doc.body.append(app);
    const script = doc.createElement('script');
    script.textContent = source;
    doc.body.append(script);
    started.current = true;
  }, [visible, seat]);
  return (
    <section
      className="seat-frame"
      data-visible={visible}
      style={{ order: index }}
      inert={!visible}
      aria-label={names[seat.id]}
    >
      <div className="seat-label">
        <span>
          {names[seat.id]} {seat.id === guests[0].id ? '· Host' : ''}
        </span>
        <small>Local player</small>
      </div>
      <iframe
        ref={ref}
        title={names[seat.id] + '’s party'}
        allow="camera 'none'; microphone 'none'"
      />
    </section>
  );
}

function Tile({ zone }: { zone: Destination }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    paintHorizon(ref.current!, zone);
  }, [zone]);
  return <canvas aria-hidden width={320} height={122} ref={ref} />;
}

function House() {
  const [party] = useState(() => {
    const floor = new PartyHouse();
    if (new URLSearchParams(window.location.search).get('rtt') === '80') floor.transit = 40;
    return floor;
  });
  const [guide, open] = useState(false);
  const [seats] = useState(() => guests.map((g) => ({ id: g.id, party, guide: () => open(true) })));
  const [pair, setPair] = useState([0, 1]);
  const [split, compare] = useState(true);
  const wide = useMediaQuery('(min-width: 920px)');
  const together = wide && split;
  const revision = useSyncExternalStore(party.subscribe, party.snapshot);
  function choose(i: number) {
    if (i === pair[0]) return;
    setPair(together ? [pair[0], i] : [i, pair[0]]);
  }
  return (
    <div className="whole-party">
      <header className="party-strip">
        <div className="local-title">
          <Users aria-hidden size={19} />
          <div>
            <strong>House party</strong>
            <small>One device · Four players</small>
          </div>
        </div>
        <nav aria-label="Control a guest">
          {guests.map((g, i) => {
            const active = pair[0] === i || (together && pair[1] === i);
            return (
              <button
                type="button"
                aria-label={'Play as ' + g.name}
                aria-pressed={active}
                key={g.id}
                onClick={() => choose(i)}
              >
                <Avatar name={g.name} seed={g.avatar} frame={null} />
                <span>{g.name}</span>
              </button>
            );
          })}
        </nav>
        <div className="preview-tools">
          {wide && (
            <button
              type="button"
              aria-pressed={split}
              onClick={() => compare(!split)}
              aria-label="Split screen"
            >
              {split ? <PanelTop size={18} /> : <Columns2 size={18} />}
              <span>{split ? 'One view' : 'Split view'}</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Party guide"
            aria-haspopup="dialog"
            onClick={() => open(true)}
          >
            <CircleHelp size={18} />
            <span>Guide</span>
          </button>
        </div>
      </header>
      <div className="party-views">
        {seats.map((seat, i) => (
          <Screen
            seat={seat}
            key={seat.id}
            index={pair.indexOf(i)}
            visible={i === pair[0] || (together && i === pair[1])}
          />
        ))}
      </div>
      <footer className="local-hint">
        <span>
          {together
            ? 'Invite the guest on the right to a circle. Accept in their view.'
            : 'Invite a guest to a circle, then switch players above to accept.'}
        </span>
        <button type="button" onClick={() => open(true)}>
          Move party <ArrowRight size={15} />
        </button>
      </footer>
      {guide && (
        <Modal open onOpenChange={open} title="One party, four players" stickyHeader>
          <div className="local-guide">
            <p>
              Everyone here is controlled on this device. Switch names to take turns. Anyone with
              this screen can switch views and read that guest’s notes.
            </p>
            <h3>Move everyone</h3>
            <p>Changing lounges ends circles and voice. Seats and game progress stay with you.</p>
            <div className="local-places" key={revision}>
              {destinations.map((z) => (
                <button
                  type="button"
                  aria-pressed={z === party.zone}
                  key={z}
                  onClick={() => {
                    if (z !== party.zone) party.move(z);
                    open(false);
                  }}
                >
                  <Tile zone={z} />
                  <span>
                    {places[z].name}
                    {z === party.zone && <Check size={15} />}
                  </span>
                </button>
              ))}
            </div>
            <h3>Play together</h3>
            <p>
              Start a dance, then join from another player’s view. Choose Go to game for two guests
              to turn over tiles on the same board. Each table has its own matching warm-up here.
              The full games run in the Mac preview.
            </p>
            <h3>Hear distance</h3>
            <p>
              Join Party voice for two players. Each guest plays a different tune. Walk away to hear
              it fade. Circle members hear one another across the room. This preview uses tones and
              never opens a microphone.
            </p>
            <p>
              Switching players silences the previous view. Their dance keeps going. Reloading
              starts a fresh party.
            </p>
            <Button onClick={() => open(false)}>Back to party</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
if (window.localSeat) {
  const { party, id } = window.localSeat;
  useRoster((token, other, grant) => Boolean(grant && party.canHear(id, token, other, grant)));
}
const root = createRoot(document.getElementById('app')!);
root.render(window.localSeat ? <Player {...window.localSeat} /> : <House />);
