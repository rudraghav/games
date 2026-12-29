import { ApiError } from './api-error';
import type {
  PartyAccess,
  CircleCommand,
  HouseCommand,
  HouseTableId,
  PartyPulse,
  PartyRecord,
  PartyZone,
  QuestionCommand,
  RunCommand,
} from './house-party';
export type {
  Party,
  PartyAgreement,
  PartyAnswer,
  PartyCircle,
  PartyCircleGroup,
  PartyAccess,
  CircleCommand,
  HouseCommand,
  HouseSeating,
  HouseTableId,
  HouseTableView,
  PartyDeck,
  PartyKeepsake,
  PartyPulse,
  PartyQuestion,
  PartyRecord,
  PartyRun,
  PartyRunGrant,
  PartyZone,
  PartyVoiceGrant,
  QuestionCommand,
  QuestionRound,
  RunCommand,
  PartyTable,
} from './house-party';
import type { AlertDevice } from './friends';
export type { Friend, Friends } from './friends';
import { createSessionClient } from './session-client';
import { z } from 'zod';
import {
  mapMe,
  mapRoom,
  mapScreen,
  mapGame,
  mapProfile,
  mapPlayerSearch,
  mapRoomLookup,
  type Action,
  type BotLevel,
  type BotSeat,
} from './mappers';
import type { ReadingStyle } from './readings';
import type { AstrologyInput } from './astrology';
import { mapSantaLinks, mapSantaReveal } from './secret-santa-details';
import { mapPhotos } from './photos';
import { mapProgress } from './progress';
export type {
  Room,
  Match,
  Card,
  Player,
  Action,
  ActionOption,
  Me,
  Profile,
  Invitation,
  BotLevel,
  BotSeat,
  PlayerHit,
  RoomLookup,
} from './mappers';
export type { ReadingView, ReadingStyle, SavedReading } from './readings';
export { ApiError };
export { botLevels } from './mappers';
export {
  mapProgress,
  frameIds,
  cardBackIds,
  type Progress,
  type Badge,
  type Reward,
  type RewardKind,
  type RewardState,
  type FrameId,
  type CardBackId,
} from './progress';
export { boardDetails, wordsDetails, gemsDetails } from './game-details';
export { trioDetails, flipSevenDetails, azulDetails } from './modern-details';
export { partyDetails } from './party-details';
export {
  rouletteDetails,
  slotsDetails,
  type RouletteSpin,
  type SlotSpin,
  type SlotSymbol,
} from './chance-details';
export { gangDetails, sixNimmtDetails } from './coop-number-details';
export { paperDetails, boopDetails } from './sea-cats-details';
export {
  blackjackDetails,
  holdemDetails,
  skyjoDetails,
  rummyDetails,
  teenPattiDetails,
} from './casino-details';
export { sheddingDetails } from './shedding-details';
export { shitheadDetails } from './shithead-details';
export { housieDetails, type HousieDetails, type HousiePrizeKey } from './housie-details';
export { liarsDiceDetails, type LiarsDiceDetails, type LiarsDiceBid } from './liars-dice-details';
export { bluffDetails, bluffRanks, type BluffDetails, type BluffRank } from './bluff-details';
export {
  twentyNineDetails,
  twentyNineSuits,
  type TwentyNineDetails,
  type TwentyNineLastDeal,
  type TwentyNineSuit,
  type TwentyNineTrick,
} from './twenty-nine-details';
export {
  truthOrDareDetails,
  assignmentChoice,
  fateAssignments,
  type TruthOrDareDetails,
  type TruthOrDareKind,
  type TruthOrDareCandidate,
} from './truth-or-dare-details';
export { quizDetails, type QuizCategory, type QuizDetails, type QuizReveal } from './quiz-details';
export {
  wouldRatherDetails,
  wouldRatherChoice,
  wouldRatherChoices,
  readWouldRatherChoice,
  type WouldRatherDetails,
  type WouldRatherResult,
  type WouldRatherChoice,
  type WouldRatherSide,
} from './would-you-rather-details';
export {
  twoTruthsDetails,
  type TwoTruthsDetails,
  type TwoTruthsReveal,
} from './two-truths-details';
export { dealDetails, type DealGroup, type DealDetails } from './deal-details';
export {
  santaDetails,
  santaTokenPattern,
  type SantaDetails,
  type SantaPerson,
  type SantaGroup,
  type SantaLink,
  type SantaReveal,
} from './secret-santa-details';
export type {
  AstrologyInput,
  AstrologyPlace,
  AstrologyPlaces,
  AstrologyChart,
  AstrologyPreview,
  AstrologySystemChart,
  AstrologyPoint,
  AstrologyReading,
  AstrologyIssue,
} from './astrology';

/**
 * A rejected field carries the server's own sentence after "Value error, ".
 * Schema-level complaints ("String should have at least…") stay generic.
 */
function validationMessage(error: unknown) {
  const parsed = z
    .object({ detail: z.array(z.object({ msg: z.string() })).min(1) })
    .safeParse(error);
  if (!parsed.success) return null;
  const prefix = 'Value error, ';
  const message = parsed.data.detail.find((item) => item.msg.startsWith(prefix))?.msg;
  return message ? message.slice(prefix.length).slice(0, 200) : null;
}
/** Internal: a response's data, or an `ApiError` in the server's words. */
export function unwrap<T>({
  data,
  error,
  response,
}: {
  data?: T;
  error?: unknown;
  response: Response;
}): T {
  if (!response.ok || data === undefined) {
    const detail = z.object({ detail: z.string() }).safeParse(error);
    const invalid = response.status === 422 ? validationMessage(error) : null;
    const message =
      response.status < 500 && detail.success
        ? detail.data.detail
        : invalid
          ? invalid
          : response.status === 401
            ? 'Please reconnect your player session.'
            : 'We could not reach the table. Please try again.';
    throw new ApiError(response.status, message);
  }
  return data;
}

export function createApi(accessToken?: () => Promise<string | null>) {
  const client = createSessionClient(accessToken);
  const params = (id: string) => ({ path: { room_id: id } });
  // A streak follows the player's own midnight: minutes east of UTC, as the server asks.
  const day = () => ({ tz_offset: -new Date().getTimezoneOffset() });
  return {
    async me() {
      return mapMe(unwrap(await client.GET('/v1/me')));
    },
    async profile(name: string, avatar: number) {
      return mapProfile(unwrap(await client.PUT('/v1/profile', { body: { name, avatar } })));
    },
    /** Save a square JPEG (base64), or with no `image` change who sees the current photo. */
    async setPhoto(input: { image?: string; public: boolean; confirmedAdult: boolean }) {
      return mapProfile(
        unwrap(
          await client.PUT('/v1/profile/photo', {
            body: {
              image: input.image ?? null,
              public: input.public,
              confirmed_adult: input.confirmedAdult,
            },
          }),
        ),
      );
    },
    async removePhoto() {
      return mapProfile(unwrap(await client.DELETE('/v1/profile/photo')));
    },
    /** The pictures behind up to 12 photo ids. Ones this player may not see are left out. */
    async photos(ids: string[]) {
      return mapPhotos(unwrap(await client.POST('/v1/photos', { body: { ids } })));
    },
    /** Friends, the people asking to be, and whether this server can send alerts. */
    async friends() {
      const { mapFriends } = await import('./friends');
      return mapFriends(unwrap(await client.GET('/v1/friends')));
    },
    /** Ask someone in your room, or accept someone who asked you. */
    async addFriend(userId: string) {
      const { mapFriends } = await import('./friends');
      return mapFriends(unwrap(await client.POST('/v1/friends', { body: { user_id: userId } })));
    },
    /** End a friendship, or answer a request with no. The other person is not told. */
    async removeFriend(userId: string) {
      const { mapFriends } = await import('./friends');
      return mapFriends(
        unwrap(
          await client.DELETE('/v1/friends/{user_id}', { params: { path: { user_id: userId } } }),
        ),
      );
    },
    async turnOnAlerts(device: AlertDevice) {
      const { mapFriends } = await import('./friends');
      return mapFriends(unwrap(await client.PUT('/v1/alerts', { body: device })));
    },
    async turnOffAlerts(endpoint: string) {
      const { mapFriends } = await import('./friends');
      return mapFriends(unwrap(await client.POST('/v1/alerts/off', { body: { endpoint } })));
    },
    /** Which friends have an invitation to this party waiting. */
    async partyFriends(id: string) {
      const { mapPartyFriends } = await import('./friends');
      return mapPartyFriends(
        unwrap(await client.GET('/v1/rooms/{room_id}/party/friends', { params: params(id) })),
      );
    },
    async askFriendsOver(id: string, userIds: string[], cancel = false) {
      const { mapPartyFriends } = await import('./friends');
      return mapPartyFriends(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/friends', {
            params: params(id),
            body: { user_ids: userIds, cancel },
          }),
        ),
      );
    },
    /** The handle friends can find this player by. Stored lowercase, without the @. */
    async setUsername(username: string) {
      return mapProfile(unwrap(await client.PUT('/v1/profile/username', { body: { username } })));
    },
    async clearUsername() {
      return mapProfile(unwrap(await client.DELETE('/v1/profile/username')));
    },
    /** The player's own level, streak, badges and rewards, computed by the server. */
    async progress() {
      return mapProgress(unwrap(await client.GET('/v1/progress', { params: { query: day() } })));
    },
    /** Redeem an earned reward. Refused with the server's words while it is locked. */
    async redeemReward(rewardId: string) {
      return mapProgress(
        unwrap(
          await client.POST('/v1/rewards/{reward_id}/redeem', {
            params: { path: { reward_id: rewardId }, query: day() },
          }),
        ),
      );
    },
    /** Wear a redeemed frame and card back. Both are always sent; null takes one off. */
    async wearCosmetics(worn: { frame: string | null; cardBack: string | null }) {
      return mapProgress(
        unwrap(
          await client.PUT('/v1/profile/cosmetics', {
            params: { query: day() },
            body: { frame: worn.frame, card_back: worn.cardBack },
          }),
        ),
      );
    },
    /** Prefix search over usernames; at least two characters, at most eight players. */
    async searchPlayers(query: string) {
      return mapPlayerSearch(
        unwrap(await client.GET('/v1/players/search', { params: { query: { q: query } } })),
      );
    },
    async acceptInvitation(roomId: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/invitations/{room_id}/accept', { params: params(roomId) })),
      );
    },
    async declineInvitation(roomId: string) {
      return mapMe(
        unwrap(await client.DELETE('/v1/invitations/{room_id}', { params: params(roomId) })),
      );
    },
    async quickPlay(gameId: string, requestId: string, botCount?: number) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/games/{game_id}/play', {
            params: { path: { game_id: gameId } },
            body: { request_id: requestId, bot_count: botCount },
          }),
        ),
      );
    },
    async create(input: {
      name: string;
      avatar: number;
      gameId: string;
      roomName: string;
      capacity: number;
      settings: Record<string, boolean>;
      partyZone?: PartyZone;
      partyLimit?: number;
      partyAccess?: PartyAccess;
      partyHangout?: boolean;
      bots?: number;
      /** One entry per bot. When present it replaces the plain `bots` count. */
      botSeats?: readonly BotSeat[];
    }) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms', {
            body: {
              name: input.name,
              avatar: input.avatar,
              game_id: input.partyHangout ? undefined : input.gameId,
              room_name: input.roomName,
              ...(input.partyZone
                ? {
                    party_zone: input.partyZone,
                    party_limit: input.partyLimit,
                    party_access: input.partyAccess,
                    party_hangout: input.partyHangout,
                  }
                : {}),
              capacity: input.capacity,
              settings: input.settings,
              bots: input.botSeats?.length ?? input.bots ?? 0,
              ...(input.botSeats?.length
                ? { bot_seats: input.botSeats.map(({ name, level }) => ({ name, level })) }
                : {}),
            },
          }),
        ),
      );
    },
    async join(invite: string, name: string, avatar: number) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/join', { body: { invite, name, avatar } })),
      );
    },
    /** Answers only for a player already in that room; everyone else gets a 404. */
    async lookup(invite: string) {
      return mapRoomLookup(
        unwrap(await client.GET('/v1/rooms/lookup/{invite}', { params: { path: { invite } } })),
      );
    },
    async requestPartyEntry(invite: string, name: string, avatar: number) {
      const { response, error } = await client.POST('/v1/rooms/party/requests', {
        body: { invite, name, avatar },
      });
      unwrap({ data: null, response, error });
    },
    async reviewPartyEntry(id: string, userId: string, approve: boolean) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/requests', {
            params: params(id),
            body: { user_id: userId, approve },
          }),
        ),
      );
    },
    async configureParty(
      id: string,
      zone: PartyZone,
      locked: boolean,
      options?: {
        partyLimit?: number;
        partyAccess?: PartyAccess;
        /** Spaces joined to this one. Leave out to keep the doors as they are. */
        doors?: NonNullable<PartyZone>[];
      },
    ) {
      return mapRoom(
        unwrap(
          await client.PUT('/v1/rooms/{room_id}/party', {
            params: params(id),
            body: {
              zone,
              locked,
              party_limit: options?.partyLimit,
              party_access: options?.partyAccess,
              doors: options?.doors,
            },
          }),
        ),
      );
    },
    /** Walk through a door. The server ends voice and circles in the space you leave. */
    async enterPartySpace(
      id: string,
      zone: NonNullable<PartyZone>,
      at: { x: number; z: number },
      signal?: AbortSignal,
    ) {
      const { response, error } = await client.POST('/v1/rooms/{room_id}/party/enter', {
        params: params(id),
        body: { zone, x: at.x, z: at.z },
        signal,
      });
      unwrap({ data: null, response, error });
    },
    async pulseParty(id: string, body: PartyPulse, signal?: AbortSignal) {
      const { mapParty } = await import('./house-party');
      return mapParty(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/pulse', {
            params: params(id),
            body,
            signal,
          }),
        ),
      );
    },
    async choosePartyRecord(id: string, zone: NonNullable<PartyZone>, record: PartyRecord | null) {
      const { mapPartyDeck } = await import('./house-party');
      return mapPartyDeck(
        unwrap(
          await client.PUT('/v1/rooms/{room_id}/party/record', {
            params: params(id),
            body: { zone, record },
          }),
        ),
      );
    },
    async playHouseTable(id: string, table: HouseTableId, command: HouseCommand) {
      const { mapHouseTable } = await import('./house-party');
      return mapHouseTable(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/house', {
            params: params(id),
            body: { table, ...command },
          }),
        ),
      );
    },
    /** Start, join or leave a Last Local team at this party. Starting and joining return a pass. */
    async partyRun(id: string, zone: NonNullable<PartyZone>, command: RunCommand) {
      const { mapPartyRun } = await import('./house-party');
      return mapPartyRun(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/run', {
            params: params(id),
            body: {
              zone,
              action: command.action,
              ...('runId' in command ? { run_id: command.runId } : {}),
              ...('link' in command ? { link: command.link } : {}),
            },
            // A closing tab still hands its place back.
            keepalive: command.action === 'leave',
          }),
        ),
      );
    },
    async changePartyCircle(
      id: string,
      zone: NonNullable<PartyZone>,
      command: CircleCommand,
      circleId: string | null,
      signal: AbortSignal,
    ) {
      const { mapPartyCircle } = await import('./house-party');
      return mapPartyCircle(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/circle', {
            params: params(id),
            body: {
              zone,
              action: command.action,
              circle_id: circleId,
              ...('offerId' in command ? { offer_id: command.offerId } : {}),
              ...('targetId' in command ? { target_id: command.targetId } : {}),
              ...(command.action === 'send' ? { text: command.text } : {}),
            },
            signal,
          }),
        ),
      );
    },
    /** Start, skip or stop Walk your answer, or say whether guests may start it. */
    async partyQuestion(id: string, zone: NonNullable<PartyZone>, command: QuestionCommand) {
      const { mapPartyQuestion } = await import('./house-party');
      return mapPartyQuestion(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/question', {
            params: params(id),
            body: {
              zone,
              action: command.action,
              ...('roundId' in command ? { round_id: command.roundId } : {}),
              ...('index' in command ? { index: command.index } : {}),
            },
          }),
        ),
      );
    },
    /** What this player takes home from the party: facts about their own evening. */
    async partyKeepsake(id: string) {
      const { mapPartyKeepsake } = await import('./house-party');
      return mapPartyKeepsake(
        unwrap(await client.GET('/v1/rooms/{room_id}/party/keepsake', { params: params(id) })),
      );
    },
    async openPartyTable(
      id: string,
      zone: NonNullable<PartyZone>,
      slot: number,
      gameId: string,
      capacity: number,
    ) {
      const next = mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/tables', {
            params: params(id),
            body: { zone, slot, game_id: gameId, capacity },
          }),
        ),
      );
      if (
        next.gameId !== gameId ||
        (slot === 0
          ? next.id !== id || next.partyZone !== zone || next.partyHangout
          : next.parentPartyId !== id || next.partySlot !== slot)
      )
        throw new Error('Unexpected party table.');
      return next;
    },
    async joinPartyTable(id: string, zone: NonNullable<PartyZone>, tableId: string) {
      const next = mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/tables/{table_id}/join', {
            params: { path: { room_id: id, table_id: tableId } },
            body: { zone },
          }),
        ),
      );
      if (
        next.id !== tableId ||
        (id === tableId ? next.partyZone !== zone : next.parentPartyId !== id)
      )
        throw new Error('Unexpected party table.');
      return next;
    },
    async closePartyTable(id: string, zone: NonNullable<PartyZone>, tableId: string) {
      const result = await client.POST('/v1/rooms/{room_id}/party/tables/{table_id}/close', {
        params: { path: { room_id: id, table_id: tableId } },
        body: { zone },
      });
      if (result.response.status !== 204) unwrap({ ...result, data: false });
    },
    async joinPartyVoice(
      id: string,
      zone: NonNullable<PartyZone>,
      confirmedAdult: boolean,
      signal: AbortSignal,
      circleId?: string | null,
    ) {
      const { mapPartyVoice } = await import('./house-party');
      return mapPartyVoice(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/party/voice', {
            params: params(id),
            body: {
              zone,
              confirmed_adult: confirmedAdult,
              ...(circleId ? { circle_id: circleId } : {}),
            },
            signal,
          }),
        ),
      );
    },
    async leavePartyVoice(id: string, zone: NonNullable<PartyZone>, voiceId: string) {
      const result = await client.POST('/v1/rooms/{room_id}/party/voice/leave', {
        params: params(id),
        body: { zone, voice_id: voiceId },
        keepalive: true,
      });
      if (result.response.status !== 204)
        throw new ApiError(result.response.status, 'Voice has disconnected.');
    },
    async room(id: string) {
      return mapRoom(unwrap(await client.GET('/v1/rooms/{room_id}', { params: params(id) })));
    },
    /** The room as a shared screen shows it: public state only, never this player's own seat. */
    async screen(id: string) {
      return mapScreen(
        unwrap(await client.GET('/v1/rooms/{room_id}/screen', { params: params(id) })),
      );
    },
    async heartbeat(id: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/{room_id}/heartbeat', { params: params(id) })),
      );
    },
    async reading(id: string) {
      const { mapReading } = await import('./readings');
      return mapReading(
        unwrap(await client.GET('/v1/rooms/{room_id}/reading', { params: params(id) })),
      );
    },
    /** The organiser's private links, one per person. Refused until names are drawn. */
    async santaLinks(id: string) {
      return mapSantaLinks(
        unwrap(await client.GET('/v1/rooms/{room_id}/secret-santa/links', { params: params(id) })),
      );
    },
    /** One person's own draw. The token travels only in this request's path. */
    async santaReveal(token: string) {
      return mapSantaReveal(
        unwrap(await client.GET('/v1/secret-santa/{token}', { params: { path: { token } } })),
      );
    },
    async savedChanceSession(matchId: string) {
      return mapGame(
        unwrap(
          await client.GET('/v1/chance-sessions/{match_id}', {
            params: { path: { match_id: matchId } },
          }),
        ),
      );
    },
    async savedReading(matchId: string, style?: ReadingStyle) {
      const { mapSavedReading } = await import('./readings');
      return mapSavedReading(
        unwrap(
          await client.GET('/v1/readings/{match_id}', {
            params: { path: { match_id: matchId }, query: { style } },
          }),
        ),
      );
    },
    async generateReading(
      id: string,
      matchId: string,
      question: string,
      astrology?: AstrologyInput,
      reuseSavedAstrology?: boolean,
      readingStyle?: ReadingStyle,
    ) {
      const { mapReading } = await import('./readings');
      return mapReading(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/reading', {
            params: params(id),
            body: {
              match_id: matchId,
              question,
              ...(readingStyle ? { reading_style: readingStyle } : {}),
              ...(astrology ? { astrology } : {}),
              ...(reuseSavedAstrology ? { reuse_saved_astrology: true } : {}),
            },
          }),
        ),
      );
    },
    async astrologyPlaces(id: string, matchId: string, query: string) {
      return unwrap(
        await client.POST('/v1/rooms/{room_id}/astrology/places', {
          params: params(id),
          body: { match_id: matchId, query },
        }),
      );
    },
    async astrologyChart(id: string, matchId: string, astrology: AstrologyInput) {
      return unwrap(
        await client.POST('/v1/rooms/{room_id}/astrology/chart', {
          params: params(id),
          body: { match_id: matchId, astrology },
        }),
      );
    },
    async ready(id: string, ready: boolean) {
      return mapRoom(
        unwrap(
          await client.PUT('/v1/rooms/{room_id}/ready', { params: params(id), body: { ready } }),
        ),
      );
    },
    /** The viewer confirms they are 18 or older for this room's adult edition. Idempotent. */
    async confirmAdult(id: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/{room_id}/adult-confirmation', { params: params(id) })),
      );
    },
    async configure(
      id: string,
      gameId: string,
      capacity: number,
      settings: Record<string, boolean>,
    ) {
      return mapRoom(
        unwrap(
          await client.PUT('/v1/rooms/{room_id}/settings', {
            params: params(id),
            body: { game_id: gameId, capacity, settings },
          }),
        ),
      );
    },
    /** The host's shared 3-2-1 before a match; `cancel` stops it. */
    async countdown(id: string, cancel = false) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/countdown', {
            params: params(id),
            body: { cancel },
          }),
        ),
      );
    },
    async start(id: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/{room_id}/start', { params: params(id) })),
      );
    },
    async move(
      id: string,
      matchId: string,
      expectedVersion: number,
      action: Action,
      actionId = crypto.randomUUID(),
    ) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/actions', {
            params: params(id),
            body: {
              match_id: matchId,
              action_id: actionId,
              expected_version: expectedVersion,
              action,
            },
          }),
        ),
      );
    },
    async chat(id: string, body: string, kind: 'message' | 'reaction' = 'message') {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/chat', {
            params: params(id),
            body: { body, kind },
          }),
        ),
      );
    },
    async claim(id: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/{room_id}/claim-host', { params: params(id) })),
      );
    },
    async rotateInvite(id: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/{room_id}/invite', { params: params(id) })),
      );
    },
    async abandon(id: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/{room_id}/abandon', { params: params(id) })),
      );
    },
    async leave(id: string) {
      return mapRoom(
        unwrap(await client.POST('/v1/rooms/{room_id}/leave', { params: params(id) })),
      );
    },
    /** The host removes a member; `ban` also keeps them out of this room until it closes. */
    async kick(id: string, userId: string, ban = false) {
      return mapRoom(
        unwrap(
          await client.DELETE('/v1/rooms/{room_id}/members/{user_id}', {
            params: { path: { room_id: id, user_id: userId }, query: ban ? { ban } : {} },
          }),
        ),
      );
    },
    async addBots(id: string, count = 1, level?: BotLevel, name?: string) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/bots', {
            params: params(id),
            // The server defaults a missing level to hard and names the bot itself.
            body: {
              count,
              ...(level ? { level } : {}),
              ...(name && count === 1 ? { name } : {}),
            } as { count: number; level: BotLevel; name?: string },
          }),
        ),
      );
    },
    async updateBot(id: string, botId: string, change: { name?: string; level?: BotLevel }) {
      return mapRoom(
        unwrap(
          await client.PATCH('/v1/rooms/{room_id}/bots/{bot_id}', {
            params: { path: { room_id: id, bot_id: botId } },
            body: change,
          }),
        ),
      );
    },
    async invite(id: string, username: string) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/invites', {
            params: params(id),
            body: { username },
          }),
        ),
      );
    },
    async cancelInvite(id: string, username: string) {
      return mapRoom(
        unwrap(
          await client.DELETE('/v1/rooms/{room_id}/invites/{username}', {
            params: { path: { room_id: id, username } },
          }),
        ),
      );
    },
    async driveBots(id: string, matchId: string, expectedVersion: number) {
      return mapRoom(
        unwrap(
          await client.POST('/v1/rooms/{room_id}/bots/drive', {
            params: params(id),
            body: { match_id: matchId, expected_version: expectedVersion },
          }),
        ),
      );
    },
  };
}

export async function startDevelopmentSession() {
  const response = await fetch('/api/dev-session', { method: 'POST', credentials: 'same-origin' });
  if (!response.ok)
    throw new ApiError(response.status, 'Player sessions are not configured on this server.');
}
