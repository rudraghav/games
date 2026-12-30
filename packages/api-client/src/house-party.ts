import { z } from 'zod';
import type { components } from './generated/schema';
import games from './generated/catalog.json' with { type: 'json' };
import { partyZone } from './party-zone';
import { photoId } from './photos';
import { cosmeticId } from './progress';

type Wire = components['schemas'];
export type PartyAccess = NonNullable<Wire['PartySettings']['party_access']>;
export type PartyPulse = Wire['PartyPulse'];
export type PartyZone = Wire['PartySettings']['zone'];
const record = z.enum([
  'house-warming',
  'terrace-gold',
  'baraat-bass',
  'monsoon-dub',
  'night-bus-home',
  'courtyard',
  'afterglow',
] satisfies NonNullable<Wire['PartyDeck']['record']>[]);
export type PartyRecord = z.output<typeof record>;
const deck = z
  .object({
    // A newer server may know a record this tab does not have. Stay silent, keep the party.
    record: record.nullable().catch(null),
    pick_id: z.string().min(1).max(40),
    by: z.string().uuid().nullable(),
    elapsed_ms: z.number().int().min(0).max(191_999),
  })
  .transform(({ record, pick_id, by, elapsed_ms }) => ({
    record,
    pickId: pick_id,
    by,
    elapsedMs: elapsed_ms,
  }));
export type PartyDeck = z.output<typeof deck>;
export const mapPartyDeck = (wire: Wire['PartyDeck']) => deck.parse(wire);
const houseTable = z.enum(['pong', 'flip', 'pool', 'darts'] satisfies HouseTableId[]);
export type HouseTableId = Wire['HouseSeating']['table'];
const seat = z.union([z.literal(0), z.literal(1)]);
const spot = z.object({ x: z.number().finite(), y: z.number().finite() });
const score = z.tuple([z.number().int().min(0), z.number().int().min(0)]);
const rack = z.array(z.number().int().min(0).max(5)).max(6);
const player = z.string().uuid();
const seating = z.object({
  table: houseTable,
  seats: z.tuple([player.nullable(), player.nullable()]),
  queue: z.array(player).max(6),
  round: z.number().int().min(0),
  scores: score,
  turn: seat.nullable(),
  over: z.boolean(),
});
const houseView = seating
  .extend({
    match: z
      .object({
        game: houseTable,
        turn: seat,
        scores: score,
        turns: z.number().int().min(0),
        result: z.union([seat, z.literal('draw')]).nullable(),
        cups: z.tuple([rack, rack]),
        darts: z.array(z.object({ seat, at: spot })).max(6),
        balls: z.array(spot.extend({ id: z.number().int().min(0).max(7) })).max(8),
        last: z.string().max(40),
      })
      .nullable(),
    shot: z
      .object({
        seat,
        turns: z.number().int().min(0),
        aim: spot,
        force: z.number().min(0).max(1),
      })
      .nullable(),
    idle: z.boolean(),
  })
  // The table can only draw a match that belongs to it.
  .refine((v) => !v.match || (v.match.game === v.table && v.seats.every(Boolean)));
export type HouseSeating = z.output<typeof seating>;
export type HouseTableView = z.output<typeof houseView>;
export type HouseCommand =
  | { action: 'sit' | 'leave' }
  | { action: 'again'; round: number }
  | { action: 'pass'; round: number; turns: number }
  | {
      action: 'shoot';
      round: number;
      turns: number;
      aim: { x: number; y: number };
      force: number;
    };
export const mapHouseTable = (wire: Wire['HouseTableView'] | null) =>
  houseView.nullable().parse(wire);
const run = z
  .object({
    id: z.string().uuid(),
    playing: z.boolean(),
    seats: z
      .array(
        z.object({
          user_id: player,
          name: z.string().min(1).max(80),
          link: z.string().uuid().nullable(),
        }),
      )
      .min(1)
      .max(4),
  })
  .transform(({ seats, ...rest }) => ({
    ...rest,
    seats: seats.map(({ user_id, ...seat }) => ({ ...seat, userId: user_id })),
  }));
/** Friends in one Last Local run. The first seat hosts it. */
export type PartyRun = z.output<typeof run>;
export type RunCommand =
  | { action: 'open' }
  | { action: 'join' | 'play' | 'rest'; runId: string }
  | { action: 'leave'; runId: string; link: string };
const guest = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  avatar: z.number().int().nonnegative(),
  frame: cosmeticId,
  photo: photoId,
  // The widest rooms reach this far. The server keeps each room to its own size.
  x: z.number().finite().min(-32).max(32),
  z: z.number().finite().min(-23).max(23),
  held: z.enum(['chai', 'coffee', 'soda', 'sweet']).nullable(),
  cue: z.enum(['wave', 'cheer', 'landmark', 'gather']).nullable(),
  dance: z.enum(['sway', 'bounce', 'spin']).nullable().default(null),
  cue_id: z.string().min(1).max(80).nullable(),
  // An older server never says who a wave was for.
  cue_for_you: z.boolean().default(false),
});
const partyTable = z
  .object({
    id: z.string().uuid(),
    slot: z.number().int().min(0).max(3),
    game_id: z.string(),
    capacity: z.number().int().min(1).max(20),
    seated: z.number().int().min(0).max(20),
    status: z.enum(['lobby', 'playing', 'finished']),
    joined: z.boolean(),
    my_seat: z.boolean(),
    can_close: z.boolean(),
  })
  .refine((t) => {
    const game = games.find((g) => g.id === t.game_id);
    return (
      game &&
      game.play_mode !== 'solo' &&
      t.capacity >= game.min_players &&
      t.capacity <= game.max_players &&
      t.seated <= t.capacity &&
      (!t.my_seat || (t.joined && t.seated > 0)) &&
      (!t.can_close || (t.slot !== 0 && t.status !== 'playing'))
    );
  })
  .transform(({ game_id, can_close, my_seat, ...table }) => ({
    ...table,
    gameId: game_id,
    canClose: can_close,
    mySeat: my_seat,
  }));
export type PartyTable = z.output<typeof partyTable>;

export type CircleCommand =
  | { action: 'invite'; targetId: string }
  | { action: 'accept' | 'decline'; offerId: string }
  | { action: 'cancel'; targetId?: string }
  | { action: 'leave' | 'open' | 'close' }
  /** Walk up to an open circle, named by who hosts it. */
  | { action: 'join'; targetId: string }
  /** Step out of a crowded circle and ask one person in it along. */
  | { action: 'split'; targetId: string }
  | { action: 'send'; text: string };

/** The most people in one circle, the same number the server holds. */
export const CIRCLE_MEMBERS = 8;
const identity = z.string().uuid();
const membership = z
  .array(identity)
  .max(CIRCLE_MEMBERS)
  .refine((ids) => ids.length === new Set(ids).size);
const circleView = z.object({
  id: identity.nullable(),
  host_id: identity.nullable(),
  member_ids: membership,
  open: z.boolean().default(false),
  pending_id: identity.nullable(),
  offer: z
    .object({
      id: identity,
      host_id: identity,
      member_ids: membership,
    })
    .nullable(),
  notes: z
    .array(z.object({ id: identity, user_id: identity, text: z.string().min(1).max(160) }))
    .max(8),
});

/** Keep response errors free of personal messages and unrecognized properties. */
export function mapPartyCircle(wire: Wire['PartyCircleView']) {
  const value = circleView.safeParse(wire);
  if (!value.success) throw new Error('Invalid conversation.');
  const {
    id,
    host_id: hostId,
    member_ids: memberIds,
    open,
    pending_id: pendingId,
    offer,
    notes,
  } = value.data;
  if (
    (id
      ? !hostId || memberIds[0] !== hostId
      : hostId || open || memberIds.length || pendingId || notes.length) ||
    (pendingId && (memberIds.includes(pendingId) || memberIds.length >= CIRCLE_MEMBERS)) ||
    (offer &&
      (offer.member_ids[0] !== offer.host_id ||
        offer.member_ids.length >= CIRCLE_MEMBERS ||
        // Someone in your circle may ask you aside. They have already stepped out of it.
        memberIds.includes(offer.host_id))) ||
    notes.some((n) => !memberIds.includes(n.user_id) || memberIds.length < 2) ||
    new Set(notes.map((n) => n.id)).size !== notes.length
  )
    throw new Error('Invalid circle audience.');
  return {
    id,
    hostId,
    memberIds,
    open,
    pendingId,
    offer: offer && { id: offer.id, hostId: offer.host_id, memberIds: offer.member_ids },
    notes: notes.map(({ id, user_id, text }) => ({ id, userId: user_id, text })),
  };
}
export type PartyCircle = ReturnType<typeof mapPartyCircle>;

const circleGroup = z
  .object({ host_id: identity, member_ids: membership.min(2), open: z.boolean() })
  .refine((group) => group.member_ids[0] === group.host_id)
  .transform(({ host_id, member_ids, open }) => ({ hostId: host_id, memberIds: member_ids, open }));
/** A conversation as anyone across the room sees it. */
export type PartyCircleGroup = z.output<typeof circleGroup>;

/** Questions in one round of Walk your answer. */
export const ROUND_QUESTIONS = 6;
const side = z.union([z.literal(0), z.literal(1)]);
const agreement = z
  .object({ user_id: identity, agreed: z.number().int().min(1), of: z.number().int().min(1) })
  .refine((match) => match.agreed <= match.of)
  .transform(({ user_id, agreed, of }) => ({ userId: user_id, agreed, of }));
/** One other guest who stood where you stood. Only the two of you are told. */
export type PartyAgreement = z.output<typeof agreement>;
const questionView = z
  .object({
    guests_may_start: z.boolean().default(false),
    round_id: identity.nullable(),
    phase: z.enum(['ask', 'result', 'end']).nullable(),
    index: z.number().int().min(0).max(19),
    total: z.number().int().min(1).max(20),
    text: z.string().min(1).max(80).nullable(),
    options: z.array(z.string().min(1).max(40)).max(2),
    ends_in_ms: z.number().int().min(0).max(60_000),
    can_run: z.boolean(),
    side: side.nullable(),
    sides: z.array(z.array(identity).max(30)).max(2),
    match: agreement.nullable(),
  })
  .refine(
    (q) =>
      !q.phase ||
      (q.round_id &&
        (q.phase === 'end' || (q.text && q.options.length === 2)) &&
        (q.phase !== 'result' || q.sides.length === 2)),
  )
  .transform((q) => ({
    guestsMayStart: q.guests_may_start,
    round:
      q.phase && q.round_id
        ? {
            id: q.round_id,
            phase: q.phase,
            index: q.index,
            total: q.total,
            text: q.text ?? '',
            options: [q.options[0] ?? '', q.options[1] ?? ''] as const,
            endsInMs: q.ends_in_ms,
            canRun: q.can_run,
            side: q.side,
            sides: [q.sides[0] ?? [], q.sides[1] ?? []] as const,
            match: q.match,
          }
        : null,
  }));
/** The icebreaker: who may start it, and the round everyone is walking to. */
export type PartyQuestion = z.output<typeof questionView>;
export type QuestionRound = NonNullable<PartyQuestion['round']>;
export type PartyAnswer = { roundId: string; index: number; side: 0 | 1 };
export type QuestionCommand =
  | { action: 'start' | 'allow' | 'disallow' }
  | { action: 'skip'; roundId: string; index: number }
  | { action: 'stop'; roundId: string };
export const mapPartyQuestion = (wire: Wire['PartyQuestionView']) => questionView.parse(wire);

const keepsake = z
  .object({
    zone: partyZone,
    arrived_at: z.number().finite(),
    came: z.number().int().min(1),
    won: z.number().int().min(0),
    match: agreement.nullable(),
  })
  .transform(({ arrived_at, ...rest }) => ({ ...rest, arrivedAt: arrived_at }));
/** What one guest takes home from the party. */
export type PartyKeepsake = z.output<typeof keepsake>;
export const mapPartyKeepsake = (wire: Wire['PartyKeepsake']) => keepsake.parse(wire);

const away = z
  .object({
    id: z.string().uuid(),
    name: z.string().min(1).max(80),
    avatar: z.number().int().nonnegative(),
    frame: cosmeticId,
    photo: photoId,
    zone: partyZone,
    calling: z.string().min(1).max(80).nullable().default(null),
  })
  .transform(({ frame, photo, ...person }) => ({
    ...person,
    frame: frame ?? null,
    photo: photo ?? null,
  }));

const projection = z.object({
  tables_omitted: z.boolean().optional(),
  party_hangout: z.boolean().optional(),
  beat_ms: z.number().int().min(0).max(7999).nullable().default(null),
  // An older server has no shared music.
  deck: deck.nullable().default(null),
  tables: z.array(partyTable).max(4).default([]),
  zone: partyZone,
  // The party's linked spaces, and who is in the others. An older server has one space.
  spaces: z.array(partyZone).max(3).default([]),
  elsewhere: z.array(away).max(30).default([]),
  // Frat House tables with someone at them. An older server has none.
  house: z.array(seating).max(4).default([]),
  house_table: houseView.nullable().default(null),
  // Conversations on this floor, and the icebreaker. An older server has neither.
  circles: z.array(circleGroup).max(15).default([]),
  question: questionView.nullable().default(null),
  // Teams in the arcade. An older server cannot connect one.
  runs: z.array(run).max(6).default([]),
  runs_available: z.boolean().default(false),
  owner_id: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  people: z.array(guest).max(30),
  // An older server is silent during a rolling upgrade.
  voice_available: z.boolean().default(false),
  voice_peers: z
    .array(z.object({ user_id: z.string().uuid(), voice_id: z.string().uuid() }))
    .max(29)
    .nullable()
    .default(null),
});

const relay = z.string().regex(/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/);
const grant = z.object({
  voice_id: z.string().uuid(),
  url: relay,
  token: z.string().min(1).max(8192),
  // An older server only allows the microphone.
  camera: z.boolean().default(false),
});

export function mapPartyVoice(wire: Wire['PartyVoiceGrant']) {
  const result = grant.safeParse(wire);
  // Do not include the credential or the validation input in an error.
  if (!result.success) throw new Error('Voice is unavailable.');
  const { voice_id: voiceId, url, token, camera } = result.data;
  return { voiceId, url, token, camera };
}
export type PartyVoiceGrant = ReturnType<typeof mapPartyVoice>;

const runGrant = z.object({
  url: relay,
  token: z.string().min(1).max(8192),
  link: z.string().uuid(),
  run,
});
export function mapPartyRun(wire: Wire['PartyRunGrant'] | null) {
  if (!wire) return null;
  const result = runGrant.safeParse(wire);
  // Like voice: never repeat the pass in an error.
  if (!result.success) throw new Error('This run is unavailable.');
  return result.data;
}
export type PartyRunGrant = NonNullable<ReturnType<typeof mapPartyRun>>;

/** Explicitly project the facts the stage needs. Never forward a room snapshot to the renderer. */
export function mapParty(wire: Wire['PartyView']) {
  const data = projection.parse(wire);
  const tables = data.tables.sort((a, b) => a.slot - b.slot);
  const joined = tables.filter((t) => t.joined).length;
  if (
    tables.length &&
    ((data.party_hangout ? tables[0].slot === 0 : tables[0].slot !== 0) ||
      new Set(tables.map((t) => t.id)).size !== tables.length ||
      new Set(tables.map((t) => t.slot)).size !== tables.length ||
      (data.party_hangout ? joined > 1 : joined !== 1))
  )
    throw new Error('Invalid party tables.');
  const present = new Set(data.people.map((person) => person.id));
  if (present.size !== data.people.length) throw new Error('Duplicate party guest.');
  if (
    (data.spaces.length && !data.spaces.includes(data.zone)) ||
    new Set(data.spaces).size !== data.spaces.length ||
    new Set(data.elsewhere.map((person) => person.id)).size !== data.elsewhere.length ||
    data.elsewhere.some(
      (person) =>
        present.has(person.id) || person.zone === data.zone || !data.spaces.includes(person.zone),
    )
  )
    throw new Error('Invalid party spaces.');
  const circle = wire.circle ? mapPartyCircle(wire.circle) : null;
  const audience = [...(circle?.memberIds ?? []), ...(circle?.offer?.memberIds ?? [])];
  if (
    audience.some((id) => !present.has(id)) ||
    (circle?.pendingId && !present.has(circle.pendingId))
  )
    throw new Error('The circle changed.');
  // A circle with someone who has just stepped away is left out until the next snapshot.
  const talking = new Set<string>();
  const circles = data.circles.filter((group) => {
    if (group.memberIds.some((id) => !present.has(id) || talking.has(id))) return false;
    group.memberIds.forEach((id) => talking.add(id));
    return true;
  });
  const peers = data.voice_peers;
  if (
    peers &&
    (!data.voice_available ||
      peers.some(
        (p) =>
          !present.has(p.user_id) ||
          (circle?.id && !circle.open && !circle.memberIds.includes(p.user_id)),
      ) ||
      new Set(peers.map((p) => p.user_id)).size !== peers.length ||
      new Set(peers.map((p) => p.voice_id)).size !== peers.length)
  )
    throw new Error('Invalid voice roster.');
  return {
    zone: data.zone,
    spaces: data.spaces,
    elsewhere: data.elsewhere.map((person) => ({
      ...person,
      calling: person.id === data.owner_id ? person.calling : null,
    })),
    house: data.house,
    houseTable: data.house_table,
    runs: data.runs,
    runsAvailable: data.runs_available,
    ...(data.tables_omitted ? { tablesOmitted: true as const } : {}),
    ...(data.party_hangout ? { partyHangout: true as const } : {}),
    circle,
    circles,
    question: data.question,
    tables,
    ownerId: data.owner_id,
    beatMs: data.beat_ms,
    deck: data.deck,
    revision: data.revision,
    voiceAvailable: data.voice_available,
    voicePeers:
      peers?.map(({ user_id, voice_id }) => ({ userId: user_id, voiceId: voice_id })) ?? null,
    people: data.people.map(
      ({ id, name, avatar, frame, photo, x, z, held, dance, cue, cue_id, cue_for_you }) => ({
        id,
        name,
        avatar,
        frame: frame ?? null,
        photo: photo ?? null,
        x,
        z,
        held,
        dance: data.beat_ms === null ? null : dance,
        cue: cue_id && (cue !== 'gather' || id === data.owner_id) ? cue : null,
        cueId: cue_id,
        /** This wave was for you. */
        cueForYou: cue === 'wave' && cue_for_you,
      }),
    ),
  };
}
export type Party = ReturnType<typeof mapParty>;
