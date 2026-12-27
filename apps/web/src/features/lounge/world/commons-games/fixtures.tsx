import { memo, type ReactNode } from 'react';

const brass = '#e6bd77',
  cream = '#fff5d7';
export const team = ['#ed724f', '#65c6d6'];
export const tau = Math.PI * 2;
export const translate = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';

// SVG paint servers are scoped to the mounted table. Static materials stay
// mounted while the throw, strike or flip is in progress.
export const Materials = memo(function Materials({ id }: { id: string }) {
  const stops = (values: string[]) =>
    values.map((color, i) => <stop key={i} offset={i / (values.length - 1)} stopColor={color} />);
  return (
    <defs>
      <linearGradient id={id + 'wood'} x1="0" y1="0" x2=".35" y2="1">
        {stops(['#9b5c38', '#b17647', '#5c2a22', '#965533', '#52261e'])}
      </linearGradient>
      <linearGradient id={id + 'brass'} x2=".15" y2=".95">
        {stops(['#fff2af', '#b07b3e', '#77512f', '#fee4a4', '#86522c'])}
      </linearGradient>
      <linearGradient id={id + 'shaft'}>
        {stops(['#78512f', '#e1bb6b', '#fff1af', '#996636'])}
      </linearGradient>
      <linearGradient id={id + 'cue'} x2="0" y2="1">
        {stops(['#9a5a31', '#fff4bc', '#d89d62', '#482519'])}
      </linearGradient>
      <linearGradient id={id + 'cup'}>
        {stops(['#6d1820', '#bf2c27', '#fc6140', '#df3328', '#ad1d21', '#701422'])}
      </linearGradient>
      <linearGradient id={id + 'indigo'}>
        {stops(['#102239', '#27516f', '#57abc0', '#276997', '#205071', '#112d46'])}
      </linearGradient>
      <radialGradient id={id + 'cloth'} cx=".45" cy=".4" r=".75">
        {stops(['#297e69', '#17604f', '#104336', '#092c2b'])}
      </radialGradient>
      <radialGradient id={id + 'ball'} cx=".31" cy=".25" r=".78">
        {stops(['#fffefa', '#fff3ce', '#d1b997', '#705346'])}
      </radialGradient>
      <radialGradient id={id + 'shine'} cx=".33" cy=".22" r=".78">
        <stop offset="0" stopColor="#fffbd4" stopOpacity=".49" />
        <stop offset=".5" stopColor="#fffbd4" stopOpacity="0" />
        <stop offset=".8" stopColor="#25131a" stopOpacity=".26" />
        <stop offset="1" stopColor="#180c12" stopOpacity=".72" />
      </radialGradient>
      <radialGradient id={id + 'fade'}>
        <stop offset="0" stopColor="#0d1415" stopOpacity=".03" />
        <stop offset="1" stopColor="#060d11" stopOpacity=".81" />
      </radialGradient>
      <pattern id={id + 'grain'} width="130" height="33" patternUnits="userSpaceOnUse">
        <path
          d="M0 4Q37 -1 101 4L130 4M0 13Q26 15 42 12T100 13L130 13M0 20Q30 18 70 22T130 20M0 27L98 27L130 25"
          fill="none"
          stroke="#391820"
          strokeOpacity=".27"
          strokeWidth="1.5"
        />
        <path
          d="M10 16H40M45 29L90 31M72 7H105L114 6M32 9H48"
          stroke="#fac787"
          strokeOpacity=".22"
          fill="none"
        />
      </pattern>
      <pattern id={id + 'weave'} width="7" height="9" patternUnits="userSpaceOnUse">
        <path d="M0 2h1M2 6h2M5 3h1M2 1h1" stroke="#fce6af" opacity=".1" />
        <path d="M0 5h1M6 7h1M3 2h2M3 8h1" stroke="#120d13" opacity=".15" />
      </pattern>
      <g id={id + 'badge'} fill="none" stroke={brass} strokeWidth="2.4">
        <path d="M-24-24L0-31L24-24V0Q24 20 0 31Q-24 20-24 0ZM-19-20L0-26L19-20V0Q19 15 0 25Q-19 15-19 0Z" />
        <path d="M-10 12V-13H3M-10-2H-2M0-7V14M11-13V10M0 3H11" strokeWidth="4" />
      </g>
    </defs>
  );
});
export function Counter({
  id,
  width,
  height,
  children,
}: {
  id: string;
  width: number;
  height: number;
  children?: ReactNode;
}) {
  return (
    <g>
      <rect width={width} height={height} fill={'url(#' + id + 'wood)'} rx="8" />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={translate(0, (i * height) / 8)}>
          <rect
            width={width}
            height={height / 8}
            fill={i % 2 ? '#341c20' : '#c4874e'}
            opacity=".15"
          />
          <path d={'M0 1H' + width} stroke="#230f15" strokeWidth="2" opacity=".55" />
          <path d={'M0 3H' + width} stroke="#edb478" opacity=".25" />
        </g>
      ))}
      <rect width={width} height={height} fill={'url(#' + id + 'grain)'} rx="8" />
      {children}
      <rect width={width} height={height} fill={'url(#' + id + 'fade)'} rx="8" opacity=".8" />
    </g>
  );
}
export function Aim({ x, y, size = 19 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={translate(x, y)} fill="none" strokeLinecap="round">
      {[0, 1].map((i) => (
        <g
          key={i}
          strokeWidth={i ? 2.2 : 4.5}
          stroke={i ? cream : '#22160b'}
          opacity={i ? 1 : 0.72}
        >
          <circle
            r={size}
            strokeDasharray={(size * tau) / 6 + ' ' + (size * tau) / 12}
            transform="rotate(15)"
          />
          {[0, 90, 180, 270].map((a) => (
            <path key={a} d={'M0 ' + (size - 4) + 'v10'} transform={'rotate(' + a + ')'} />
          ))}
          <circle r="1.6" />
        </g>
      ))}
    </g>
  );
}
export function Impact({
  x,
  y,
  t,
  color = brass,
}: {
  x: number;
  y: number;
  t: number;
  color?: string;
}) {
  if (t <= 0 || t >= 1) return null;
  return (
    <g transform={translate(x, y)} opacity={1 - t}>
      <circle r={13 + t * 34} fill="none" stroke={color} strokeWidth={2.5 * (1 - t)} />
      {Array.from({ length: 10 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + 36 * i + ')'}
          d={'M0 ' + (16 + t * (31 + 7 * (i % 3))) + 'v' + (9 - 5 * t)}
          strokeWidth="3"
          strokeLinecap="round"
          stroke={i % 2 ? cream : color}
        />
      ))}
    </g>
  );
}
