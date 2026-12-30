'use client';
import { useId } from 'react';
import { Map as MapIcon, Minimize2 } from 'lucide-react';
import { gardenMap } from './model/garden';
import { roomMaps } from './model/room-plans';
import { isTopDown, roomMap } from './model/top-down';
import { isVenue, stops, type Stop } from './model/venues';
import './spaces.css';
import type { Point, Zone } from './model/layout';
import type { ListedRoom } from './model/scene-spec';

/**
 * A small corner map of the zone: you, the tables and how busy each is. Tap anywhere on it to
 * walk there; each table is also a button. Collapsible; hidden at the far zoom level, where
 * the view itself is the map. `rotated` follows the view's quarter turn on portrait phones
 * (east up), so the map and the room always point the same way.
 */
export function Minimap({
  zone,
  self,
  tables,
  open,
  rotated = false,
  onToggle,
  onWalk,
  onStop,
  onTable,
}: {
  zone: Zone;
  self: Point;
  tables: { spot: string; x: number; z: number; room: ListedRoom | null }[];
  open: boolean;
  rotated?: boolean;
  onToggle: () => void;
  onWalk: (point: Point) => void;
  onStop?: (stop: Stop) => void;
  onTable: (spot: string) => void;
}) {
  const id = useId();
  const { bounds } = zone;
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  // World (x, z) to map (u, v): turned, east is up and south is right.
  const toMap = (x: number, z: number) => (rotated ? { u: z, v: -x } : { u: x, v: z });
  const box = rotated
    ? { u: bounds.minZ, v: -bounds.maxX, w: depth, h: width }
    : { u: bounds.minX, v: bounds.minZ, w: width, h: depth };
  const runner = rotated
    ? { u: zone.runner.minZ, v: -bounds.maxX, w: zone.runner.maxZ - zone.runner.minZ, h: width }
    : { u: bounds.minX, v: zone.runner.minZ, w: width, h: zone.runner.maxZ - zone.runner.minZ };
  if (!open)
    return (
      <button
        type="button"
        className="lounge-minimap-toggle icon-button"
        aria-label="Show the small map"
        aria-expanded={false}
        aria-controls={id}
        onClick={onToggle}
      >
        <MapIcon size={18} aria-hidden="true" />
      </button>
    );
  const me = toMap(self.x, self.z);
  return (
    <div
      className="lounge-minimap"
      id={id}
      data-rotated={rotated || undefined}
      data-space={zone.id}
    >
      <div className="lounge-minimap-heading">
        <span>{zone.id === 'salon' ? 'Salon map' : 'Space map'}</span>
        <button
          type="button"
          className="icon-button"
          aria-label="Hide the small map"
          aria-expanded
          aria-controls={id}
          onClick={onToggle}
        >
          <Minimize2 size={16} aria-hidden="true" />
        </button>
      </div>
      <svg
        viewBox={`${box.u} ${box.v} ${box.w} ${box.h}`}
        role="img"
        aria-label={`Map of ${zone.id === 'salon' ? 'the salon' : zone.name}. Tap the floor to walk there.`}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const u = box.u + ((event.clientX - rect.left) / rect.width) * box.w;
          const v = box.v + ((event.clientY - rect.top) / rect.height) * box.h;
          onWalk(rotated ? { x: -v, z: u } : { x: u, z: v });
        }}
      >
        <rect x={box.u} y={box.v} width={box.w} height={box.h} className="lounge-minimap-floor" />
        {isTopDown(zone.id) ? (
          <image
            href={roomMap(zone.id)}
            x={zone.bounds.minX}
            y={zone.bounds.minZ}
            width={zone.bounds.maxX - zone.bounds.minX}
            height={zone.bounds.maxZ - zone.bounds.minZ}
            preserveAspectRatio="none"
            transform={rotated ? 'matrix(0 -1 1 0 0 0)' : undefined}
          />
        ) : isVenue(zone.id) ? (
          stops[zone.id].map((stop, i) => {
            const { u, v } = toMap(stop.x, stop.z);
            const w = Math.max(3, rotated ? stop.depth : stop.width);
            const h = Math.max(3, rotated ? stop.width : stop.depth);
            return (
              <g
                key={stop.id}
                role="button"
                tabIndex={0}
                aria-label={'Look at ' + stop.name}
                onClick={(event) => {
                  event.stopPropagation();
                  onStop?.(stop);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    event.stopPropagation();
                    onStop?.(stop);
                  }
                }}
              >
                <rect
                  x={u - w / 2}
                  y={v - h / 2}
                  width={w}
                  height={h}
                  rx={0.5}
                  fill={i % 2 ? '#214950' : '#672238'}
                  stroke="#ffe6af"
                  strokeWidth={0.22}
                />
                <text
                  x={u}
                  y={v + 0.85}
                  fill="#fff8e4"
                  fontSize={2.45}
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {i + 1}
                </text>
                <title>{stop.name}</title>
              </g>
            );
          })
        ) : zone.id === 'garden' ? (
          // Drawn in world units, then given the same quarter turn as everything else.
          <g transform={rotated ? 'matrix(0 -1 1 0 0 0)' : undefined} fill="none">
            <path d={gardenMap.water} className="lounge-minimap-water" />
            {gardenMap.paths.map((path) => (
              <path
                key={path.d}
                d={path.d}
                strokeWidth={path.width * 0.7}
                className="lounge-minimap-path"
              />
            ))}
            {gardenMap.crossings.map((path) => (
              <path
                key={path.d}
                d={path.d}
                strokeWidth={path.width * 0.6}
                className="lounge-minimap-bridge"
              />
            ))}
            <circle cx={0} cy={0.5} r={2.35} strokeWidth={1.7} className="lounge-minimap-bridge" />
          </g>
        ) : roomMaps[zone.id] ? (
          <g transform={rotated ? 'matrix(0 -1 1 0 0 0)' : undefined} fill="none">
            {roomMaps[zone.id]!.map(({ d, ink, width }) => (
              <path key={d} d={d} stroke={ink} strokeWidth={width} strokeLinejoin="round" />
            ))}
          </g>
        ) : (
          <rect
            x={runner.u}
            y={runner.v}
            width={runner.w}
            height={runner.h}
            className="lounge-minimap-runner"
          />
        )}
        {zone.id !== 'salon' && zone.id !== 'garden' && !isTopDown(zone.id) ? (
          <circle
            cx={toMap(0, 0.5).u}
            cy={toMap(0, 0.5).v}
            r={1.35}
            fill="var(--color-canvas)"
            stroke="var(--color-ink)"
            strokeWidth={0.35}
          />
        ) : null}
        {tables.map((table) => {
          const at = toMap(table.x, table.z);
          return (
            <g
              key={table.spot}
              role="button"
              tabIndex={0}
              aria-label={
                table.room
                  ? `Walk to ${table.room.gameName}, ${table.room.seatsTaken} of ${table.room.seatsTotal}`
                  : 'Walk to an empty table'
              }
              className="lounge-minimap-table"
              data-busy={
                table.room
                  ? table.room.seatsTaken > 0 || table.room.status === 'playing'
                    ? 'true'
                    : 'false'
                  : undefined
              }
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
              <circle
                cx={at.u}
                cy={at.v}
                r={isVenue(zone.id) ? 1.22 : zone.id === 'salon' ? 2.2 : 1.75}
              />
              {table.room ? (
                <text x={at.u} y={at.v + 0.9} textAnchor="middle">
                  {table.room.seatsTaken}/{table.room.seatsTotal}
                </text>
              ) : null}
            </g>
          );
        })}
        <circle cx={me.u} cy={me.v} r={0.9} className="lounge-minimap-self" />
        <text
          x={me.u + (me.u > box.u + box.w - 7 ? -1.5 : 1.5)}
          y={me.v + 0.9}
          textAnchor={me.u > box.u + box.w - 7 ? 'end' : 'start'}
          className="lounge-minimap-you"
          aria-hidden="true"
        >
          You
        </text>
      </svg>
      <p className="lounge-minimap-hint">
        {isVenue(zone.id) && !isTopDown(zone.id) && onStop ? 'Tap to walk, or a number to look.' : 'Tap to walk there.'}
      </p>
    </div>
  );
}
