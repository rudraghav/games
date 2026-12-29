import { memo } from 'react';
import { Aim, Counter, Impact, team, translate } from './fixtures';
import { bull, dartRadius, numbers, rings, type Match, type Shot } from './rules';
import type { Point } from './pool';

const point = (r: number, tri: number) => {
  const angle = (tri * Math.PI) / 10;
  return [r * Math.sin(angle), -r * Math.cos(angle)].join(' ');
};

function wedge(r1: number, r2: number) {
  return (
    'M' +
    point(r1, -0.5) +
    'L' +
    point(r2, -0.5) +
    'A' +
    r2 +
    ' ' +
    r2 +
    ' 0 0 1 ' +
    point(r2, 0.5) +
    'L' +
    point(r1, 0.5) +
    'A' +
    r1 +
    ' ' +
    r1 +
    ' 0 0 0 ' +
    point(r1, -0.5) +
    'Z'
  );
}

const Back = memo(function Back({ id }: { id: string }) {
  const [inner, outer, triple, tripleEdge, double, last] = rings.map((x) => x * dartRadius);
  return (
    <>
      <Counter id={id} width={500} height={432} />
      <g transform={translate(bull.x, bull.y)}>
        <circle r="215" fill="#180f15" />
        <circle r="212" fill={'url(#' + id + 'brass)'} />
        <circle r="207" fill="#16212a" stroke="#15141a" strokeWidth="4" />
        {numbers.map((n, i) => {
          const shade = i % 2 ? '#eddaae' : '#242831',
            stripe = i % 2 ? '#247563' : '#b53e2d';
          const a = i * 18;
          return (
            <g key={i} transform={'rotate(' + a + ')'}>
              <g stroke="#f8e2ba" strokeOpacity=".8" strokeWidth="1">
                <path d={wedge(outer, triple)} fill={shade} />
                <path d={wedge(triple, tripleEdge)} fill={stripe} />
                <path d={wedge(tripleEdge, double)} fill={shade} />
                <path d={wedge(double, last)} fill={stripe} />
              </g>
              <text
                x="0"
                y="0"
                fill="#ffefd1"
                fontSize="20"
                fontWeight="700"
                textAnchor="middle"
                transform={'translate(0 -191) rotate(' + -a + ')'}
                dy="7"
              >
                {n}
              </text>
            </g>
          );
        })}
        <circle r={outer} fill="#247563" stroke="#e0dab1" />
        <circle r={inner} fill="#b53e2d" stroke="#e0dab1" />
        <circle r={last} fill={'url(#' + id + 'weave)'} />
      </g>
    </>
  );
});

function Dart({ at, seat, zoom = 1 }: { at: Point; seat: 0 | 1; zoom?: number }) {
  return (
    <g transform={translate(at.x, at.y) + ' scale(' + zoom + ') rotate(' + (seat ? -21 : 21) + ')'}>
      <path
        d="M0 0L1 -52L7 -70"
        stroke="#160f15"
        strokeWidth="7"
        opacity=".3"
        transform="translate(3 5)"
      />
      <path d="M0 0L0 -22" stroke="#201914" strokeWidth="3" />
      <path d="M0 0L0 -22" stroke="#ede8d5" strokeWidth="1" />
      <path d="M0 -12L0 -44" stroke="#302922" strokeWidth="7" />
      <path d="M0 -12L0 -44" stroke="#dbb267" strokeWidth="5" />
      <path d="M0 -14L0 -36" stroke="#95613c" strokeDasharray="2 2" strokeWidth="5" />
      <path d="M0 -39L0 -68" stroke="#1a121b" strokeWidth="3" />
      <path
        d="M0 -48L-9 -56L-11 -75L0 -73L11 -75L9 -56Z"
        fill={team[seat]}
        stroke="#231f23"
        strokeWidth="1.5"
      />
      <path d="M0 -51L0 -73L10 -75L8 -56Z" fill="#261d22" opacity=".4" />
      <path d="M0 -51V-72M-8 -67L0 -63L8 -67" stroke="#ffeed3" strokeWidth="1.5" fill="none" />
    </g>
  );
}

export function Dartboard({
  id,
  state,
  aim,
  shot,
  t,
  still,
}: {
  id: string;
  state: Match;
  aim: Point;
  shot?: Shot;
  t: number;
  still?: boolean;
}) {
  const fly = Math.min(1, t / 0.75);
  return (
    <>
      <Back id={id} />
      {state.darts.map((d, i) => (
        <g key={i} opacity={state.result !== null ? 1 : 0.73}>
          <Dart {...d} />
        </g>
      ))}
      {shot ? (
        <>
          <Dart
            seat={state.turn}
            at={{ x: shot.end.x + (1 - fly) * 80, y: shot.end.y + (1 - fly) ** 2 * 335 }}
            zoom={1 + 1.5 * (1 - fly)}
          />
          <Impact {...shot.end} t={(t - 0.75) * 4} color={team[state.turn]} />
        </>
      ) : state.result === null && !still ? (
        <Aim {...aim} size={14} />
      ) : null}
    </>
  );
}
