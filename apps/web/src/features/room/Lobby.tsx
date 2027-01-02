'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ArrowRight, Settings2, Bot } from 'lucide-react';
import { Button, Seat } from '@games/ui';
import type { BotLevel, Room } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import { GameArt } from '@/shared/GameArt';
import { MemberAvatar } from '@/games/shared/MemberAvatar';
import { memberOf } from '@/games/shared/members';
import { BotSeat } from './BotSeat';
import { InvitePanel } from './InvitePanel';
import { StartCountdown } from './StartCountdown';
import { adultsOnly } from '@/shared/adults-only';
import { AdultsBadge } from '@/shared/AdultsBadge';
import { isQuizSettings, quizSummary } from '@/shared/quiz-settings';
import { useMediaQuery } from '@/shared/use-media-query';
import { nameList } from '@/shared/words';

interface LobbyProps {
  room: Room;
  selfId: string;
  party?: ReactNode;
  ready: () => void;
  start: () => void;
  /** Host: stop the shared countdown. */
  cancelStart?: () => void;
  /** Host: the countdown reached zero; start the match. */
  countdownDone?: () => void;
  configure: () => void;
  pending: boolean;
  addBots?: (count: number) => void;
  removeBot?: (id: string) => void;
  /** Host only: rename a bot or change how well it plays. */
  updateBot?: (id: string, change: { name?: string; level?: BotLevel }) => void;
}
/** Who sat down since the last update, for a moment, so their seat can pop in. */
function useArrivals(ids: string[]) {
  const seen = useRef<Set<string> | null>(null);
  const [arrived, setArrived] = useState<ReadonlySet<string>>(() => new Set());
  const key = ids.join(',');
  useEffect(() => {
    const now = key ? key.split(',') : [];
    const before = seen.current;
    seen.current = new Set(now);
    // Nobody is "new" when the page opens.
    if (!before) return;
    const fresh = now.filter((id) => !before.has(id));
    if (!fresh.length) return;
    const show = window.setTimeout(() => setArrived(new Set(fresh)), 0);
    const hide = window.setTimeout(() => setArrived(new Set()), 1600);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [key]);
  return arrived;
}

export function Lobby({
  room,
  selfId,
  party,
  ready,
  start,
  cancelStart,
  countdownDone,
  configure,
  pending,
  addBots,
  removeBot,
  updateBot,
}: LobbyProps) {
  const game = gameById(room.gameId);
  const solo = game.maxPlayers === 1;
  const seated = room.members.filter((member) => member.seated);
  const own = memberOf(room, selfId);
  const arrived = useArrivals(seated.map((member) => member.id));
  const host = room.ownerId === selfId;
  const readyCount = seated.filter((member) => member.ready && member.connected).length;
  const canStart = seated.length >= game.minPlayers && readyCount === seated.length;
  // After a match the rematch controls come first, right under the results;
  // the seats and invite details follow for anyone who wants them.
  const rematch = room.status === 'finished';
  // Rematch by vote: everyone gets one "Play again"; the last vote starts the shared
  // countdown on the server, so nobody waits on the host to press Start.
  const voters = seated.filter((member) => !member.isBot);
  // "Waiting for you and Asha": the viewer first, then everyone else in seat order.
  const waitingFor = voters
    .filter((member) => !member.ready)
    .sort((a, b) => Number(b.id === selfId) - Number(a.id === selfId));
  const vote = (
    <>
      <div className="rematch-votes" aria-live="polite">
        <ul aria-label="Who wants to play again">
          {voters.map((member) => (
            <li key={member.id} data-voted={member.ready || undefined}>
              <MemberAvatar member={member} name={member.name} size="sm" />
              {member.ready ? <Check size={12} aria-hidden="true" /> : null}
            </li>
          ))}
        </ul>
        <p className="small muted">
          {waitingFor.length === 0
            ? 'Everyone’s in.'
            : `${voters.length - waitingFor.length} of ${voters.length} in · waiting for ${nameList(
                waitingFor.map((member) => (member.id === selfId ? 'you' : member.name)),
                3,
              )}`}
        </p>
      </div>
      <div className="lobby-start" role="group" aria-label="Play again">
        <Button
          variant={own?.ready ? 'secondary' : 'primary'}
          pending={pending}
          onClick={ready}
          aria-pressed={own?.seated ? Boolean(own.ready) : undefined}
        >
          {own?.ready ? (
            <>
              <Check size={16} />
              You’re in
            </>
          ) : own?.seated ? (
            'Play again'
          ) : (
            'Take an open seat'
          )}
        </Button>
        {host ? (
          <Button variant="ghost" onClick={configure} disabled={pending}>
            New game, same table
          </Button>
        ) : null}
      </div>
    </>
  );
  const startControls =
    room.startsIn !== null ? (
      <StartCountdown
        startsIn={room.startsIn}
        host={host}
        onCancel={() => cancelStart?.()}
        onDone={() => {
          if (host) countdownDone?.();
        }}
      />
    ) : rematch && !solo ? (
      vote
    ) : (
      <>
        <div className="lobby-start" role="group" aria-label="Get ready to play">
          <Button
            variant={own?.ready ? 'secondary' : 'primary'}
            pending={pending}
            onClick={ready}
            // Joining a seat makes you ready; pressing again steps back until you are.
            aria-pressed={own?.seated ? Boolean(own.ready) : undefined}
          >
            {own?.ready ? (
              <>
                <Check size={16} />
                You’re ready
              </>
            ) : own?.seated ? (
              'I’m ready'
            ) : (
              'Take an open seat'
            )}
          </Button>
          {host ? (
            <Button
              // One filled action: readying up first, then starting once that is possible.
              variant={own?.ready && canStart ? 'primary' : 'secondary'}
              onClick={start}
              disabled={!canStart || pending}
            >
              {game.family === 'tarot' ? 'Open my deck' : 'Start game'}
              {!canStart && !solo && seated.length >= game.minPlayers
                ? ` · ${readyCount} of ${seated.length} ready`
                : null}
              <ArrowRight size={16} />
            </Button>
          ) : (
            <p className="small muted">The host starts when everyone’s ready.</p>
          )}
        </div>
        {!canStart && host ? (
          <p className="small muted">
            {solo
              ? game.id === 'tarot'
                ? 'Mark yourself ready, then open your deck.'
                : 'Mark yourself ready, then start your game.'
              : seated.length < game.minPlayers
                ? `Bring at least ${game.minPlayers} players to the table.`
                : 'Everyone seated needs to be connected and ready.'}
          </p>
        ) : null}
      </>
    );
  // A big table (up to 20 seats) puts Ready and Start above its long seat list.
  const crowded = room.capacity > 10;
  const controlsFirst = rematch || crowded;
  // On a phone a big table is a dense list: one short row per seat, names whole,
  // and a host's bot controls one tap away behind "Change <name>".
  const phone = useMediaQuery('(max-width: 600px)');
  const dense = crowded && phone;
  return (
    <section className="lobby" data-rematch={rematch || undefined}>
      <div className="lobby-body">
        {controlsFirst ? startControls : null}
        <div className="section-heading">
          <div className="lobby-summary">
            <div className="lobby-game" data-tone={game.color}>
              <GameArt game={game} />
            </div>
            <div>
              <h2 className="heading-md">
                {game.id === 'tarot' ? 'Your reading space' : solo ? 'Your table' : 'Players'}
              </h2>
              {!solo ? (
                <p className="small muted">
                  {seated.length} of {room.capacity} seats
                </p>
              ) : null}
              {/* The 18+ edition is marked in words wherever the room is shown. */}
              {adultsOnly(room.settings) ? <AdultsBadge /> : null}
            </div>
          </div>
          {host ? (
            <Button
              size="icon"
              variant="ghost"
              aria-label="Change game and settings"
              title="Change game and settings"
              onClick={configure}
              disabled={pending}
            >
              <Settings2 size={19} />
            </Button>
          ) : null}
        </div>
        {party}
        <div
          className="lobby-seats"
          data-crowded={crowded || undefined}
          data-dense={dense || undefined}
        >
          {Array.from({ length: room.capacity }, (_, i) => {
            const member = seated[i];
            if (member?.isBot)
              return (
                <BotSeat
                  key={member.id}
                  bot={member}
                  others={room.members.filter((m) => m.id !== member.id).map((m) => m.name)}
                  editable={host}
                  dense={dense}
                  pending={pending}
                  onUpdate={updateBot ? (change) => updateBot(member.id, change) : undefined}
                  onRemove={host && removeBot ? () => removeBot(member.id) : undefined}
                />
              );
            return (
              <Seat
                key={member?.id || i}
                name={member?.name}
                nameLayout="wrap"
                compact={dense}
                you={member?.id === selfId}
                avatar={member?.avatar}
                frame={member?.frame}
                photo={member?.photo}
                ready={member?.ready}
                connected={member?.connected}
                arrived={Boolean(member && arrived.has(member.id))}
              />
            );
          })}
        </div>
        {host && addBots && game.botsSupported && seated.length < room.capacity ? (
          <div className="bot-seat-tools">
            <Button variant="secondary" disabled={pending} onClick={() => addBots(1)}>
              <Bot size={16} />
              Add bot
            </Button>
            {room.capacity - seated.length > 1 ? (
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() => addBots(room.capacity - seated.length)}
              >
                Fill seats with bots
              </Button>
            ) : null}
          </div>
        ) : null}
        {room.members.some((member) => member.isBot) && game.family === 'party' ? (
          <p className="small muted">Bots use simulated answers and votes.</p>
        ) : null}
        {!solo && !room.parentPartyId ? (
          <InvitePanel room={room} host={host} openSeats={room.capacity - seated.length} />
        ) : null}
        <div className="lobby-rules">
          {isQuizSettings(game.settings) ? (
            <span className="small muted">{quizSummary(game.settings, room.settings)}</span>
          ) : null}
          {(isQuizSettings(game.settings) ? [] : game.settings)
            .filter((setting) => room.settings[setting.key])
            .map((setting) => (
              <span className="small muted" key={setting.key}>
                {setting.label}
              </span>
            ))}
        </div>
        {controlsFirst ? null : startControls}
        {room.members.some((member) => !member.seated) ? (
          <p className="small muted">
            {room.partyZone ? 'Also at the party ·' : 'Waiting for the next seat:'}{' '}
            {room.members
              .filter((m) => !m.seated)
              .map((m) => m.name)
              .join(', ')}
          </p>
        ) : null}
      </div>
    </section>
  );
}
