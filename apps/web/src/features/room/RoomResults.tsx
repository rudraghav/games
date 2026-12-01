'use client';
import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import type { Room } from '@games/api-client';
import type { Game } from '@games/api-client/catalog';
import { CasinoSettlement } from '@/games/casino/CasinoSettlement';
import { nameList } from '@/games/shared/turn-state';
import { unoExtras } from '@/games/shared/uno-view';

// Effects that touch the layout run before paint in the browser; on the server they don't run.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const REVEAL_MS = 900;

/**
 * Plays the result once per match in this tab (not on every visit or reload): rows arrive
 * in turn and scores count up for about a second. A tap skips it. Reduced motion shows
 * the final result at once. Before the effect runs (and on the server) everything is final.
 */
function useStagedReveal(matchId: string | null | undefined) {
  const [progress, setProgress] = useState(1);
  useBeforePaint(() => {
    if (!matchId) return;
    const key = `games:result-staged:${matchId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const begin = performance.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (performance.now() - begin) / REVEAL_MS);
      setProgress(t);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    setProgress(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [matchId]);
  return { progress, staged: progress < 1, skip: () => setProgress(1) };
}

/** "1st", "2nd", "3rd", "11th". */
function ordinal(n: number) {
  return `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
}

/** Results follow the server's winners and each game's declared score units. */
export function RoomResults({
  room,
  game,
  selfId,
}: {
  room: Room;
  game: Game;
  /** The viewer, for "You won!" or "You came 2nd" and the winner's confetti. */
  selfId?: string;
}) {
  const match = room.game;
  const { progress, staged, skip } = useStagedReveal(match ? room.matchId : null);
  if (!match) return null;
  const name = (id: string) => {
    const member = room.members.find((member) => member.id === id);
    return member
      ? `${member.name}${member.isBot && !/^bot\b/i.test(member.name) ? ' (Bot)' : ''}`
      : 'Player';
  };
  const cooperative = game.playMode === 'cooperative';
  const net = match.players[0]?.score ?? 0;
  const title =
    game.playMode === 'solo' && game.family === 'casino'
      ? net === 0
        ? 'You broke even.'
        : `You finished ${net > 0 ? 'up' : 'down'} ${Math.abs(net)} ${Math.abs(net) === 1 ? 'chip' : 'chips'}.`
      : cooperative
        ? match.winners.length
          ? 'You won together!'
          : 'The team didn’t make it this time.'
        : match.detail.draw === true
          ? 'An even match. It’s a draw.'
          : match.winners.length
            ? `${nameList(match.winners.map(name), 3)} ${match.winners.length === 1 ? 'wins' : 'win'}!`
            : 'A good round, well played.';
  // "1 point", never "1 points"; plural labels lose their final s for a single unit.
  const unit = (score: number, label = game.scoreLabel) =>
    Math.abs(score) === 1 ? label.replace(/s$/, '') : label;
  const players = [...match.players];
  if (!cooperative && game.scoreOrder !== 'none')
    players.sort((a, b) => (game.scoreOrder === 'low' ? a.score - b.score : b.score - a.score));
  // Elimination games (No Mercy) rank knocked-out seats below everyone still in,
  // the last one out first, instead of listing them all at 0.
  const out = unoExtras(match.detail).out;
  const outIndex = (id: string) => out.findIndex((entry) => entry.player === id);
  if (out.length)
    players.sort((a, b) => {
      const ia = outIndex(a.id);
      const ib = outIndex(b.id);
      return (ia === -1 ? -1 : 0) - (ib === -1 ? -1 : 0) || (ia === -1 ? 0 : ib - ia);
    });
  // Winners lead the list (team games, unscored games) so the result reads top-down.
  players.sort(
    (a, b) => Number(match.winners.includes(b.id)) - Number(match.winners.includes(a.id)),
  );
  const sharedTeamScore =
    cooperative &&
    game.scoreOrder !== 'none' &&
    players.length > 0 &&
    players.every((player) => player.score === players[0].score);
  // The viewer's own place, said plainly: ties share a place; elimination order is the list's.
  const mine = players.findIndex((player) => player.id === selfId);
  const won = mine !== -1 && match.winners.includes(selfId!);
  let place = mine;
  if (!out.length)
    while (
      place > 0 &&
      players[place - 1].score === players[mine].score &&
      match.winners.includes(players[place - 1].id) === won
    )
      place -= 1;
  const own =
    mine === -1 || cooperative || match.detail.draw === true || players.length < 2
      ? null
      : won
        ? match.winners.length > 1
          ? 'You’re among the winners!'
          : 'You won!'
        : // Places beyond the winner are only known from scores, eliminations or two seats.
          game.scoreOrder !== 'none' || out.length || players.length === 2
          ? `You came ${ordinal(place + 1)}.`
          : null;
  const shown = (score: number) => (staged ? Math.round(score * progress) : score);
  return (
    <section
      className="results"
      aria-label="Match results"
      data-staged={staged || undefined}
      onClick={staged ? skip : undefined}
    >
      {won && staged ? (
        <div className="results-confetti" aria-hidden="true">
          {Array.from({ length: 14 }, (_, index) => (
            <i key={index} style={{ '--i': index } as CSSProperties} />
          ))}
        </div>
      ) : null}
      <span className="eyebrow">{cooperative ? 'Your team result' : 'The results are in'}</span>
      <h2 className="heading-md">{title}</h2>
      {own ? (
        <p className="results-own" data-won={won || undefined}>
          {own}
        </p>
      ) : null}
      {!cooperative && game.scoreOrder === 'low' ? (
        <p className="small muted results-score-note">Lower score wins.</p>
      ) : null}
      {sharedTeamScore ? (
        <p className="team-result-score">
          <strong>{shown(players[0].score)}</strong> {unit(players[0].score)}
        </p>
      ) : null}
      <div className="scoreboard" role="list" aria-label="Player results">
        {players.map((player, index) => (
          <div
            key={player.id}
            role="listitem"
            // Rows arrive from the bottom up, so the winner lands last.
            style={{ '--arrive': players.length - 1 - index } as CSSProperties}
            data-winner={match.winners.includes(player.id)}
            aria-label={`${name(player.id)}${match.winners.includes(player.id) ? ', winner' : ''}`}
          >
            <strong>{name(player.id)}</strong>
            {game.scoreOrder !== 'none' && !sharedTeamScore ? (
              <span>
                {shown(player.score)} {unit(player.score, game.scoreLabel.toLocaleLowerCase())}
                {player.chips != null ? ` · ${player.chips} chips` : ''}
              </span>
            ) : null}
            {outIndex(player.id) !== -1 ? (
              <span className="small muted">
                Out {ordinal(outIndex(player.id) + 1)} · {out[outIndex(player.id)].cards} cards
              </span>
            ) : null}
          </div>
        ))}
      </div>
      <CasinoSettlement room={room} />
    </section>
  );
}
