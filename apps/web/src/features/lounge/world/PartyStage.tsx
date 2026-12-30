'use client';

import {
  Component,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PartyCircleGroup, PartyTable } from '@games/api-client';
import { Button } from '@games/ui';
import { ArrowRight, LocateFixed, Lock, Maximize, Minus, Plus, Scan, Users } from 'lucide-react';
import type { Destination } from '@/shared/lounge-path';
import { playSound, setFireLevel } from '@/shared/sound';
import SalonScene, { type SceneControls, type SceneHandle, type ScenePick } from './SalonScene';
import { createDestinationAudio } from './destination-audio';
import type { LoungeWorld } from './lounge-world';
import { createOverlayRegistry, JoystickLayer, WorldOverlay } from './overlay';
import { EDGE_GAP, GROUP_GAP, ZOOM_MAX, ZOOM_MIN, defaultZoom, farEdge } from './model/camera';
import { places } from './model/destinations';
import { crackleAt } from './model/fireside';
import {
  partyDirection,
  partyEnter,
  partyFrame,
  partyLabels,
  partyPick,
  partyScene,
  partySigns,
  questionFrame,
  ringMates,
  type FloorTalk,
} from './model/party-stage';
import { CIRCLE_MEMBERS } from './model/party-groups';
import './lounge-world.css';
import './party-stage.css';

interface PartyStageProps {
  onStop?: (stop: import('./model/venues').Stop) => void;
  world: LoungeWorld;
  zone: Destination;
  sound: boolean;
  /** The party's own DJ replaces the music that belongs to the space. */
  hosted?: boolean;
  speaking?: ReadonlySet<string>;
  /** Live cameras, by guest. */
  faces?: ReadonlyMap<string, MediaStream>;
  reducedMotion: boolean;
  onLandmark: () => void;
  tables?: readonly PartyTable[];
  onTable: (slot: number) => void;
  onPerson: (id: string) => void;
  /** Everyone talking together on this floor, and the question being walked, read each frame. */
  circles: readonly PartyCircleGroup[];
  talk: () => FloorTalk;
  onCircle: (host: string) => void;
  /** Set when a door leads to the party's other spaces: its sign, and what a tap does. */
  door?: { sign: string; open: () => void };
  /** The buttons that float over this map. */
  corner?: { current: HTMLElement | null };
  /** What stands at the foot of the map, so nothing hides under it. */
  foot?: { current: HTMLElement | null };
  /** Everyone is walking their answer: the whole floor in view until it is over. */
  wide?: boolean;
  onSlow: () => void;
}

/** Some devices advertise WebGL but cannot allocate a renderer. Keep the party open in list view. */
class MapFallback extends Component<{ children: ReactNode; onSlow: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onSlow();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function usePartySound(world: LoungeWorld, zone: Destination, enabled: boolean, hosted: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const audio = zone === 'salon' ? null : createDestinationAudio(zone, hosted);
    let heard = world.landmarkAt;
    let fire = -1;
    const listen = () => {
      if (audio) {
        audio.update(world.position, world.yaw);
        if (heard !== world.landmarkAt && world.landmarkActive(performance.now())) audio.accent();
        heard = world.landmarkAt;
      } else {
        const next = crackleAt(world.zone, world.position, document.hidden);
        if (Math.abs(fire - next) >= 0.02 || (next === 0 && fire > 0)) {
          fire = next;
          setFireLevel(next);
        }
      }
    };
    listen();
    const unsubscribe = world.onSpatialChange(listen);
    document.addEventListener('visibilitychange', listen);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', listen);
      if (audio) audio.dispose();
      else setFireLevel(0);
    };
  }, [enabled, world, zone, hosted]);
}

/** Only the renderer advances the world here. Membership and actions belong to the parent. */
export default function PartyStage(props: PartyStageProps) {
  const { world, zone, sound, reducedMotion, onSlow } = props;
  const host = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneHandle | null>(null);
  const [overlay] = useState(createOverlayRegistry);
  const signs = useMemo(() => partySigns(props.tables), [props.tables]);
  const [labels, setLabels] = useState(() => partyLabels(world, 0));
  const zoom = useRef(defaultZoom(390));
  const floor = useRef(ZOOM_MIN);
  const pan = useRef({ x: 0, z: 0 });
  const yaw = useRef(0);
  const insets = useRef({ top: EDGE_GAP, bottom: EDGE_GAP, left: EDGE_GAP, right: EDGE_GAP });
  const circles = useRef(props.circles);
  const { corner, foot, wide } = props;
  const controls = useMemo<SceneControls>(
    () => ({ zoom, floor, pan, yaw, insets, corner }),
    [corner],
  );
  const [limit, setLimit] = useState<'in' | 'out' | null>(null);
  usePartySound(world, zone, sound, Boolean(props.hosted));

  // Both answers stay in view, and so do you: the camera closes in as you walk up to them.
  const aim = useCallback(() => {
    const box = host.current;
    if (!box) return;
    const size = { width: box.clientWidth, height: box.clientHeight };
    const frame = questionFrame(world, size, insets.current);
    floor.current = frame.floor;
    zoom.current = frame.ppu;
    pan.current = {
      x: frame.centre.x - world.position.x,
      z: frame.centre.z - world.position.z,
    };
    if (yaw.current === frame.yaw) return;
    yaw.current = frame.yaw;
    world.setYaw(frame.yaw);
    world.resetLook();
    scene.current?.frameCamera();
  }, [world]);
  const measure = useCallback(
    (reset: boolean) => {
      const box = host.current?.getBoundingClientRect();
      const toolBox = tools.current?.getBoundingClientRect();
      if (!box || !toolBox || !box.width || !box.height) return;
      const horizontal = toolBox.width >= toolBox.height;
      insets.current = {
        top: horizontal ? toolBox.bottom - box.top + GROUP_GAP : EDGE_GAP,
        right: horizontal ? EDGE_GAP : box.right - toolBox.left + GROUP_GAP,
        bottom:
          wide && foot?.current
            ? Math.max(EDGE_GAP, box.bottom - foot.current.getBoundingClientRect().top + GROUP_GAP)
            : EDGE_GAP,
        left: EDGE_GAP,
      };
      if (wide) return aim();
      const mates = ringMates(world, circles.current, performance.now());
      const frame = partyFrame(world, box, insets.current, mates);
      const whole = zoom.current <= floor.current;
      floor.current = frame.floor;
      if (reset || yaw.current !== frame.yaw) {
        yaw.current = frame.yaw;
        pan.current = frame.pan;
        zoom.current = frame.ppu;
        world.setYaw(frame.yaw);
        world.resetLook();
        scene.current?.frameCamera();
      } else zoom.current = whole ? frame.floor : Math.max(frame.floor, zoom.current);
    },
    [world, wide, foot, aim],
  );
  // In a circle the camera takes in everyone you are talking with, once you all stand still. It
  // only ever steps back, and it leaves a zoom you chose yourself alone.
  const ring = props.circles.find((group) => group.memberIds.includes(world.selfId));
  const talking = ring ? [...ring.memberIds].sort().join() : '';
  useEffect(() => {
    circles.current = props.circles;
  }, [props.circles]);
  useEffect(() => {
    if (!talking || wide) return;
    const before = zoom.current;
    let set = before;
    let stood = '';
    const look = () => {
      const box = host.current;
      if (!box || document.hidden || zoom.current !== set) return;
      const mates = ringMates(world, circles.current, performance.now());
      const standing = mates.map((m) => m.x.toFixed(1) + ',' + m.z.toFixed(1)).join();
      if (!mates.length) {
        pan.current = { x: 0, z: 0 };
        zoom.current = set = before;
      } else if (standing === stood) {
        const size = { width: box.clientWidth, height: box.clientHeight };
        const frame = partyFrame(world, size, insets.current, mates);
        pan.current = frame.pan;
        zoom.current = set = Math.min(before, frame.ppu);
      }
      stood = standing;
    };
    const timer = window.setInterval(look, 400);
    return () => {
      window.clearInterval(timer);
      pan.current = { x: 0, z: 0 };
      if (zoom.current === set) zoom.current = before;
    };
  }, [world, talking, wide]);
  // The camera steps back for a question and comes back to you after it.
  useEffect(() => {
    if (!wide) return;
    const before = zoom.current;
    const stop = world.onSpatialChange(aim);
    return () => {
      stop();
      zoom.current = before;
      pan.current = { x: 0, z: 0 };
    };
  }, [world, wide, aim]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(() => measure(false));
    observer.observe(element);
    if (tools.current) observer.observe(tools.current);
    if (wide && foot?.current) observer.observe(foot.current);
    return () => observer.disconnect();
  }, [measure, wide, foot]);

  useEffect(
    () =>
      world.on((event) => {
        if (event !== 'snap' || document.hidden) return;
        if (!reducedMotion) scene.current?.glow();
        if (sound) playSound('sit');
      }),
    [world, sound, reducedMotion],
  );

  // Only rebuild DOM labels when the visible roster changes. The scene positions them each frame.
  const syncZoom = useCallback(() => {
    const ppu = zoom.current;
    setLimit(ppu >= ZOOM_MAX ? 'in' : ppu <= floor.current ? 'out' : null);
  }, []);
  useEffect(() => {
    let version = -1;
    const refresh = () => {
      syncZoom();
      if (version === world.version) return;
      version = world.version;
      const next = partyLabels(world, performance.now());
      setLabels((old) =>
        old.length === next.length &&
        old.every(
          (item, i) =>
            item.id === next[i].id && item.name === next[i].name && item.self === next[i].self,
        )
          ? old
          : next,
      );
    };
    const timer = window.setInterval(refresh, 150);
    return () => window.clearInterval(timer);
  }, [world, syncZoom]);

  const pick = (target: ScenePick) =>
    partyPick(world, target, reducedMotion, { ...props, onDoor: props.door?.open });
  const changeZoom = (factor: number) => {
    scene.current?.zoomAt(factor);
    syncZoom();
  };
  const wholeRoom = useCallback(() => {
    pan.current = { x: 0, z: 0 };
    zoom.current = floor.current;
    syncZoom();
  }, [syncZoom]);
  // The telescope is part of the room, and the party's own buttons are outside this map.
  useEffect(() => {
    window.addEventListener('games:overview', wholeRoom);
    return () => window.removeEventListener('games:overview', wholeRoom);
  }, [wholeRoom]);
  const keydown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target !== document.body && event.target !== host.current) return;
    if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
    const move = partyDirection(event.key);
    if (move) world.press(move, true);
    else if (event.key === '+' || event.key === '=') changeZoom(1.25);
    else if (event.key === '-' || event.key === '_') changeZoom(0.8);
    else if (event.key === '0') measure(true);
    else if (event.key === 'Enter' && !event.repeat && event.target === host.current) {
      const target = partyEnter(world, Boolean(props.door));
      if (target) pick(target);
    } else return;
    event.preventDefault();
  });
  useEffect(() => {
    const up = (event: KeyboardEvent) => {
      const move = partyDirection(event.key);
      if (move) world.press(move, false);
    };
    const stop = () => {
      world.releaseKeys();
      world.joystick = { x: 0, z: 0 };
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
      world.releaseKeys();
      world.joystick = { x: 0, z: 0 };
    };
  }, [world]);

  return (
    <div
      ref={host}
      className="lounge-map party-stage"
      role="group"
      tabIndex={0}
      aria-label={
        places[zone].name +
        ' party map. Walk with arrows or W A S D. Enter uses a nearby table or landmark. Plus and minus zoom. Zero resets the view.'
      }
    >
      <MapFallback key={zone} onSlow={onSlow}>
        <SalonScene
          world={world}
          controls={controls}
          overlay={overlay}
          spec={() =>
            partyScene(
              world,
              performance.now(),
              zoom.current,
              reducedMotion,
              props.speaking,
              signs,
              props.talk(),
              farEdge(floor.current),
            )
          }
          faces={props.faces}
          reducedMotion={reducedMotion}
          maxDpr={2}
          adaptive
          onStop={props.onStop}
          onPick={pick}
          onArcade={() => host.current?.dispatchEvent(new Event('games:arcade', { bubbles: true }))}
          onSlow={onSlow}
          onZoom={syncZoom}
          onReady={(handle) => {
            scene.current = handle;
            if (handle) measure(true);
          }}
        />
      </MapFallback>
      <WorldOverlay registry={overlay} people={labels} tables={[]} />
      {/* The renderer positions and declutters these labels. Keep the buttons
          outside its decorative, aria-hidden overlay so they can take focus. */}
      <div className="lounge-overlay">
        {signs.map(({ slot, spot, description }) => (
          <button
            type="button"
            key={spot}
            ref={(element) => {
              if (element) overlay.tables.set(spot, element);
              else overlay.tables.delete(spot);
            }}
            className="lounge-table-label party-table-pin"
            data-spot={spot}
            data-shown="false"
            aria-label={'View ' + description}
            title={description}
            onClick={() => props.onTable(slot)}
          />
        ))}
        {props.circles.map((group) => {
          const count = group.memberIds.length;
          const key = 'circle:' + group.hostId;
          const place = (element: HTMLElement | null) => {
            if (element) overlay.tables.set(key, element);
            else overlay.tables.delete(key);
          };
          return !group.open ||
            count >= CIRCLE_MEMBERS ||
            group.memberIds.includes(world.selfId) ? (
            // The list view says the same in words.
            <span
              key={key}
              ref={place}
              className="lounge-table-label party-circle-count"
              data-shown="false"
              aria-hidden="true"
            >
              {group.open ? <Users size={14} /> : <Lock size={13} />}
              {count}
            </span>
          ) : (
            <button
              type="button"
              key={key}
              ref={place}
              className="lounge-table-label party-table-pin party-circle-pin"
              data-shown="false"
              aria-label={'Join this circle, ' + count + ' talking'}
              onClick={() => props.onCircle(group.hostId)}
            >
              <Users size={14} aria-hidden />
              {count}
              <span>Join</span>
            </button>
          );
        })}
      </div>
      {props.door ? (
        <button
          type="button"
          ref={(element) => {
            if (element) overlay.tables.set('door', element);
            else overlay.tables.delete('door');
          }}
          className="lounge-table-label party-table-pin party-door-pin"
          data-shown="false"
          aria-haspopup="dialog"
          onClick={props.door.open}
        >
          {props.door.sign}
          <ArrowRight size={14} aria-hidden />
        </button>
      ) : null}
      <div className="lounge-vignette" aria-hidden="true" />
      <div className="party-stage-zoom" ref={tools} role="group" aria-label="Map zoom">
        {/* A phone has two fingers for zooming. It gets one button: the whole room, and back. */}
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="map-whole"
          aria-label={limit === 'out' ? 'Back to you' : 'See the whole room'}
          onClick={() => (limit === 'out' ? measure(true) : wholeRoom())}
        >
          {limit === 'out' ? <LocateFixed size={18} aria-hidden /> : <Scan size={18} aria-hidden />}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="map-step"
          aria-label="Zoom in"
          disabled={limit === 'in'}
          onClick={() => changeZoom(1.25)}
        >
          <Plus size={18} aria-hidden />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="map-step"
          aria-label="Reset view"
          onClick={() => measure(true)}
        >
          <Maximize size={18} aria-hidden />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className="map-step"
          aria-label="Zoom out"
          disabled={limit === 'out'}
          onClick={() => changeZoom(0.8)}
        >
          <Minus size={18} aria-hidden />
        </Button>
      </div>
      <JoystickLayer registry={overlay} />
    </div>
  );
}
