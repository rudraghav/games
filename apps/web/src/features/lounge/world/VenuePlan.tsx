'use client';
import { useId } from 'react';
import type { Point, Zone } from './model/layout';
import { stops, type Stop, type Venue } from './model/venues';

// A second way to explore the same coordinates when a WebGL scene isn't available.
function Icon({ id }: { id: Stop['id'] }) {
  switch (id) {
    case 'palace':
      return (
        <g>
          <path fill="#ad5542" d="M-49 15v-36h98v36z" />
          <path fill="#ffb769" d="M-52-24h104v6H-52zM-50 10h100v5H-50z" />
          {[-35, 0, 35].map((x) => (
            <g key={x} transform={'translate(' + x + ' 0)'}>
              <path
                fill="#3e263b"
                stroke="#ffbd72"
                strokeWidth="2"
                d="M-10 9V-2Q-10-10 0-14Q10-10 10-2V9Z"
              />
              <path fill="#56b6ab" d="M-11-24Q-12-31 0-37Q12-31 11-24z" />
              <path stroke="#f4b25c" strokeWidth="2" d="M0-34v-8" />
            </g>
          ))}
        </g>
      );
    case 'camp':
    case 'canopy':
      return (
        <g>
          <path fill="#e6a65f" d="M-40 12l4-22L0-39 36-10l4 22z" />
          <path
            fill={id === 'camp' ? '#a53935' : '#237674'}
            d="M-40 12l4-22L0-39-19-9l-3 21zM40 12l-4-22L0-39 19-9l3 21z"
          />
          <path fill="#241c34" d="M-13 12L0-12l13 24z" />
          <path stroke="#ffe6af" fill="none" strokeWidth="2" d="M-36-10H36M0-39v-9" />
        </g>
      );
    case 'chai':
      return (
        <g>
          <path fill="#388376" d="M-32-18h64v31h-64z" />
          <path fill="#ffd882" d="M-38-10l6-16h64l6 16z" />
          {[-27, -9, 9, 27].map((x) => (
            <rect key={x} x={x - 5} y="-26" width="10" height="16" fill="#bf5644" />
          ))}
          <path
            stroke="#fff1ca"
            fill="none"
            strokeWidth="3"
            d="M-9-4h17Q9 7 0 7Q-9 7-9-4M8-3q10 0 0 6"
          />
        </g>
      );
    case 'darts':
      return (
        <g transform="translate(0 -10)">
          {['#ead9ac', '#c64749', '#26463d', '#f3daa7', '#b73437'].map((c, i) => (
            <circle key={i} r={27 - 5.5 * i} fill={c} />
          ))}
          <path stroke="#fff3c0" strokeWidth="3" d="M0 0l25-23" />
          <path fill="#ffd980" d="M17-16l8-16v8h9z" />
        </g>
      );
    case 'pool':
      return (
        <g>
          <rect
            x="-42"
            y="-31"
            width="84"
            height="46"
            rx="6"
            fill="#1b8065"
            stroke="#c89454"
            strokeWidth="5"
          />
          <path stroke="#fff1c9" strokeWidth="3" d="M-53 6l43-12" />
          {['#fff1c9', '#ffb638', '#cc3835', '#ffdcc4', '#171329'].map((c, i) => (
            <circle
              key={i}
              cx={[-6, 11, 18, 18, 25][i]}
              cy={[-6, -8, -12, -4, -8][i]}
              r="3.8"
              fill={c}
            />
          ))}
        </g>
      );
    default:
      return (
        <g transform="translate(-23 0)">
          {[0, 1, 2].map((i) => (
            <g key={i} transform={'translate(' + i * 23 + ' ' + (i === 1 ? -8 : 1) + ')'}>
              <path d="M-12-23h24L8 10H-8Z" fill={id === 'pong' ? '#c8413f' : '#428fa2'} />
              <ellipse rx="12" ry="4" cy={-23} fill="#752438" stroke="#ffe4c9" strokeWidth="2" />
            </g>
          ))}
          {id === 'pong' && <circle cx="40" cy="-37" r="6" fill="#fff0cd" />}
        </g>
      );
  }
}
export default function VenuePlan({
  zone,
  layout,
  self,
  onStop,
}: {
  zone: Venue;
  layout: Zone;
  self: Point;
  onStop: (s: Stop) => void;
}) {
  const uid = useId(),
    dunes = zone === 'dunes';
  return (
    <div className="venue-plan" role="group" aria-label={layout.name + ' floor plan'}>
      <svg viewBox="-390 -275 780 550" aria-hidden="true">
        <defs>
          <radialGradient id={uid}>
            <stop stopColor={dunes ? '#85443e' : '#544038'} />
            <stop offset="1" stopColor={dunes ? '#301f35' : '#231e28'} />
          </radialGradient>
          <pattern
            id={uid + 'p'}
            width={dunes ? 42 : 112}
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              stroke="#f7c387"
              strokeWidth="1.5"
              fill="none"
              d={dunes ? 'M21 16l4 4-4 4-4-4Z' : 'M0 0H112M0 20H112M56 0V20M0 20V40'}
            />
          </pattern>
        </defs>
        <rect x="-390" y="-275" width="780" height="550" fill={'url(#' + uid + ')'} />
        <rect
          x="-390"
          y="-275"
          width="780"
          height="550"
          opacity=".17"
          fill={'url(#' + uid + 'p)'}
        />
        <rect
          x="-377"
          y="-261"
          width="754"
          height="522"
          fill="none"
          stroke="#efc48a"
          opacity=".48"
          strokeWidth="2"
          rx="24"
        />
        {layout.spots.map((t) => (
          <g key={t.id} opacity=".36" fill="#e9b97b">
            <circle
              cx={t.x * 20}
              cy={t.z * 20}
              r="23"
              fill="none"
              stroke="#e9b97b"
              strokeWidth="3"
            />
            {t.seats.map((p, i) => (
              <circle key={i} cx={p.x * 20} cy={p.z * 20} r="7" />
            ))}
          </g>
        ))}
        <circle cy="10" r="41" fill="none" stroke="#e7b76e" strokeWidth="2" strokeDasharray="3 4" />
        <path
          fill="#f4b965"
          d={
            dunes
              ? 'M0-20L10 1L26 10L10 19L0 40L-10 19L-26 10L-10 1Z'
              : 'M-21-13H21Q21 11 4 15V26H15V32H-15V26H-4V15Q-21 11-21-13Z'
          }
        />
        {stops[zone].map((s) => (
          <g key={s.id} transform={'translate(' + s.x * 20 + ' ' + s.z * 20 + ')'}>
            <Icon id={s.id} />
          </g>
        ))}
        <g transform={'translate(' + self.x * 20 + ' ' + self.z * 20 + ')'}>
          <circle r="23" fill="#77ffcd30" />
          <circle r="10" fill="#52edc0" stroke="white" strokeWidth="3" />
        </g>
      </svg>
      {stops[zone].map((s) => (
        <button
          key={s.id}
          type="button"
          aria-label={'Visit ' + s.name}
          onClick={() => onStop(s)}
          style={{
            left: Math.min(83, Math.max(17, 50 + (s.x * 100) / 39)) + '%',
            top: Math.min(88, 50 + (s.z * 100) / 27.5) + '%',
          }}
        >
          <span>{s.name}</span>
        </button>
      ))}
    </div>
  );
}
