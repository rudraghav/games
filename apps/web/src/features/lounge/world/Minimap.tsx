'use client';
import { useId } from 'react';
import { Map as MapIcon, Minimize2 } from 'lucide-react';
import type { Point, Zone } from './model/layout';
import type { ListedRoom } from './model/scene-spec';

/**
 * A small corner map of the zone: you, the tables and how busy each is. Tap anywhere on it to
 * walk there; each table is also a button. Collapsible; hidden at the far zoom level, where
 * the view itself is the map.
 */
export function Minimap({
  zone,
  self,
  tables,
  open,
  onToggle,
  onWalk,
  onTable,
}: {
  zone: Zone;
  self: Point;
  tables: { spot: string; x: number; z: number; room: ListedRoom | null }[];
  open: boolean;
  onToggle: () => void;
  onWalk: (point: Point) => void;
  onTable: (spot: string) => void;
}) {
  const id = useId();
  const { bounds } = zone;
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  if (!open)
    return (
      <button type="button" className="lounge-minimap-toggle icon-button" aria-label="Show the small map" aria-expanded={false} aria-controls={id} onClick={onToggle}>
        <MapIcon size={18} aria-hidden="true" />
      </button>
    );
  return (
    <div className="lounge-minimap" id={id}>
      <div className="lounge-minimap-heading">
        <span>Salon map</span>
        <button type="button" className="icon-button" aria-label="Hide the small map" aria-expanded aria-controls={id} onClick={onToggle}>
          <Minimize2 size={16} aria-hidden="true" />
        </button>
      </div>
      <svg
        viewBox={`${bounds.minX} ${bounds.minZ} ${width} ${depth}`}
        role="img"
        aria-label="Map of the salon. Tap a place to walk there."
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          onWalk({
            x: bounds.minX + ((event.clientX - box.left) / box.width) * width,
            z: bounds.minZ + ((event.clientY - box.top) / box.height) * depth,
          });
        }}
      >
        <rect x={bounds.minX} y={bounds.minZ} width={width} height={depth} className="lounge-minimap-floor" />
        <rect x={bounds.minX} y={zone.runner.minZ} width={width} height={zone.runner.maxZ - zone.runner.minZ} className="lounge-minimap-runner" />
        {tables.map((table) => (
          <g
            key={table.spot}
            role="button"
            tabIndex={0}
            aria-label={table.room ? `Walk to ${table.room.gameName}, ${table.room.seatsTaken} of ${table.room.seatsTotal}` : 'Walk to an empty table'}
            className="lounge-minimap-table"
            data-busy={table.room ? (table.room.seatsTaken > 0 || table.room.status === 'playing' ? 'true' : 'false') : undefined}
            onClick={(event) => {
              event.stopPropagation();
              onTable(table.spot);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onTable(table.spot);
              }
            }}
          >
            <circle cx={table.x} cy={table.z} r={2.2} />
            {table.room ? (
              <text x={table.x} y={table.z + 0.9} textAnchor="middle">
                {table.room.seatsTaken}/{table.room.seatsTotal}
              </text>
            ) : null}
          </g>
        ))}
        <circle cx={self.x} cy={self.z} r={0.9} className="lounge-minimap-self" />
      </svg>
    </div>
  );
}
