'use client';
import { useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { Button, ChoiceGroup, GameTile } from '@games/ui';
import { games } from '@games/api-client/catalog';
import { GameArt } from '@/shared/GameArt';
import { gamePath } from '@/shared/game-paths';
import { homeGames, lastLocal } from './home-games';
import { teamsNote } from './catalogue-search';
import { browseGames, occasions, opensWithBots, type Occasion } from './occasions';

/**
 * The one featured game. It leads the default view as a wide card, or as the first ordinary tile
 * when a `lead` is the page's one large card. Everywhere else it is a tile like the others.
 */
export const FEATURED_GAME = 'tarot';

/**
 * The one library on the home page: a search box, one row of occasions, and a
 * grid in which every game appears once. In the default view (All, no search)
 * the featured game comes first as one wide card and the rest follow in
 * discovery order. For teams adds one line saying how its games were picked,
 * and only while it is chosen: there is one row of filters, never a second.
 */
export function GameLibrary({
  preset,
  includeSoloArcade = false,
  lead,
}: {
  /** Only the home page includes browser games. Quick join keeps the server catalogue. */
  includeSoloArcade?: boolean;
  /** The occasion to open with, for example from Play solo. */
  preset?: Occasion;
  /** House parties: the large card that opens the default view and With friends. */
  lead?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [occasion, setOccasion] = useState<Occasion>(preset ?? 'all');
  const search = useRef<HTMLInputElement>(null);
  const occasionRow = useRef<HTMLDivElement>(null);
  const teams = occasion === 'teams';
  const found = browseGames(includeSoloArcade ? homeGames : games, query, occasion);
  // Featured only when nothing narrows the list, and never shown twice.
  const featured =
    occasion === 'all' && !query.trim()
      ? found.find((game) => game.id === FEATURED_GAME)
      : undefined;
  const shown = featured ? [featured, ...found.filter((game) => game !== featured)] : found;
  const leading = !query.trim() && (occasion === 'all' || occasion === 'friends') ? lead : null;
  const wide = leading ? undefined : featured;
  const choose = setOccasion;
  const reset = () => {
    setQuery('');
    choose('all');
    if (occasionRow.current) occasionRow.current.scrollLeft = 0;
    search.current?.focus();
  };
  return (
    <section id="games" className="game-library" aria-label="Games">
      <div className="library-controls">
        <label className="library-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search games</span>
          <input
            ref={search}
            type="search"
            aria-label="Search games"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search games"
            aria-controls="game-catalogue"
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) setQuery('');
            }}
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                search.current?.focus();
              }}
            >
              <X size={16} />
            </button>
          ) : null}
        </label>
        <div className="library-occasion-row" ref={occasionRow}>
          <ChoiceGroup
            label="Occasion"
            className="library-occasions"
            options={occasions}
            value={occasion}
            onChange={choose}
          />
        </div>
        {/* One row of filters: For teams adds its honest note and nothing to choose. */}
        {teams ? <p className="team-note">{teamsNote}</p> : null}
        <p className="library-count sr-only" role="status" aria-atomic="true">
          {shown.length} {shown.length === 1 ? 'game' : 'games'}
        </p>
      </div>
      <div id="game-catalogue">
        {shown.length ? (
          <div className="catalogue-grid">
            {leading}
            {shown.map((game) => (
              <GameTile
                key={game.id}
                name={game.name}
                minPlayers={game.minPlayers}
                maxPlayers={game.maxPlayers}
                minutes={game.minutes}
                tone={game.color}
                variant={wide === game ? 'featured' : 'standard'}
                subtitle={wide === game ? game.subtitle : undefined}
                actionLabel={wide === game ? 'Start reading' : undefined}
                groupLabel={game.family === 'organiser' ? 'Any group' : undefined}
                soloMode={opensWithBots(occasion, game)}
                edition={game.rulesVersion.startsWith('house-') ? 'house' : 'standard'}
                artwork={game.id === lastLocal.id ? <LastLocalCover /> : <GameArt game={game} />}
                href={
                  game.id === lastLocal.id
                    ? lastLocal.href
                    : `${gamePath(game.id)}${opensWithBots(occasion, game) ? '?mode=bots' : ''}`
                }
              />
            ))}
          </div>
        ) : (
          <div className="library-empty">
            <h3>No games found</h3>
            <p>Try another name, or look through all games.</p>
            <Button variant="secondary" onClick={reset}>
              Show all games
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

function LastLocalCover() {
  return (
    <span
      className="game-art game-art--last-local"
      aria-hidden="true"
      style={{
        backgroundImage: 'url(/game-art/last-local.webp)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        position: 'absolute',
        inset: 0,
      }}
    />
  );
}
