import { hasLiners, linings } from './ArchLiner';
import { tailSeats, tunnels } from './FormulaTail';
import { formulaSeats } from './FormulaSeats';
import { sections, vanes, finTitles } from './FormulaWing';
import {
  defaults,
  shapeControls,
  intakeSize,
  intakeScreens,
  stockIntakes,
  grilleFinishes,
  pitchRange,
  gaugeRange,
} from './AeroFields';
import { canShape, profiles, untouched } from './Profiles';
import { useId } from 'react';
import { Focus, RotateCcw } from 'lucide-react';
import { guards, guardLights, guardSurfaces, pickup, defaultGuard } from './TruckSpecs';
import { Range, Select, Swatch, Switch } from './Fields';
import { aeroOptions, rearIntake, type AeroKey } from './Aero';
import { carById, type Car } from './model';
import './Aero.css';

const names: Record<AeroKey, string> = {
  frontBumper: 'Front bumper',
  rearBumper: 'Rear bumper',
  skirtStyle: 'Side skirts',
  grilleStyle: 'Grille',
  exhaustStyle: 'Exhaust',
  widebody: 'Widebody',
  hoodScoop: 'Bonnet intake',
  roofScoop: 'Roof intake',
};
const keys = Object.keys(names) as AeroKey[];
const ink = '#0c0e11';
const silver = '#d3d9df';

function TunnelDrawing({ style }: { style: Car['rearBumper'] }) {
  const [count, rise, sweep, depth, twin] = tunnels[style];
  const height = 33 - 120 * rise;
  const edge = height + depth * 120;
  return (
    <svg viewBox="0 0 124 58" aria-hidden="true">
      <path
        fill={ink}
        stroke={silver}
        strokeWidth="2"
        d={`M9 ${edge} Q62 ${height - 6} 115 ${edge} L110 45 L14 45 Z`}
      />
      {Array.from({ length: 2 * count + 1 }, (_, i) => {
        const t = (i - count) / count;
        const y = height - 2 + (edge - height + 2) * t * t;
        return (
          <path
            key={i}
            fill={silver}
            d={`M${60 + 49 * t} ${y} l${t * 6} ${47 - y - 100 * sweep} h4 L${64 + 49 * t} ${y}Z`}
          />
        );
      })}
      {twin && <path stroke={silver} strokeWidth="3" d="M9 12 Q62 3 115 12" />}
    </svg>
  );
}

function WingDrawing({ style, fins }: { style: string; fins: boolean }) {
  const [count, rise, sweep, droop] = sections[fins ? 'Street' : (style as Car['frontBumper'])];
  const [n, h, bend, arc] = fins ? vanes[style as Car['grilleStyle']] : [0, 0, 0, 0];
  const end = 40 - rise * 27,
    lip = 46 - droop * 21;
  return (
    <svg viewBox="0 0 124 58" aria-hidden="true">
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? 'translate(124 0) scale(-1 1)' : undefined}>
          <path
            d={`M5 ${lip - 3} Q24 ${lip - 1} 49 42 L62 42V47 H48 Q25 ${lip + 4} 5 ${lip + 2}Z`}
            fill={silver}
          />
          {Array.from({ length: count }, (_, i) => {
            const y = lip - ((lip - end) * (i + 1)) / count;
            return (
              <path
                key={i}
                d={`M8 ${y} Q${19 + sweep * 70} ${y - 2} 46 ${y + 6}`}
                fill="none"
                stroke={i === count - 1 ? silver : '#849199'}
                strokeWidth="2.5"
              />
            );
          })}
          <path d={`M5 ${end - 1}L11 ${end - 3}V${lip + 4}H4Z`} fill={silver} />
          {Array.from({ length: n }, (_, i) => {
            const x = 14 + (29 * (i + 0.5)) / n;
            return (
              <path
                key={i}
                d={`M${x} 41 l${-bend * 80} ${-h * 40 * (1 - (arc * 0.52 * (n - i - 1)) / n)}`}
                stroke="#fc8646"
                strokeWidth="3"
              />
            );
          })}
          <path d="M62 10 H53 L54 27 L59 31 H62 M54 24 H51V43H54Z" fill={silver} />
        </g>
      ))}
    </svg>
  );
}

function Drawing({ part, style }: { part: AeroKey; style: string }) {
  const id = useId();
  const chrome = 'url(#' + id + ')';
  const stock = style === 'Stock';
  const track = style === 'Circuit',
    rally = style === 'Rally';
  const pair = (render: () => React.ReactNode) => (
    <>
      {render()}
      <g transform="translate(124 0) scale(-1 1)">{render()}</g>
    </>
  );
  const lip = <path d="M8 38 17 41 107 41 116 38 114 44 99 47H25L10 44Z" fill={chrome} />;
  function details() {
    if (part === 'frontBumper' || part === 'rearBumper')
      return (
        <>
          <path
            d="M7 30 10 17 26 13 42 17H82L98 13 114 17 117 30 114 42 101 44H23L10 42Z"
            fill={chrome}
          />
          <path d="M11 20 40 24H84L113 20" fill="none" stroke="#434a52" />
          <path d="M9 21 38 25H86L115 21" fill="none" stroke={silver} />
          {style === 'Heritage' ? (
            <>
              <path d="M10 27H114" stroke={chrome} strokeWidth="8" />
              {pair(() => (
                <rect x="32" y="18" width="7" height="17" fill={ink} rx="2" />
              ))}
              <path d="M40 34H84L88 40H36Z" fill={ink} />
            </>
          ) : style === 'Touring' ? (
            <>
              <path d="M18 31H106L112 40H12Z" fill={ink} />
              <path d="M16 35H108" stroke={chrome} strokeWidth="3" />
              {pair(() => (
                <path
                  d="M15 23H34"
                  stroke={part === 'frontBumper' ? silver : '#be2f26'}
                  strokeWidth="3"
                />
              ))}
            </>
          ) : style === 'Sprint' ? (
            <>
              <path d="M12 25H36V39H12ZM42 25H82L85 39H39ZM88 25H112V39H88Z" fill={ink} />
              {pair(() => (
                <path d="M20 25V39M25 25V39M30 25V39" stroke="#69788a" strokeWidth="2" />
              ))}
            </>
          ) : style === 'GT' ? (
            <>
              <path d="M31 21H93L85 39H39ZM11 25H24L32 39H11ZM113 25H100L92 39H113Z" fill={ink} />
              {part === 'frontBumper' ? (
                <path d="M62 19V42" stroke={chrome} strokeWidth="7" />
              ) : (
                <path
                  d="M45 25 41 44M54 25 52 44M70 25 72 44M79 25 83 44"
                  stroke="#4d535e"
                  strokeWidth="3"
                />
              )}
            </>
          ) : style === 'Drift' ? (
            <>
              <path d="M12 22H112V40H12Z" fill={ink} />
              <path d="M29 23H95V39H29Z" fill="#535a63" />
              {part === 'frontBumper' ? (
                <path d="M32 26H92M32 30H92M32 34H92M32 38H92" stroke="#acb6bf" strokeWidth="2" />
              ) : (
                <path d="M22 24 60 39M102 24 64 39" stroke="#17191d" strokeWidth="4" />
              )}
            </>
          ) : stock ? (
            <path d="M24 30H100L95 38H29Z" fill={ink} />
          ) : part === 'frontBumper' ? (
            <>
              <path d={track ? 'M25 41 37 23H87L99 41Z' : 'M34 39 40 26H84L90 39Z'} fill={ink} />
              <path d="M39 30H85M37 34H87M35 38H89" stroke="#474d53" />
              {rally
                ? pair(() => (
                    <>
                      <circle cx="22" cy="32" r="10" fill={ink} />
                      <circle cx="22" cy="32" r="7" fill={chrome} />
                    </>
                  ))
                : pair(() => (
                    <>
                      <path
                        d={track ? 'M12 25 31 22 23 39H12Z' : 'M12 25 31 28 28 38H14Z'}
                        fill={ink}
                      />
                      <path d="m14 29 12 1m-12 3 10 1" stroke="#88909b" strokeWidth="1.5" />
                    </>
                  ))}
            </>
          ) : (
            <>
              <path d={track ? 'M14 40 29 24H95L110 40Z' : 'M17 39 27 31H97L107 39Z'} fill={ink} />
              {pair(() => (
                <path d="m14 23 15 2" stroke="#cc3930" strokeWidth="3" />
              ))}
              {rally ? (
                <path d="M34 35H90L86 47H38Z" fill={chrome} />
              ) : (
                track &&
                [-3, -2, -1, 0, 1, 2, 3].map((i) => (
                  <path
                    key={i}
                    d={'M' + (62 + i * 9) + ' 29l' + i * 1.4 + ' 16'}
                    stroke="#53575e"
                    strokeWidth="3"
                  />
                ))
              )}
            </>
          )}
          {stock ? null : lip}
          {track && pair(() => <path d="M6 32 20 39 7 37Z" fill={ink} />)}
        </>
      );
    if (part === 'grilleStyle')
      return (
        <>
          <path
            d="M7 17Q62 10 117 17L107 41Q62 47 17 41Z"
            fill={ink}
            stroke={chrome}
            strokeWidth="4"
          />
          {style === 'Billet' ? (
            Array.from({ length: 10 }, (_, i) => (
              <path
                key={i}
                d={'M16 ' + (18 + 2.35 * i) + 'H108'}
                stroke={chrome}
                strokeWidth="1.25"
              />
            ))
          ) : style === 'Eggcrate' ? (
            <path
              d="M15 22H109M16 28H108M17 34H107M20 17V39M27 17V39M34 17V39M41 17V39M48 17V39M55 17V39M62 17V39M69 17V39M76 17V39M83 17V39M90 17V39M97 17V39M104 17V39"
              stroke={silver}
            />
          ) : style === 'Chevron' ? (
            [18, 23, 28, 33].map((y) => (
              <path
                key={y}
                d={'M17 ' + y + 'l45 6 45-6'}
                stroke={chrome}
                strokeWidth="2"
                fill="none"
              />
            ))
          ) : style === 'Cascade' ? (
            Array.from({ length: 15 }, (_, i) => (
              <path
                key={i}
                d={'M' + (13 + 7 * i) + ' 18L' + (20 + i * 6) + ' 39'}
                stroke={chrome}
                strokeWidth="2.7"
              />
            ))
          ) : style === 'Twin ports' ? (
            pair(() => (
              <>
                <ellipse
                  cx="38"
                  cy="28"
                  rx="20"
                  ry="10"
                  stroke={chrome}
                  strokeWidth="2"
                  fill={ink}
                />
                <path d="M23 24H53M20 28H56M23 32H53" stroke={silver} />
              </>
            ))
          ) : style === 'Portholes' ? (
            Array.from({ length: 7 }, (_, i) => (
              <circle
                key={i}
                cx={23 + 13 * i}
                cy="28"
                r="5"
                fill={ink}
                stroke={chrome}
                strokeWidth="2"
              />
            ))
          ) : style === 'Fangs' ? (
            <>
              <path d="M16 20H108M17 26H107M18 31H106M20 36H104" stroke={silver} />
              <path d="M24 17H100L90 39L89 22H35L34 39Z" fill={chrome} />
            </>
          ) : style === 'Scales' ? (
            Array.from({ length: 4 }, (_, i) => (
              <path
                key={i}
                d={
                  'M' +
                  (17 + (i % 2) * 4) +
                  ' ' +
                  (18 + 5 * i) +
                  'q5 6 10 0t10 0q5 6 10 0t10 0q5 6 10 0t10 0q5 6 10 0t10 0'
                }
                fill="none"
                stroke={silver}
                strokeWidth="1.5"
              />
            ))
          ) : style === 'Turbines' ? (
            [32, 62, 92].map((x) => (
              <g key={x}>
                <circle cx={x} cy="28" r="10" stroke={chrome} fill={ink} strokeWidth="2" />
                {Array.from({ length: 7 }, (_, i) => (
                  <path
                    key={i}
                    d={'M' + x + ' 28q5 2 8 0'}
                    transform={'rotate(' + (i * 360) / 7 + ' ' + x + ' 28)'}
                    stroke={silver}
                    strokeWidth="1.65"
                  />
                ))}
              </g>
            ))
          ) : style === 'Crossbar' ? (
            <path d="M12 26H112M14 32H110" stroke={silver} strokeWidth="4" />
          ) : style === 'Intercooler' ? (
            <>
              <path d="M25 17V39M99 17V39" stroke={chrome} strokeWidth="6" />
              {[19, 23, 27, 31, 35, 39].map((y) => (
                <path key={y} d={'M25 ' + y + 'H99'} stroke="#959fa8" strokeWidth="2" />
              ))}
            </>
          ) : style === 'Split' ? (
            <>
              <path d="M62 14V42" stroke={chrome} strokeWidth="8" />
              <path d="M18 23H105M18 32H105" stroke={silver} />
            </>
          ) : style === 'Vane' ? (
            pair(() => (
              <path
                d="M42 18 33 40M32 18 23 40M52 18 43 40M62 18 53 40"
                stroke={silver}
                strokeWidth="3"
              />
            ))
          ) : style === 'Honeycomb' ? (
            Array.from({ length: 18 }, (_, i) => (
              <path
                key={i}
                transform={'translate(' + ((i % 9) * 10 + 21) + ' ' + (i > 8 ? 33 : 23) + ')'}
                d="M0 -5 4 -3 4 3 0 5 -4 3 -4 -3Z"
                fill="none"
                stroke="#a4adb5"
              />
            ))
          ) : stock ? (
            <path d="M11 27H112" stroke={chrome} strokeWidth="5" />
          ) : style === 'Slats' ? (
            [22, 27, 32, 37].map((y) => (
              <path key={y} d={'M17 ' + y + 'H107'} stroke={silver} strokeWidth="2" />
            ))
          ) : style === 'Vertical' ? (
            Array.from({ length: 16 }, (_, i) => (
              <path key={i} d={'M' + (17 + i * 6) + ' 18v21'} stroke={silver} strokeWidth="2.5" />
            ))
          ) : (
            Array.from({ length: 10 }, (_, i) => (
              <path key={i} d={'M' + (15 + i * 8) + ' 19l21 20m-21 0 21-20'} stroke="#959da7" />
            ))
          )}
        </>
      );
    if (part === 'exhaustStyle') {
      const offsets = (
        {
          Stock: [91],
          Single: [88],
          Dual: [27, 97],
          Quad: [18, 40, 84, 106],
          Centre: [49, 75],
          Triple: [37, 62, 87],
          Stacked: [25, 99],
          Hex: [26, 98],
          Oval: [26, 98],
        } as Record<string, number[]>
      )[style];
      const radius = stock ? 6 : style === 'Single' ? 15 : 10;
      return (
        <>
          <path d="M6 14H118L109 38H15Z" fill={chrome} />
          <path d="M8 24H116L108 43H16Z" fill="#13171d" />
          {offsets.map((cx) => (
            <g key={cx}>
              {style === 'Stacked' ? (
                [25, 41].map((y) => (
                  <circle
                    key={y}
                    cx={cx}
                    cy={y}
                    r="6.7"
                    stroke={chrome}
                    strokeWidth="3"
                    fill={ink}
                  />
                ))
              ) : style === 'Hex' ? (
                <path
                  transform={'translate(' + cx + ' 33)'}
                  d="M-12 0 -6 -10H6L12 0 6 10H-6Z"
                  fill={ink}
                  stroke={chrome}
                  strokeWidth="3.5"
                />
              ) : (
                <ellipse
                  cx={cx}
                  cy="33"
                  rx={style === 'Oval' ? 16 : radius}
                  ry={radius}
                  stroke={chrome}
                  strokeWidth="3.5"
                  fill={ink}
                />
              )}
            </g>
          ))}
        </>
      );
    }
    if (part === 'skirtStyle')
      return (
        <>
          <path d="M5 25H117L115 35 8 38Z" fill={chrome} />
          {!stock && (
            <path
              d={
                style === 'Step'
                  ? 'M9 32H112L119 38 20 44Z'
                  : style === 'Blade'
                    ? 'M6 19 24 33 93 32 118 15 115 38 13 42Z'
                    : 'M6 33 82 29 119 12 116 36 12 43Z'
              }
              fill={chrome}
            />
          )}
          {style === 'Gills' && (
            <path
              d="M11 37L18 27H23L17 37ZM20 36L27 26H32L26 36ZM29 36L36 26H41L35 36ZM38 36L45 26H50L44 36Z"
              fill={ink}
            />
          )}
          {style === 'Club' && (
            <path d="M7 37 111 32L119 24M15 41 118 36" stroke={ink} strokeWidth="3" fill="none" />
          )}
          {style === 'Riveted' && (
            <path
              d="M12 29 111 26"
              stroke={ink}
              strokeDasharray=".1 10"
              strokeLinecap="round"
              strokeWidth="3"
            />
          )}
          {style === 'Tunnel' && (
            <>
              <path d="M21 36L40 30 108 21 98 31Z" fill={ink} />
              <path d="M44 34 97 28" stroke={silver} />
            </>
          )}
          {style === 'Fluted' && (
            <path d="M13 31 110 27M13 34 110 30M13 37 110 33" stroke="#292d33" strokeWidth="2" />
          )}
          {style === 'Touring' && <path d="M13 34 110 29" stroke={silver} strokeWidth="4" />}
          {style === 'Ducts' && pair(() => <path d="M14 35 19 26H40L33 34Z" fill={ink} />)}
          {style === 'Canard' && (
            <path d="M70 36 82 21V33ZM84 36 96 18V33ZM98 36 110 16V33Z" fill={ink} />
          )}
          {style === 'Rail' && (
            <path d="M12 31H111" stroke={chrome} strokeWidth="9" strokeLinecap="round" />
          )}
          {style === 'Vented' && <path d="M76 34 113 20 108 31Z" fill={ink} />}
          {style === 'Step' && (
            <path d="M23 37 105 34M27 40 110 37" stroke="#464951" strokeWidth="1.5" />
          )}
          <path d="M12 41 112 36" stroke={silver} strokeWidth="1.6" />
        </>
      );
    if (part === 'widebody')
      return (
        <>
          <path d="M11 49C27 34 27 16 60 15S98 33 113 49Z" fill="#3b424a" />
          <path d="M37 49a25 25 0 0 1 50 0" fill={ink} />
          <path
            d={style === 'Box' ? 'M23 48 35 14Q61 8 89 14L101 48' : 'M29 49a33 33 0 0 1 66 0'}
            fill="none"
            stroke={chrome}
            strokeWidth={stock ? 2 : style === 'Tucked' ? 4 : 10}
          />
          {style === 'Rally' && (
            <path d="M27 49a35 35 0 0 1 70 0" fill="none" stroke="#242731" strokeWidth="12" />
          )}
          {style === 'Twin lip' && (
            <path
              d="M32 49a30 30 0 0 1 60 0M28 49a34 34 0 0 1 68 0"
              fill="none"
              stroke={ink}
              strokeWidth="2"
            />
          )}
          {style === 'Touring' && (
            <path d="M34 49a28 28 0 0 1 56 0" fill="none" stroke="white" strokeWidth="2.7" />
          )}
          {style === 'Louvred' && (
            <path d="M60 10V21M66 11 65 21M73 13 70 22M79 15 75 24" stroke={ink} strokeWidth="3" />
          )}
          {style === 'Riveted' &&
            Array.from({ length: 8 }, (_, i) => (
              <circle
                key={i}
                cx={62 + 33 * Math.cos((i * Math.PI) / 7)}
                cy={49 - 33 * Math.sin((i * Math.PI) / 7)}
                r="1.75"
                fill={ink}
              />
            ))}
        </>
      );
    return (
      <>
        <path d="M7 38 31 17H93L117 38 93 43H26Z" fill={chrome} />
        {style === 'Spine' && (
          <path
            d="M49 35 54 9H70L75 35Z M26 34H44M80 34H98M32 28H44M80 28H92"
            fill={ink}
            stroke={ink}
            strokeWidth="3"
          />
        )}
        {style === 'Staggered' &&
          pair(() => <path d="M27 34V26H36V34ZM36 28V20H45V28ZM45 22V14H54V22Z" fill={ink} />)}
        {style === 'Power dome' && (
          <ellipse cx="62" cy="26" rx="29" ry="15" fill={chrome} stroke={ink} />
        )}
        {style === 'Cowl' && <path d="M33 38 39 12H85L91 38 81 31H43Z" fill={ink} />}
        {style === 'Twin ridge' &&
          pair(() => <ellipse cx="42" cy="26" rx="14" ry="14" fill={chrome} stroke={ink} />)}
        {style === 'Trident' && (
          <path d="M47 36 53 13H71L77 36Z M24 29 32 17H43V29ZM81 29V17H92L100 29Z" fill={ink} />
        )}
        {style === 'Arrowhead' && (
          <path d="M25 20 62 37 99 20M38 17 62 28 86 17" stroke={ink} fill="none" strokeWidth="4" />
        )}
        {style === 'Extractor' &&
          pair(() => <path d="M26 20H55M31 27H55M37 34H55" stroke={ink} strokeWidth="4" />)}
        {style === 'Biplane' && <path d="M28 35H96M37 22H87" stroke={ink} strokeWidth="7" />}
        {style === 'NACA' && <path d="M57 18H67L92 36H32Z" fill={ink} />}
        {style === 'Triple' &&
          [27, 53, 79].map((x) => (
            <path
              key={x}
              transform={'translate(' + x + ' 0)'}
              d="M-2 34 1 25H18L21 34Z"
              fill={ink}
            />
          ))}
        {style === 'Shaker' && (
          <>
            <rect x="36" y="10" width="52" height="25" rx="5" fill={ink} />
            <path d="M45 16H79M45 21H79" stroke={chrome} strokeWidth="3" />
          </>
        )}
        {style === 'Slotted' && (
          <path d="M28 34H96M34 28H90M41 22H83" stroke={ink} strokeWidth="4" />
        )}
        {style === 'Competition' && (
          <>
            <path d="M40 36 51 9H73L84 36Z" fill={chrome} />
            <path d="M44 34 49 22H75L80 34Z" fill={ink} />
            {pair(() => (
              <path d="M23 34 28 24H38V34Z" fill={ink} />
            ))}
          </>
        )}
        {style === 'Ram' && (
          <>
            <path d="M23 36 38 15H87L101 36Z" fill={chrome} />
            <path d="M30 34 36 25H88L94 34Z" fill={ink} />
          </>
        )}
        {style === 'Twin' &&
          pair(() => (
            <>
              <path d="M18 35 35 14H58V35Z" fill={chrome} />
              <path d="M26 33 31 25H53V33Z" fill={ink} />
            </>
          ))}
        {style === 'Louvres' &&
          pair(() =>
            [0, 1, 2, 3].map((i) => (
              <path
                key={i}
                d={'M' + (33 - i * 3) + ' ' + (21 + 5 * i) + 'H55'}
                stroke={ink}
                strokeWidth="2.7"
              />
            )),
          )}
      </>
    );
  }
  return (
    <svg viewBox="0 0 124 58" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".12" y2="1">
          <stop stopColor="#bec7d1" />
          <stop offset=".22" stopColor="#687381" />
          <stop offset=".48" stopColor="#e0e5ea" />
          <stop offset=".72" stopColor="#919aa5" />
          <stop offset="1" stopColor="#515761" />
        </linearGradient>
      </defs>
      <ellipse cx="62" cy="48" rx="52" ry="3" fill="#06080c" opacity=".54" />
      {details()}
    </svg>
  );
}

type Props = {
  car: Car;
  change: (patch: Partial<Car>) => void;
  part: AeroKey;
  inspect: (part: AeroKey) => void;
};
export function ArchControls({ car, change }: Pick<Props, 'car' | 'change'>) {
  const { arches } = car;
  return (
    <>
      <Range
        label="Arch extension"
        min={0}
        max={75}
        unit=" mm"
        value={arches.flare}
        onChange={(flare) => change({ arches: { ...arches, flare } })}
      />
      {hasLiners(car.model) && (
        <Select
          label="Arch lining"
          options={linings}
          value={arches.lining}
          onChange={(lining) => change({ arches: { ...arches, lining } })}
        />
      )}
    </>
  );
}
export function AeroControls({ car, change, part, inspect }: Props) {
  const formed = canShape(car.model, part) ? car.forms[part] : null;
  const [shapeLabel, minimum, maximum, base, unit] = shapeControls[part];
  const onDeck = rearIntake(carById(car.model));
  const intake = part === 'hoodScoop' || part === 'roofScoop' ? car.intakes[part] : null;
  const sized = intake && (intake.width !== intakeSize.base || intake.length !== intakeSize.base);
  const formula = !!formulaSeats[car.model];
  const tunnel = !!tailSeats[car.model] && part === 'rearBumper';
  const wing = formula && part === 'frontBumper',
    fins = formula && part === 'grilleStyle';
  const insert = part === 'grilleStyle' && !formula && car.grilleStyle !== 'Stock';
  const cells = insert && (car.grilleStyle === 'Honeycomb' || car.grilleStyle === 'Mesh');
  const core = car.intakes.grille;
  function updateCore(patch: Partial<typeof core>) {
    change({ intakes: { ...car.intakes, grille: { ...core, ...patch } } });
  }
  const title = (key: AeroKey) => {
    if (tailSeats[car.model] && key === 'rearBumper') return 'Rear diffuser';
    if (formula && key === 'frontBumper') return 'Front wing';
    if (formula && key === 'grilleStyle') return 'Turning vanes';
    return key === 'roofScoop' && onDeck ? 'Rear intake' : names[key];
  };
  const slot =
    part === 'frontBumper'
      ? 'splitter'
      : part === 'rearBumper'
        ? 'diffuser'
        : part === 'skirtStyle'
          ? 'skirts'
          : null;
  const colour =
    part === 'skirtStyle'
      ? 'skirtPaint'
      : part === 'exhaustStyle'
        ? 'exhaust'
        : part === 'grilleStyle'
          ? 'trim'
          : part === 'hoodScoop'
            ? 'Bonnet'
            : part === 'roofScoop'
              ? 'Roof'
              : part === 'frontBumper' || part === 'rearBumper'
                ? 'Bumpers'
                : 'aero';
  const linked =
    colour === 'skirtPaint' || colour === 'Bumpers' || colour === 'Bonnet' || colour === 'Roof';
  return (
    <>
      <div className="split">
        <h2>Parts</h2>
        <button className="action" onClick={() => inspect(part)}>
          <Focus size={16} />
          View part
        </button>
      </div>
      <Select
        label="Part"
        options={keys.map(title)}
        value={title(part)}
        onChange={(name) => {
          const key = keys.find((key) => title(key) === name)!;
          inspect(key);
        }}
      />
      {canShape(car.model, part) && (
        <>
          <div className="split">
            <h3>Fitted profiles</h3>
          </div>
          <div className="choices aero-styles">
            {profiles[part].map((style, index) => (
              <button
                key={style}
                aria-pressed={formed?.name === style}
                onClick={() =>
                  change({
                    [part]: 'Stock',
                    forms: { ...car.forms, [part]: { name: style, amount: 100 } },
                  })
                }
              >
                <PanelIcon hood={part === 'hoodScoop'} rear={part === 'rearBumper'} index={index} />
                {style}
              </button>
            ))}
          </div>
          {formed?.name && (
            <Range
              label="Profile strength"
              min={0}
              max={100}
              unit="%"
              value={formed.amount}
              onChange={(amount) =>
                change({ forms: { ...car.forms, [part]: { ...formed, amount } } })
              }
            />
          )}
          <h3>Kit styles</h3>
        </>
      )}
      <div className="choices aero-styles">
        {aeroOptions[part].map((style) => (
          <button
            key={style}
            aria-pressed={
              !formed?.name &&
              car[part] === style &&
              !(tunnel && style === 'Stock' && car.diffuser) &&
              !(wing && style === 'Stock' && (car.splitter || car.grilleStyle !== 'Stock'))
            }
            onClick={() =>
              change({
                [part]: style,
                ...(tunnel && style === 'Stock' ? { diffuser: 0 } : {}),
                ...(wing && style === 'Stock'
                  ? ({ grilleStyle: 'Stock', splitter: 0 } as const)
                  : {}),
                ...(formed?.name
                  ? { forms: { ...car.forms, [part]: { name: '', amount: 100 } } }
                  : {}),
              })
            }
          >
            {tunnel ? (
              <TunnelDrawing style={style as Car['rearBumper']} />
            ) : wing || fins ? (
              <WingDrawing style={style} fins={fins} />
            ) : (
              <Drawing part={part} style={style} />
            )}
            {fins ? finTitles[style as Car['grilleStyle']] : style}
          </button>
        ))}
      </div>
      {part === 'frontBumper' && pickup(car.model) && (
        <>
          <Select
            label="Front guard"
            cycle="guard"
            options={guards}
            value={car.guard.style}
            onChange={(style) => change({ guard: { ...car.guard, style } })}
          />
          {car.guard.style !== 'None' && (
            <>
              <Select
                label="Guard finish"
                options={guardSurfaces}
                value={car.guard.finish}
                onChange={(finish) => change({ guard: { ...car.guard, finish } })}
              />
              {car.guard.finish === 'Powder coat' && (
                <Swatch
                  label="Guard colour"
                  value={car.guard.paint}
                  onChange={(paint) => change({ guard: { ...car.guard, paint } })}
                />
              )}
              {car.guard.style !== 'Recovery eyes' && (
                <>
                  <Select
                    label="Driving lights"
                    options={guardLights}
                    value={car.guard.light}
                    onChange={(light) => change({ guard: { ...car.guard, light } })}
                  />
                  {car.guard.light !== 'Off' && (
                    <Switch
                      label="Lights on"
                      value={car.lamps}
                      onChange={(lamps) => change({ lamps })}
                    />
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {car[part] !== 'Stock' && (
        <>
          <Range
            label={
              tunnel
                ? 'Floor extension'
                : wing
                  ? 'Wing extension'
                  : fins
                    ? 'Vane height'
                    : shapeLabel
            }
            min={minimum}
            max={maximum}
            unit={unit}
            value={car.shaping[part]}
            onChange={(v) => change({ shaping: { ...car.shaping, [part]: v } })}
          />
          {insert && (
            <>
              <Select
                label="Grille finish"
                options={grilleFinishes}
                value={core.finish}
                onChange={(finish) => updateCore({ finish })}
              />
              {core.finish === 'Painted' && (
                <Swatch
                  label="Insert colour"
                  value={core.colour}
                  onChange={(colour) => updateCore({ colour })}
                />
              )}
              {cells && (
                <>
                  <Range
                    label="Cell spacing"
                    {...pitchRange}
                    unit=" mm"
                    value={core.pitch}
                    onChange={(pitch) => updateCore({ pitch })}
                  />
                  <Range
                    label={car.grilleStyle === 'Mesh' ? 'Wire diameter' : 'Web thickness'}
                    {...gaugeRange}
                    unit=" mm"
                    value={core.gauge}
                    onChange={(gauge) => updateCore({ gauge })}
                  />
                </>
              )}
            </>
          )}
          {intake && (
            <>
              {(['width', 'length'] as const).map((axis) => (
                <Range
                  key={axis}
                  label={'Intake ' + axis}
                  min={intakeSize.min}
                  max={intakeSize.max}
                  unit="%"
                  value={intake[axis]}
                  onChange={(value) =>
                    change({ intakes: { ...car.intakes, [part]: { ...intake, [axis]: value } } })
                  }
                />
              ))}
              {!['Power dome', 'Twin ridge', 'Cowl'].includes(car[part]) && (
                <Select
                  label="Intake screen"
                  options={intakeScreens}
                  value={intake.screen}
                  onChange={(screen) =>
                    change({ intakes: { ...car.intakes, [part]: { ...intake, screen } } })
                  }
                />
              )}
            </>
          )}
          {(car.shaping[part] !== base ||
            sized ||
            (cells &&
              (core.pitch !== stockIntakes.grille.pitch ||
                core.gauge !== stockIntakes.grille.gauge))) && (
            <button
              className="action"
              onClick={() =>
                change({
                  shaping: { ...car.shaping, [part]: base },
                  ...(cells && {
                    intakes: {
                      ...car.intakes,
                      grille: {
                        ...core,
                        pitch: stockIntakes.grille.pitch,
                        gauge: stockIntakes.grille.gauge,
                      },
                    },
                  }),
                  ...(intake && {
                    intakes: {
                      ...car.intakes,
                      [part]: { ...intake, length: intakeSize.base, width: intakeSize.base },
                    },
                  }),
                })
              }
            >
              Restore dimensions
            </button>
          )}
        </>
      )}
      {part === 'roofScoop' && car.roofScoop !== 'Stock' && (
        <Select
          label="Intake position"
          options={['Centre', 'Left', 'Right'] as const}
          value={car.roofSide}
          onChange={(roofSide) => change({ roofSide })}
        />
      )}
      {part === 'widebody' && <ArchControls car={car} change={change} />}
      {slot && (
        <Range
          label={
            {
              splitter: wing ? 'Leading edge' : 'Front splitter',
              diffuser: tunnel ? 'Strake depth' : 'Rear diffuser',
              skirts: 'Side skirts',
            }[slot]
          }
          min={0}
          max={100}
          unit=""
          value={car[slot]}
          onChange={(v) => change({ [slot]: v })}
        />
      )}
      <Swatch
        label={
          {
            exhaust: 'Exhaust finish',
            trim: fins ? 'Vane colour' : 'Grille trim',
            Bonnet: 'Bonnet colour',
            Roof: onDeck ? 'Intake colour' : 'Roof colour',
            Bumpers: tunnel ? 'Diffuser lip' : wing ? 'Wing colour' : 'Bumper colour',
            skirtPaint: 'Skirt colour',
            aero: 'Aero finish',
          }[colour]
        }
        value={car[colour] || car.paint}
        onChange={(v) => change({ [colour]: v })}
      />
      {linked && car[colour] && (
        <button className="action" onClick={() => change({ [colour]: '' })}>
          Match body
        </button>
      )}
      {part === 'skirtStyle' && (
        <Swatch label="Aero finish" value={car.aero} onChange={(aero) => change({ aero })} />
      )}
      <button
        className="secondary"
        onClick={() =>
          change({
            ...Object.fromEntries(keys.map((k) => [k, 'Stock'])),
            ...(formula ? { splitter: 0 } : {}),
            guard: { ...defaultGuard },
            forms: untouched,
            shaping: defaults,
            intakes: stockIntakes,
            roofSide: 'Centre',
          })
        }
      >
        <RotateCcw size={15} />
        Reset part styles
      </button>
    </>
  );
}

function PanelIcon({ hood, rear, index }: { hood: boolean; rear: boolean; index: number }) {
  const id = useId(),
    metal = 'url(#' + id + ')';
  const lip = [
    'M9 36 28 40H96L115 36 108 46 91 49H33L16 46Z',
    'M9 33 29 36 36 41H88L95 36 115 33 113 48 87 43H37L11 48Z',
    'M9 33 33 38 49 37 62 40 75 37 91 38 115 33 108 41 62 50 16 41Z',
  ];
  const ribs = [
    'M31 38Q33 18 46 13L54 39M93 38Q91 18 78 13L70 39',
    'M43 39Q44 9 62 9Q80 9 81 39',
    'M23 18L55 40M101 18L69 40',
  ];
  return (
    <svg aria-hidden="true" viewBox="0 0 124 58">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fbfcff" />
          <stop offset=".54" stopColor="#abb6c3" />
          <stop offset="1" stopColor="#485463" />
        </linearGradient>
      </defs>
      <ellipse cx="62" cy="50" rx="49" ry="3" fill="#0a0b0d" />
      {hood ? (
        <>
          <path fill={metal} d="M9 37 32 14H92L115 37 100 43H24Z" />
          <path fill={metal} stroke="#edf2f5" strokeWidth="2" d={ribs[index]} />
        </>
      ) : (
        <>
          <path d="M9 35 13 17 33 12H91L111 17 115 35 109 42H15Z" fill={metal} />
          <path
            d={
              rear
                ? 'M11 20 39 22V26H13ZM113 20 85 22V26H111ZM34 36H90L96 42H28Z'
                : 'M17 26 29 28 33 36 19 34ZM40 27H84L90 39H34ZM107 26 95 28 91 36 105 34Z'
            }
            fill="#1b222b"
          />
          <path fill={metal} d={lip[index]} />
          {rear &&
            [25, 99].map((cx) => (
              <ellipse
                key={cx}
                cx={cx}
                cy={index === 1 ? 43 : 41}
                rx="6"
                ry="3"
                fill="#131820"
                stroke="#e8edf1"
              />
            ))}
        </>
      )}
    </svg>
  );
}
