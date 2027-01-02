import { useId } from 'react';
import type { Gauge } from './GaugeStyles';

type Preview = { gauge: Gauge; speed: number };
const analog = ['Touring', 'Heritage', 'Rally', 'Dual scale', 'Orbit'];
const series = (count: number) => Array.from({ length: count }, (_, i) => i);

function polar(degrees: number, radius: number) {
  const a = (degrees * Math.PI) / 180;
  return { x: Math.sin(a) * radius, y: -Math.cos(a) * radius };
}

function Dial({ gauge, speed }: Preview) {
  const { style, marks, face, needle } = gauge;
  const vintage = style === 'Heritage',
    orbit = style === 'Orbit',
    dual = style === 'Dual scale';
  const half = style === 'Rally' ? 90 : vintage ? 112 : 128;
  const angle = (value: number) => (value / 150 - 1) * half;
  const arc = (start: number, end: number, radius: number) => {
    const a = polar(angle(start), radius),
      b = polar(angle(end), radius);
    const large = Number(angle(end) - angle(start) > 180);
    return `M${a.x} ${a.y} A${radius} ${radius} 0 ${large} 1 ${b.x} ${b.y}`;
  };
  const rally = style === 'Rally';
  return (
    <g transform="translate(160 108)">
      <path
        d={arc(0, 300, 99)}
        stroke={marks}
        strokeWidth={vintage ? 4 : 1}
        fill="none"
        opacity=".32"
      />
      <path
        d={arc(0, 300, 93)}
        stroke={marks}
        opacity=".45"
        fill="none"
        strokeWidth={orbit ? 7 : 1}
      />
      <path
        d={orbit ? arc(0, speed, 93) : arc(240, 300, 93)}
        stroke={needle}
        strokeWidth={orbit ? 7 : 4}
        fill="none"
      />
      {series(61).map((i) => {
        const a = angle(i * 5);
        const major = i % (rally ? 10 : 6) === 0;
        const label = polar(a, rally ? 58 : 68);
        return (
          <g key={i}>
            <path
              transform={'rotate(' + a + ')'}
              d={
                major
                  ? rally
                    ? 'M0 -90 V-72'
                    : 'M0 -90 V-80'
                  : i % 2
                    ? 'M0 -90 V-87'
                    : 'M0 -90 V-84'
              }
              stroke={i >= 48 ? needle : marks}
              strokeWidth={major ? (rally ? 6 : vintage ? 1.6 : 3) : 1}
            />
            {major && (
              <text
                {...label}
                dominantBaseline="central"
                fontFamily={vintage ? 'Georgia,serif' : 'var(--heading)'}
                fontSize={rally ? 17 : vintage ? 12 : 14}
                fontWeight={vintage ? 400 : 600}
              >
                {i * 5}
              </text>
            )}
            {dual && major && (
              <text {...polar(a, 48)} dominantBaseline="central" fill={needle} fontSize="9">
                {Math.round((i * 5) / 1.609344)}
              </text>
            )}
          </g>
        );
      })}
      {dual && (
        <text y="-28" fill={needle} fontSize="9">
          mph
        </text>
      )}
      {vintage && <circle r="53" stroke={marks} opacity=".35" fill="none" />}
      {orbit ? (
        <>
          <circle r="51" fill="none" stroke={marks} opacity=".22" strokeDasharray="2 3" />
          <path
            d="M-7 -49 L0 -61 L7 -49 Z"
            fill={needle}
            transform={'rotate(' + angle(speed) + ')'}
          />
          <text y="11" fontFamily="var(--heading)" fontSize="48" fontWeight="700">
            {speed}
          </text>
          <text y="27" fontSize="11">
            km/h
          </text>
        </>
      ) : (
        <>
          <g transform={'rotate(' + angle(speed) + ')'}>
            <path
              d={
                vintage
                  ? 'M-2 15 L-1 -59 L-4 -59 L0 -82 L4 -59 L1 -59 L2 15 Z'
                  : 'M-4 15 L-1 -88 L1 -88 L4 15 Z'
              }
              fill={needle}
              stroke={face}
              strokeWidth=".65"
            />
            <circle r="9" fill={face} stroke={marks} strokeWidth="1" />
            <circle r="5" fill={needle} />
          </g>
          <rect
            x="-30"
            y="25"
            width="60"
            height="27"
            rx={vintage ? 1 : 5}
            fill={marks}
            opacity={vintage ? 1 : 0.08}
          />
          <text
            y="46"
            fontFamily={vintage ? 'monospace' : 'var(--heading)'}
            fontWeight="600"
            fontSize="21"
            letterSpacing="2"
            fill={vintage ? face : marks}
          >
            {vintage ? String(speed).padStart(3, '0') : speed}
          </text>
          <text y="68" fontSize="12">
            km/h
          </text>
        </>
      )}
    </g>
  );
}

const segments = [
  'abcdef',
  'bc',
  'abged',
  'abgcd',
  'fgbc',
  'afgcd',
  'afgecd',
  'abc',
  'abcdefg',
  'abfgcd',
];
const strokes = ['M4 0H30', 'M34 4V28', 'M34 36V60', 'M4 64H30', 'M0 60V36', 'M0 28V4', 'M4 32H30'];
function SevenSegment({ gauge, speed }: Preview) {
  return (
    <g>
      <g transform="translate(83 50) skewX(-6)">
        {String(speed)
          .padStart(3, '0')
          .split('')
          .map((digit, i) => (
            <g key={i} transform={'translate(' + i * 50 + ' 0)'}>
              {strokes.map((d, j) => (
                <path
                  key={d}
                  d={d}
                  stroke={gauge.marks}
                  strokeWidth="6"
                  opacity={segments[Number(digit)].includes('abcdefg'[j]) ? 1 : 0.1}
                />
              ))}
            </g>
          ))}
      </g>
      <text x="239" y="113" fontSize="12">
        km/h
      </text>
      {series(30).map((i) => (
        <rect
          key={i}
          x={28 + i * 8.8}
          y="142"
          width="6"
          height={i % 5 ? 10 : 15}
          fill={gauge.needle}
          opacity={speed >= (i + 1) * 10 ? 1 : 0.18}
        />
      ))}
      <path
        transform={'translate(' + (28 + (264 * speed) / 300) + ' 0)'}
        d="M-5 168 L0 159 L5 168 Z"
        fill={gauge.needle}
      />
    </g>
  );
}

function Digital({ gauge, speed }: Preview) {
  const { style, marks, needle } = gauge;
  if (style === 'Seven segment') return <SevenSegment gauge={gauge} speed={speed} />;
  const drum = style === 'Drum',
    ribbon = style === 'Ribbon',
    bar = style === 'Bar graph';
  const pos = (v: number) => (drum ? 160 + (v - speed) * 2.2 : 28 + (264 * v) / 300);
  const top = (x: number) => (ribbon ? Math.max(48, 137 - x * 0.92) : 64);
  const x = pos(speed);
  return (
    <>
      {ribbon && (
        <path
          d="M28 111.24 L96.74 48 H292"
          fill="none"
          stroke={marks}
          opacity=".28"
          strokeWidth="6"
          strokeLinejoin="round"
        />
      )}
      {series(61).map((i) => {
        const left = pos(i * 5);
        if (left < 17 || left > 303) return null;
        const major = i % (drum ? 5 : 10) === 0;
        const y = top(left),
          colour = i * 5 <= speed ? needle : marks;
        const height = 6 + i * 0.34;
        return (
          <g key={i}>
            {major && (
              <text
                x={left}
                y={y - 18}
                fontFamily="var(--heading)"
                fontWeight="600"
                fontSize={drum ? 20 : 14}
              >
                {i * 5}
              </text>
            )}
            {drum ? (
              <rect x={left - 1} y="55" width={major ? 3 : 1} height={major ? 18 : 8} />
            ) : bar ? (
              <rect
                x={left - 1.5}
                y={79 - height}
                width="3"
                height={height}
                fill={colour}
                opacity={i * 5 <= speed ? 1 : 0.21}
              />
            ) : !ribbon && i % 2 === 0 ? (
              <circle cx={left} cy={y} r="3.4" fill={colour} opacity={i * 5 <= speed ? 1 : 0.18} />
            ) : null}
          </g>
        );
      })}
      {ribbon && (
        <path
          d={'M28 111.24 L' + Math.min(x, 96.74) + ' ' + top(x) + ' H' + x}
          stroke={needle}
          strokeWidth="6"
          fill="none"
          strokeLinejoin="round"
        />
      )}
      <path
        transform={'translate(' + x + ' ' + (bar ? 82 : top(x) + (drum ? 12 : 6)) + ')'}
        d="M-6 10 L0 0 L6 10 Z"
        fill={needle}
      />
      <text
        x="160"
        y="153"
        fontFamily="var(--heading)"
        fontSize="72"
        fontWeight="700"
        fontStyle={ribbon ? 'italic' : 'normal'}
      >
        {speed}
      </text>
      <text x="160" y="174" fontSize="12" letterSpacing="2">
        km/h
      </text>
    </>
  );
}

export function GaugeFace({ gauge, speed }: Preview) {
  const shade = useId();
  return (
    <svg
      width="100%"
      viewBox="0 0 320 200"
      role="img"
      aria-label={gauge.style + ' gauge at ' + speed + ' km/h'}
      fill={gauge.marks}
      textAnchor="middle"
    >
      <defs>
        <linearGradient id={shade} x1="0" x2=".23" y1="0" y2="1">
          <stop offset="0" stopColor={gauge.marks} stopOpacity=".13" />
          <stop offset=".5" stopColor={gauge.marks} stopOpacity=".02" />
          <stop offset="1" stopColor={gauge.needle} stopOpacity=".04" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="318" height="198" rx="12" fill={gauge.face} stroke="var(--line)" />
      <rect x="2" y="2" width="316" height="196" rx="11" fill={'url(#' + shade + ')'} />
      {[16, 304].flatMap((x) =>
        [16, 184].map((y) => (
          <g key={x + '-' + y} opacity=".36">
            <circle cx={x} cy={y} r="3.3" fill="none" stroke={gauge.marks} />
            <path d={'M' + (x - 2) + ' ' + (y + 2) + ' l4 -4'} stroke={gauge.marks} />
          </g>
        )),
      )}
      {analog.includes(gauge.style) ? (
        <Dial gauge={gauge} speed={speed} />
      ) : (
        <Digital gauge={gauge} speed={speed} />
      )}
    </svg>
  );
}
