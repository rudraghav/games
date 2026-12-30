'use client';
import { useId } from 'react';
import { backyard, houseWalls, loftEdge, stairsFoot, stairsX, stairWidth } from './model/house';
import type { Point, Zone } from './model/layout';
import { isTopDown, roomMap, type TopDownRoom } from './model/top-down';
import { campTents, route, stops, type Stop, type Venue } from './model/venues';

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
            <g
              key={i}
              className={id === 'flip' && i === 1 ? 'venue-flip' : undefined}
              transform={'translate(' + i * 23 + ' ' + (i === 1 ? -8 : 1) + ')'}
            >
              <path d="M-12-23h24L8 10H-8Z" fill={id === 'pong' ? '#c8413f' : '#428fa2'} />
              <ellipse rx="12" ry="4" cy={-23} fill="#752438" stroke="#ffe4c9" strokeWidth="2" />
            </g>
          ))}
          {id === 'pong' && <circle className="venue-ball" cx="40" cy="-37" r="6" fill="#fff0cd" />}
        </g>
      );
  }
}
// Read the same table and station coordinates as the walkable scene.
// Use the room's materials and silhouette even at phone map scale.
function Backdrop({ dunes, uid }: { dunes: boolean; uid: string }) {
  return (
    <g>
      <defs>
        <radialGradient id={uid + 'l'}>
          <stop stopColor={dunes ? '#ffc061' : '#ffae73'} stopOpacity=".43" />
          <stop offset="1" stopColor="#df6243" stopOpacity="0" />
        </radialGradient>
        <pattern width="28" height="28" patternUnits="userSpaceOnUse" id={uid + 'r'}>
          <path d="M14 0L28 14 14 28 0 14Z" stroke="#c79067" fill="none" />
          <path d="M14 7L21 14 14 21 7 14Z" fill="#377a7b" />
        </pattern>
      </defs>
      <path d="M-361-246H361V247H-361Z" fill="none" stroke="#ffca8a" opacity=".4" strokeWidth="4" />
      {!dunes && <path d="M-360 10H360" stroke="#223246" strokeWidth={25} />}
      {dunes ? (
        <>
          {/* The same trodden paths and cloth as the sand itself. */}
          <g transform="scale(20)" fill="none" strokeLinecap="round" strokeLinejoin="round">
            {route.map((path) => (
              <path
                key={path.join()}
                d={'M' + path.map((p) => p.join(' ')).join('L')}
                stroke="#d9a06a"
                strokeWidth="1.1"
                opacity=".5"
              />
            ))}
            {campTents.map((t) => (
              <path
                key={t.x}
                d={`M${t.x - 1.4} ${t.z + 0.9}L${t.x} ${t.z - 1.3}L${t.x + 1.4} ${t.z + 0.9}Z`}
                fill="#a53935"
                stroke="#e6a65f"
                strokeWidth=".14"
              />
            ))}
          </g>
          <rect x="-240" y="-5" width="600" height="30" fill={'url(#' + uid + 'r)'} />
          <path d="M-240 -10H360M-240 30H360" stroke="#e5a269" strokeWidth="2" />
          <path
            d="M-44-153H44V-42H-44Z"
            fill={'url(#' + uid + 'r)'}
            stroke="#e2a979"
            opacity=".68"
          />
          <path
            className="venue-beam"
            d="M-54-180L-97-54Q-68-37-39-53Z"
            fill="#fcd884"
            opacity=".21"
          />
          <path
            className="venue-beam venue-alt"
            d="M54-180L97-54Q68-37 39-53Z"
            fill="#66edcd"
            opacity=".25"
          />
        </>
      ) : (
        <path
          d="M-360-1H360M-360 21H360M-360 10H360"
          fill="none"
          stroke="#edbf7e"
          strokeWidth="2"
        />
      )}
      {[-1, 1].map((sign) => (
        <g key={sign} transform={'scale(' + sign + ' 1)'}>
          {Array.from({ length: dunes ? 5 : 3 }, (_, i) => (
            <g key={i} transform={'translate(' + (dunes ? 124 + i * 51 : 143 + i * 84) + ' -225)'}>
              {dunes ? (
                <>
                  <path d="M-23 13V-20H23V13" fill="#8d453e" stroke="#df805b" strokeWidth="2" />
                  <path
                    d="M-15 13V-1Q-15-13 0-18Q15-13 15-1V13Z"
                    fill={i % 2 ? '#318184' : '#d58a52'}
                    stroke="#422537"
                    strokeWidth="4"
                  />
                  <path d="M-7-9V13M0-16V13M7-9V13" stroke="#37233a" strokeWidth="3" />
                </>
              ) : (
                <>
                  <rect
                    x="-34"
                    y="-19"
                    width="68"
                    height="39"
                    fill="#72889e"
                    stroke="#382335"
                    strokeWidth="5"
                  />
                  <path d="M-30 0H30M0-18V18M-19-18V18M19-18V18" stroke="#382335" strokeWidth="4" />
                </>
              )}
            </g>
          ))}
          <path d="M96-225Q208-169 358-225" fill="none" stroke="#241827" strokeWidth="3" />
          {Array.from({ length: 11 }, (_, i) => (
            <g
              key={i}
              transform={
                'translate(' + (106 + i * 24) + ' ' + (-221 + 24 * Math.sin(i * 0.314)) + ')'
              }
            >
              {dunes ? (
                <ellipse
                  className={i % 2 ? 'venue-lamp' : 'venue-lamp venue-alt'}
                  rx="4"
                  ry="6"
                  fill={i % 2 ? '#ffc271' : '#ed6245'}
                />
              ) : (
                <path d="M-8 0H8L0 19Z" fill={i % 2 ? '#c83e4b' : '#35809a'} stroke="#ffdf94" />
              )}
            </g>
          ))}
        </g>
      ))}
      <circle
        cy="10"
        r="58"
        fill={dunes ? '#372236' : '#632c3a'}
        stroke="#c38552"
        strokeWidth="3"
      />
      <circle cy="10" r="51" fill="none" stroke="#f0be7c" strokeWidth="5" strokeDasharray="4 9" />
    </g>
  );
}

function HousePlan() {
  const rise = stairsFoot - loftEdge;
  return (
    <g>
      <g transform="scale(20)">
        <rect x="-18" y="-12" width="36" height={12 + loftEdge} fill="#27364c" />
        <rect
          x={backyard.left}
          y={backyard.gate}
          width={backyard.right - backyard.left}
          height={12 - backyard.gate}
          fill="#225544"
        />
        <rect x="-8.98" y={backyard.gate} width="6" height={12 - backyard.gate} fill="#1b494a" />
        <rect x="9.25" y={loftEdge} width="8.75" height={-loftEdge} fill="#40264b" />
        {houseWalls.map(({ x, z, w, d, kind }, i) => (
          <rect
            key={i}
            x={x - w / 2}
            y={z - d / 2}
            width={w}
            height={d}
            fill={kind === 'fence' ? '#a59361' : '#cc9969'}
          />
        ))}
        {[-1, 1].map((side) => (
          <g key={side} transform={'translate(' + side * stairsX + ' ' + loftEdge + ')'}>
            <rect x={-stairWidth / 2} width={stairWidth} height={rise} fill="#925843" />
            {Array.from({ length: 9 }, (_, i) => (
              <rect
                key={i}
                x={-stairWidth / 2}
                y={(rise * i) / 9}
                height=".07"
                width={stairWidth}
                fill="#efbe8e"
              />
            ))}
            <path
              d="M0 3.5V.6M-.8 1.6L0 .6L.8 1.6"
              stroke="#fff6de"
              fill="none"
              strokeWidth=".21"
            />
          </g>
        ))}
      </g>
      <g fontSize="26" fontWeight="700" textAnchor="middle" fill="#f6daaa">
        <text y="-130">LOFT</text>
        <text x={(backyard.left + backyard.right) * 10} y="222">
          YARD
        </text>
      </g>
    </g>
  );
}

interface Props<Id extends Venue> {
  zone: Id;
  layout: Zone;
  self: Point;
  onStop: (s: Stop) => void;
}

/** The numbered places, in words, under a plan that shows them as numbers. */
function Key({ places, onStop }: { places: Stop[]; onStop: (s: Stop) => void }) {
  return (
    <div className="venue-plan-key">
      {places.map((s, i) => (
        <button key={s.id} type="button" aria-label={'Look at ' + s.name} onClick={() => onStop(s)}>
          <b aria-hidden="true">{i + 1}</b>
          <span>{s.name}</span>
        </button>
      ))}
    </div>
  );
}

/** A room seen from above is already a map, so its plan is a picture of it. */
function RoomPicture({ zone, layout, self, onStop }: Props<TopDownRoom>) {
  const { minX, minZ, maxX, maxZ } = layout.bounds;
  const edge = { x: minX, y: minZ, width: maxX - minX, height: maxZ - minZ };
  const left = self.x > maxX - 8;
  return (
    <div className="venue-plan" role="group" aria-label={layout.name + ' map'}>
      <div className="venue-plan-map">
        <svg viewBox={[edge.x, edge.y, edge.width, edge.height].join(' ')} aria-hidden="true">
          <image href={roomMap(zone)} {...edge} preserveAspectRatio="none" />
          {stops[zone].map((s, i) => (
            <g key={s.id} transform={'translate(' + s.x + ' ' + s.z + ')'}>
              <circle r="1.55" fill="#1a1826" stroke="#ffc279" strokeWidth=".2" />
              <text y=".72" fontSize="2" fontWeight="700" fill="#ffda96" textAnchor="middle">
                {i + 1}
              </text>
            </g>
          ))}
          <g transform={'translate(' + self.x + ' ' + self.z + ')'}>
            <circle r="1.5" fill="#77ffcd50" />
            <circle r=".72" fill="#52edc0" stroke="white" strokeWidth=".24" />
            <text
              x={left ? -1.3 : 1.3}
              y=".68"
              fontSize="1.9"
              fontWeight="700"
              textAnchor={left ? 'end' : 'start'}
              fill="#d9fff0"
              stroke="#14121c"
              strokeWidth=".45"
              paintOrder="stroke"
            >
              You
            </text>
          </g>
        </svg>
      </div>
      <Key places={stops[zone]} onStop={onStop} />
      <p>Pick a place to look at it first. You stay where you are.</p>
    </div>
  );
}

export default function VenuePlan({ zone, ...props }: Props<Venue>) {
  return isTopDown(zone) ? (
    <RoomPicture zone={zone} {...props} />
  ) : (
    <FestivalPlan zone={zone} {...props} />
  );
}

function FestivalPlan({ zone, layout, self, onStop }: Props<Exclude<Venue, TopDownRoom>>) {
  const uid = useId(),
    dunes = zone === 'dunes';
  return (
    <div className="venue-plan" role="group" aria-label={layout.name + ' floor plan'}>
      <div className="venue-plan-map">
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
          {dunes ? <Backdrop dunes={dunes} uid={uid} /> : <HousePlan />}
          {layout.spots.map((t) => (
            <g key={t.id} opacity=".91" fill="#e9b97b">
              <rect
                x={t.x * 20 - 48}
                y={t.z * 20 - 48}
                width="96"
                height="96"
                rx={dunes ? 47 : 5}
                fill={dunes ? '#2c5359' : t.x > 0 ? '#762839' : '#243a57'}
                stroke="#c4906c"
                strokeWidth="2"
              />
              <circle
                cx={t.x * 20}
                cy={t.z * 20}
                r="42"
                fill="none"
                stroke="#db974e"
                strokeWidth="2"
                strokeDasharray="4 6"
              />
              <circle
                cx={t.x * 20}
                cy={t.z * 20}
                r="19"
                fill="#994e39"
                stroke="#e9b97b"
                strokeWidth="3"
              />
              {t.seats.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x * 20}
                  cy={p.z * 20}
                  r="8"
                  fill={dunes ? (i % 2 ? '#d47751' : '#eab57d') : '#301f25'}
                  stroke="#d59563"
                  strokeWidth="2"
                />
              ))}
            </g>
          ))}
          <circle
            cy="10"
            r="41"
            fill="none"
            stroke="#e7b76e"
            strokeWidth="2"
            strokeDasharray="3 4"
          />
          <path
            fill="#f4b965"
            d={
              dunes
                ? 'M0-20L10 1L26 10L10 19L0 40L-10 19L-26 10L-10 1Z'
                : 'M-21-13H21Q21 11 4 15V26H15V32H-15V26H-4V15Q-21 11-21-13Z'
            }
          />
          {!dunes
            ? stops.frat.map((s, i) => (
                <g key={s.id} transform={'translate(' + s.x * 20 + ' ' + s.z * 20 + ')'}>
                  <circle r="28" fill="#1a1826" stroke="#ffc279" strokeWidth="3" />
                  <text y="11" fontSize="33" fontWeight="700" fill="#ffda96" textAnchor="middle">
                    {i + 1}
                  </text>
                </g>
              ))
            : stops.dunes.map((s) => (
                <g key={s.id} transform={'translate(' + s.x * 20 + ' ' + s.z * 20 + ')'}>
                  <ellipse cy="-9" rx="102" ry="96" fill={'url(#' + uid + 'l)'} />
                  <ellipse cy="12" rx="53" ry="10" fill="#1d1428" opacity=".66" />
                  <Icon id={s.id} />
                  {s.id === 'chai' && (
                    <path
                      className="venue-steam"
                      d="M-4-33q-4-4 0-10t0-10M5-32q-4-4 0-10"
                      fill="none"
                      stroke="#ffe7ba"
                      strokeWidth="3"
                    />
                  )}
                  {s.id === 'camp' && (
                    <path
                      className="venue-lamp"
                      d="M-5 10Q-10 3-2-1L1-9Q3 1 7 3L5 10Z"
                      fill="#ffaf42"
                    />
                  )}
                </g>
              ))}
          <g transform={'translate(' + self.x * 20 + ' ' + self.z * 20 + ')'}>
            <circle r="23" fill="#77ffcd30" />
            <circle r="10" fill="#52edc0" stroke="white" strokeWidth="3" />
            <text
              x={self.x > 14 ? -18 : 18}
              y="9"
              fontSize="26"
              fontWeight="700"
              textAnchor={self.x > 14 ? 'end' : 'start'}
              fill="#d9fff0"
              stroke="#14121c"
              strokeWidth="6"
              paintOrder="stroke"
            >
              You
            </text>
          </g>
        </svg>
        {dunes &&
          stops.dunes.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-label={'Look at ' + s.name}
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
      {!dunes && <Key places={stops.frat} onStop={onStop} />}
      <p>Pick a place to look at it first. You stay where you are.</p>
    </div>
  );
}
