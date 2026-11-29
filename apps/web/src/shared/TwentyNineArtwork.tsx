/**
 * The 29 cover: the three highest cards of one suit (J, 9, A of spades, worth 3, 2
 * and 1) fanned on a corner of a knotted carpet. Original vector art in the parlour
 * covers' style (`ParlourArtwork`), drawn with the shared colour tokens; the carpet's
 * madder and indigo echo the salon table the game is played on.
 */
const madder = '#8a2a17';
const indigo = '#2d2a45';
const saffron = '#d9a441';

function Card({ rank, angle }: { rank: string; angle: number }) {
  return (
    <g transform={`rotate(${angle} 120 172)`}>
      <rect
        x="94"
        y="42"
        width="56"
        height="82"
        rx="6"
        fill="var(--color-white)"
        stroke="var(--color-ink)"
        strokeWidth="2"
      />
      <text
        x="101"
        y="62"
        fontSize="17"
        fontWeight="700"
        fontFamily="var(--font-heading)"
        fill="var(--color-ink)"
      >
        {rank}
      </text>
      <text x="102" y="76" fontSize="12" fill="var(--color-ink)">
        ♠
      </text>
      <text x="122" y="102" textAnchor="middle" fontSize="30" fill="var(--color-ink)">
        ♠
      </text>
    </g>
  );
}

export function TwentyNineArtwork() {
  return (
    <div className="game-art game-art--parlour game-art--twenty-nine" aria-hidden="true">
      <svg viewBox="0 0 240 180" focusable="false">
        <defs>
          <pattern id="twenty-nine-knots" width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill={madder} />
            <path
              d="M8 2 L14 8 L8 14 L2 8 Z"
              fill="none"
              stroke={saffron}
              strokeWidth="1.2"
              opacity="0.55"
            />
            <circle cx="8" cy="8" r="1.6" fill={indigo} opacity="0.7" />
          </pattern>
          <pattern id="twenty-nine-border" width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="12" height="12" fill={indigo} />
            <path d="M0 6 L6 0 L12 6 L6 12 Z" fill={saffron} opacity="0.8" />
          </pattern>
        </defs>
        <ellipse cx="120" cy="164" rx="104" ry="9" fill="var(--color-black)" opacity="0.12" />
        {/* A corner of the carpet: border, field and a fringe of knots. */}
        <g transform="rotate(-6 120 110)">
          <rect x="18" y="58" width="214" height="104" rx="4" fill="url(#twenty-nine-border)" />
          <rect x="30" y="70" width="190" height="80" fill="url(#twenty-nine-knots)" />
          <rect
            x="30"
            y="70"
            width="190"
            height="80"
            fill="none"
            stroke={saffron}
            strokeWidth="1.5"
          />
          {Array.from({ length: 18 }, (_, index) => (
            <path
              key={index}
              d={`M${24 + index * 11.6} 162 v8`}
              stroke={saffron}
              strokeWidth="2"
              strokeLinecap="round"
            />
          ))}
        </g>
        {/* Left to right, each card over the last, so every rank corner shows. */}
        <Card rank="J" angle={-18} />
        <Card rank="9" angle={0} />
        <Card rank="A" angle={18} />
        <text
          x="206"
          y="44"
          textAnchor="middle"
          fontSize="26"
          fontWeight="700"
          fontFamily="var(--font-heading)"
          fill="var(--color-white)"
        >
          29
        </text>
      </svg>
    </div>
  );
}
