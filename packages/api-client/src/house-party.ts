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
const guest = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  avatar: z.number().int().nonnegative(),
  frame: cosmeticId,
  photo: photoId,
  x: z.number().finite().min(-18).max(18),
  z: z.number().finite().min(-12).max(12),
  held: z.enum(['chai', 'coffee', 'soda', 'sweet']).nullable(),
  cue: z.enum(['wave', 'cheer', 'landmark', 'gather']).nullable(),
  dance: z.enum(['sway', 'bounce', 'spin']).nullable().default(null),
  cue_id: z.string().min(1).max(80).nullable(),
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
  | { action: 'leave' }
  | { action: 'send'; text: string };

const identity = z.string().uuid();
const membership = z
  .array(identity)
  .max(4)
  .refine((ids) => ids.length === new Set(ids).size);
const circleView = z.object({
  id: identity.nullable(),
  host_id: identity.nullable(),
  member_ids: membership,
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
    pending_id: pendingId,
    offer,
    notes,
  } = value.data;
  if (
    (id
      ? !hostId || memberIds[0] !== hostId || offer !== null
      : hostId || memberIds.length || pendingId || notes.length) ||
    (pendingId && (memberIds.includes(pendingId) || memberIds.length >= 4)) ||
    (offer && (offer.member_ids[0] !== offer.host_id || offer.member_ids.length >= 4)) ||
    notes.some((n) => !memberIds.includes(n.user_id) || memberIds.length < 2) ||
    new Set(notes.map((n) => n.id)).size !== notes.length
  )
    throw new Error('Invalid circle audience.');
  return {
    id,
    hostId,
    memberIds,
    pendingId,
    offer: offer && { id: offer.id, hostId: offer.host_id, memberIds: offer.member_ids },
    notes: notes.map(({ id, user_id, text }) => ({ id, userId: user_id, text })),
  };
}
export type PartyCircle = ReturnType<typeof mapPartyCircle>;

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

const grant = z.object({
  voice_id: z.string().uuid(),
  url: z.string().regex(/^wss:\/\/[a-z0-9-]+\.livekit\.cloud\/?$/),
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
  const audience = circle?.offer?.memberIds ?? circle?.memberIds ?? [];
  if (
    audience.some((id) => !present.has(id)) ||
    (circle?.pendingId && !present.has(circle.pendingId))
  )
    throw new Error('The circle changed.');
  const peers = data.voice_peers;
  if (
    peers &&
    (!data.voice_available ||
      peers.some(
        (p) => !present.has(p.user_id) || (circle?.id && !circle.memberIds.includes(p.user_id)),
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
    ...(data.tables_omitted ? { tablesOmitted: true as const } : {}),
    ...(data.party_hangout ? { partyHangout: true as const } : {}),
    circle,
    tables,
    ownerId: data.owner_id,
    beatMs: data.beat_ms,
    deck: data.deck,
    revision: data.revision,
    voiceAvailable: data.voice_available,
    voicePeers:
      peers?.map(({ user_id, voice_id }) => ({ userId: user_id, voiceId: voice_id })) ?? null,
    people: data.people.map(
      ({ id, name, avatar, frame, photo, x, z, held, dance, cue, cue_id }) => ({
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
      }),
    ),
  };
}
export type Party = ReturnType<typeof mapParty>;
