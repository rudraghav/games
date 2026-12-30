'use client';
import VenuePlan from './VenuePlan';
import { canOfferMap } from './map-surface';
import { VenueGuide, guideTitle, type Activity } from './VenueGuide';
import { isVenue, nearStop, stops, type Stop } from './model/venues';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  DoorOpen,
  Hand,
  LayoutList,
  LocateFixed,
  Map as MapIcon,
  Maximize,
  Minus,
  Plus,
  Scan,
  Send,
  Settings,
  Shuffle,
  Smile,
  Zap,
} from 'lucide-react';
import { Arcade } from './Arcade';
import { cabinetOf } from './arcade-relay';
import { loungeApi } from './lounge-api';
import { games as catalogue } from '@games/api-client/catalog';
import { Avatar, Button, Modal } from '@games/ui';
import { api } from '@/lib/session';
import { roomInvite } from '@/shared/room-invite';
import { gamePath, roomPath } from '@/shared/game-paths';
import { loungeAccess } from '@/shared/lounge-access';
import { keys } from '@/shared/query-keys';
import { PhotoField } from '@/shared/PhotoField';
import { RoomDialog } from '@/shared/RoomDialog';
import { useMediaQuery } from '@/shared/use-media-query';
import { GameLibrary } from '../GameLibrary';
import {
  CHIP_ROW,
  EDGE_GAP,
  GROUP_GAP,
  clampZoom,
  defaultZoom,
  fitToInsets,
  levelOf,
  levelWords,
  farEdge,
  farFloor,
  tiltFor,
  ZOOM_MIN,
  yawFor,
  type Insets,
  type ZoomLevel,
} from './model/camera';
import { ARRIVAL_MS, type Arrival } from './model/arrivals';
import { QUICK_LINES, TRAY_EMOTES, clinkWith, clinksForYou, emoteOf } from './model/emotes';
import { TOYS, TOY_REVEAL_MS, duelLine, duelResult, duelWith, toyCommand, toyPendingText } from './model/toys';
import { DRINKS, holdingLine, type Drink } from './model/drinks';
import { HapticTrigger, canVibrate, defaultSettings, readSettings, saveSettings, type HapticSettings } from './model/haptics';
import { playSound, setFireLevel, setSounds, useSoundsOn } from '@/shared/sound';
import { nearestSpot, PERSON_DIAMETER, type Point } from './model/layout';
import { banEnds, banMinutes, reportRequest } from './model/moderation';
import { pose } from './model/motion';
import { assignRooms, buildSceneSpec, resultLine, type ListedRoom } from './model/scene-spec';
import { TABLES_HURRY_MS, tablesChangingSoon, visiblePeople } from './model/session-rules';
import { besideOf, placeLine, whosHere } from './model/whos-here';
import { funName } from './model/fun-names';
import { deviceStorage, localDay, markOffered, offeredToday } from './model/guestbook';
import { crackleAt } from './model/fireside';
import type { Guestbook } from '@games/api-client/lounge';
import { hourParam } from './model/room-life';
import type { LoungeSession, SessionStatus } from './lounge-session';
import { leaveDock, openDock } from './lounge-dock';
import { LoungeWorld, type Direction, type Person } from './lounge-world';
import { Minimap } from './Minimap';
import { PhotoDialog, PhotoListLine, PhotoStatus, usePhotoBooth, type SentMessage } from './PhotoBooth';
import { createOverlayRegistry, JoystickLayer, WorldOverlay } from './overlay';
import { BanDialog, BlockedPeople, GuestbookSection, LeaveGuestbookDialog, ModerationSection, Panel, PersonPanel, ReportDialog, SettingsDialog, StartTableDialog, TablePanel, WhosHerePanel, type HerePerson, type PanelPerson } from './panels';
import type { SceneHandle, ScenePick } from './SalonScene';
import { loungePath, type Destination } from '@/shared/lounge-path';
import { nearbyMix } from './model/destination-audio';
import { createDestinationAudio } from './destination-audio';
import { besideLandmark, centre, layoutFor, nearLandmark, places } from './model/destinations';
import { isTopDown } from './model/top-down';
import { Spaces, SpaceTools } from './Spaces';
import './lounge-world.css';

const HostParty = lazy(() => import('../PartySetup').then((m) => ({ default: m.PartySetup })));
const SalonScene = lazy(() => import('./SalonScene'));


/** The guestbook's cache: one entry per reader's day; without a day, all of them. */
function guestbookKey(zone: string, day?: string) {
  return day ? ['lounge', 'guestbook', zone, day] : ['lounge', 'guestbook', zone];
}

/**
 * The guestbook where it is shown (the doorway's panel, the list view): read fresh each time it
 * opens, for this device's day as it is then.
 */
function GuestbookHere({
  zone,
  live,
  state,
  emphasis,
  level,
  heading,
  onSign,
  onRemove,
}: {
  zone: string;
  live: boolean;
  state: { pending: boolean; error: string | null };
  emphasis?: 'primary' | 'secondary';
  level?: 2 | 3;
  heading?: boolean;
  onSign: (body: string, day: string) => Promise<boolean>;
  onRemove: (id: string) => void;
}) {
  const [day] = useState(() => localDay());
  const book = useQuery({
    queryKey: guestbookKey(zone, day),
    queryFn: () => loungeApi.guestbook(zone, day),
    enabled: live,
    staleTime: 0,
  });
  return (
    <GuestbookSection
      book={book.data ?? null}
      today={day}
      loading={!live || book.isPending}
      error={state.error}
      pending={state.pending}
      emphasis={emphasis}
      level={level}
      heading={heading}
      onSign={(body) => onSign(body, day)}
      onRemove={onRemove}
    />
  );
}
const CHAT_LIMIT = 140;

type Selection = { kind: 'table'; spot: string } | { kind: 'person'; id: string } | { kind: 'portal' } | { kind: 'guestbook' } | { kind: 'here' } | null;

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

function typingInto(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName) ||
      Boolean(target.closest('[role="dialog"]')))
  );
}


/** The toy row's painted props, by command (the list itself is in `model/toys.ts`). */
const TOY_PROPS: Record<(typeof TOYS)[number]['command'], 'roll' | 'flip' | 'draw'> = {
  '/roll': 'roll',
  '/flip': 'flip',
  '/draw': 'draw',
};
/** The games a zone plays, as start choices, in catalogue order. */
function startChoices(ids: readonly string[]) {
  const wanted = new Set(ids);
  return catalogue.filter((game) => wanted.has(game.id) && game.playMode !== 'solo');
}

interface Snapshot {
  landmark: string;
  people: Person[];
  nearSpot: string | null;
  nearPerson: string | null;
  seatedSpot: string | null;
  seatedTable: string | null;
  seated: boolean;
  self: Point;
}

function snapshot(world: LoungeWorld): Snapshot {
  const now = performance.now();
  return {
    landmark: world.landmarkActive(now) ? world.landmarkLine : '',
    people: world.people(now),
    nearSpot: nearestSpot(world.zone, world.position, 4.2)?.id ?? null,
    nearPerson: world.nearestPerson(now)?.id ?? null,
    seatedSpot: world.seatedSpot(),
    seatedTable: world.seatedTable(),
    seated: world.magnet.mode === 'seated',
    self: { ...world.position },
  };
}

/**
 * The live lounge: the Persian salon as a tilted 3D map with real people (presence on the
 * hosted Realtime channel, or BroadcastChannel locally), listed tables with live seat counts,
 * magnetic seats, chat bubbles within earshot, mute, block, report and moderation, and a list
 * view with the same actions. See docs/LOUNGE.md.
 */
export default function LoungeApp({ zone, demo = 0 }: { zone: Destination; demo?: number }) {
  const place = places[zone];
  const salon = zone === 'salon';
  const [exploring, setExploring] = useState(false);
  const [hostingParty, setHostingParty] = useState(false);
  const [acting, setActing] = useState(false);
  const cache = useQueryClient();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  // The stay in the salon outlives this page (a game joined from a table keeps you here).
  const [dock] = useState(() => openDock(zone, () => new LoungeWorld(layoutFor(zone), { demo })));
  const world = dock.world;
  // What you hold from the tray (B7); the world sends it with your presence.
  const [activity, setActivity] = useState<Activity>(null);
  const [held, setHeld] = useState<Drink | null>(() => world.held);
  useState(() => world.setYaw(yawFor(window.innerWidth, window.innerHeight)));
  const [registry] = useState(createOverlayRegistry);
  const [canMap, setCanMap] = useState(() => canOfferMap(params));
  const [view, setView] = useState<'map' | 'list'>(canMap && params.get('view') !== 'list' ? 'map' : 'list');
  const [notice, setNotice] = useState<string | null>(canMap ? null : 'This device can’t draw the map, so the lounge is shown as a list.');
  const [state, setState] = useState(() => snapshot(world));
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<SessionStatus>(dock.state.status);
  const [ended, setEnded] = useState<string | null>(dock.state.ended);
  const [needsName, setNeedsName] = useState(dock.state.needsName);
  const [selection, setSelection] = useState<Selection>(null);
  const [reportFor, setReportFor] = useState<string | null>(null);
  const [reportState, setReportState] = useState<{ pending: boolean; error: string | null; sent: boolean }>({ pending: false, error: null, sent: false });
  const [banFor, setBanFor] = useState<string | null>(null);
  const [banState, setBanState] = useState<{ pending: boolean; error: string | null }>({ pending: false, error: null });
  const [arcade, setArcade] = useState(false);
  const [quickJoin, setQuickJoin] = useState(false);
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const router = useRouter();
  // The guestbook (house-party B8): read once you are in the salon, so leaving knows whether you
  // signed today; the doorway and the list read it again when they open (`GuestbookHere`).
  const [today] = useState(() => localDay());
  const guestbookNow = useQuery({
    queryKey: guestbookKey(zone, today),
    queryFn: () => loungeApi.guestbook(zone, today),
    enabled: status === 'live',
    staleTime: 30_000,
  });
  // The stand by the door shows its lit page once someone you can see signed today.
  const guestbookLit = Boolean(guestbookNow.data?.own || guestbookNow.data?.entries.some((line) => line.day === today));
  const [bookState, setBookState] = useState<{ pending: boolean; error: string | null }>({ pending: false, error: null });
  // The day the leave offer opened on (null: not offered).
  const [leaving, setLeaving] = useState<string | null>(null);
  // The zone's tables and games come with the zone list the entry page already read.
  const directory = useQuery({
    queryKey: keys.loungeZones,
    queryFn: async () => (await loungeAccess()).loungeZones(),
    staleTime: 60_000,
    refetchInterval: exploring ? 15000 : false,
  });
  const zoneInfo = directory.data?.find((entry) => entry.id === zone);
  function explore() {
    setExploring(true);
    setSelection(null);
    void directory.refetch();
  }
  const [startAt, setStartAt] = useState<string | null>(null);
  const [startState, setStartState] = useState<{ pending: boolean; error: string | null }>({ pending: false, error: null });
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Loaded when the settings dialog opens: your blocks, and for a moderator the salon's
  // bans and the newest reports.
  type Lists = {
    blocked: Awaited<ReturnType<typeof loungeApi.blocks>> | null;
    bans: Awaited<ReturnType<typeof loungeApi.zoneBans>> | null;
    reports: Awaited<ReturnType<typeof loungeApi.reports>> | null;
    blockedError: string | null;
    moderationError: string | null;
    pending: string | null;
  };
  const [lists, setLists] = useState<Lists>({ blocked: null, bans: null, reports: null, blockedError: null, moderationError: null, pending: null });
  // Vibration starts on for touch devices only, and off under reduced motion.
  const [settings, setSettings] = useState<HapticSettings>(() =>
    defaultSettings(
      window.matchMedia('(pointer: coarse)').matches,
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      readSettings(),
    ),
  );
  // Game sounds: one choice for the whole site (off until someone turns them on).
  const soundOn = useSoundsOn();
  // Open on wide screens; a phone keeps the corner for the map itself until asked.
  const [minimapOpen, setMinimapOpen] = useState(() => window.innerWidth >= 900);
  const [draft, setDraft] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [tray, setTray] = useState(false);
  // The tray is a light popover: a tap anywhere else or Escape closes it.
  useEffect(() => {
    if (!tray) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest('#lounge-tray, [aria-controls="lounge-tray"]')) setTray(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTray(false);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape);
    };
  }, [tray]);
  // One wave reaches everyone within earshot, so the sheet's Wave buttons rest together.
  const [waved, setWaved] = useState(false);
  useEffect(() => {
    if (!waved) return;
    const timer = window.setTimeout(() => setWaved(false), 4000);
    return () => window.clearTimeout(timer);
  }, [waved]);
  // Arrivals: "Asha arrived" with a one-tap wave, one card at a time.
  const [arrivals, setArrivals] = useState<Arrival[]>([]);
  const [pending, setPending] = useState(false);
  const [level, setLevel] = useState<ZoomLevel>('room');
  const [toast, setToast] = useState<string | null>(null);
  const [anonymous, setAnonymous] = useState(true);
  const zoom = useRef(defaultZoom(window.innerWidth));
  const pan = useRef<Point>({ x: 0, z: 0 });
  const insets = useRef<Insets>({ top: EDGE_GAP, right: EDGE_GAP, bottom: EDGE_GAP, left: EDGE_GAP });
  const yaw = useRef(yawFor(window.innerWidth, window.innerHeight));
  const [turned, setTurned] = useState(() => yawFor(window.innerWidth, window.innerHeight) !== 0);
  const floor = useRef(ZOOM_MIN);
  // The same, for the whole-room view: it never changes size as buttons come and go.
  const overview = useRef<Insets>({ top: EDGE_GAP, right: EDGE_GAP, bottom: EDGE_GAP, left: EDGE_GAP });
  const controls = useMemo(() => ({ zoom, pan, insets, overview, yaw, floor }), []);
  const zoomRef = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneHandle | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLInputElement>(null);
  const session = useRef<LoungeSession | null>(null);
  const haptics = useRef(new HapticTrigger());
  const settingsRef = useRef(settings);
  const selectionRef = useRef<{ id: string | null; hover: string | null }>({ id: null, hover: null });
  const guestbookLitRef = useRef(false);
  useEffect(() => {
    guestbookLitRef.current = guestbookLit;
  }, [guestbookLit]);
  // The fire's crackle (B5): only while sounds are on and you are in the salon, as loud as you
  // are close to the hearth (`model/fireside.ts`); silent when the tab is hidden, stopped on leaving.
  useEffect(() => {
    if (!salon) return;
    if (!soundOn || status !== 'live') {
      setFireLevel(0);
      return;
    }
    let sent = -1;
    const listen = () => {
      const level = crackleAt(world.zone, world.position, document.hidden);
      if (Math.abs(level - sent) < 0.02 && !(level === 0 && sent > 0)) return;
      sent = level;
      setFireLevel(level);
    };
    listen();
    const unsubscribe = world.onSpatialChange(listen);
    document.addEventListener('visibilitychange', listen);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', listen);
      setFireLevel(0);
    };
  }, [salon, soundOn, status, world]);
  useEffect(() => {
    if (salon || !soundOn || status !== 'live') return;
    const audio = createDestinationAudio(zone);
    let heard = world.landmarkAt;
    const listen = () => {
      audio.update(world.position, yaw.current);
      if (world.landmarkAt !== heard) {
        heard = world.landmarkAt;
        audio.accent();
      }
    };
    listen();
    const unsubscribe = world.onSpatialChange(listen);
    return () => {
      unsubscribe();
      audio.dispose();
    };
  }, [salon, soundOn, status, world, zone]);
  useEffect(() => {
    settingsRef.current = settings;
    selectionRef.current.id = selection?.kind === 'person' ? selection.id : null;
  }, [settings, selection]);

  // The salon's stay lives in the dock; this page follows its status and draws it.
  useEffect(() => {
    dock.start();
    session.current = dock.session;
    const follow = () => {
      setStatus(dock.state.status);
      setEnded(dock.state.ended);
      setNeedsName(dock.state.needsName);
    };
    follow();
    const stop = dock.on(follow);
    (window as unknown as { __lounge?: unknown }).__lounge = { world, fps: [], drawCalls: 0 };
    void api.me().then((me) => setAnonymous(me.anonymous)).catch(() => undefined);
    return () => {
      stop();
      const debug = window as unknown as { __lounge?: { world?: LoungeWorld } };
      if (debug.__lounge?.world === world) delete debug.__lounge;
      session.current = null;
    };
  }, [dock, world]);

  // Haptics and the settle cue for snapping, getting up and the Join chip.
  useEffect(
    () =>
      world.on((event, key) => {
        if (event === 'snap') scene.current?.glow();
        const allowed = settingsRef.current.vibration && canVibrate();
        const pattern = haptics.current.fire(event, key, performance.now(), allowed);
        if (pattern !== null) navigator.vibrate(pattern);
        // Sitting down has its own sound in the kit (when game sounds are on).
        if (event === 'snap') playSound('sit');
      }),
    [world],
  );

  // In the list view nothing draws, so the world ticks here instead (and in hidden tabs).
  useEffect(() => {
    if (view === 'map') return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      world.tick(now, (now - last) / 1000, reducedMotion);
      last = now;
    }, 100);
    return () => window.clearInterval(timer);
  }, [view, world, reducedMotion]);

  // Update the interaction panel quickly on an action, and avoid rebuilding
  // the whole roster at that rate while standing still. The slower refresh
  // also covers remote-only changes and expiry of timed notices.
  useEffect(() => {
    let seen = -1;
    let checkedAt = -Infinity;
    let x = NaN;
    let z = NaN;
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (seen === world.version && x === world.position.x && z === world.position.z &&
        now - checkedAt < 480) return;
      checkedAt = now;
      ({ x, z } = world.position);
      const next = snapshot(world);
      const changed = world.version !== seen;
      setState((previous) =>
        !changed &&
        previous.landmark === next.landmark &&
        previous.nearSpot === next.nearSpot &&
        previous.nearPerson === next.nearPerson &&
        previous.seated === next.seated &&
        Math.hypot(previous.self.x - next.self.x, previous.self.z - next.self.z) < 0.5
          ? previous
          : next,
      );
      if (world.version !== seen) {
        seen = world.version;
        setVersion(seen);
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [world]);

  const playNearby = useCallback((cue: 'clink' | 'roll' | 'flip' | 'draw', who: string) => {
    if (document.hidden || world.blocked.has(who) || world.muted.has(who)) return;
    if (who === world.selfId) return playSound(cue);
    const speaker = world.peers.get(who)?.accepted;
    if (speaker && world.shown(who)) playSound(cue, nearbyMix(world.position, speaker, yaw.current));
  }, [world]);

  // Someone near raised a glass: offer a clink until the moment passes.
  const [clink, setClink] = useState<{ id: string; until: number } | null>(null);
  useEffect(() => {
    setClink(clinkWith(world.bubbles, world.selfId, performance.now()));
  }, [version, world]);
  // Someone clinked your toast: say so (bubbles of people standing together can overlap).
  const [clinked, setClinked] = useState<string | null>(null);
  const clinksSeen = useRef(new Set<string>());
  useEffect(() => {
    for (const answer of clinksForYou(world.bubbles, world.selfId)) {
      const key = `${answer.id}:${answer.at}`;
      if (clinksSeen.current.has(key)) continue;
      clinksSeen.current.add(key);
      const name = world.server.get(answer.id)?.name;
      if (name) {
        setClinked(name);
        playNearby('clink', answer.id);
      }
    }
  }, [version, world, playNearby]);
  useEffect(() => {
    if (!clinked) return;
    const timer = window.setTimeout(() => setClinked(null), 3000);
    return () => window.clearTimeout(timer);
  }, [clinked]);
  useEffect(() => {
    if (!clink) return;
    const timer = window.setTimeout(() => setClink(null), Math.max(0, clink.until - performance.now()));
    return () => window.clearTimeout(timer);
  }, [clink]);

  // Someone near drew a card: offer to draw against them while their card is up (B4).
  const [duel, setDuel] = useState<{ id: string; until: number } | null>(null);
  useEffect(() => {
    setDuel(duelWith(world.bubbles, world.selfId, performance.now()));
  }, [version, world]);
  useEffect(() => {
    if (!duel) return;
    const timer = window.setTimeout(() => setDuel(null), Math.max(0, duel.until - performance.now()));
    return () => window.clearTimeout(timer);
  }, [duel]);
  // Two cards are up: say who won, once (each side works it out from the same two cards).
  const [duelNote, setDuelNote] = useState<string | null>(null);
  const duelsSeen = useRef(new Set<string>());
  useEffect(() => {
    const result = duelResult(world.bubbles, world.selfId);
    const self = world.bubbles.get(world.selfId);
    if (!result || !self) return;
    const key = `${result.id}:${result.at}:${self.at}`;
    if (duelsSeen.current.has(key)) return;
    duelsSeen.current.add(key);
    const name = world.server.get(result.id)?.name;
    if (name) setDuelNote(duelLine(name, result));
  }, [version, world]);
  useEffect(() => {
    if (!duelNote) return;
    const timer = window.setTimeout(() => setDuelNote(null), 5000);
    return () => window.clearTimeout(timer);
  }, [duelNote]);
  /** Say something nearby: typed words, a quick line or an emote (`/wave`): the server's copy, or null. */
  const say = useCallback(async (body: string): Promise<SentMessage | null> => {
    if (!body || !session.current) return null;
    setChatError(null);
    // An emote is a fixed word, so it shows over you on the tap, before the server answers;
    // a toy shows its "rolls a die…" at once and the server's result when it lands.
    const emote = emoteOf(body);
    const toy = emote ? null : toyCommand(body);
    if (emote) world.said(emote.token, performance.now());
    else if (toy) world.pending(toyPendingText(toy), performance.now());
    try {
      const message = await session.current.say(body);
      if (!emote) world.said(message.body, performance.now());
      return message;
    } catch (error) {
      if (emote || toy) world.unsay();
      setChatError(error instanceof Error ? error.message : 'That didn’t send. Try again.');
      return null;
    }
  }, [world]);

  // The photo booth (B9): a photo near you to get in, the one you are in, and its picture.
  const photo = usePhotoBooth(world, say, reducedMotion);

  // Someone came in: queue their arrival card (the world hands each one out once), with a chime.
  useEffect(() => {
    const fresh = world.takeArrivals();
    if (!fresh.length) return;
    setArrivals((queue) => [...queue, ...fresh].slice(-3));
    playSound('arrive');
  }, [version, world]);
  // A toy's result lands near you (yours or someone's within earshot): its sound plays as the
  // result pops in, once per toy.
  const toysHeard = useRef(new Set<string>());
  const toyTimers = useRef(new Set<number>());
  useEffect(() => {
    const timers = toyTimers.current;
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      timers.clear();
    };
  }, []);
  useEffect(() => {
    for (const [id, bubble] of world.bubbles) {
      if (!bubble.toy) continue;
      const key = `${id}:${bubble.at}`;
      if (toysHeard.current.has(key)) continue;
      toysHeard.current.add(key);
      const kind = bubble.toy.kind;
      const timer = window.setTimeout(() => {
        toyTimers.current.delete(timer);
        playNearby(kind, id);
      }, Math.max(0, bubble.at + TOY_REVEAL_MS - performance.now()));
      toyTimers.current.add(timer);
    }
  }, [version, world, playNearby]);
  const arrival = arrivals[0] ?? null;
  useEffect(() => {
    if (!arrival) return;
    const timer = window.setTimeout(() => setArrivals((queue) => queue.slice(1)), ARRIVAL_MS);
    return () => window.clearTimeout(timer);
  }, [arrival]);

  // Screen-edge UI the camera keeps your circle and the default framing clear of.
  useEffect(() => {
    if (view !== 'map') return;
    const measure = () => {
      const map = mapRef.current?.getBoundingClientRect();
      const dock = dockRef.current?.getBoundingClientRect();
      const minimap = minimapRef.current?.getBoundingClientRect();
      const controlsBox = zoomRef.current?.getBoundingClientRect();
      if (!map) return;
      // Portrait phones turn the view a quarter, so the salon's long side runs up the screen.
      const nextYaw = yawFor(window.innerWidth, window.innerHeight);
      if (nextYaw !== yaw.current) {
        yaw.current = nextYaw;
        world.setYaw(nextYaw);
        setTurned(nextYaw !== 0);
      }
      const bottom = dock ? Math.max(EDGE_GAP, map.bottom - dock.top + GROUP_GAP) : EDGE_GAP;
      let top = EDGE_GAP;
      let right = EDGE_GAP;
      // The zoom controls are a row along the top on portrait phones, a column on the right
      // elsewhere; the minimap (when open) takes the top-left corner.
      const above = controlsBox && controlsBox.width >= controlsBox.height;
      if (above) top = Math.max(top, controlsBox.bottom - map.top + GROUP_GAP);
      else if (controlsBox) right = Math.max(right, map.right - controlsBox.left + GROUP_GAP);
      if (minimap && minimap.height > 50 && minimap.width < map.width * 0.6) top = Math.max(top, minimap.bottom - map.top + GROUP_GAP);
      insets.current = { top, right, bottom, left: EDGE_GAP };
      // Zoomed out the minimap is hidden, so the whole zone may use the top too. Below, the chat box
      // and one row of buttons always have their room, whether the buttons are there or not.
      const chat = dockRef.current?.querySelector('.lounge-chat')?.getBoundingClientRect();
      overview.current = {
        top: above ? controlsBox.bottom - map.top + GROUP_GAP : EDGE_GAP,
        right,
        bottom: chat ? map.bottom - chat.top + CHIP_ROW + GROUP_GAP : bottom,
        left: EDGE_GAP,
      };
      const whole = zoom.current <= floor.current;
      floor.current = farFloor({ width: map.width, height: map.height }, overview.current, world.zone.bounds, nextYaw, tiltFor(0, false, isTopDown(world.zone.id)));
      if (whole) zoom.current = floor.current;
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [mapRef.current, dockRef.current, minimapRef.current, zoomRef.current]) if (element) observer.observe(element);
    return () => observer.disconnect();
  }, [view, world, level, minimapOpen, selection, state.nearSpot, state.nearPerson, state.seated]);

  /** The default view: you and the nearest table, inside the safe area. */
  const fit = useCallback(() => {
    const map = mapRef.current?.getBoundingClientRect();
    if (!map) return;
    const viewport = { width: map.width, height: map.height };
    const ppu = defaultZoom(window.innerWidth);
    const self = world.position;
    // From above, the landmark is what the room is about: near it, both of you are in view, even
    // if a phone has to step back a little for that.
    const above = isTopDown(world.zone.id);
    const near = !above ? nearestSpot(world.zone, self, 40) : Math.hypot(self.x - centre.x, self.z - centre.z) < 10 ? centre : null;
    const least = above && near ? Math.min(ppu, 30) : ppu;
    const r = PERSON_DIAMETER / 2;
    const reach = 2.75;
    const focus = near
      ? {
          minX: Math.min(self.x - r, near.x - reach),
          maxX: Math.max(self.x + r, near.x + reach),
          minZ: Math.min(self.z - r, near.z - reach),
          maxZ: Math.max(self.z + r, near.z + reach),
        }
      : { minX: self.x - 1, maxX: self.x + 1, minZ: self.z - 1, maxZ: self.z + 1 };
    const safe = insets.current;
    const view = { tilt: tiltFor(ppu, false, above), yaw: yaw.current };
    // You and the nearest table when they fit at the default zoom; otherwise you alone.
    const fits = fitToInsets(viewport, safe, focus, { minimum: 0, maximum: ppu, margin: 0.95, view }).ppu >= least;
    const framing = fitToInsets(viewport, safe, fits ? focus : { minX: self.x - 1, maxX: self.x + 1, minZ: self.z - 1, maxZ: self.z + 1 }, {
      minimum: least,
      maximum: ppu,
      margin: 0.95,
      view,
    });
    // The camera follows you; the framing becomes its offset from that.
    const follow = fitToInsets(viewport, safe, { minX: self.x, maxX: self.x, minZ: self.z, maxZ: self.z }, { minimum: framing.ppu, maximum: framing.ppu, view });
    pan.current = { x: framing.target.x - follow.target.x, z: framing.target.z - follow.target.z };
    zoom.current = framing.ppu;
    world.resetLook();
    scene.current?.frameCamera();
    setLevel(levelOf(framing.ppu, farEdge(floor.current)));
  }, [world]);

  const announceZoom = useCallback(() => {
    const next = levelOf(zoom.current, farEdge(floor.current));
    setLevel((previous) => {
      if (previous !== next) setToast(!salon && next === 'far' ? 'Zoomed out: whole space' : levelWords[next]);
      return next;
    });
  }, [salon]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const changeZoom = useCallback(
    (factor: number) => {
      if (scene.current) scene.current.zoomAt(factor);
      else zoom.current = Math.max(floor.current, clampZoom(zoom.current * factor));
      announceZoom();
    },
    [announceZoom],
  );

  // Frame the default view once the map and its insets exist.
  useEffect(() => {
    if (view !== 'map' || status !== 'live') return;
    const timer = window.setTimeout(fit, 120);
    return () => window.clearTimeout(timer);
  }, [view, status, fit]);

  // Walking with the keyboard, and + / − / 0 for zoom, anywhere outside a field or dialog.
  useEffect(() => {
    if (view !== 'map') return;
    const down = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (mapRef.current?.closest('[data-arcade-playing]') || document.querySelector('dialog[open]')) return;
      const typing = typingInto(event.target);
      const onMap = event.target === mapRef.current;
      if (typing && !onMap) return;
      const direction = keyDirections[event.key];
      if (direction) {
        event.preventDefault();
        world.press(direction, true);
        return;
      }
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        changeZoom(1.25);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        changeZoom(0.8);
      } else if (event.key === '0') {
        event.preventDefault();
        fit();
        announceZoom();
      }
    };
    const up = (event: KeyboardEvent) => {
      const direction = keyDirections[event.key];
      if (direction) world.press(direction, false);
    };
    const blur = () => world.releaseKeys();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      world.releaseKeys();
    };
  }, [view, world, changeZoom, fit, announceZoom]);

  const spec = useCallback(() => {
    const now = performance.now();
    const claims = world.claims();
    return buildSceneSpec({
      zone: world.zone,
      selfId: world.selfId || 'self',
      people: world.people(now).map((person) => {
        const body = person.kind === 'self' ? pose(world.motion, reducedMotion) : { lean: 0, bob: 0 };
        return {
          id: person.id,
          name: person.name,
          avatar: person.avatar,
          frame: person.frame,
          photo: person.photo,
          x: person.x,
          z: person.z,
          seated: person.seated,
          self: person.kind === 'self',
          lean: body.lean,
          bob: body.bob,
          speaking: world.bubbles.has(person.id),
          held: person.held,
        };
      }),
      rooms: world.rooms,
      claims,
      ppu: zoom.current,
      edge: farEdge(floor.current),
      selectedId: selectionRef.current.id,
      hoverId: selectionRef.current.hover,
      guestbookLit: guestbookLitRef.current,
      landmarkActive: world.landmarkActive(now),
      path: world.path,
    });
  }, [world, reducedMotion]);

  const visitLandmark = useCallback(() => {
    setExploring(false);
    setSelection(null);
    if (salon) world.walkTo(world.zone.anchors.find((anchor) => anchor.kind === 'hearth')!, reducedMotion || view === 'list');
    else if (!nearLandmark(world.position)) world.walkTo(besideLandmark(world.position), reducedMotion || view === 'list');
  }, [world, reducedMotion, salon, view]);


  const act = useCallback(async () => {
    if (acting || status !== 'live' || !nearLandmark(world.position)) return;
    setActing(true);
    try {
      await say(place.token);
    } finally {
      setActing(false);
    }
  }, [acting, status, world, place.token, say]);
  const openLandmark = useCallback(() => {
      if (nearLandmark(world.position)) {
        setSelection(null);
        void act();
      } else visitLandmark();
  }, [act, visitLandmark, world]);

  const onPick = useCallback(
    (pick: ScenePick) => {
      if (pick.kind === 'landmark') {
        openLandmark();
        return;
      }
      if (pick.kind === 'floor') {
        setSelection(null);
        world.walkTo(pick.point, reducedMotion);
        return;
      }
      if (pick.kind === 'anchor') {
        const anchor = world.zone.anchors.find((entry) => entry.id === pick.anchor);
        if (anchor) world.walkTo(anchor, reducedMotion);
        setSelection(null);
        return;
      }
      if (pick.kind === 'table') {
        world.approach(pick.spot, reducedMotion);
        setSelection(world.roomAt(pick.spot) ? { kind: 'table', spot: pick.spot } : null);
        return;
      }
      if (pick.kind === 'guestbook') {
        setSelection({ kind: 'guestbook' });
        return;
      }
      if (pick.kind === 'spot') {
        setSelection(null);
        world.walkTo(pick.at, reducedMotion);
        return;
      }
      // Conversation circles belong to private parties.
      if (pick.kind === 'circle') return;
      setSelection(pick.kind === 'portal' ? { kind: 'portal' } : { kind: 'person', id: pick.id });
    },
    [world, reducedMotion, openLandmark],
  );
  const onUnavailable = useCallback(() => {
    world.releaseKeys();
    setCanMap(false);
    setView('list');
    setNotice('Map unavailable. You can still play and see who’s here in the list.');
  }, [world]);
  const onSlow = useCallback(() => {
    if (params.get('fallback') === 'off') return;
    setNotice('The map was running slowly on this device, so the lounge is shown as a list.');
    setView('list');
  }, [params]);
  const onReady = useCallback((handle: SceneHandle | null) => {
    scene.current = handle;
  }, []);

  async function submitChat(event: FormEvent) {
    event.preventDefault();
    if (await say(draft.trim())) setDraft('');
  }

  async function sayFromTray(body: string) {
    setTray(false);
    await say(body);
  }

  async function toggleBlock(id: string) {
    const on = !world.blocked.has(id);
    world.block(id, on);
    if (on && selection?.kind === 'person' && selection.id === id) setSelection(null);
    setState(snapshot(world));
    setPending(true);
    try {
      const blocks = on ? await loungeApi.block(id) : await loungeApi.unblock(id);
      world.setBlocked(blocks.map((block) => block.userId));
      void session.current?.refreshPeople(true);
    } catch {
      world.block(id, !on);
    } finally {
      setPending(false);
    }
  }

  async function startTable(spot: string, gameId: string, seats: number) {
    const me = world.profile;
    if (!me) return;
    setStartState({ pending: true, error: null });
    try {
      const started = await loungeApi.startTable(zone, spot, { gameId, capacity: seats, name: me.name, avatar: me.avatar });
      setStartAt(null);
      dock.gameCode = started.room.code;
      router.push(roomPath(started.room));
    } catch (error) {
      setStartState({ pending: false, error: error instanceof Error ? error.message : 'The game could not start. Please try again.' });
      // Someone may have taken the table: show what is there now.
      void dock.session.refreshTables();
    }
  }

  async function signGuestbook(body: string, day: string): Promise<boolean> {
    setBookState({ pending: true, error: null });
    try {
      await loungeApi.sign(zone, body, day);
      await cache.invalidateQueries({ queryKey: guestbookKey(zone) });
      setBookState({ pending: false, error: null });
      return true;
    } catch (error) {
      setBookState({ pending: false, error: error instanceof Error ? error.message : 'That line didn’t save. Try again.' });
      return false;
    }
  }

  async function removeLine(id: string) {
    setBookState({ pending: true, error: null });
    try {
      await loungeApi.unsign(zone, id);
      await cache.invalidateQueries({ queryKey: guestbookKey(zone) });
      setBookState({ pending: false, error: null });
    } catch (error) {
      setBookState({ pending: false, error: error instanceof Error ? error.message : 'That line wasn’t removed. Try again.' });
    }
  }

  function leaveSalon() {
    setLeaving(null);
    leaveDock();
    router.push('/');
  }

  async function sendReport(id: string, reason: Parameters<typeof loungeApi.report>[0]['reason'], note: string) {
    const built = reportRequest({ reason, note }, id, { zone }, world.heard);
    if ('error' in built) {
      setReportState({ pending: false, error: built.error ?? null, sent: false });
      return;
    }
    setReportState({ pending: true, error: null, sent: false });
    try {
      await loungeApi.report(built.request);
      setReportState({ pending: false, error: null, sent: true });
    } catch (error) {
      setReportState({ pending: false, error: error instanceof Error ? error.message : 'That didn’t send. Try again.', sent: false });
    }
  }

  async function removeFromZone(id: string) {
    setPending(true);
    try {
      await loungeApi.kickFromZone(zone, id);
      world.forget(id);
      setSelection(null);
    } finally {
      setPending(false);
    }
  }

  async function removePhotoOf(id: string) {
    setPending(true);
    try {
      await loungeApi.removePhotoOf(id);
      const known = world.server.get(id);
      if (known) world.server.set(id, { ...known, photo: null });
      world.version += 1;
    } finally {
      setPending(false);
    }
  }

  async function ban(id: string, choice: Parameters<typeof banMinutes>[0], reason: string) {
    setBanState({ pending: true, error: null });
    try {
      await loungeApi.banFromZone(zone, id, banMinutes(choice), reason || undefined);
      world.forget(id);
      setBanFor(null);
      setSelection(null);
      setBanState({ pending: false, error: null });
    } catch (error) {
      setBanState({ pending: false, error: error instanceof Error ? error.message : 'That didn’t work. Try again.' });
    }
  }

  const failed = (error: unknown) => (error instanceof Error ? error.message : 'That didn’t load. Try again.');

  async function loadLists(moderator: boolean) {
    setLists((current) => ({ ...current, blockedError: null, moderationError: null }));
    try {
      const blocked = await loungeApi.blocks();
      setLists((current) => ({ ...current, blocked }));
    } catch (error) {
      setLists((current) => ({ ...current, blockedError: failed(error) }));
    }
    if (!moderator) return;
    try {
      const [bans, reports] = await Promise.all([loungeApi.zoneBans(zone), loungeApi.reports()]);
      setLists((current) => ({ ...current, bans, reports }));
    } catch (error) {
      setLists((current) => ({ ...current, moderationError: failed(error) }));
    }
  }

  async function unblock(id: string) {
    setLists((current) => ({ ...current, pending: id }));
    try {
      const blocked = await loungeApi.unblock(id);
      world.setBlocked(blocked.map((block) => block.userId));
      setState(snapshot(world));
      void session.current?.refreshPeople(true);
      setLists((current) => ({ ...current, blocked, pending: null }));
    } catch (error) {
      setLists((current) => ({ ...current, blockedError: failed(error), pending: null }));
    }
  }

  async function liftBan(id: string) {
    setLists((current) => ({ ...current, pending: id }));
    try {
      await loungeApi.liftZoneBan(zone, id);
      const bans = await loungeApi.zoneBans(zone);
      setLists((current) => ({ ...current, bans, pending: null }));
    } catch (error) {
      setLists((current) => ({ ...current, moderationError: failed(error), pending: null }));
    }
  }

  function changeSettings(next: HapticSettings) {
    setSettings(next);
    saveSettings(next);
    // Game sounds are one choice for the whole site, kept apart from the lounge's own settings.
    if (next.sound !== soundOn) setSounds(next.sound);
  }

  function sayHi() {
    setSelection(null);
    setDraft((current) => current || 'Hi!');
    requestAnimationFrame(() => chatRef.current?.focus());
  }

  const visible = useMemo(
    () => visiblePeople(world.peers.keys(), [...world.server.values()], world.blocked, world.selfId),
    // `version` is how the world says its people changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, world],
  );
  const tables = useMemo(
    () => assignRooms(world.zone.spots, world.rooms).map(({ spot, room }) => ({ spot: spot.id, x: spot.x, z: spot.z, room })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, world],
  );
  // While a table is about to change (waiting for players, or someone sat down at an empty
  // one), read the tables every few seconds instead of every fifteen, so a game someone just
  // started shows up for everyone almost at once.
  const hurry = useMemo(
    () =>
      tablesChangingSoon(
        world.rooms,
        [...world.claims().values()].flatMap((claim) => world.zone.anchors.find((anchor) => anchor.id === claim.anchor)?.spot ?? []),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, world],
  );
  useEffect(() => {
    if (!hurry) return;
    const timer = window.setInterval(() => void session.current?.refreshTables(), TABLES_HURRY_MS);
    return () => window.clearInterval(timer);
  }, [hurry]);
  const placeOf = (id: string) => {
    const peer = world.peers.get(id);
    const anchor = peer?.seat ? world.zone.anchors.find((entry) => entry.id === peer.seat!.anchor) : null;
    const room = anchor?.spot ? world.roomAt(anchor.spot) : null;
    const at = peer?.track.latest;
    const near = !anchor && at ? nearestSpot(world.zone, at, 3.6) : null;
    const seat = anchor ? (anchor.spot ? 'table' : anchor.kind === 'diwan' || anchor.kind === 'hearth' ? anchor.kind : 'other') : null;
    const place = placeLine(seat, room, near ? world.roomAt(near.id) : null);
    // What they hold, in words for the list and screen readers (the map shows it at their side).
    return peer?.held ? `${place} · ${holdingLine(peer.held)}` : place;
  };
  const panelPerson = (id: string): PanelPerson | null => {
    const person = world.server.get(id) ?? (world.demo ? state.people.find((entry) => entry.id === id) : null);
    if (!person) return null;
    return { id, name: person.name, avatar: person.avatar, frame: person.frame, photo: person.photo, place: placeOf(id) };
  };
  const selectedPerson = selection?.kind === 'person' ? panelPerson(selection.id) : null;
  const herePeople = (): HerePerson[] => {
    const entries = visible.map((person) => {
      const peer = world.peers.get(person.id);
      const anchor = peer?.seat ? world.zone.anchors.find((entry) => entry.id === peer.seat!.anchor) : null;
      return { id: person.id, name: person.name, at: peer?.track.latest ?? null, spot: anchor?.spot ?? null };
    });
    const byId = new Map(visible.map((person) => [person.id, person]));
    return whosHere(entries, { at: world.position, spot: state.seatedSpot ?? null, zone: world.zone.id }).map((row) => {
      const person = byId.get(row.id)!;
      return { id: row.id, name: row.name, avatar: person.avatar, frame: person.frame, photo: person.photo, place: placeOf(row.id), group: row.group, inEarshot: row.inEarshot };
    });
  };
  const goTo = (id: string) => {
    const peer = world.peers.get(id);
    const anchor = peer?.seat ? world.zone.anchors.find((entry) => entry.id === peer.seat!.anchor) : null;
    const at = peer?.track.latest;
    setSelection(null);
    if (anchor?.spot) world.approach(anchor.spot, reducedMotion);
    else if (at) world.walkTo(besideOf(world.position, at), reducedMotion);
  };
  const selectedTable = selection?.kind === 'table' ? world.roomAt(selection.spot) : null;
  const reported = reportFor ? panelPerson(reportFor) : null;
  const banned = banFor ? panelPerson(banFor) : null;
  const overlayPeople = useMemo(
    () => state.people.map((person) => ({ id: person.id, name: person.name, self: person.kind === 'self' })),
    [state.people],
  );
  const overlayTables = useMemo(() => world.zone.spots.map((spot) => ({ id: spot.id })), [world]);

  // The contextual chips: one row, the likeliest action filled.
  const seatedRoom = state.seatedSpot ? world.roomAt(state.seatedSpot) : null;
  const nearRoom = state.nearSpot ? world.roomAt(state.nearSpot) : null;
  const nearPerson = state.nearPerson ? panelPerson(state.nearPerson) : null;
  const [joining, setJoining] = useState(false);
  // One tap: you chose your name to enter the salon, so join with it straight away. Anything
  // unusual (no saved name, a full or closed room) opens the join dialog, which explains it.
  const joinTable = async (code: string) => {
    dock.gameCode = code;
    const profile = (await cache.fetchQuery({ queryKey: keys.me, queryFn: () => api.me() }).catch(() => null))?.profile;
    if (!profile?.name) return setJoinCode(code);
    setJoining(true);
    try {
      const room = await api.join(roomInvite(code), profile.name, profile.avatar);
      cache.setQueryData(keys.room(room.id), room);
      playSound('join');
      router.push(roomPath(room));
    } catch {
      setJoinCode(code);
    } finally {
      setJoining(false);
    }
  };
  const join = (room: ListedRoom | null) => {
    if (room && !joining) void joinTable(room.code);
  };
  type ChipAction = 'station' | 'venue' | 'landmark' | 'tarot' | 'join-seated' | 'join-near' | 'stand' | 'sit' | 'say-hi' | 'wave' | 'view' | 'take-table' | 'start' | 'sign-in' | 'watch' | 'game' | 'quick-seat' | 'clink' | 'duel' | 'photo';
  // The game you went to from here: its own table offers it back instead of "Join".
  const yourGame = dock.game;
  const yourTable = (room: ListedRoom | null) => Boolean(room && yourGame && room.code === dock.gameCode);
  // An empty table offers a game; a playing table whose host allows it offers watching.
  const emptySpot = state.seatedTable && !seatedRoom ? state.seatedTable : !state.seated && state.nearSpot && !nearRoom ? state.nearSpot : null;
  const startChip: { label: string; action: ChipAction } | null = emptySpot && !isVenue(zone)
    ? anonymous
      ? { label: 'Sign in to start a game here', action: 'sign-in' }
      : { label: 'Start a game here', action: 'start' }
    : null;
  const hasPlace = (room: ListedRoom) => room.seatsTaken < room.seatsTotal;
  const canWatch = (room: ListedRoom | null) => Boolean(room && room.status === 'playing' && room.watchable !== false);
  const watchable = canWatch(nearRoom) && state.nearSpot !== state.seatedSpot ? nearRoom : null;
  type Chip = { label: string; action: ChipAction; primary?: boolean; pressed?: boolean; hint?: string };
  const chips: Chip[] = [];
  if (!selection) {
    if (state.seated) {
      if (yourTable(seatedRoom)) chips.push({ label: 'Back to your game', action: 'game', primary: true });
      else if (seatedRoom && hasPlace(seatedRoom))
        chips.push({ label: `Join this table · ${seatedRoom.seatsTaken} of ${seatedRoom.seatsTotal}`, action: 'join-seated', primary: true });
      // A full table in play: watch it from your cushion instead.
      else if (seatedRoom && canWatch(seatedRoom)) chips.push({ label: 'Watch', action: 'watch', primary: true });
      if (startChip) chips.push({ ...startChip, primary: true });
      chips.push({ label: 'Stand up', action: 'stand', primary: !seatedRoom && !startChip });
    } else if (nearRoom && state.nearSpot) {
      if (yourTable(nearRoom)) chips.push({ label: 'Back to your game', action: 'game', primary: true });
      else if (hasPlace(nearRoom))
        chips.push({ label: `Join this table · ${nearRoom.seatsTaken} of ${nearRoom.seatsTotal}`, action: 'join-near', primary: true });
      chips.push({ label: 'Sit', action: 'sit' });
      if (watchable) chips.push({ label: 'Watch', action: 'watch', primary: !hasPlace(nearRoom) });
      if (nearPerson) chips.push({ label: `Say hi to ${nearPerson.name}`, action: 'say-hi' });
    } else if (nearPerson) {
      // Friendly things first; mute, block and report are one tap away in their options.
      chips.push({ label: 'Say hi', action: 'say-hi', primary: true });
      chips.push({ label: `Wave to ${nearPerson.name}`, action: 'wave' });
      chips.push({ label: 'Options', action: 'view', hint: `Options for ${nearPerson.name}` });
    } else if (state.nearSpot) {
      if (startChip) chips.push({ ...startChip, primary: true });
      chips.push({ label: 'Sit', action: 'sit' });
    }
  }
  if (yourGame && !selection && !chips.some((chip) => chip.action === 'game'))
    chips.push({ label: 'Back to your game', action: 'game', primary: !chips.some((chip) => chip.primary) });
  // Quick seat: walk to the best open seat at a table calling for players (fewest more needed,
  // then nearest). Offered while you stand away from it, never toward your own game's table.
  const quick = !selection && !state.seated && !yourGame ? world.quickSeat(dock.gameCode ?? null) : null;
  if (quick && quick.spot !== state.nearSpot && chips.length < 4)
    chips.push({
      label: `Quick seat · ${quick.room.gameName}`,
      action: 'quick-seat',
      primary: !chips.some((chip) => chip.primary),
    });
  // Nothing else to offer (you stand alone on the floor): point at a free table, so an empty
  // salon still has a next step. Sitting there offers "Start a game here".
  const freeTable = !isVenue(zone) &&
    !selection && !state.seated && !chips.length && !yourGame
      ? (tables
          .filter((table) => !table.room)
          .sort((a, b) => Math.hypot(a.x - world.position.x, a.z - world.position.z) - Math.hypot(b.x - world.position.x, b.z - world.position.z))[0] ?? null)
      : null;
  if (freeTable) chips.push({ label: 'Take a table', action: 'take-table', primary: true });
  const atVenue = isVenue(zone) && stops[zone].filter((s) => nearStop(state.self, s)).sort((a,b) =>
    Math.hypot(a.approach.x-state.self.x,a.approach.z-state.self.z) - Math.hypot(b.approach.x-state.self.x,b.approach.z-state.self.z)
  )[0];
  const byLandmark = !salon && !state.seated && nearLandmark(state.self);
  if (!selection && !state.seated && !salon && chips.length < 4) {
    const first = byLandmark && !chips.some((chip) => chip.primary && chip.action !== 'take-table');
    if (first) for (const chip of chips) chip.primary = false;
    const option: Chip = { label: byLandmark ? place.act : place.walk, action: 'landmark', primary: first };
    if (first) chips.unshift(option);
    else chips.push(option);
    if (zone === 'stars' && byLandmark && chips.length < 4) chips.push({ label: 'Private Tarot', action: 'tarot' });
  }
  // A room seen from above says what you can do where you stand. Elsewhere the place has a name.
  const doing = atVenue && (isTopDown(zone) ? atVenue.action : atVenue.name);
  if (isVenue(zone) && !selection) {
    if (doing && isTopDown(zone)) for (const chip of chips) chip.primary = false;
    chips.unshift({ label: guideTitle(zone), action: 'venue', primary: !byLandmark && !doing });
    if (doing) chips.unshift({ label: doing, action: 'station', primary: true });
  }
  // Three choices are enough at once. A walk to the landmark, a wave and a quick seat are all
  // one tap away elsewhere, so they give way first.
  for (const action of ['landmark', 'wave', 'quick-seat'] as const) {
    const at = chips.length > 3 ? chips.findIndex((chip) => chip.action === action && !chip.primary) : -1;
    if (at >= 0) chips.splice(at, 1);
  }
  // A toast near you: clinking back comes first while it lasts.
  const clinkPerson = clink && !selection ? panelPerson(clink.id) : null;
  if (clinkPerson) {
    // The moment leads, with one other choice beside it: never two rows of chips on a phone.
    chips.splice(1);
    chips.forEach((chip) => (chip.primary = false));
    chips.unshift({ label: `Clink with ${clinkPerson.name}`, action: 'clink', primary: true });
  }
  // A card drawn near you: drawing against it comes first while it lasts (a toast still wins).
  const duelPerson = duel && !selection && !clinkPerson ? panelPerson(duel.id) : null;
  if (duelPerson) {
    chips.splice(1);
    chips.forEach((chip) => (chip.primary = false));
    chips.unshift({ label: `Draw against ${duelPerson.name}`, action: 'duel', primary: true });
  }
  // A group photo called near you: getting in leads while it counts down (B9).
  const photoHost = photo.offer && !selection ? photo.offer.name : null;
  if (photoHost) {
    chips.splice(1);
    chips.forEach((chip) => (chip.primary = false));
    chips.unshift({ label: `Get in ${photoHost}’s photo`, action: 'photo', primary: true });
  }
  function wholeRoom() {
    pan.current = { x: 0, z: 0 };
    zoom.current = floor.current;
    announceZoom();
  }
  function openStop(stop: Stop) {
    if (stop.id === 'telescope') wholeRoom();
    else setActivity(stop);
  }
  function runChip(action: ChipAction) {
    if (action === 'station' && atVenue) openStop(atVenue);
    else if (action === 'venue') setActivity('guide');
    else if (action === 'landmark') openLandmark();
    else if (action === 'tarot') router.push(gamePath('tarot'));
    else if (action === 'join-seated') join(seatedRoom);
    else if (action === 'join-near') join(nearRoom);
    else if (action === 'stand') world.standUp();
    else if (action === 'game' && yourGame) router.push(yourGame);
    else if (action === 'start' && emptySpot) {
      setStartState({ pending: false, error: null });
      setStartAt(emptySpot);
    } else if (action === 'sign-in') router.push(`/sign-in?next=${encodeURIComponent(loungePath(zone))}`);
    else if (action === 'watch' && (state.nearSpot ?? state.seatedSpot)) router.push(loungePath(zone, (state.nearSpot ?? state.seatedSpot)!));
    else if (action === 'sit' && state.nearSpot) world.approach(state.nearSpot, reducedMotion);
    else if (action === 'quick-seat' && quick) world.approach(quick.spot, reducedMotion);
    else if (action === 'say-hi') sayHi();
    else if (action === 'clink') {
      setClink(null);
      playSound('clink');
      void say('/clink');
    }
    else if (action === 'duel') {
      setDuel(null);
      void say('/draw');
    }
    else if (action === 'wave') void say('/wave');
    else if (action === 'photo') void photo.join();
    else if (action === 'take-table' && freeTable) world.approach(freeTable.spot, reducedMotion);
    else if (action === 'view' && nearPerson) setSelection({ kind: 'person', id: nearPerson.id });
  }

  const here = visible.length + 1;
  const tools = <SpaceTools open={explore} sound={soundOn} />;
  const free = isVenue(zone) ? undefined : tables.find((table) => !table.room);
  const title = salon ? 'the salon' : place.name;

  if (needsName)
    return <NamePrompt title={title} onDone={() => window.location.reload()} />;

  return (
    <div className="lounge-world" data-view={view} data-level={level} data-reduced={reducedMotion || undefined}>
      {!ended && status === 'live' && isVenue(zone) && activity && (
        <VenueGuide zone={zone} world={world} instant={reducedMotion || view === 'list'}
          activity={activity} close={() => setActivity(null)} onServe={setHeld}
          onOverview={view === 'map' ? wholeRoom : undefined} />
      )}
      {!ended && <Arcade world={world} session={dock.session} live={status === 'live'} instant={reducedMotion || view === 'list'}
        open={arcade} toggle={setArcade} send={say} />}
      {photo.flash ? <div className="lounge-photo-flash" aria-hidden="true" /> : null}
      <p className="sr-only" role="status" aria-live="polite">
        {photo.announce}
      </p>
      <header className="lounge-bar">
        <Link
          href="/"
          className="lounge-back"
          aria-label="Back to games"
          onClick={(event) => {
            // Leaving offers the guestbook once a day, unless you signed today; never more.
            const day = localDay();
            const storage = deviceStorage();
            if (status === 'live' && !cache.getQueryData<Guestbook>(guestbookKey(zone, day))?.own && !offeredToday(storage, day)) {
              event.preventDefault();
              markOffered(storage, day);
              setBookState({ pending: false, error: null });
              setLeaving(day);
              return;
            }
            leaveDock();
          }}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span className="lounge-back-text">Games</span>
        </Link>
        <div className="lounge-title">
          <h1>{place.name}</h1>
          <p>
            <button
              type="button"
              className="lounge-here-button"
              aria-haspopup="dialog"
              aria-expanded={selection?.kind === 'here'}
              onClick={() => setSelection(selection?.kind === 'here' ? null : { kind: 'here' })}
            >
              <span className="lounge-count">{here}</span> here<span className="sr-only">: who’s here</span>
            </button>
            {status === 'reconnecting' ? ' · Reconnecting…' : status === 'entering' ? ' · Joining…' : ''}
          </p>
        </div>
        <div className="lounge-bar-actions">
          <Button variant="secondary" onClick={() => setQuickJoin(true)} aria-haspopup="dialog" aria-label="Quick join">
            <Zap size={18} aria-hidden="true" />
            <span className="lounge-quick-text">Quick join</span>
          </Button>
          {canMap ? (
            <Button
              variant="secondary"
              aria-label={view === 'list' ? 'Map view' : 'List view'}
              onClick={() => {
                setSelection(null);
                setNotice(null);
                setView(view === 'list' ? 'map' : 'list');
              }}
            >
              {view === 'list' ? <MapIcon size={18} aria-hidden="true" /> : <LayoutList size={18} aria-hidden="true" />}
              <span className="lounge-toggle-text">{view === 'list' ? 'Map' : 'List'}</span>
            </Button>
          ) : null}
          <button
            type="button"
            className="icon-button"
            aria-label="Lounge settings"
            aria-haspopup="dialog"
            onClick={() => {
              setSettingsOpen(true);
              void loadLists(world.moderator);
            }}
          >
            <Settings size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      {ended ? (
        <main className="lounge-ended">
          <h2>You’ve left {title}</h2>
          <p role="alert">{ended}</p>
          <Link className="button button--primary button--md" href="/">
            Back to games
          </Link>
        </main>
      ) : view === 'map' ? (
        <div
          ref={mapRef}
          className="lounge-map"
          data-toast={toast ? 'true' : undefined}
          tabIndex={0}
          role="application"
          aria-roledescription="map"
          aria-label={`${salon ? 'Salon' : place.name} map. Arrow keys or W A S D walk; Enter opens the table you are next to; plus and minus zoom, 0 fits the view.`}
          aria-describedby="lounge-zoom-level"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && atVenue && doing && event.target === event.currentTarget) {
              event.preventDefault();
              openStop(atVenue);
              return;
            }
            if (event.key === 'Enter' && state.nearSpot && world.roomAt(state.nearSpot)) setSelection({ kind: 'table', spot: state.nearSpot });
            if (event.key === 'Escape') setSelection(null);
          }}
        >
          <Suspense fallback={<p className="lounge-loading">Setting out the cushions…</p>}>
            <SalonScene
              world={world}
              overlay={registry}
              controls={controls}
              spec={spec}
              reducedMotion={reducedMotion}
              onStop={setActivity}
              onPick={onPick}
              onArcade={() => {
                if (status !== 'live') return;
                setSelection(null);
                world.walkTo(cabinetOf(world), reducedMotion);
                setArcade(true);
              }}
              onSlow={onSlow}
              onUnavailable={onUnavailable}
              onZoom={announceZoom}
              maxDpr={Math.min(window.devicePixelRatio || 1, Number(params.get('dpr')) || 2)}
              adaptive={params.get('adapt') !== 'off'}
              hour={hourParam(params.get('hour'))}
              onReady={onReady}
            />
          </Suspense>
          <WorldOverlay registry={registry} people={overlayPeople} tables={overlayTables} />
          <div className="lounge-vignette" aria-hidden="true" />
          {tools}
          {level !== 'far' ? (
            <div ref={minimapRef} className="lounge-minimap-slot">
              <Minimap
                rotated={turned}
                zone={world.zone}
                self={state.self}
                tables={tables}
                open={minimapOpen}
                onToggle={() => setMinimapOpen(!minimapOpen)}
                onWalk={(point) => world.walkTo(point, reducedMotion)}
                onStop={setActivity}
                onTable={(spot) => world.approach(spot, reducedMotion)}
              />
            </div>
          ) : null}
          <div ref={zoomRef} className="lounge-zoom" role="group" aria-label="Zoom">
            {/* A phone has two fingers for zooming. It gets one button: the whole room, and back. */}
            <button
              type="button"
              className="icon-button map-whole"
              aria-label={level === 'far' ? 'Back to you' : 'See the whole room'}
              onClick={() => {
                if (level !== 'far') return wholeRoom();
                fit();
                announceZoom();
              }}
            >
              {level === 'far' ? <LocateFixed size={18} aria-hidden="true" /> : <Scan size={18} aria-hidden="true" />}
            </button>
            <button type="button" className="icon-button map-step" aria-label="Zoom in" onClick={() => changeZoom(1.25)}>
              <Plus size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button map-step"
              aria-label="Fit: back to the default view"
              onClick={() => {
                fit();
                announceZoom();
              }}
            >
              <Maximize size={17} aria-hidden="true" />
            </button>
            <button type="button" className="icon-button map-step" aria-label="Zoom out" onClick={() => changeZoom(0.8)}>
              <Minus size={18} aria-hidden="true" />
            </button>
          </div>
          <p id="lounge-zoom-level" className="sr-only" role="status" aria-live="polite">
            {!salon && level === 'far' ? 'Zoomed out: whole space' : levelWords[level]}
          </p>
          {photo.mine || photo.developing ? (
            <PhotoStatus booth={photo} />
          ) : photo.note ? (
            <p className="lounge-arrival" role="status">
              <span>{photo.note}</span>
            </p>
          ) : arrival ? (
            <div className="lounge-arrival" role="status">
              <span>
                <strong>{arrival.name}</strong> arrived
              </span>
              <button
                type="button"
                className="lounge-arrival-wave"
                onClick={() => {
                  setArrivals((queue) => queue.slice(1));
                  void say('/wave');
                }}
              >
                <Hand size={16} aria-hidden="true" />
                Wave
              </button>
            </div>
          ) : clinked ? (
            <p className="lounge-arrival" role="status">
              <span>
                <strong>{clinked}</strong> clinked your glass
              </span>
            </p>
          ) : duelNote ? (
            <p className="lounge-arrival" role="status">
              <span>{duelNote}</span>
            </p>
          ) : null}
          {toast ? (
            <p className="lounge-toast" aria-hidden="true">
              {toast}
            </p>
          ) : null}
          <JoystickLayer registry={registry} />
        </div>
      ) : (
        <main className="lounge-list" aria-label={`${place.name} as a list`}>
          {tools}
          <div className="space-visits">
            <Button variant="secondary" disabled={status !== 'live'} onClick={() => setArcade(true)}>Last Local arcade</Button>
            {!salon ? (
              <Button variant="secondary" pending={acting} onClick={openLandmark}>
                {byLandmark ? place.act : place.walk}
              </Button>
            ) : null}
            {zone === 'stars' ? <Link className="button button--ghost button--md" href={gamePath('tarot')}>Private Tarot</Link> : null}
            {free && status === 'live' ? (
              anonymous ? <Link className="button button--secondary button--md" href={`/sign-in?next=${encodeURIComponent(loungePath(zone))}`}>Sign in to host a game</Link> :
              <Button variant="secondary" onClick={() => {
                setStartState({ pending: false, error: null });
                setStartAt(free.spot);
              }}>Start a game here</Button>
            ) : null}
            {!salon ? <span role="status">{state.landmark}</span> : null}
          </div>
          <PhotoListLine booth={photo} />
          {notice ? (
            <p className="lounge-notice" role="status">
              {notice}
              {canMap ? (
                <button
                  type="button"
                  className="lounge-text-button"
                  onClick={() => {
                    setNotice(null);
                    setView('map');
                  }}
                >
                  Show the map
                </button>
              ) : null}
            </p>
          ) : null}
          {isVenue(zone) ? <section>
            <VenuePlan zone={zone} layout={world.zone} self={state.self} onStop={setActivity} />
            <Button onClick={() => setActivity('guide')}>{guideTitle(zone)}</Button>
          </section> : <section aria-labelledby="lounge-tables">
            <h2 id="lounge-tables">Tables</h2>
            {world.rooms.length ? (
              <ul className="lounge-rows">
                {world.rooms.map((room) => (
                  <li key={room.code} className="lounge-row">
                    <div className="lounge-row-text">
                      <strong>{room.name}</strong>
                      <span>
                        {room.gameName} · {room.seatsTaken} of {room.seatsTotal} seats taken ·{' '}
                        {room.status === 'playing' ? 'Playing now' : room.result ? resultLine(room.result) : 'Waiting'}
                      </span>
                    </div>
                    <div className="lounge-row-actions">
                      <Button variant="secondary" aria-label={`Join ${room.name}`} onClick={() => void joinTable(room.code)}>
                        Join
                      </Button>
                      {world.spotOf(room.code) ? (
                        <Button
                          variant="ghost"
                          aria-label={`Sit at ${room.name}`}
                          onClick={() => world.approach(world.spotOf(room.code)!, true)}
                        >
                          Sit
                        </Button>
                      ) : null}
                      <Link className="button button--ghost button--md" href={`${gamePath(room.gameId)}?mode=bots`} aria-label={`Play ${room.gameName} now with bots`}>
                        Play now
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="lounge-empty">No games at the tables yet. Sit at any table on the map to start one, or use Quick join to play now.</p>
            )}
          </section>}
          <section aria-labelledby="lounge-people">
            <h2 id="lounge-people">People here ({here})</h2>
            <ul className="lounge-rows">
              <li className="lounge-row">
                <Avatar name={world.profile.name} seed={world.profile.avatar} frame={world.profile.frame} photo={world.profile.photo} size="sm" />
                <div className="lounge-row-text">
                  <strong>{world.profile.name} (you)</strong>
                  <span>{state.seatedSpot && seatedRoom ? `Sitting at ${seatedRoom.gameName}` : state.seated ? 'Sitting' : atVenue ? atVenue.name : 'Walking around'}{held ? ' · ' + holdingLine(held) : ''}</span>
                </div>
                <div className="lounge-row-actions">
                  {state.seated ? (
                    <Button variant="ghost" onClick={() => world.standUp()}>
                      Stand up
                    </Button>
                  ) : null}
                  <Button variant="ghost" aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
                    {world.profile.photo ? 'Your photo' : 'Add photo'}
                  </Button>
                </div>
              </li>
              {visible.map((person) => (
                <li key={person.id} className="lounge-row">
                  <Avatar name={person.name} seed={person.avatar} frame={person.frame} photo={person.photo} size="sm" />
                  <div className="lounge-row-text">
                    <strong>{person.name}</strong>
                    <span>{placeOf(person.id)}</span>
                  </div>
                  <div className="lounge-row-actions">
                    <Button variant="ghost" aria-haspopup="dialog" onClick={() => setSelection({ kind: 'person', id: person.id })}>
                      <span>
                        Options<span className="sr-only"> for {person.name}</span>
                      </span>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <GuestbookHere zone={zone} live={status === 'live'} state={bookState} emphasis="secondary" level={2} onSign={signGuestbook} onRemove={(id) => void removeLine(id)} />
        </main>
      )}

      {ended ? null : (
        <div className="lounge-dock" ref={dockRef}>
          {selectedTable && selection?.kind === 'table' ? (
            <TablePanel
              room={selectedTable}
              seated={state.seatedSpot === selection.spot}
              onClose={() => setSelection(null)}
              onJoin={() => void joinTable(selectedTable.code)}
              onSit={() => world.approach(selection.spot, reducedMotion)}
              watchHref={selectedTable.status === 'playing' && selectedTable.watchable !== false ? loungePath(zone, selection.spot) : null}
            />
          ) : null}
          {selectedPerson ? (
            <PersonPanel
              person={selectedPerson}
              muted={world.muted.has(selectedPerson.id)}
              blocked={world.blocked.has(selectedPerson.id)}
              moderator={world.moderator}
              pending={pending}
              onClose={() => setSelection(null)}
              onMute={() => {
                world.mute(selectedPerson.id, !world.muted.has(selectedPerson.id));
                setState(snapshot(world));
              }}
              onBlock={() => void toggleBlock(selectedPerson.id)}
              onReport={() => {
                setReportState({ pending: false, error: null, sent: false });
                setReportFor(selectedPerson.id);
              }}
              onRemove={() => void removeFromZone(selectedPerson.id)}
              onRemovePhoto={() => void removePhotoOf(selectedPerson.id)}
              onBan={() => {
                setBanState({ pending: false, error: null });
                setBanFor(selectedPerson.id);
              }}
              onSayHi={sayHi}
            />
          ) : null}
          {selection?.kind === 'here' ? (
            <WhosHerePanel salon={salon}
              people={herePeople()}
              waved={waved}
              onClose={() => setSelection(null)}
              onWave={() => {
                setWaved(true);
                void say('/wave');
              }}
              onGoTo={goTo}
              onOptions={(id) => setSelection({ kind: 'person', id })}
            />
          ) : null}
          {selection?.kind === 'portal' ? (
            <section className="lounge-panel" role="dialog" aria-modal="false" aria-labelledby="lounge-portal-title">
              <div className="lounge-panel-heading">
                <h2 id="lounge-portal-title">
                  <DoorOpen size={18} aria-hidden="true" /> Doorway
                </h2>
                <Button variant="ghost" onClick={() => setSelection(null)}>
                  Close
                </Button>
              </div>
              <Button variant="secondary" onClick={explore} aria-haspopup="dialog">{world.zone.portal.label}</Button>
              <GuestbookHere zone={zone} live={status === 'live'} state={bookState} onSign={signGuestbook} onRemove={(id) => void removeLine(id)} />
            </section>
          ) : null}
          {selection?.kind === 'guestbook' ? (
            <Panel
              title={
                <>
                  <BookOpen size={18} aria-hidden="true" /> Guestbook
                </>
              }
              titleId="lounge-guestbook-title"
              onClose={() => setSelection(null)}
            >
              <GuestbookHere zone={zone} live={status === 'live'} state={bookState} heading={false} onSign={signGuestbook} onRemove={(id) => void removeLine(id)} />
            </Panel>
          ) : null}
          {chips.length && view === 'map' && !tray ? (
            <div className="lounge-chips" role="group" aria-label="Nearby actions">
              {chips.map((chip) => (
                <Button
                  key={chip.label}
                  variant={chip.primary ? 'primary' : 'secondary'}
                  aria-pressed={chip.pressed}
                  aria-label={chip.hint}
                  pending={chip.action === 'landmark' ? acting : joining && (chip.action === 'join-seated' || chip.action === 'join-near')}
                  onClick={() => runChip(chip.action)}
                >
                  {chip.label}
                </Button>
              ))}
            </div>
          ) : null}
          {tray ? (
            <div
              id="lounge-tray"
              className="lounge-tray"
              role="group"
              aria-label="Reactions, toys and quick lines"
            >
              <div className="lounge-tray-emotes">
                {TRAY_EMOTES.map((emote) => (
                  <button
                    key={emote.id}
                    type="button"
                    className="lounge-tray-emote"
                    onClick={() => void sayFromTray(emote.token)}
                  >
                    <span className="lounge-sprite" data-badge={emote.id} aria-hidden="true" />
                    <span>{emote.label}</span>
                  </button>
                ))}
              </div>
              <div className="lounge-tray-toys" role="group" aria-label="Play something">
                {TOYS.map((toy) => (
                  <button
                    key={toy.command}
                    type="button"
                    className="lounge-tray-emote"
                    onClick={() => void sayFromTray(toy.command)}
                  >
                    <span className="lounge-sprite" data-prop={TOY_PROPS[toy.command]} aria-hidden="true" />
                    <span>{toy.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className="lounge-tray-emote"
                  disabled={Boolean(photo.mine) || photo.pending}
                  onClick={() => {
                    setTray(false);
                    void photo.call();
                  }}
                >
                  <span className="lounge-sprite" data-badge="photo" aria-hidden="true" />
                  <span>Group photo</span>
                </button>
              </div>
              <div className="lounge-tray-toys lounge-tray-drinks" role="group" aria-label="Something to hold">
                {DRINKS.map((drink) => (
                  <button
                    key={drink.id}
                    type="button"
                    className="lounge-tray-emote"
                    aria-pressed={held === drink.id}
                    onClick={() => {
                      // Tap what you hold to put it down.
                      const next = held === drink.id ? null : drink.id;
                      world.hold(next);
                      setHeld(next);
                    }}
                  >
                    <span className="lounge-sprite" data-drink={drink.id} aria-hidden="true" />
                    <span>{drink.label}</span>
                  </button>
                ))}
              </div>
              <div className="lounge-tray-lines">
                {QUICK_LINES.map((line) => (
                  <button key={line} type="button" className="lounge-tray-line" onClick={() => void sayFromTray(line)}>
                    {line}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <form className="lounge-chat" onSubmit={submitChat}>
            <label className="sr-only" htmlFor="lounge-chat-input">
              Say something to people near you
            </label>
            <input
              id="lounge-chat-input"
              ref={chatRef}
              value={draft}
              maxLength={CHAT_LIMIT}
              autoComplete="off"
              enterKeyHint="send"
              placeholder="Say something nearby"
              aria-describedby={chatError ? 'lounge-chat-error' : undefined}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button
              type="button"
              className="icon-button"
              aria-label="Reactions, toys and quick lines"
              aria-expanded={tray}
              aria-controls="lounge-tray"
              onClick={() => setTray((open) => !open)}
            >
              <Smile size={18} aria-hidden="true" />
            </button>
            <button type="submit" className="icon-button" aria-label="Say it" disabled={!draft.trim()}>
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
          {chatError ? (
            <p id="lounge-chat-error" className="lounge-chat-error" role="alert">
              {chatError}
            </p>
          ) : null}
        </div>
      )}

      <PhotoDialog booth={photo} />
      {hostingParty ? (
        <Suspense fallback={<p role="status">Opening party setup…</p>}>
          <HostParty initial={zone} close={() => setHostingParty(false)} />
        </Suspense>
      ) : null}
      {exploring ? <Spaces current={zone} host={anonymous ? null : () => { setExploring(false); setHostingParty(true); }} zones={directory.data ?? []} list={view === 'list'} close={() => setExploring(false)} visit={visitLandmark} game={Boolean(dock.game)} /> : null}
      <Modal open={quickJoin} onOpenChange={setQuickJoin} title="Quick join" wide>
        <Button variant="secondary" disabled={status !== 'live'} className="cab-quick" onClick={() => {
          setQuickJoin(false);
          setArcade(true);
        }}>Last Local arcade</Button>
        <GameLibrary />
      </Modal>
      {leaving !== null ? (
        <LeaveGuestbookDialog
          open
          pending={bookState.pending}
          error={bookState.error}
          onSign={(body) => void signGuestbook(body, leaving).then((saved) => saved && leaveSalon())}
          onLeave={leaveSalon}
          onClose={() => setLeaving(null)}
        />
      ) : null}
      {reported ? (
        <ReportDialog
          open
          name={reported.name}
          anonymous={anonymous}
          pending={reportState.pending}
          error={reportState.error}
          sent={reportState.sent}
          onClose={() => setReportFor(null)}
          onSend={(reason, note) => void sendReport(reported.id, reason, note)}
        />
      ) : null}
      {banned ? (
        <BanDialog
          open
          name={banned.name}
          pending={banState.pending}
          error={banState.error}
          onClose={() => setBanFor(null)}
          onBan={(choice, reason) => void ban(banned.id, choice, reason)}
        />
      ) : null}
      <SettingsDialog
        open={settingsOpen}
        vibration={settings.vibration}
        sound={soundOn}
        canVibrate={canVibrate()}
        onClose={() => setSettingsOpen(false)}
        onChange={(next) => changeSettings(next)}
      >
        <section className="lounge-settings-section" aria-labelledby="lounge-photo-title">
          <h3 id="lounge-photo-title" className="lounge-settings-heading">
            Your photo
          </h3>
          <PhotoField onSaved={({ photo }) => world.setProfile({ ...world.profile, photo })} />
        </section>
        <BlockedPeople people={lists.blocked} error={lists.blockedError} pending={lists.pending} onUnblock={(id) => void unblock(id)} />
        {world.moderator ? (
          <ModerationSection
            bans={lists.bans}
            reports={lists.reports}
            error={lists.moderationError}
            pending={lists.pending}
            banEnds={(until) => banEnds(until)}
            onLift={(id) => void liftBan(id)}
          />
        ) : null}
      </SettingsDialog>
      {startAt ? (
        <StartTableDialog
          open
          cushions={zoneInfo?.tables.find((table) => table.id === startAt)?.cushions ?? 4}
          games={startChoices(zoneInfo?.games ?? [])}
          pending={startState.pending}
          error={startState.error}
          onClose={() => setStartAt(null)}
          onStart={(gameId, seats) => void startTable(startAt, gameId, seats)}
        />
      ) : null}
      {joinCode ? (
        <RoomDialog
          open
          mode="join"
          invite={joinCode}
          onOpenChange={(open) => {
            if (!open) {
              setJoinCode(null);
              void cache.invalidateQueries({ queryKey: keys.me });
            }
          }}
        />
      ) : null}
    </div>
  );
}

/** Entering needs a display name (as at any table); guests choose one here. */
function NamePrompt({ title, onDone }: { title: string; onDone: () => void }) {
  // The card arrives with a name already in it, so nobody faces an empty box; change it or
  // ask for another. (The lounge only ever renders in the browser, so one pick is enough.)
  const [name, setName] = useState(() => funName(Math.random(), Math.random()));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <main className="lounge-ended lounge-welcome">
      <h1>Welcome to {title}</h1>
      <p>People near you see your name above your circle. Here’s one to start with; change it if you like.</p>
      <form
        className="lounge-name-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          try {
            await api.profile(name.trim(), 0);
            onDone();
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'That name didn’t save.');
            setPending(false);
          }
        }}
      >
        <label htmlFor="lounge-name" className="lounge-field-label">
          Your name
        </label>
        <div className="lounge-name-row">
          <input id="lounge-name" className="lounge-input" value={name} maxLength={24} autoComplete="nickname" onChange={(event) => setName(event.target.value)} />
          <Button type="button" variant="secondary" onClick={() => setName(funName(Math.random(), Math.random()))}>
            <Shuffle size={16} aria-hidden="true" />
            Another
          </Button>
        </div>
        {error ? (
          <p className="error-note" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" pending={pending} disabled={!name.trim()}>
          Enter {title}
        </Button>
      </form>
    </main>
  );
}
