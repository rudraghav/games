'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ButtonLink } from '@/shared/ButtonLink';
import { loungePath } from '@/shared/lounge-path';
import { Minimize2, Sofa, X } from 'lucide-react';
import { dockablePath } from '@/shared/lounge-dock-signal';
import { currentDock, leaveDock } from './lounge-dock';
import { assignRooms } from './model/scene-spec';
import './lounge-pip.css';

const REFRESH_MS = 500;

/**
 * The lounge, small, while you play or watch: the salon from above with people as dots,
 * how many are here and talking, and one tap back. It follows the dock: on a page that is
 * neither a game nor a table it leaves the lounge instead.
 */
interface PipView {
  people: { id: string; x: number; z: number; you: boolean; talking: boolean }[];
  tables: { id: string; x: number; z: number; game: boolean }[];
  talking: number;
}

function read(): PipView | null {
  const dock = currentDock();
  if (!dock) return null;
  const { world } = dock;
  const now = performance.now();
  const talking = new Set([...world.bubbles].filter(([, bubble]) => bubble.until > now).map(([id]) => id));
  return {
    people: world.people(now).map((person) => ({
      id: person.id, x: person.x, z: person.z, you: person.kind === 'self', talking: talking.has(person.id),
    })),
    tables: assignRooms(world.zone.spots, world.rooms).map(({ spot, room }) => ({ id: spot.id, x: spot.x, z: spot.z, game: Boolean(room) })),
    talking: talking.size,
  };
}

export default function LoungePip({ path }: { path: string }) {
  const dockable = dockablePath(path);
  // A page with a place in its top bar starts with the small button there; others show the card.
  const [open, setOpen] = useState(() => window.innerWidth >= 900 && !document.getElementById('lounge-dock-anchor'));
  const [place, setPlace] = useState<{ top: number; right: number } | null>(null);
  // Until you open or shut it yourself, a top bar that appears later takes the button.
  const chosen = useRef(false);
  const choose = (value: boolean) => {
    chosen.current = true;
    setOpen(value);
  };
  const [view, setView] = useState<PipView | null>(null);
  // Pages with a place for it in their top bar (rooms, watching) get the small button there,
  // so it never covers a hand or a full-width button.
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!dockable) {
      leaveDock();
      return;
    }
    const dock = currentDock();
    if (dock && !path.startsWith('/lounge/')) dock.game = path;
    const refresh = () => {
      setView(read());
      const found = document.getElementById('lounge-dock-anchor');
      setAnchor(found);
      if (found && !chosen.current) setOpen(false);
      // Hang the card from the bottom of the bar, under the button's right edge.
      const box = found?.getBoundingClientRect();
      const bar = (found?.closest('header') ?? found)?.getBoundingClientRect();
      setPlace(box && bar && bar.bottom > 0 ? { top: bar.bottom + 8, right: Math.max(12, window.innerWidth - box.right) } : null);
    };
    refresh();
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [dockable, path]);

  const dock = currentDock();
  if (!dock || !dockable || !view) return null;
  const here = view.people.length;
  const summary = `${here} here${view.talking ? ` · ${view.talking} talking` : ''}`;

  if (!open) {
    const button = (
      <button type="button" className="lounge-pip-button" onClick={() => choose(true)} aria-label={`Show the lounge: ${summary}`}>
        <Sofa size={20} aria-hidden="true" />
        <span className="lounge-pip-count">{here}</span>
      </button>
    );
    return anchor ? createPortal(button, anchor) : <div className="lounge-pip lounge-pip--closed">{button}</div>;
  }

  const { bounds } = dock.world.zone;
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  return (
    <aside
      className={place ? 'lounge-pip lounge-pip--popover' : 'lounge-pip'}
      style={place ? { top: place.top, right: place.right } : undefined}
      aria-label="The lounge"
    >
      <div className="lounge-pip-head">
        <Sofa size={16} aria-hidden="true" />
        <strong>{dock.world.zone.name}</strong>
        <span className="lounge-pip-summary">{summary}</span>
        <button type="button" className="lounge-pip-icon" onClick={() => choose(false)} aria-label="Make the lounge small">
          <Minimize2 size={16} aria-hidden="true" />
        </button>
      </div>
      <Link href={loungePath(dock.zone)} className="lounge-pip-map" aria-label="Back to the lounge">
        <svg viewBox={`${bounds.minX} ${bounds.minZ} ${width} ${depth}`} role="img" aria-hidden="true">
          <rect x={bounds.minX} y={bounds.minZ} width={width} height={depth} className="lounge-pip-floor" />
          {view.tables.map((table) => (
            <circle key={table.id} cx={table.x} cy={table.z} r={1.9} className={table.game ? 'lounge-pip-table lounge-pip-table--game' : 'lounge-pip-table'} />
          ))}
          {view.people.map((person) => (
            <circle
              key={person.id}
              cx={person.x}
              cy={person.z}
              r={person.you ? 0.9 : 0.6}
              className={person.you ? 'lounge-pip-you' : person.talking ? 'lounge-pip-person lounge-pip-person--talking' : 'lounge-pip-person'}
            />
          ))}
        </svg>
      </Link>
      <div className="lounge-pip-actions">
        <ButtonLink href={loungePath(dock.zone)} variant="secondary">
          Back to the lounge
        </ButtonLink>
        <button type="button" className="lounge-pip-icon" onClick={() => leaveDock()} aria-label="Leave the lounge">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
