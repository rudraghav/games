'use client';
import type { Drink } from './model/drinks';
import VenuePlan from './VenuePlan';
import { canOfferMap } from './map-surface';
import { VenueGuide, guideTitle, isTable, useWhere, type Activity } from './VenueGuide';
import { createDestinationAudio } from './destination-audio';
import { isTopDown } from './model/top-down';
import { isVenue, nearStop, stops, type Stop } from './model/venues';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Coffee,
  DoorOpen,
  Footprints,
  Hand,
  LayoutGrid,
  LayoutList,
  Lock,
  Map as MapIcon,
  Music2,
  MessageCircle,
  Radio,
  Settings2,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { gameById } from '@games/api-client/catalog';
import type {
  CircleCommand,
  HouseTableId,
  Party,
  PartyCircleGroup,
  PartyPulse,
  PartyQuestion,
  PartyRecord,
  PartyTable,
  QuestionCommand,
} from '@games/api-client';
import { Arcade } from './Arcade';
import { LiveFace } from './LiveFace';
import { Avatar, Button } from '@games/ui';
import { setSounds, soundChoice, useSoundsOn } from '@/shared/sound';
import { useMediaQuery } from '@/shared/use-media-query';
import type { Destination } from '@/shared/lounge-path';
import { places } from './model/destinations';
import {
  Visit,
  actionText,
  byObject,
  goForDrink,
  goToObject,
  meet,
  partyWorld,
  position,
  words,
  type Cue,
  type Guest,
  type Self,
} from './model/party-visit';
import { PartyPacing } from './model/party-pacing';
import { PartyVoiceSession, type VoiceDoor } from './model/party-voice';
import { approachPartyTable } from './model/party-stage';
import { chooseTable, titleFor, type Selection, type TableActions } from './model/party-tables';
import { DanceSession, moving } from './model/party-dance';
import { CircleSession, type CircleDoor } from './model/party-circles';
import { CIRCLE_MEMBERS, Goodbyes, formation, stepAside, voiceScope } from './model/party-groups';
import {
  CrowdWatch,
  HostNudge,
  Newcomers,
  SideBySide,
  type Bystander,
  type Nudge,
} from './model/party-offers';
import { QuestionSession, answerSpot, sideAt, type Side } from './model/party-question';
import {
  PartyMusic,
  musicMix,
  records,
  type MusicDoor,
  type PartySpeaker,
} from './model/party-music';
import { DoorWatch, named, welcome, type Away } from './model/party-spaces';
import { HouseSession, gameNames, gamePlaces, type HouseDoor } from './model/house-tables';
import { TeamSession, type RunDoor } from './model/team-run';
import { Disc } from './RecordCrate';
import { PartyQuestion as QuestionCard } from './PartyQuestion';
import './party-floor.css';
import './party-spaces.css';
import './party-circles.css';
import './party-dance.css';
import './party-tables.css';

const Circles = lazy(() => import('./PartyCircles'));
const Dance = lazy(() => import('./PartyDance'));
const Music = lazy(() => import('./PartyMusic'));
const Decks = lazy(() => import('./PartyMusic').then((m) => ({ default: m.PartyDecks })));
const Tables = lazy(() => import('./PartyTables'));
const Rooms = lazy(() => import('./PartySpaces'));
const RoomList = lazy(() => import('./PartySpaces').then((m) => ({ default: m.SpaceList })));

const VoiceControls = lazy(() =>
  import('./PartyVoice').then(({ PartyVoice }) => ({ default: PartyVoice })),
);
const Stage = lazy(() => import('./PartyStage'));
interface Props {
  zone: Destination;
  self: Self;
  /** A way to add your photo, shown until you have one. */
  addPhoto?: ReactNode;
  index: number;
  ownerId: string;
  locked: boolean;
  hangout?: boolean;
  partyLimit?: number;
  partyName?: string;
  waitingGuests?: number;
  doorLabel?: string;
  gameName: string;
  tableStatus?: string;
  gameHref: string;
  mainId?: string;
  playHere?: (id: string) => void;
  backToFloor?: () => void;
  danceEnabled?: boolean;
  circleAction?: CircleDoor;
  voice?: VoiceDoor;
  tableActions?: TableActions;
  music?: MusicDoor;
  /** Sit, throw or stand up at a Frat House table. */
  houseTable?: HouseDoor;
  /** Start, join or leave a Last Local team at this party. */
  teamRun?: RunDoor;
  /** Start, skip or stop Walk your answer. */
  question?: (command: QuestionCommand) => Promise<PartyQuestion>;
  /** Go through a door to another of this party's spaces. */
  onDoor?: (space: Destination) => void;
  /** How you got to this space: through a door, or sent back because yours closed. */
  cameBy?: 'door' | 'closed';
  pulse: (body: PartyPulse, signal: AbortSignal) => Promise<Party>;
  listenForChange?: (wake: () => void) => () => void;
  onFailure: (error: unknown) => void;
  onControls: () => void;
  onRevision: (revision: number) => void;
  /** Beside each guest in the list: a way to become friends. */
  friend?: (id: string, name: string) => ReactNode;
  /** Someone's question for you, shown while the floor has nothing more urgent to say. */
  asking?: (here: readonly string[]) => ReactNode;
}

type Notice = {
  message: string;
  who?: string;
  dancer?: string;
  offerSound?: true;
  door?: Destination;
  play?: HouseTableId;
  team?: string;
  /** You have just come in: the next person you tap gets a wave. */
  greet?: true;
  waveBack?: string;
  /** People the host has not met yet. */
  arrived?: readonly string[];
  /** An invitation into a circle. */
  accept?: string;
  /** Someone standing beside you, who could start a circle with you. */
  beside?: string;
  /** Someone in your crowded circle, for a smaller one. */
  split?: string;
  /** Another circle, once you leave yours. */
  swap?: string;
  nudge?: Nudge;
};
/** How long something with a button stays up. */
const waitFor = (notice: Notice) => {
  const { message, ...offer } = notice;
  if (notice.offerSound || notice.nudge) return 20_000;
  if (notice.greet) return 16_000;
  return message && Object.keys(offer).some((key) => key !== 'dancer') ? 12_000 : 4700;
};
const never = () => () => undefined;
/** Read when something is tapped, never while drawing. */
const clock = () => performance.now();

/** The party scene only sees the current occupants. Invitations, table chat and game data stay outside. */
export default function PartyFloor({
  zone,
  self,
  index,
  ownerId,
  locked,
  hangout = false,
  partyLimit = 30,
  partyName,
  waitingGuests = 0,
  doorLabel = 'Invite only',
  gameName,
  tableStatus = 'Your game',
  gameHref,
  mainId,
  playHere,
  backToFloor,
  pulse,
  listenForChange,
  danceEnabled = false,
  circleAction,
  voice,
  tableActions,
  onFailure,
  onControls,
  onRevision,
  friend,
  asking,
  addPhoto,
  music,
  houseTable,
  teamRun,
  question,
  onDoor,
  cameBy,
}: Props) {
  // Everyone comes in by the door, where the others can see them arrive.
  const [visit] = useState(() => new Visit(partyWorld(zone, self, index, true), zone));
  const { world } = visit;
  const playing = !!backToFloor;
  // A photo added at the party shows on your own circle at once.
  useEffect(() => {
    if (world.profile.photo !== self.photo)
      world.setProfile({ ...world.profile, photo: self.photo });
  }, [world, self.photo]);
  useEffect(() => {
    if (playing) world.park();
  }, [world, playing]);
  const [session] = useState(() => new PartyVoiceSession(world, voice));
  const [circles] = useState(() => new CircleSession(self.id, circleAction, session.leave));
  const { circle, unread } = useSyncExternalStore(
    circles.subscribe,
    circles.snapshot,
    circles.snapshot,
  );
  const [groups, setGroups] = useState<readonly PartyCircleGroup[]>([]);
  const [questions] = useState(() => new QuestionSession());
  const asked = useSyncExternalStore(questions.subscribe, questions.snapshot, questions.snapshot);
  const [mySide, setMySide] = useState<Side | null>(null);
  const [watch] = useState(() => ({
    goodbyes: new Goodbyes(),
    beside: new SideBySide(),
    crowd: new CrowdWatch(),
    newcomers: new Newcomers(),
    nudge: new HostNudge(),
  }));
  const [arcade, setArcade] = useState(false);
  const [circleOpen, showCircle] = useState(false);
  const [dance] = useState(() => new DanceSession(world));
  const dancing = useSyncExternalStore(dance.subscribe, dance.snapshot, dance.snapshot);
  const [danceOpen, openDance] = useState(false);
  /** On a phone the less used party actions wait behind one button. */
  const [more, showMore] = useState(false);
  const [tunes] = useState(() => new PartyMusic());
  const deck = useSyncExternalStore(tunes.subscribe, tunes.snapshot, tunes.snapshot);
  const record = deck?.record ? records[deck.record] : undefined;
  const [musicOpen, openMusic] = useState(false);
  const [doors] = useState(() => new DoorWatch());
  const arrived = useRef(false);
  const corner = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [spaces, setSpaces] = useState<readonly Destination[]>([]);
  const [elsewhere, setElsewhere] = useState<readonly Away[]>([]);
  const [roomsOpen, openRooms] = useState(false);
  const linked = Boolean(onDoor) && spaces.length > 1;
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const voiceState = useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);
  const speaking = new Set(voiceState.peers.filter((p) => p.speaking).map((p) => p.id));
  if (voiceState.talking) speaking.add(self.id);
  const place = places[zone];
  const host = ownerId === self.id;
  const [mapReady, setMapReady] = useState(() => canOfferMap());
  const [list, setList] = useState(
    () => !mapReady || new URLSearchParams(window.location.search).get('view') === 'list',
  );
  const [tables, setTables] = useState<PartyTable[]>([]);
  const [tablePicker, setPicker] = useState<Selection | null | undefined>(undefined);
  const current = tableActions ? tables.find((t) => t.joined) : undefined;
  const activeTitle = current ? gameById(current.gameId).name : gameName;
  const activeStatus = current?.slot
    ? titleFor(current.slot) +
      ' · ' +
      (current.status === 'playing'
        ? current.mySeat
          ? 'Playing'
          : 'Watching'
        : current.status === 'finished'
          ? 'Round over'
          : 'In lobby')
    : hangout
      ? 'House party'
      : tableStatus;
  const [people, setPeople] = useState<Guest[]>([]);
  const [status, setStatus] = useState<'connecting' | 'live' | 'retrying'>('connecting');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [near, setNear] = useState(() => byObject(zone, world));
  const [activity, setActivity] = useState<Activity>(null);
  // Seen from above, what you can do where you stand gets a button of its own.
  const above = isTopDown(zone) ? stops[zone] : null;
  const station = useWhere(
    world,
    () => above?.find((s) => s.action && nearStop(world.position, s))?.id ?? '',
  );
  const doing = above?.find((s) => s.id === station);
  const [held, setHeld] = useState<Drink | null>(() => world.held);
  const [pending, setPending] = useState(false);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const sound = useSoundsOn();
  const cue = useRef<{ kind: Cue; to?: string } | null>(null);
  /** A tip that let something more friendly go first. */
  const waiting = useRef<Notice | null>(null);
  /** Who you waved at, and when. */
  const waved = useRef(new Map<string, number>());
  const offered = useRef('');
  const [pacing] = useState(() => new PartyPacing());
  const schedulePulse = useRef<(() => void) | null>(null);
  const [house] = useState(() =>
    houseTable && isVenue(zone) && stops[zone].some((s) => isTable(s.id))
      ? new HouseSession(self.id, houseTable)
      : null,
  );
  const houseOpen = useSyncExternalStore(
    house?.subscribe ?? never,
    () => house?.snapshot().open ?? null,
    () => null,
  );
  const [team] = useState(() => (teamRun ? new TeamSession(self.id, teamRun) : null));
  const previousTableView = useRef(playing);
  useEffect(() => {
    if (previousTableView.current === playing) return;
    previousTableView.current = playing;
    // A side game may have changed seats without bumping the parent version.
    pacing.wake();
    schedulePulse.current?.();
  }, [playing, pacing]);
  const live = status === 'live';
  const hosted = Boolean(music);
  // The map owns sound while mounted. List visits still hear both stages.
  useEffect(() => {
    if (playing || !list || !isVenue(zone) || !sound || !live) return;
    const stages = createDestinationAudio(zone, hosted);
    const listen = () => stages.update(world.position, world.yaw);
    listen();
    const unsubscribe = world.onSpatialChange(listen);
    return () => {
      unsubscribe();
      stages.dispose();
    };
  }, [list, live, playing, sound, world, zone, hosted]);
  // One speaker for the whole visit. It keeps playing quietly while you are in a game.
  const talking = speaking.size > 0;
  const speaker = useRef<PartySpeaker | null>(null);
  const audible = Boolean(music && sound && deck);
  const openSpeaker = useEffectEvent(() => music!.speaker(tunes.position));
  const mix = useEffectEvent(() => {
    const { level, pan } = musicMix(zone, world.position, world.yaw, talking);
    speaker.current?.mix(playing ? Math.min(level, 0.17) : level, playing ? 0 : pan);
  });
  const playRecord = useEffectEvent(() => speaker.current?.play(deck?.record ?? null));
  useEffect(() => {
    if (!audible) return;
    let gone = false;
    void openSpeaker().then(
      (opened) => {
        if (gone) {
          opened.dispose();
          return;
        }
        speaker.current = opened;
        playRecord();
        mix();
      },
      // No Web Audio here. The name of the record still shows.
      () => undefined,
    );
    const timer = window.setInterval(mix, 140);
    return () => {
      gone = true;
      window.clearInterval(timer);
      speaker.current?.dispose();
      speaker.current = null;
    };
  }, [audible]);
  useEffect(() => playRecord(), [deck?.record, deck?.pickId]);
  const hostGuest = people.find((p) => p.id === ownerId);
  const picker = deck?.by
    ? deck.by === self.id
      ? 'Your pick'
      : ([...people, ...elsewhere].find((p) => p.id === deck.by)?.name ?? 'A guest') + '’s pick'
    : undefined;
  async function choose(next: PartyRecord | null) {
    const sent = performance.now();
    tunes.accept(await music!.choose(next), sent, performance.now());
    schedulePulse.current?.();
  }

  // An open circle talks on the floor, so its voice is the floor's voice.
  const scope = voiceScope(circle);
  const circleNames = scope
    ? circle!.memberIds
        .filter((id) => id !== self.id)
        .map((id) => people.find((p) => p.id === id)?.name ?? 'Guest')
    : undefined;
  const invitation = circle?.offer && people.find((p) => p.id === circle.offer?.hostId);
  const circleLabel = invitation
    ? 'Invitation from ' + invitation.name
    : unread
      ? 'New message in your circle'
      : circle?.id
        ? circle.memberIds.length + ' in your circle'
        : '';
  useEffect(() => {
    if (circleOpen && circle && unread) circles.read();
  }, [circles, circleOpen, circle, unread]);

  const dancers =
    people.filter((p) => p.id !== self.id && p.dance).length + Number(Boolean(dancing.step));
  useEffect(() => {
    if (!sound) dance.mute();
  }, [sound, dance]);

  const update = useEffectEvent(async (body: PartyPulse, signal: AbortSignal) => {
    const started = Date.now();
    const sent = performance.now();
    const voiceId = session.voiceId;
    const ticket = circles.ticket;
    const next = await pulse(voiceId ? { ...body, voice_id: voiceId } : body, signal);
    if (signal.aborted) return;
    const received = performance.now();
    const events = visit.accept(next, received);
    const talking = next.circles ?? [];
    watch.goodbyes.accept(talking, received);
    setGroups(talking);
    if (host)
      watch.newcomers.accept(
        next.people.flatMap((p) => (p.id === self.id ? [] : p.id)),
        next.elsewhere.map((p) => p.id),
      );
    questions.accept(next.question, sent, received);
    const lead = danceEnabled ? dance.accept(next, sent, received) : undefined;
    circles.accept(next.circle, ticket, sent, received);
    const arriving = !arrived.current;
    arrived.current = true;
    const door = onDoor ? doors.accept(next) : undefined;
    const firstRecord = !tunes.snapshot();
    const newRecord = music ? tunes.accept(next.deck, sent, received) : false;
    session.accept(next, voiceId, started);
    setVoiceAvailable(Boolean(voice && next.voiceAvailable));
    setStatus('live');
    setTables(next.tables ?? []);
    setPeople(next.people);
    setSpaces(next.spaces);
    setElsewhere(next.elsewhere);
    onRevision(next.revision);
    if (lead && !body.cue && !notice && !danceOpen && tablePicker === undefined)
      setNotice({ message: lead.name + ' started dancing.', dancer: lead.id });
    const playing = next.deck?.record && records[next.deck.record].name;
    const others = next.people.length > 1;
    if (arriving && cameBy) {
      const here = welcome(
        zone,
        next.people.filter((p) => p.id !== self.id).map((p) => p.name),
      );
      setNotice({ message: cameBy === 'closed' ? 'That door closed. ' + here : here });
    } else if (arriving && others)
      setNotice({ message: list ? 'Wave to say hello.' : 'Tap someone to wave.', greet: true });
    if (music && playing && firstRecord && soundChoice() === null) {
      const tip = { message: playing + ' is playing.', offerSound: true } as const;
      // Saying hello comes first. The tip waits its turn.
      if (arriving && (others || cameBy)) waiting.current = tip;
      else setNotice(tip);
    } else if (newRecord && next.deck?.by && next.deck.by !== self.id) {
      const who =
        [...next.people, ...next.elsewhere].find((p) => p.id === next.deck?.by)?.name ?? 'Someone';
      setNotice({ message: who + (playing ? ' put on ' + playing + '.' : ' stopped the music.') });
    }
    if (body.cue === 'gather')
      setNotice({
        message:
          next.people.length > 1
            ? 'Your guests can now walk to you.'
            : 'Invite a friend from Party controls to gather here.',
      });
    const game = house?.accept(next, sent, next.people);
    if (game && !(arriving && cameBy)) setNotice(game);
    const gathering = team?.accept(next, sent);
    if (gathering && !(arriving && cameBy)) setNotice(gathering);
    if (door) setNotice(door);
    // A wave from someone leaving a conversation is a goodbye, and only to the people in it.
    const goodbye = events.find((p) => watch.goodbyes.from(p.id)?.includes(self.id));
    const news = events.filter((p) => p.cue !== 'wave' || !watch.goodbyes.from(p.id));
    const event = news.find((p) => p.cue === 'gather') ?? news.find((p) => p.cueForYou) ?? news[0];
    // Where you came out, and why, matters more than a call from before.
    const far = (p: Guest) => Math.hypot(p.x - world.position.x, p.z - world.position.z) > 2.2;
    if (event && !(arriving && cameBy)) {
      // Their answer to your own wave needs no answer.
      if (event.cueForYou) watch.beside.greet(event.id);
      if (event.cueForYou && received - (waved.current.get(event.id) ?? -Infinity) > 60_000)
        setNotice({ message: actionText(event, zone) + '.', waveBack: event.id });
      else
        setNotice({
          message: event.cueForYou ? event.name + ' waves back.' : actionText(event, zone),
          who:
            event.cue === 'gather' || (event.cue === 'wave' && far(event)) ? event.id : undefined,
        });
    } else if (goodbye) setNotice({ message: goodbye.name + ' waves goodbye.' });
    const offer = circles.snapshot().circle?.offer;
    if (offer && offer.id !== offered.current) {
      offered.current = offer.id;
      const name = next.people.find((p) => p.id === offer.hostId)?.name ?? 'Someone';
      setNotice({
        message: next.circle?.id
          ? name + ' is starting a new circle.'
          : name + (offer.memberIds.length > 1 ? ' asks you into a circle.' : ' wants to talk.'),
        accept: offer.id,
      });
    }
    const end = questions.takeEnd();
    if (end) {
      const match = end.match && next.people.find((p) => p.id === end.match!.userId);
      setNotice(
        match
          ? {
              message: `You and ${match.name} agreed ${end.match!.agreed} of ${end.match!.of} times.`,
              who: match.id,
            }
          : { message: 'That was the last question.' },
      );
    }
  });
  const refused = useEffectEvent((error: unknown) => onFailure(error));
  /** Your answer for the server, while you are here and free to walk it. */
  const answering = useEffectEvent(() =>
    playing || houseOpen
      ? undefined
      : questions.answer(performance.now(), world.position, world.pathGoal !== null),
  );
  const grouped = useEffectEvent(() =>
    Boolean(
      session.voiceId || circles.snapshot().circle?.id || houseOpen || questions.snapshot().round,
    ),
  );
  useEffect(() => {
    let timer = 0;
    let current: AbortController | null = null;
    let stopped = false;
    let failures = 0;
    function snapshot() {
      const body = position(world, zone, cue.current?.kind ?? null);
      if (cue.current?.to) body.cue_to = cue.current.to;
      const answer = answering();
      if (answer)
        body.answer = { round_id: answer.roundId, index: answer.index, side: answer.side };
      const table = house?.snapshot().open;
      if (table) body.table = table;
      const step = dance.snapshot().step;
      if (step) body.dance = step;
      return body;
    }
    function schedule() {
      // In-flight changes coalesce into the next fresh snapshot in finally.
      if (stopped || document.hidden || current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, pacing.delay(performance.now(), snapshot(), grouped()));
    }
    async function tick() {
      if (stopped || document.hidden || current) return;
      const body = snapshot();
      const together = grouped();
      const now = performance.now();
      const wait = pacing.delay(now, body, together);
      if (wait > 0) {
        timer = window.setTimeout(tick, wait);
        return;
      }
      const controller = new AbortController();
      current = controller;
      pacing.sent(now, body, together);
      cue.current = null;
      try {
        await update(body, controller.signal);
        failures = 0;
      } catch (error) {
        if (controller.signal.aborted || stopped) return;
        session.interrupt();
        // A queued wave must not reappear seconds later after a reconnect.
        if (cue.current || body.cue) {
          world.unsay();
          setNotice(null);
        }
        cue.current = null;
        setPending(false);
        dance.clear();
        circles.clear();
        questions.clear();
        setGroups([]);
        showCircle(false);
        openDance(false);
        setVoiceAvailable(false);
        const code =
          error && typeof error === 'object' && 'status' in error ? Number(error.status) : 0;
        if ([400, 401, 403, 404, 409, 422].includes(code)) {
          stopped = true;
          setPeople([]);
          world.setPresenceKeys([]);
          world.setPeople([], false);
          setStatus('connecting');
          refused(error);
          return;
        }
        setStatus('retrying');
        failures++;
        pacing.retry(
          performance.now(),
          code === 429 ? 10000 : Math.min(8000, 1200 * 2 ** failures),
        );
        if (failures >= 2) {
          world.setPresenceKeys([]);
          world.setPeople([], false);
          setPeople([]);
          setNotice(null);
        }
      } finally {
        if (!stopped && !controller.signal.aborted && body.cue) setPending(false);
        if (current === controller) current = null;
        if (!controller.signal.aborted) schedule();
      }
    }
    const visibility = () => {
      window.clearTimeout(timer);
      if (document.hidden) {
        session.leave();
        dance.clear();
        tunes.clear();
        circles.clear();
        questions.clear();
        setGroups([]);
        showCircle(false);
        openDance(false);
        openMusic(false);
        openRooms(false);
        setPicker(undefined);
        setTables([]);
        setVoiceAvailable(false);
        current?.abort();
        current = null;
        cue.current = null;
        setPending(false);
        setPeople([]);
        world.setPresenceKeys([]);
        world.setPeople([], false);
        setNotice(null);
        setStatus('connecting');
      } else {
        pacing.resume(performance.now());
        schedule();
      }
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', session.leave);
    window.addEventListener('offline', session.interrupt);
    window.addEventListener('pagehide', dance.clear);
    window.addEventListener('offline', dance.clear);
    window.addEventListener('pagehide', circles.clear);
    window.addEventListener('offline', circles.clear);
    schedulePulse.current = schedule;
    const unsubscribe = dance.subscribe(schedule);
    const look = () => {
      pacing.wake();
      schedule();
    };
    const settle = house?.onChange(look);
    const settleTeam = team?.onChange(look);
    if (team) window.addEventListener('pagehide', team.leave);
    void tick();
    const unlisten = listenForChange?.(() => {
      // A hint can only request the next authorized snapshot. During a request,
      // finally will pick up one queued wake regardless of the number received.
      if (!stopped && !document.hidden && pacing.wake()) schedule();
    });
    return () => {
      stopped = true;
      unlisten?.();
      settle?.();
      settleTeam?.();
      unsubscribe();
      schedulePulse.current = null;
      // An effect restart needs a fresh snapshot even if its first request was aborted.
      pacing.resume(performance.now());
      current?.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', session.leave);
      window.removeEventListener('offline', session.interrupt);
      window.removeEventListener('pagehide', dance.clear);
      window.removeEventListener('offline', dance.clear);
      window.removeEventListener('pagehide', circles.clear);
      window.removeEventListener('offline', circles.clear);
      circles.clear();
      dance.clear();
      session.leave();
      if (team) window.removeEventListener('pagehide', team.leave);
      team?.leave();
    };
  }, [
    world,
    zone,
    session,
    dance,
    circles,
    questions,
    tunes,
    pacing,
    house,
    team,
    listenForChange,
  ]);

  // Local changes bypass the heartbeat. Wait for a visible displacement
  // before sending a walk start, rather than spending a burst on one pixel.
  const sentSide = useRef('');
  const followSide = useEffectEvent(() => {
    const answer = answering();
    const { round } = questions.snapshot();
    setMySide(round ? questions.side(world.position, world.pathGoal !== null) : null);
    const key = answer ? [answer.roundId, answer.index, answer.side].join('/') : '';
    if (!key || key === sentSide.current) return;
    // Changing sides is worth a message at once: the question may be about to close.
    sentSide.current = key;
    if (pacing.wake()) schedulePulse.current?.();
  });
  useEffect(() => {
    let movedAt = -Infinity;
    let stood = world.standing;
    const stopListening = world.onSpatialChange(() => {
      session.mix();
      setNear(byObject(zone, world));
      if (document.hidden) return;
      // A ride moves you all the time. Only what the others are told counts as moving.
      const at = world.standing;
      if (at.x !== stood.x || at.z !== stood.z) movedAt = performance.now();
      stood = at;
      if (pacing.walkingSample(at, grouped())) schedulePulse.current?.();
    });
    const timer = window.setInterval(() => {
      const now = performance.now();
      dance.expire(now);
      circles.expire(now);
      followSide();
      if (list && !playing) world.tick(now, 0.1, true);
      // The stationary path also covers the last fraction of a step, instant
      // jumps, a changed audience and the expiry of a voice lease.
      if (!document.hidden && now - movedAt >= 85 && pacing.observe(world.standing, grouped())) {
        schedulePulse.current?.();
      }
      session.mix();
      setNear(byObject(zone, world));
    }, 140);
    return () => {
      stopListening();
      window.clearInterval(timer);
    };
  }, [world, zone, list, playing, session, dance, circles, pacing]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), waitFor(notice));
    return () => window.clearTimeout(timer);
  }, [notice]);
  // The server moves the round along. Look again as each part of it ends.
  const partEnds = asked.round?.endsAt;
  useEffect(() => {
    if (partEnds === undefined) return;
    const timer = window.setTimeout(
      () => {
        if (pacing.wake()) schedulePulse.current?.();
      },
      Math.max(0, partEnds - performance.now()) + 60,
    );
    return () => window.clearTimeout(timer);
  }, [partEnds, pacing]);
  const fallback = useCallback(() => {
    setList(true);
    setMapReady(false);
    setNotice({ message: 'Map unavailable. You can still join in here.' });
  }, [setList, setMapReady, setNotice]);
  function send(action: Cue, to?: string, said?: Notice) {
    if (!live || pending || cue.current) return;
    cue.current = { kind: action, to };
    schedulePulse.current?.();
    setPending(true);
    world.said(words(action, zone), clock());
    setNotice(
      said ?? {
        message:
          action === 'gather'
            ? 'Calling everyone…'
            : action === 'wave'
              ? 'You wave.'
              : action === 'cheer'
                ? 'You cheer.'
                : 'You ' + place.act.toLowerCase() + '.',
      },
    );
  }
  const instant = reduced || list;
  function waveAt(id: string, back = false) {
    const friend = people.find((p) => p.id === id);
    if (!friend || friend.id === self.id) return;
    waved.current.set(id, clock());
    watch.beside.greet(id);
    send('wave', id, {
      message: 'You wave ' + (back ? 'back ' : '') + 'at ' + friend.name + '.',
      // Beside them already? Then there is nowhere to walk.
      who:
        Math.hypot(friend.x - world.position.x, friend.z - world.position.z) > 2.2 ? id : undefined,
    });
  }
  function welcomeIn(ids: readonly string[]) {
    const [first] = people.filter((p) => ids.includes(p.id));
    if (!first) return setNotice(null);
    meet(world, first, instant);
    waved.current.set(first.id, clock());
    watch.beside.greet(first.id);
    send('wave', ids.length > 1 ? undefined : first.id, {
      message: 'You go over to say hello.',
    });
  }
  /** Circle changes that need no panel. The server decides, and says no in plain words. */
  async function change(command: CircleCommand) {
    const seen = circles.snapshot().circle;
    if (!seen) return false;
    try {
      await circles.act(command, seen);
      schedulePulse.current?.();
      return true;
    } catch (problem) {
      setNotice({
        message:
          problem instanceof Error && problem.name === 'ApiError'
            ? problem.message
            : 'The circle changed. Try again.',
      });
      return false;
    }
  }
  async function joinCircle(hostId: string, leaveFirst = false) {
    const group = groups.find((g) => g.hostId === hostId);
    if (!group || !live) return;
    const names = group.memberIds.map((id) => people.find((p) => p.id === id)?.name ?? 'a guest');
    if (group.memberIds.includes(self.id)) return showCircle(true);
    if (!group.open)
      return setNotice({ message: 'That’s a private circle. Wave, and they can ask you in.' });
    if (group.memberIds.length >= CIRCLE_MEMBERS)
      return setNotice({ message: 'That circle is full.' });
    if (circle?.id && !leaveFirst)
      return setNotice({ message: 'You’re in another circle.', swap: hostId });
    if (leaveFirst && circle?.id && !(await change({ action: 'leave' }))) return;
    if (await change({ action: 'join', targetId: hostId }))
      setNotice({ message: 'You join ' + named(names) + '.' });
  }
  async function splitWith(id: string) {
    const at = { ...world.position };
    if (!(await change({ action: 'split', targetId: id }))) return;
    const spot = stepAside(
      world.zone,
      at,
      people.filter((p) => p.id !== self.id),
    );
    if (spot) world.walkTo(spot, instant);
    const name = people.find((p) => p.id === id)?.name ?? 'your friend';
    setNotice({ message: 'New circle started. ' + name + ' can follow you.' });
  }
  /** Leave without a scene: the goodbye, the way out and the walk are one tap. */
  async function grabDrink() {
    if (!(await change({ action: 'leave' }))) return;
    showCircle(false);
    if (!world.held) {
      world.hold('chai');
      setHeld('chai');
    }
    goForDrink(
      zone,
      world,
      instant,
      people.filter((p) => circle?.memberIds.includes(p.id)),
    );
    send('wave', undefined, { message: 'You wave goodbye and go for a drink.' });
  }
  async function runQuestion(command: QuestionCommand) {
    if (!question || !live) return;
    const sent = clock();
    watch.nudge.rest(sent);
    try {
      const next = await question(command);
      questions.touch(clock());
      questions.settle(next, sent, clock());
      if (command.action === 'start') setNotice(null);
      schedulePulse.current?.();
    } catch (problem) {
      setNotice({
        message:
          problem instanceof Error && problem.name === 'ApiError'
            ? problem.message
            : 'Couldn’t reach the party. Try again.',
      });
    }
  }
  function walkTo(side: Side) {
    questions.press(side);
    if (sideAt(world.position) !== side)
      world.walkTo(
        answerSpot(
          world.zone,
          side,
          world.position,
          people.filter((p) => p.id !== self.id),
          self.id,
        ),
        instant,
      );
    setMySide(side);
  }
  // Take your place on the ring when the circle's membership changes. The host stands still, so
  // every device agrees on the places. Anyone who wandered off is left where they are.
  const members = circle?.id && circle.memberIds.length > 1 ? circle.memberIds.join(' ') : '';
  const before = useRef('');
  const takePlace = useEffectEvent((now: string) => {
    const joined = !before.current.split(' ').includes(self.id);
    before.current = now;
    const ids = now ? now.split(' ') : [];
    const leader = people.find((p) => p.id === ids[0]);
    if (!leader || leader.id === self.id || playing || houseOpen || world.keys.size) return;
    const away = Math.hypot(world.position.x - leader.x, world.position.z - leader.z);
    if (!joined && away > 6) return;
    const place = formation(world.zone, leader, ids.length)[ids.indexOf(self.id)];
    if (place) world.walkTo(place, instant);
  });
  useEffect(() => takePlace(members), [members]);
  // One quiet suggestion at a time, and only while nothing else is being said.
  const suggest = useEffectEvent((now: number) => {
    if (!live || playing || document.hidden) return;
    const occupied = Boolean(
      asked.round ||
      circleOpen ||
      danceOpen ||
      musicOpen ||
      roomsOpen ||
      activity ||
      arcade ||
      tablePicker !== undefined,
    );
    let quiet = occupied || Boolean(notice);
    const say = (next: Notice) => {
      quiet = true;
      setNotice(next);
    };
    const name = (id: string) => people.find((p) => p.id === id)?.name ?? 'your friend';
    // The sound tip can wait. Somebody at the door cannot.
    if (host && !occupied && (!notice || notice.offerSound)) {
      const came = watch.newcomers.take();
      if (came.length) {
        waiting.current ??= notice;
        say({ message: named(came.map(name)) + ' just arrived.', arrived: came });
      }
    }
    if (!quiet && waiting.current) {
      say(waiting.current);
      waiting.current = null;
    }
    const seated = new Set(house?.snapshot().tables.flatMap((t) => t.seats) ?? []);
    const busy = new Set(groups.flatMap((g) => g.memberIds));
    const bystander = (p: Guest): Bystander => ({
      id: p.id,
      x: p.x,
      z: p.z,
      free: !busy.has(p.id) && !p.dance && !seated.has(p.id),
    });
    const others = people.filter((p) => p.id !== self.id).map(bystander);
    const me = {
      id: self.id,
      ...world.position,
      free: Boolean(
        circle && !circle.id && !circle.offer && !dancing.step && !houseOpen && !world.pathGoal,
      ),
    };
    const partner = watch.crowd.look(now, circle, self.id, quiet);
    if (partner) say({ message: 'It’s getting full here.', split: partner });
    const next = watch.beside.look(now, me, others, quiet);
    if (next) say({ message: 'You’re beside ' + name(next) + '.', beside: next });
    if (!host) return;
    const nudge = watch.nudge.look(now, me, others, {
      canAsk: Boolean(question),
      tables: isVenue(zone) ? stops[zone] : undefined,
      freeTables: house
        ? (Object.keys(gameNames) as HouseTableId[]).filter(
            (t) => !house.at(t)?.seats.some(Boolean),
          )
        : [],
      quiet,
    });
    if (!nudge) return;
    watch.nudge.rest(now);
    say({
      message:
        nudge.kind === 'table'
          ? nudge.near + ' friends are by the ' + gamePlaces[nudge.table] + '.'
          : nudge.free + ' friends are free.',
      nudge,
    });
  });
  useEffect(() => {
    const timer = window.setInterval(() => suggest(performance.now()), 1000);
    const touched = () => questions.touch(performance.now());
    touched();
    window.addEventListener('pointerdown', touched);
    window.addEventListener('keydown', touched);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', touched);
      window.removeEventListener('keydown', touched);
    };
  }, [questions]);
  function openStop(stop: Stop) {
    if (stop.id === 'telescope') return void window.dispatchEvent(new Event('games:overview'));
    if (isTable(stop.id)) house?.look(stop.id);
    setActivity(stop);
  }
  function playAt(table: HouseTableId) {
    const stop = isVenue(zone) && stops[zone].find((s) => s.id === table);
    if (!stop) return;
    world.walkTo(stop.approach, reduced || list);
    setNotice(null);
    house!.join(table);
    setActivity(stop);
  }
  function walk(id: string) {
    const friend = people.find((p) => p.id === id);
    if (!friend || friend.id === self.id) return;
    meet(world, friend, reduced || list);
    session.mix();
    setNotice({ message: (list || reduced ? 'Beside ' : 'Walking to ') + friend.name });
  }
  function walkToTable(slot: number) {
    const started = approachPartyTable(world, slot, reduced || list);
    session.mix();
    setNear(byObject(zone, world));
    setNotice({
      message: started
        ? (reduced || list ? 'Beside ' : 'Walking to ') + titleFor(slot)
        : 'Try a different spot beside this table.',
    });
  }
  function activate() {
    if (byObject(zone, world)) send('landmark');
    else {
      goToObject(zone, world, reduced || list);
      session.mix();
      setNotice({ message: place.walk });
      setNear(byObject(zone, world));
    }
  }
  function joinDance(id: string) {
    const partner = people.find((p) => p.id === id);
    if (!partner?.dance || !dancing.available) return;
    dance.choose(partner.dance);
    walk(id);
    openDance(false);
    setNotice({ message: moving[partner.dance] + ' with ' + partner.name });
  }
  const lead =
    notice?.dancer && dancing.available && !dancing.step
      ? people.find((p) => p.id === notice.dancer && p.dance)
      : undefined;
  const round = !playing && !houseOpen && live && asked.round?.phase !== 'end' ? asked.round : null;
  const invited = notice?.who ? people.find((p) => p.id === notice.who) : undefined;
  const announcement =
    status === 'retrying'
      ? 'Connection lost. Rejoining…'
      : status === 'connecting'
        ? 'Joining the party…'
        : (notice?.dancer && !lead) ||
            (notice?.accept && notice.accept !== circle?.offer?.id) ||
            // One of you is in a circle by now, or the crowd has already thinned out.
            (notice?.beside &&
              groups.some((g) =>
                g.memberIds.some((id) => id === self.id || id === notice.beside),
              )) ||
            (notice?.split && !circle?.memberIds.includes(notice.split)) ||
            // The question has the floor. Only a person asking for you may speak over it.
            (round && !(notice?.accept || notice?.waveBack || notice?.arrived))
          ? undefined
          : notice?.message;
  const nowPlaying =
    music && deck ? (
      <button
        type="button"
        className="party-playing"
        aria-haspopup="dialog"
        aria-label={
          'Music, ' + (record ? record.name + (sound ? ' playing' : ' playing, muted') : 'off')
        }
        onClick={() => openMusic(true)}
      >
        <Disc record={deck.record} turning={Boolean(record && sound)} />
        <span>{record ? record.name : 'No music'}</span>
        {record && !sound ? <VolumeX size={16} /> : null}
      </button>
    ) : null;
  const doorway = linked ? (
    <button
      type="button"
      className="party-doorway"
      aria-haspopup="dialog"
      aria-label={
        'Next door, ' + elsewhere.length + (elsewhere.length === 1 ? ' person' : ' people')
      }
      onClick={() => openRooms(true)}
    >
      <DoorOpen size={16} aria-hidden />
      {elsewhere.length ? elsewhere.length + ' next door' : 'Next door'}
    </button>
  ) : null;
  const other = spaces.filter((id) => id !== zone);
  const mayAsk = Boolean(question) && (host || asked.guestsMayStart);
  const pressSide = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== '1' && event.key !== '2') return;
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.repeat)
      return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
    if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
    event.preventDefault();
    walkTo(event.key === '1' ? 0 : 1);
  });
  const walking = round?.phase === 'ask';
  useEffect(() => {
    if (!walking) return;
    window.addEventListener('keydown', pressSide);
    return () => window.removeEventListener('keydown', pressSide);
  }, [walking]);
  const meetText = invited?.id === ownerId ? 'Walk to host' : 'Walk over';
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name;
  /** The one thing a notice offers to do. Each needs your tap; nothing here acts by itself. */
  function offerLabel(said: Notice) {
    if (said.waveBack) return 'Wave back';
    if (said.arrived) return 'Welcome them';
    if (said.accept) return 'Join';
    if (said.beside && nameOf(said.beside)) return 'Start a circle';
    if (said.split && nameOf(said.split)) return 'Start a new circle with ' + nameOf(said.split);
    if (said.swap) return 'Leave and join';
    if (said.nudge?.kind === 'answer') return 'Start Walk your answer';
    if (said.nudge) return said.nudge.table === 'pool' ? 'Rack a game' : 'Start a game';
  }
  async function takeOffer(said: Notice) {
    setNotice(null);
    if (said.waveBack) waveAt(said.waveBack, true);
    else if (said.arrived) welcomeIn(said.arrived);
    else if (said.accept) {
      if (await change({ action: 'accept', offerId: said.accept }))
        setNotice({ message: 'You join the circle.' });
    } else if (said.beside) {
      const name = nameOf(said.beside) ?? 'them';
      if (await change({ action: 'invite', targetId: said.beside }))
        setNotice({ message: 'You asked ' + name + ' to join you.' });
    } else if (said.split) await splitWith(said.split);
    else if (said.swap) await joinCircle(said.swap, true);
    else if (said.nudge?.kind === 'answer') await runQuestion({ action: 'start' });
    else if (said.nudge) playAt(said.nudge.table);
  }
  const offer = notice ? offerLabel(notice) : undefined;
  return (
    <div
      role={playing ? 'region' : 'main'}
      className="house-floor"
      data-playing={playing || undefined}
      aria-label="Private house party"
    >
      {!playing && live && isVenue(zone) && activity && (
        <VenueGuide
          zone={zone}
          world={world}
          instant={reduced || list}
          activity={activity}
          close={() => setActivity(null)}
          house={house ? { session: house, people } : undefined}
          onOverview={
            list ? undefined : () => window.dispatchEvent(new Event('games:overview'))
          }
          onDance={danceEnabled && dancing.available ? dance.choose : undefined}
          music={
            music && deck ? (
              <Suspense fallback={null}>
                <Decks deck={deck} picker={picker} choose={choose} />
              </Suspense>
            ) : undefined
          }
          onServe={(drink) => {
            setHeld(drink);
            schedulePulse.current?.();
          }}
        />
      )}
      <header className="house-top">
        {backToFloor ? (
          <div className="party-back">
            <Button variant="secondary" onClick={backToFloor}>
              Back to floor
            </Button>
            {voiceAvailable && voiceState.status === 'live' && (
              <strong>{scope ? 'Circle voice' : 'Nearby voice'}</strong>
            )}
          </div>
        ) : (
          <div className="house-heading">
            <p>
              {locked ? <Lock size={14} /> : <Unlock size={14} />}Private party ·{' '}
              {locked ? 'Locked' : doorLabel}
            </p>
            <h1>{place.name}</h1>
          </div>
        )}
        <div className="house-switches">
          {!playing && (
            <Arcade
              world={world}
              live={live}
              instant={reduced || list}
              open={arcade}
              toggle={setArcade}
              voice={voiceState.status === 'live'}
              circle={circle}
              team={team ?? undefined}
              send={async (text) => {
                if (!circle?.id) return null;
                await circles.act({ action: 'send', text }, circle);
                const next = circles.snapshot().circle;
                const note = next?.notes.find(
                  (n) =>
                    n.userId === self.id &&
                    n.text === text &&
                    !circle.notes.some((old) => old.id === n.id),
                );
                if (next?.id !== circle.id || !note) return null;
                return { id: note.id, body: text, userId: self.id, sentAt: Date.now() / 1000 };
              }}
            />
          )}
          {voiceAvailable && (
            <Suspense fallback={null}>
              <VoiceControls
                key={scope ?? 'floor'}
                circleNames={circleNames}
                status={voiceState.status}
                error={voiceState.error}
                peers={voiceState.peers}
                playbackBlocked={voiceState.playbackBlocked}
                join={async (headphones) => {
                  await session.join(scope, headphones);
                  if (session.voiceId) schedulePulse.current?.();
                }}
                leave={session.leave}
                toggleMute={session.toggleMute}
                toggleCamera={session.toggleCamera}
                cameraAvailable={voiceState.cameraAvailable}
                showCamera={session.showCamera}
                hideCamera={session.hideCamera}
                resumeAudio={session.resumeAudio}
                publish={session.publish}
                onTalking={session.onTalking}
              />
            </Suspense>
          )}
          {!playing && (
            <button
              type="button"
              className="icon-button"
              aria-label="Party sounds"
              title="Party sounds"
              aria-pressed={sound}
              onClick={() => setSounds(!sound)}
            >
              {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          )}
          {!playing && !self.photo && !voiceState.faces.has(self.id) ? addPhoto : null}
          {mapReady && !playing ? (
            <button
              type="button"
              className="icon-button"
              onClick={() => setList(!list)}
              aria-label={list ? 'Map view' : 'List view'}
              title={list ? 'Map view' : 'List view'}
            >
              {list ? <MapIcon size={18} /> : <LayoutList size={18} />}
            </button>
          ) : null}
          <Button
            variant="secondary"
            aria-label="Party controls"
            aria-haspopup="dialog"
            onClick={onControls}
          >
            {waitingGuests > 0 && (
              <b
                className="party-knock"
                role="status"
                aria-label={waitingGuests + ' waiting to join'}
              >
                {waitingGuests}
              </b>
            )}
            <Settings2 size={17} />
            <span>Party controls</span>
          </Button>
        </div>
      </header>
      {!playing && (
        <>
          <div className="house-body" data-asking={round ? true : undefined}>
            <section className="house-scene" aria-label={place.name}>
              {list ? (
                <div className="house-list">
                  <p className="eyebrow">{people.length} here</p>
                  <h2>{place.landmark}</h2>
                  {nowPlaying}
                  <p className="muted">
                    {place.games} · {place.sound}
                  </p>
                  {linked ? (
                    <section aria-label="Rooms at this party">
                      <h3>Rooms at this party</h3>
                      <Suspense fallback={null}>
                        <RoomList
                          spaces={spaces}
                          current={zone}
                          self={self}
                          people={people}
                          elsewhere={elsewhere}
                          live={live}
                          go={onDoor!}
                        />
                      </Suspense>
                    </section>
                  ) : null}
                  {isVenue(zone) && live && (
                    <VenuePlan
                      zone={zone}
                      layout={world.zone}
                      self={world.position}
                      onStop={setActivity}
                    />
                  )}
                  {groups.length ? (
                    <section aria-label="Circles">
                      <h3>Circles</h3>
                      <ul>
                        {groups.map((group) => {
                          const mine = group.memberIds.includes(self.id);
                          return (
                            <li key={group.hostId}>
                              {group.open ? (
                                <Users size={18} aria-hidden />
                              ) : (
                                <Lock size={18} aria-hidden />
                              )}
                              <div>
                                <strong>
                                  {named(
                                    group.memberIds.map((id) =>
                                      id === self.id
                                        ? 'You'
                                        : (people.find((p) => p.id === id)?.name ?? 'A guest'),
                                    ),
                                  )}
                                </strong>
                                <small>
                                  {group.memberIds.length}
                                  {group.open ? ' talking · Open to join' : ' talking · Private'}
                                </small>
                              </div>
                              {mine || (group.open && group.memberIds.length < CIRCLE_MEMBERS) ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={!live}
                                  onClick={() => void joinCircle(group.hostId)}
                                >
                                  {mine ? 'Open' : 'Join'}
                                </Button>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ) : null}
                  <ul>
                    {people.map((person) => (
                      <li key={person.id}>
                        {voiceState.faces.has(person.id) ? (
                          <LiveFace
                            stream={voiceState.faces.get(person.id)!}
                            mirrored={person.id === self.id}
                            label={
                              person.id === self.id ? 'Your camera' : person.name + ' on camera'
                            }
                          />
                        ) : (
                          <Avatar
                            name={person.name}
                            seed={person.avatar}
                            frame={person.frame}
                            photo={person.photo}
                            size="sm"
                          />
                        )}
                        <div>
                          <strong>{person.id === self.id ? 'You' : person.name}</strong>
                          <small>
                            {[
                              person.id === ownerId ? 'Host' : 'Guest',
                              speaking.has(person.id) ? 'Speaking' : '',
                              dancing.available && person.id === self.id && dancing.step
                                ? moving[dancing.step]
                                : '',
                              dancing.available && person.id !== self.id && person.dance
                                ? moving[person.dance]
                                : '',
                              person.held ? 'Holding ' + person.held : '',
                              person.cue ? actionText(person, zone) : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
                        </div>
                        {person.id !== self.id ? (
                          <div className="house-guest-actions">
                            {friend?.(person.id, person.name)}
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={'Wave at ' + person.name}
                              title={'Wave at ' + person.name}
                              disabled={!live || pending}
                              onClick={() => waveAt(person.id)}
                            >
                              <Hand size={18} />
                            </button>
                            <Button variant="secondary" size="sm" onClick={() => walk(person.id)}>
                              Walk over
                            </Button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Suspense fallback={<p className="house-loading">Opening {place.name}…</p>}>
                  <Stage
                    key={zone}
                    world={world}
                    zone={zone}
                    sound={sound}
                    hosted={hosted}
                    speaking={speaking}
                    faces={voiceState.faces}
                    reducedMotion={reduced}
                    onStop={setActivity}
                    onSlow={fallback}
                    onLandmark={activate}
                    tables={tableActions ? tables : undefined}
                    onTable={(slot) => {
                      if (!tableActions) window.location.assign(gameHref);
                      else if (live && (tables.length || hangout))
                        setPicker(chooseTable(tables, slot));
                    }}
                    onPerson={(id) => (notice?.greet ? waveAt(id) : walk(id))}
                    circles={groups}
                    talk={() => ({ circles: groups, round, side: mySide })}
                    onCircle={(id) => void joinCircle(id)}
                    corner={corner}
                    foot={foot}
                    wide={Boolean(round)}
                    door={
                      linked
                        ? {
                            sign: other.length === 1 ? places[other[0]].name : 'Other rooms',
                            open: () => openRooms(true),
                          }
                        : undefined
                    }
                  />
                </Suspense>
              )}
              {!list ? (
                <div ref={corner} className="party-corner" data-linked={linked || undefined}>
                  <button
                    type="button"
                    className="house-count"
                    onClick={() => setList(true)}
                    aria-label={
                      'See guests, ' +
                      people.length +
                      ' here' +
                      (linked ? ', ' + elsewhere.length + ' next door' : '')
                    }
                  >
                    <Users size={16} />
                    {people.length} here
                    {linked ? <span>· {elsewhere.length || ''} next door</span> : null}
                  </button>
                  {doorway}
                  {nowPlaying}
                </div>
              ) : null}
              <div ref={foot} className="house-foot">
                {/* On a phone the thing to do where you stand floats over it (CSS hides it elsewhere). */}
                {doing && live && !list && !round ? (
                  <Button className="house-near" onClick={() => openStop(doing)}>
                    {doing.action}
                  </Button>
                ) : near && live && !list && !round ? (
                  <Button className="house-near" disabled={pending} onClick={activate}>
                    {place.act}
                  </Button>
                ) : null}
                <div className="house-announcement" role="status">
                  {/* A person's question comes before the tip about sound, which waits behind it. */}
                  {live && (!announcement || notice?.offerSound)
                    ? asking?.(people.map((person) => person.id))
                    : null}
                  {announcement ? (
                    <div>
                      <span>{announcement}</span>
                      {lead && live ? (
                        <Button size="sm" variant="secondary" onClick={() => joinDance(lead.id)}>
                          Join dance
                        </Button>
                      ) : null}
                      {notice?.offerSound && live ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setSounds(true);
                            setNotice(null);
                          }}
                        >
                          Turn on sound
                        </Button>
                      ) : null}
                      {notice?.door && linked && spaces.includes(notice.door) && live ? (
                        <Button size="sm" variant="secondary" onClick={() => onDoor!(notice.door!)}>
                          Go in
                        </Button>
                      ) : null}
                      {notice?.play && live ? (
                        <Button size="sm" variant="secondary" onClick={() => playAt(notice.play!)}>
                          Play
                        </Button>
                      ) : null}
                      {notice?.team && team && live ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setNotice(null);
                            // The cabinet shows the connection being made, or why it was not.
                            setArcade(true);
                            void team.enter(notice.team);
                          }}
                        >
                          Join
                        </Button>
                      ) : null}
                      {invited && live ? (
                        <Button size="sm" variant="secondary" onClick={() => walk(invited.id)}>
                          {meetText}
                        </Button>
                      ) : null}
                      {notice && offer && live ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pending}
                          onClick={() => void takeOffer(notice)}
                        >
                          {offer}
                        </Button>
                      ) : null}
                      {notice?.nudge && live ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="friend-later"
                          onClick={() => {
                            watch.nudge.rest(performance.now());
                            setNotice(null);
                          }}
                        >
                          Not now
                        </Button>
                      ) : notice && live ? (
                        <button
                          className="icon-button"
                          aria-label="Dismiss"
                          onClick={() => setNotice(null)}
                        >
                          <X size={16} />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {round ? (
                  <QuestionCard
                    round={round}
                    side={mySide}
                    walk={walkTo}
                    skip={
                      round.canRun
                        ? () =>
                            void runQuestion({
                              action: 'skip',
                              roundId: round.id,
                              index: round.index,
                            })
                        : undefined
                    }
                    stop={
                      round.canRun
                        ? () => void runQuestion({ action: 'stop', roundId: round.id })
                        : undefined
                    }
                  />
                ) : null}
              </div>
            </section>
            <aside className="house-console" aria-label="Party actions">
              <div className="house-group">
                <h2>{place.landmark}</h2>
                <p>
                  {place.sound} · {sound ? 'Sound on' : 'Sound off'}
                  {voiceState.status === 'live'
                    ? ' · ' + voiceState.peers.length + (scope ? ' in circle voice' : ' in earshot')
                    : ''}
                </p>
              </div>
              <div
                className="house-actions"
                data-dance={dancing.available || undefined}
                data-circle={circle ? true : undefined}
                data-ask={mayAsk || undefined}
                data-more={more || undefined}
                data-near={(near && !doing && !round && !list) || undefined}
              >
                {doing && (doing.id !== 'telescope' || !list) && (
                  <Button
                    className={list ? undefined : 'house-here'}
                    disabled={!live}
                    onClick={() => openStop(doing)}
                  >
                    {doing.action}
                  </Button>
                )}
                {isVenue(zone) && (
                  <Button disabled={!live} onClick={() => setActivity('guide')}>
                    {guideTitle(zone)}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  className="house-extra house-landmark"
                  disabled={!live || (near && pending)}
                  onClick={activate}
                >
                  {near ? place.act : place.walk}
                </Button>
                {host ? (
                  <Button
                    variant="secondary"
                    className="house-extra"
                    disabled={!live || pending}
                    onClick={() => send('gather')}
                  >
                    <Radio size={16} />
                    Gather everyone
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    className="house-extra"
                    disabled={!hostGuest || !live}
                    onClick={() => walk(ownerId)}
                  >
                    <Footprints size={16} />
                    Find host
                  </Button>
                )}
                {circle && (
                  <>
                    <Button
                      variant="secondary"
                      className="house-circle-trigger"
                      aria-label="Conversation circle"
                      aria-description={circleLabel || undefined}
                      aria-haspopup="dialog"
                      data-circle-active={Boolean(circle.id)}
                      data-circle-update={Boolean(invitation || unread)}
                      disabled={!live}
                      onClick={() => showCircle(true)}
                    >
                      {scope ? (
                        <Lock size={16} />
                      ) : circle.id ? (
                        <Users size={16} />
                      ) : (
                        <MessageCircle size={16} />
                      )}
                      {invitation
                        ? 'Circle invite'
                        : unread
                          ? 'New message'
                          : circle.id
                            ? 'Circle · ' + circle.memberIds.length
                            : 'Circle'}
                    </Button>
                    <span className="sr-only" aria-live="polite">
                      {circleLabel}
                    </span>
                  </>
                )}
                <Button
                  variant="secondary"
                  disabled={!live || pending}
                  onClick={() => send('wave')}
                >
                  <Hand size={16} />
                  Wave
                </Button>
                {dancing.available && (
                  <Button
                    variant="secondary"
                    aria-haspopup="dialog"
                    aria-label="Dance"
                    aria-description={
                      (dancing.step ? moving[dancing.step] + '. ' : '') + dancers + ' dancing'
                    }
                    aria-pressed={Boolean(dancing.step)}
                    disabled={!live}
                    onClick={() => openDance(true)}
                  >
                    <Music2 size={16} />
                    Dance
                    {dancers ? ' · ' + dancers : ''}
                  </Button>
                )}
                {mayAsk && (
                  <Button
                    variant="secondary"
                    className="house-extra"
                    disabled={!live || Boolean(round)}
                    onClick={() => void runQuestion({ action: 'start' })}
                  >
                    <ArrowLeftRight size={16} />
                    Walk your answer
                  </Button>
                )}
                {circle?.id ? (
                  <Button
                    variant="secondary"
                    aria-description="Says goodbye, leaves your circle and walks you to a drink"
                    disabled={!live || pending}
                    onClick={() => void grabDrink()}
                  >
                    <Coffee size={16} />
                    Grab a drink
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    className="house-extra"
                    disabled={!live}
                    aria-pressed={!!held}
                    onClick={() => {
                      world.hold(held ? null : 'chai');
                      schedulePulse.current?.();
                      setHeld(held ? null : 'chai');
                    }}
                  >
                    <Coffee size={16} />
                    {held ? 'Put down ' + held : 'Hold chai'}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  className="house-more"
                  aria-expanded={more}
                  onClick={() => showMore(!more)}
                >
                  {more ? 'Less' : 'More'}
                </Button>
              </div>
              <div className="house-table">
                <div>
                  <small
                    aria-live="polite"
                    aria-atomic="true"
                    data-active={activeStatus !== 'Your game' || undefined}
                  >
                    {activeStatus}
                  </small>
                  <strong>{hangout && !current ? partyName : activeTitle}</strong>
                </div>
                {tableActions && (tables.length > 0 || hangout) ? (
                  <Button
                    variant="secondary"
                    className="house-tables-trigger"
                    aria-label="Game tables"
                    aria-haspopup="dialog"
                    disabled={!live}
                    onClick={() => setPicker(null)}
                  >
                    <LayoutGrid size={16} /> Tables · {tables.length}
                  </Button>
                ) : null}
                {hangout && !current ? (
                  <Button
                    disabled={!live}
                    aria-haspopup="dialog"
                    onClick={self.id === ownerId ? onControls : () => setPicker(null)}
                  >
                    {self.id === ownerId ? 'Invite friends' : 'Pick a table'}
                  </Button>
                ) : (
                  <a
                    className="button button--primary button--md"
                    aria-label="Go to game"
                    href={current ? (tableActions?.href?.(current) ?? gameHref) : gameHref}
                    onClick={(event) => {
                      if (
                        event.button !== 0 ||
                        event.ctrlKey ||
                        event.altKey ||
                        event.shiftKey ||
                        event.metaKey
                      )
                        return;
                      if (playHere && mainId) {
                        event.preventDefault();
                        playHere(current?.id ?? mainId);
                      } else if (current && tableActions && !tableActions.href) {
                        event.preventDefault();
                        tableActions.visit(current);
                      }
                    }}
                  >
                    Go to game
                    <ArrowRight size={16} />
                  </a>
                )}
              </div>
            </aside>
          </div>
          {circleOpen && circle && live ? (
            <Suspense fallback={null}>
              <Circles
                circle={circle}
                selfId={self.id}
                people={people}
                act={(command) => circles.act(command, circle)}
                dismiss={() => showCircle(false)}
                voiceEnabled={voiceAvailable}
                voiceLive={voiceState.status === 'live' || voiceState.status === 'joining'}
              />
            </Suspense>
          ) : null}
          {danceOpen && dancing.available && live ? (
            <Suspense fallback={null}>
              <Dance
                zone={zone}
                guests={people}
                selfId={self.id}
                reduced={reduced}
                sound={sound}
                session={dance}
                state={dancing}
                dismiss={() => openDance(false)}
                cheer={() => send('cheer')}
                pending={pending}
                join={joinDance}
                record={music ? record?.name : undefined}
              />
            </Suspense>
          ) : null}
          {musicOpen && deck && live ? (
            <Suspense fallback={null}>
              <Music deck={deck} picker={picker} choose={choose} dismiss={() => openMusic(false)} />
            </Suspense>
          ) : null}
          {roomsOpen && linked && live ? (
            <Suspense fallback={null}>
              <Rooms
                spaces={spaces}
                current={zone}
                self={self}
                people={people}
                elsewhere={elsewhere}
                live={live}
                go={onDoor!}
                dismiss={() => openRooms(false)}
                change={
                  host
                    ? () => {
                        openRooms(false);
                        onControls();
                      }
                    : undefined
                }
              />
            </Suspense>
          ) : null}
          {tablePicker !== undefined && tableActions ? (
            <Suspense fallback={null}>
              <Tables
                tables={tables}
                initial={tablePicker}
                reserveMain={hangout && self.id !== ownerId}
                partyLimit={partyLimit}
                live={live}
                actions={tableActions}
                walk={walkToTable}
                dismiss={() => setPicker(undefined)}
              />
            </Suspense>
          ) : null}
        </>
      )}
    </div>
  );
}
