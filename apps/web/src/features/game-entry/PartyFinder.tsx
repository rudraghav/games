import { useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { games, type Game } from '@games/api-client/catalog';
import { Button } from '@games/ui';
import { GameArt } from '@/shared/GameArt';
import { gamePath } from '@/shared/game-paths';
import { alternatives, editionNote, partyFits } from './party-games';

const largest = Math.max(...games.map((game) => game.maxPlayers));
const shortlist = 4;

function suggestion(game: Game, players: number) {
  const seats =
    game.minPlayers === game.maxPlayers ? game.maxPlayers : `${game.minPlayers}–${game.maxPlayers}`;
  const note = editionNote(game);
  return (
    <Link
      key={game.id}
      href={`${gamePath(game.id)}?players=${players}`}
      prefetch={false}
      className="party-finder-choice"
    >
      <div className="game-poster" data-tone={game.color} aria-hidden="true">
        <GameArt game={game} />
      </div>
      <div>
        <strong>{game.name}</strong>
        <p>{game.subtitle}</p>
        <p className="muted">
          {seats} players · {game.minutes} min{note && ` · ${note}`}
        </p>
      </div>
      <ChevronRight size={16} aria-hidden="true" />
    </Link>
  );
}

function fitMessage(game: Game, players: number, minutes: number, count: number) {
  const reason =
    players < game.minPlayers
      ? `${game.name} needs at least ${game.minPlayers} players. `
      : players > game.maxPlayers
        ? `${game.name} seats up to ${game.maxPlayers}. `
        : minutes && !partyFits(game, players, minutes) && partyFits(game, players, 0)
          ? `${game.name} takes about ${game.minutes} minutes. `
          : '';
  const matches = count === 0 ? 'No game fits' : count === 1 ? '1 game fits' : `${count} games fit`;
  const time = minutes ? ` in about ${minutes} minutes or less` : '';
  return `${reason}${matches} ${players} players${time}.`;
}

export default function PartyFinder({
  game,
  initialCapacity,
  onSetup,
}: {
  game: Game;
  initialCapacity?: number;
  onSetup: (players: number) => void;
}) {
  const [players, setPlayers] = useState(
    initialCapacity ?? Math.min(game.maxPlayers, Math.max(4, game.minPlayers)),
  );
  const [minutes, setMinutes] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const timeSelect = useRef<HTMLSelectElement>(null);
  const currentFits = partyFits(game, players, minutes);
  const choices = alternatives(games, game, players, minutes);
  const count = choices.length + Number(currentFits);
  const note = editionNote(game);
  return (
    <div className="party-finder">
      <div className="party-finder-fields">
        <label className="field">
          Players
          <select
            className="input"
            value={players}
            onChange={(event) => {
              setPlayers(Number(event.target.value));
              setExpanded(false);
            }}
          >
            {Array.from({ length: largest - 1 }, (_, i) => (
              <option key={i + 2} value={i + 2}>
                {i + 2}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Time available
          <select
            className="input"
            ref={timeSelect}
            value={minutes}
            onChange={(event) => {
              setMinutes(Number(event.target.value));
              setExpanded(false);
            }}
          >
            <option value={0}>Any length</option>
            {[15, 20, 30, 45].map((limit) => (
              <option key={limit} value={limit}>
                {limit} min
              </option>
            ))}
          </select>
        </label>
      </div>
      <p role="status" aria-atomic="true" className="muted">
        {fitMessage(game, players, minutes, count)}
      </p>
      {currentFits ? (
        <>
          <Button onClick={() => onSetup(players)} className="party-finder-setup">
            Set up {game.name} for {players}
          </Button>
          {note && <p className="muted">{note}</p>}
        </>
      ) : minutes && count === 0 ? (
        <Button
          variant="secondary"
          onClick={() => {
            setMinutes(0);
            timeSelect.current?.focus();
          }}
        >
          Show all lengths
        </Button>
      ) : null}
      {choices.slice(0, shortlist).map((choice) => suggestion(choice, players))}
      {choices.length > shortlist && (
        <>
          <Button
            variant="ghost"
            aria-expanded={expanded}
            aria-controls="party-finder-others"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer games' : `Show ${choices.length - shortlist} more`}
          </Button>
          <div id="party-finder-others" hidden={!expanded}>
            {expanded && choices.slice(shortlist).map((choice) => suggestion(choice, players))}
          </div>
        </>
      )}
    </div>
  );
}
