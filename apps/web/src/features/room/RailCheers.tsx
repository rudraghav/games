'use client';
import { useEffect, useRef, useState } from 'react';
import type { Room } from '@games/api-client';
import { playSound } from '@/shared/sound';

type Cheer = Room['cheers'][number];
type Flying = Cheer & { lane: number; until: number };

/** How long one cheer floats; the CSS animation runs for the same time. */
export const FLY_MS = 2600;
const MAX_FLYING = 8;
const LANES = 4;

/** A steady lane for each cheer, so a burst spreads out instead of stacking. */
export function laneOf(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % LANES;
}

/**
 * The cheers in a view not shown yet, ready to fly, and the ids now known. The first view
 * (`known` null) only records what is there: a reload or remount never replays a cheer.
 */
export function takeFresh(
  known: ReadonlySet<string> | null,
  cheers: readonly Cheer[],
  now: number,
) {
  const ids = new Set(known ?? []);
  const fresh: Flying[] = [];
  for (const cheer of cheers) {
    if (ids.has(cheer.id)) continue;
    ids.add(cheer.id);
    if (known) fresh.push({ ...cheer, lane: laneOf(cheer.id), until: now + FLY_MS });
  }
  return { fresh, known: ids };
}

/**
 * Cheers from the rail (house-party plan C10): people watching a lounge table send one of
 * six reactions, and the table sees each rise once in a corner and fade. A cheer names
 * nobody. The cheers already in the first view count as seen, so a reload never replays them.
 */
export function RailCheers({ cheers }: { cheers: Room['cheers'] }) {
  const seen = useRef<Set<string> | null>(null);
  const [flying, setFlying] = useState<Flying[]>([]);
  useEffect(() => {
    const { fresh, known } = takeFresh(seen.current, cheers, performance.now());
    seen.current = known;
    if (fresh.length) {
      setFlying((current) => [...current, ...fresh].slice(-MAX_FLYING));
      playSound('cheer');
    }
  }, [cheers]);
  const oldest = flying[0];
  useEffect(() => {
    if (!oldest) return;
    // Every cheer leaves when its own flight ends, so a burst clears together.
    const timer = window.setTimeout(
      () => setFlying((current) => current.filter((cheer) => cheer.until > performance.now())),
      Math.max(0, oldest.until - performance.now()) + 20,
    );
    return () => window.clearTimeout(timer);
  }, [oldest]);
  const latest = flying.at(-1);
  return (
    <div className="rail-cheers" data-active={flying.length > 0 || undefined}>
      <div className="rail-cheers__sky" aria-hidden="true">
        {flying.map((cheer) => (
          <span key={cheer.id} className="rail-cheer" data-lane={cheer.lane}>
            {cheer.emoji}
          </span>
        ))}
      </div>
      {flying.length ? (
        <span className="rail-cheers__label" aria-hidden="true">
          From the rail
        </span>
      ) : null}
      <p className="sr-only" role="status">
        {latest ? `Cheer from the rail: ${latest.emoji}` : ''}
      </p>
    </div>
  );
}
