import { memo } from 'react';
import { Counter, translate } from './fixtures';
import { distance, guide, pockets, radius, shift, unit, type Ball, type Point } from './pool';
import { angleOf, type Match, type Shot } from './rules';

const colours = [
  '#f8f4dc',
  '#eca22f',
  '#246cb5',
  '#ce392e',
  '#824493',
  '#e06724',
  '#29875b',
  '#9b3036',
];
const Felt = memo(function Felt({ id }: { id: string }) {
  return (
    <>
      <Counter id={id} width={740} height={404} />
      <rect
        width="736"
        height="400"
        rx="27"
        x="2"
        y="2"
        fill="#211518"
        stroke="#170e0c"
        strokeWidth="4"
      />
      <rect
        width="724"
        height="388"
        rx="21"
        x="8"
        y="8"
        fill={'url(#' + id + 'wood)'}
        stroke={'url(#' + id + 'brass)'}
        strokeWidth="4"
      />
      <rect width="714" height="380" rx="18" x="13" y="12" fill={'url(#' + id + 'grain)'} />
      <rect width="690" height="360" rx="9" x="25" y="22" fill="#0d2321" />
      <rect width="660" height="330" x="40" y="37" fill={'url(#' + id + 'cloth)'} />
      <rect width="660" height="330" x="40" y="37" fill={'url(#' + id + 'weave)'} />
      <path
        d="M205 37V367 M205 121A81 81 0 0 0 205 283"
        stroke="#f4d8a1"
        opacity=".34"
        strokeWidth="1.5"
        fill="none"
      />
      <circle cx="486" cy="202" r="3.8" fill="#f4d8a1" opacity=".45" />
      <use href={'#' + id + 'badge'} transform="translate(370 202) scale(2.1)" opacity=".19" />
      {[0, 1].map((side) => (
        <g key={side} transform={'rotate(' + 180 * side + ' 370 202)'}>
          <path
            d="M29 51L40 64V340L29 354ZM54 26H350L345 37H67ZM390 26H686L673 37H395Z"
            fill="#32826d"
            stroke="#155447"
            strokeWidth="1.8"
          />
          <path d="M40 64V340M67 37H345M395 37H673" stroke="#13392e" strokeWidth="3" />
          {[123, 205, 287, 452, 535, 617].map((x) => (
            <path key={x} d={'M' + x + ' 11l5 4l-5 4l-5 -4Z'} fill="#f5d5a1" />
          ))}
          {[120, 202, 284].map((y) => (
            <path key={y} d={'M14 ' + y + 'l4 5l4 -5l-4 -5Z'} fill="#f5d5a1" />
          ))}
        </g>
      ))}
      {pockets.map((p, i) => (
        <g key={i} transform={translate(p.x, p.y)}>
          <circle r="27" fill="#2d1919" stroke={'url(#' + id + 'brass)'} strokeWidth="3.5" />
          <circle r="23.5" fill="#070c10" />
          <path d="M-17 9Q0 26 17 9" fill="none" stroke="#564237" strokeWidth="2" />
        </g>
      ))}
    </>
  );
});

function PoolBall({ b, id }: { b: Ball; id: string }) {
  return (
    <g transform={translate(b.x, b.y)}>
      <ellipse cy="4" cx="2" rx="15" ry="13" fill="#041715" opacity=".53" />
      <circle r={radius} fill={colours[b.id]} stroke="#17221c" strokeWidth=".9" />
      {b.id > 0 && (
        <>
          <circle r="8.8" fill="#fff5dc" />
          <text fill="#1e2526" fontWeight="700" fontSize="14" x="0" y="5" textAnchor="middle">
            {b.id}
          </text>
        </>
      )}
      <circle r={radius} fill={'url(#' + id + 'shine)'} />
      <ellipse cx="-5.2" cy="-8.8" rx="4" ry="1.8" fill="#fffde6" opacity=".8" />
    </g>
  );
}

export function PoolTable({
  id,
  state,
  aim,
  shot,
  t,
  power,
  still,
}: {
  id: string;
  state: Match;
  aim: Point;
  shot?: Shot;
  t: number;
  power: number;
  still?: boolean;
}) {
  const seconds = t * (shot?.duration ?? 0);
  const pull = Math.max(0, 1 - seconds / 0.12);
  const frames = shot?.pool?.frames;
  const balls = frames
    ? frames[Math.min(frames.length - 1, Math.max(0, Math.round((seconds - 0.12) * 60)))]
    : state.balls;
  const [cue] = state.balls;
  const angle = angleOf(state, aim);
  const line = guide(state.balls, angle);
  const contact = line.contact;
  const through = contact
    ? shift(contact, unit(Math.atan2(contact.y - line.end.y, contact.x - line.end.x)), 60)
    : null;
  return (
    <>
      <Felt id={id} />
      {!shot && !still && state.result === null && (
        <g fill="none" stroke="#ffedc0" strokeWidth="2">
          <path
            d={'M' + cue.x + ' ' + cue.y + 'L' + line.end.x + ' ' + line.end.y}
            strokeDasharray="6 6"
          />
          <circle
            cx={line.end.x}
            cy={line.end.y}
            r={radius}
            strokeDasharray={contact ? undefined : '3 3'}
            fill="#fef1d12a"
          />
          {contact && through && distance(line.end, contact) > 0 && (
            <path
              d={'M' + contact.x + ' ' + contact.y + 'L' + through.x + ' ' + through.y}
              stroke="#ffe483"
              strokeDasharray="4 4"
              strokeWidth="3"
            />
          )}
        </g>
      )}
      {balls.map((b) => (
        <PoolBall key={b.id} b={b} id={id} />
      ))}
      {state.result === null && !still && pull > 0 && (
        <g
          transform={
            translate(cue.x, cue.y) +
            ' rotate(' +
            (angle * 180) / Math.PI +
            ') translate(' +
            (-14 - pull * (8 + power * 66)) +
            ' 0)'
          }
        >
          <path d="M-335 -5L-335 11L0 7V-2Z" fill="#0a231f" opacity=".56" />
          <path
            d="M-335 -8V8L0 4V-4Z"
            fill={'url(#' + id + 'cue)'}
            stroke="#2e1913"
            strokeWidth="1"
          />
          <path d="M-335 -8V8L-210 6V-6Z" fill="#232129" />
          <path
            d="M-250 -7V7M-226 -7V7M-213 -6V6"
            stroke={'url(#' + id + 'brass)'}
            strokeWidth="6"
          />
          <path d="M-15 0H-4" stroke="#faecd3" strokeWidth="8" />
          <path d="M-4 0H0" stroke="#6098ad" strokeWidth="8" />
        </g>
      )}
    </>
  );
}
