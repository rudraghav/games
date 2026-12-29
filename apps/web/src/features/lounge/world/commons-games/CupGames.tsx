import { memo } from 'react';
import { Aim, Counter, Impact, team, translate } from './fixtures';
import { clamp, type Point } from './pool';
import { cups, type Match, type Shot } from './rules';

function Cup({ id, blue, side = false }: { id: string; blue: boolean; side?: boolean }) {
  const depth = side ? 4 : 23;
  return (
    <g>
      <path
        d="M-30 0L-22 48Q0 59 22 48L30 0Z"
        fill={'url(#' + id + (blue ? 'indigo' : 'cup') + ')'}
        stroke="#270f1c"
        strokeWidth="1.4"
      />
      <path
        d="M-26 29Q0 43 26 29M-25 34Q0 47 25 34M-24 39Q0 51 24 39"
        stroke="#451624"
        strokeOpacity=".6"
        fill="none"
        strokeWidth="2"
      />
      <path
        d="M-26 27Q0 42 26 27M-25 32Q0 46 25 32M-24 37Q0 50 24 37"
        stroke="#fff6e7"
        strokeOpacity=".36"
        fill="none"
      />
      <path d="M-18 3L-14 47L-10 48L-13 4ZM-8 4L-6 44L-4 45L-7 4Z" fill="#fff8c5" opacity=".21" />
      <ellipse rx="31" ry={depth + 1} cy="2" fill="#481721" />
      <ellipse rx="31" ry={depth + 1} fill="#f7dfbd" stroke="#321b1b" strokeWidth="1.5" />
      <ellipse rx="27" ry={depth - 2} fill={blue ? '#0b253a' : '#542339'} />
      {!side && (
        <g>
          <path
            d="M-24 6C-24 2-16-7 0-7S24 0 24 6Q20 20 0 20T-24 6"
            fill={blue ? '#255775' : '#8b352e'}
          />
          <ellipse cy="7" rx="22" ry="11" fill={blue ? '#41758a' : '#b44832'} />
          <ellipse cx="-8" cy="6" rx="8" ry="3" fill="#ffdead" opacity=".24" />
        </g>
      )}
      <ellipse rx="29.5" ry={depth + 0.2} fill="none" stroke="#fffde3" strokeWidth="2.2" />
      {side && (
        <g>
          <path d="M-23 49Q0 58 23 49" fill="none" stroke="#2e1822" strokeWidth="1.5" />
          <path d="M-6 13L1 10L8 13L8 20L1 27L-6 20Z" fill="#fce7c5" />
          <path d="M1 13V21M-3 17H5" stroke={blue ? '#215478' : '#9a3329'} strokeWidth="2" />
        </g>
      )}
    </g>
  );
}

const PongSurface = memo(function PongSurface({ id }: { id: string }) {
  return (
    <g>
      <Counter id={id} width={500} height={432}>
        <g transform="rotate(-14 33 96) translate(7 49)">
          <rect width="87" height="103" rx="8" fill="#ebca93" stroke="#26141a" strokeWidth="4" />
          <rect x="6" y="6" width="75" height="91" rx="4" fill="#942e28" />
          <use href={'#' + id + 'badge'} transform="translate(43 50)" />
        </g>
        <g transform="translate(480 288) rotate(17)">
          <circle r="37" fill="#21181b" stroke="#d0af7a" strokeWidth="5" />
          <use href={'#' + id + 'badge'} transform="scale(.86)" />
        </g>
      </Counter>
      <path d="M97 0H403L482 432H18Z" fill="#0a1110" />
      <path d="M104 0H396L476 432H24Z" fill={'url(#' + id + 'brass)'} />
      <path d="M108 0H392L471 432H29Z" fill={'url(#' + id + 'cloth)'} />
      <path d="M108 0H392L471 432H29Z" fill={'url(#' + id + 'weave)'} />
      <g stroke="#f2cf8a" strokeWidth="1.8" fill="none" opacity=".7">
        <path d="M120 0L46 432M380 0L454 432M113 40H387M63 334H437" />
        <path d="M123 53H377M67 322H433" />
        <path d="M123 74L250 306L377 74Z" strokeDasharray="6 5" />
      </g>
      <use href={'#' + id + 'badge'} transform="translate(250 198) scale(2.6 2.2)" opacity=".16" />
      <g stroke="#cfe6c8" opacity=".33" fill="none">
        <circle cx="250" cy="422" r="64" />
        <circle cx="250" cy="422" r="68" />
      </g>
    </g>
  );
});

type Props = {
  id: string;
  state: Match;
  aim: Point;
  shot?: Shot;
  t: number;
  /** Someone else is aiming, and nobody can see where yet. */
  still?: boolean;
};
export function Pong({ id, state, aim, shot, t, still }: Props) {
  const fly = shot ? Math.min(1, t / 0.76) : 0;
  const bounce = Math.max(0, (t - 0.76) / 0.24);
  const hit = !!shot?.points;
  const p = shot?.end ?? aim;
  const side = shot?.rim && shot.rim.x > p.x ? -1 : 1;
  const x = 250 + (p.x - 250) * fly + side * bounce * (hit ? 0 : 42);
  const ground = 401 + (p.y - 401) * fly + bounce * (hit ? 0 : 34);
  const y = ground - 170 * fly * (1 - fly) * 2 - Math.sin(bounce * Math.PI) * (hit ? 0 : 38);
  const r = (14 - fly * 5) * (hit ? 1 - bounce : 1);
  return (
    <>
      <PongSurface id={id} />
      {state.result !== null && (
        <use href={'#' + id + 'badge'} transform="translate(250 198) scale(2.6 2.2)" />
      )}
      {state.cups[state.turn].map((i) => {
        const cup = cups[i];
        return (
          <g
            key={i}
            transform={translate(cup.x, cup.y)}
            opacity={hit && p === cup ? 1 - bounce : 1}
          >
            <ellipse cy="46" cx="5" rx="31" ry="15" fill="#071714" opacity=".55" />
            <Cup id={id} blue={state.turn === 0} />
          </g>
        );
      })}
      {!shot && !still && state.result === null && <Aim {...aim} size={17} />}
      {state.result === null && (
        <>
          <ellipse
            cx={x + 4}
            cy={ground + 4}
            rx={r}
            ry={r * 0.46}
            fill="#071717"
            opacity={0.56 - 0.32 * Math.sin(fly * Math.PI)}
          />
          {!shot && (
            <path d="M213 400Q250 412 287 400" stroke="#f6d489" strokeWidth="3" fill="none" />
          )}
          <circle
            cx={x}
            cy={y}
            r={r}
            fill={'url(#' + id + 'ball)'}
            stroke="#36201b"
            strokeWidth="1"
          />
          {(hit || shot?.rim) && <Impact {...p} t={bounce} color={hit ? '#ffda6b' : '#eba789'} />}
        </>
      )}
    </>
  );
}

const FlipSurface = memo(function FlipSurface({ id }: { id: string }) {
  return (
    <g>
      <rect width="500" height="432" rx="8" fill="#0f1d24" />
      <rect
        x="25"
        y="20"
        width="450"
        height="266"
        rx="4"
        fill="#432a29"
        stroke="#1a1416"
        strokeWidth="5"
      />
      <rect x="35" y="30" width="430" height="246" fill={'url(#' + id + 'wood)'} />
      <rect x="35" y="30" width="430" height="246" fill={'url(#' + id + 'grain)'} />
      {[70, 250, 430].map((x, i) => (
        <g key={i} transform={translate(x, 18)}>
          <path
            d="M-30 8V97L0 118L30 97V8"
            fill={i === 1 ? '#1d5561' : '#8b252a'}
            stroke="#ddb779"
            strokeWidth="2"
          />
          <path d="M-24 14V94L0 110L24 94V14" fill="none" stroke="#ddb779" />
          <use href={'#' + id + 'badge'} transform="translate(0 57) scale(.75)" />
        </g>
      ))}
      <rect width="500" height="432" fill={'url(#' + id + 'fade)'} />
      <path d="M0 3Q250 70 500 3" fill="none" stroke="#130f12" strokeWidth="4" />
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i} transform={translate(18 + i * 46, 16 + 30 * Math.sin(i * 0.31))}>
          <circle r="14" fill="#ffc378" opacity=".08" />
          <circle r="9" fill="#ffc378" opacity=".11" />
          <circle r="4" fill="#ffdb91" />
        </g>
      ))}
      <path d="M69 327H500V432H138V372Z" fill="#351e1d" />
      <path d="M69 327L130 305H500V327Z" fill="#d69956" />
      <path d="M69 328H500V373H69Z" fill={'url(#' + id + 'wood)'} />
      <rect x="69" y="328" width="431" height="45" fill={'url(#' + id + 'grain)'} />
      <path d="M69 327H500M69 366H500" stroke="#e2af6a" strokeWidth="3" />
      <path d="M202 377H500M154 419H500" stroke="#805037" strokeWidth="3" />
      <path d="M220 321H407L417 309H235Z" fill="#276656" stroke="#f2cc8c" strokeWidth="2" />
      <g fill="#d7a86e">
        <circle cx="87" cy="346" r="4" />
        <circle cx="482" cy="346" r="4" />
      </g>
    </g>
  );
});

export function Flip({ id, state, shot, t }: Props) {
  const flip = shot?.flip;
  const travel = clamp(t / 0.82, 0, 1);
  const settle = clamp((t - 0.82) / 0.18, 0, 1);
  const miss = flip && !shot.points;
  const turn = flip?.rotation ?? 0;
  const finish = miss ? (turn < Math.PI ? 0.5 : 1.5) * Math.PI : Math.PI;
  const rotation =
    state.result !== null ? 180 : ((turn * travel + (finish - turn) * settle) * 180) / Math.PI;
  const x = state.result !== null ? 314 : 96 + ((flip?.landing ?? 96) - 96) * travel;
  const height =
    4 * travel * (1 - travel) * (120 + 90 * (shot?.force ?? 0)) + Math.sin(settle * Math.PI) * 11;
  const y = 261 - height - (miss ? settle * 9 : 0);
  return (
    <>
      <FlipSurface id={id} />
      <ellipse
        cx={x + 8}
        cy="319"
        rx={57 - height * 0.14}
        ry={7}
        fill="#281519"
        opacity={0.63 - height * 0.002}
      />
      {!shot && state.result === null && (
        <path
          d="M20 293L20 223M7 241L20 223L33 241"
          stroke="#f5cc80"
          strokeLinecap="round"
          strokeWidth="5"
          fill="none"
        />
      )}
      <g transform={translate(x, y) + ' rotate(' + rotation + ') scale(2.14) translate(0 -25)'}>
        <Cup id={id} blue={state.turn === 1} side />
      </g>
      {shot?.points ? <Impact x={x} y={304} t={settle} /> : null}
      {Array.from({ length: 3 }, (_, i) => (
        <g key={i} transform={translate(263 + 51 * i, 397)}>
          <circle
            r="16"
            fill={i < state.scores[state.turn] ? team[state.turn] : '#271a17'}
            stroke="#da9964"
            strokeWidth="2"
          />
          <path d="M-8 6L-6 -7H6L8 6ZM-10 7H10" stroke="#efd7aa" fill="none" strokeWidth="2" />
        </g>
      ))}
    </>
  );
}
