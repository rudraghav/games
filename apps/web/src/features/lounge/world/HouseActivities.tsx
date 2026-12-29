import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@games/ui';
import { setSounds, useSoundsOn } from '@/shared/sound';
import { cueRecord, recordAt, records, roast, mixes, type Deck } from './model/house-activities';
import type { Drink } from './model/drinks';
import { moves, type DanceStep } from './model/party-dance';
import type { HouseStop } from './model/venues';
import './house-activities.css';

type Serve = (drink: Drink) => void;
function Bar({ serve }: { serve: Serve }) {
  const [base, setBase] = useState<keyof typeof mixes>('soda');
  const [cream, setCream] = useState(false);
  const name = mixes[base][Number(cream)];
  const glass = { soda: '#7dbe87', chai: '#d98339', coffee: '#703726' }[base];
  return (
    <>
      <div className="frat-scene">
        <svg viewBox="0 0 240 135" aria-hidden="true">
          <ellipse cx="119" cy="119" rx="67" ry="10" fill="#120e16" />
          <path d="M90 37 101 118Q120 125 139 118L150 37Z" fill={glass} />
          <path d="M96 67l6 49 13 3-4-52Z" fill="#fcdf8c" opacity=".29" />
          <path d="m119 62 16-50 25-6" fill="none" stroke="#f4755c" strokeWidth="5" />
          <path
            d="M89 37Q120 29 151 37L140 117Q120 127 100 117ZM89 37Q120 45 151 37"
            stroke="#ffefd4"
            strokeWidth="3"
            fill="none"
          />
          {cream ? (
            <path
              d="M90 42 C79 28 100 29 102 19 Q107 10 115 11Q122 0 128 15 Q142 14 143 25 Q157 31 149 41Z"
              fill="#ffe2ae"
            />
          ) : (
            <g stroke="#e6eaa1" strokeWidth="3">
              <circle cx="88" cy="35" r="16" fill="#8db54b" />
              <path d="M72 35h32M88 19v32M76 23l24 24M76 47l24-24" />
            </g>
          )}
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={101 + 18 * (i % 2)}
              y={49 + i * 11}
              width="15"
              height="15"
              rx="3"
              transform={'rotate(' + (i % 2 ? 19 : -15) + ' 119 65)'}
              stroke="#fff9"
              fill="#fff4"
            />
          ))}
        </svg>
        <strong aria-live="polite">{name}</strong>
      </div>
      <div role="group" aria-label="Drink base">
        {(['soda', 'chai', 'coffee'] as const).map((id) => (
          <Button
            variant="secondary"
            aria-pressed={base === id}
            key={id}
            onClick={() => setBase(id)}
          >
            {id[0].toUpperCase() + id.slice(1)}
          </Button>
        ))}
      </div>
      <div role="group" aria-label="Finish">
        {['Citrus', 'Ice cream'].map((label, i) => (
          <Button
            variant="secondary"
            key={label}
            aria-pressed={cream === !!i}
            onClick={() => setCream(!!i)}
          >
            {label}
          </Button>
        ))}
      </div>
      <Button onClick={() => serve(base)}>Take {name.toLowerCase()}</Button>
    </>
  );
}

function Bonfire({ serve }: { serve: Serve }) {
  const [start, begin] = useState<number | null>(null);
  const [elapsed, setTime] = useState(0);
  const [quick, setQuick] = useState(false);
  const [filling, fill] = useState(false);
  const cooking = start !== null,
    level = roast(elapsed),
    done = level === 'golden' || level === 'dark';
  useEffect(() => {
    if (start === null) return;
    const id = setInterval(() => {
      const t = Math.min(8, (performance.now() - start) / 1000);
      setTime(t);
      if (t >= 8) begin(null);
    }, 80);
    return () => clearInterval(id);
  }, [start]);
  function turn() {
    if (cooking) {
      setTime(Math.min(8, (performance.now() - start) / 1000));
      begin(null);
    } else if (quick) setTime(elapsed + 1.5);
    else begin(performance.now() - elapsed * 1000);
  }
  const label = { raw: 'Still pale', golden: 'Golden', dark: 'Deep roast', burnt: 'Burnt' }[level];
  return (
    <>
      <div className="frat-scene">
        <svg viewBox="0 0 240 135" aria-hidden="true">
          <ellipse cx="122" cy="119" rx="88" ry="11" fill="#100e15" />
          <path
            d="M70 114q-3-22 12-40 3 15 10 13 25-14 19-46 26 13 24 44 19-12 16-27 31 34 15 58Z"
            fill="#da512f"
          />
          <path d="M94 111q21-11 22-44 21 12 17 36l15-14q7 11-2 26Z" fill="#ffbc54" />
          <path
            d="m61 107 111 18m-100 0 109-17"
            stroke="#81422a"
            strokeLinecap="round"
            strokeWidth="12"
          />
          <g transform={cooking ? 'rotate(7 107 35)' : 'translate(0 -12)'}>
            <path d="m7 17 132 29" stroke="#c4905f" strokeWidth="5" strokeLinecap="round" />
            <rect
              x="92"
              y="24"
              width="41"
              height="31"
              rx="9"
              transform="rotate(13 112 40)"
              fill={{ raw: '#fff3db', golden: '#f9ba68', dark: '#a6562d', burnt: '#332631' }[level]}
              stroke="#fed8ae"
              strokeWidth="2"
            />
            {filling && <path d="M86 10l63 14M78 55l62 14" stroke="#d39452" strokeWidth="10" />}
          </g>
        </svg>
        <strong role="status">{filling ? 'Chocolate & marshmallow' : label}</strong>
      </div>
      <div className="frat-roast" aria-hidden="true">
        <i style={{ left: Math.min(100, elapsed * 12.5) + '%' }} />
      </div>
      {level === 'burnt' ? (
        <Button onClick={() => setTime(0)}>Try a fresh marshmallow</Button>
      ) : !cooking && done ? (
        filling ? (
          <Button onClick={() => serve('sweet')}>Take s’more</Button>
        ) : (
          <Button onClick={() => fill(true)}>Add chocolate &amp; crackers</Button>
        )
      ) : (
        <>
          <p>
            {quick
              ? 'Give it two turns to toast it golden.'
              : 'Lift it in the golden band, between 3 and 6 seconds. At 8 seconds it burns.'}
          </p>
          <Button onClick={turn}>
            {cooking ? 'Lift skewer' : quick ? 'Turn skewer' : 'Start toasting'}
          </Button>
          {!cooking && (
            <Button variant="secondary" aria-pressed={quick} onClick={() => setQuick(!quick)}>
              Toast without timer
            </Button>
          )}
        </>
      )}
    </>
  );
}

function Turntable({ deck }: { deck: Deck }) {
  const sound = useSoundsOn();
  const [current, set] = useState(() => recordAt(deck));
  return (
    <>
      <div className="frat-scene">
        <div className="frat-record" data-on={sound} data-side={current} aria-hidden="true" />
        <strong>{records[current]}</strong>
      </div>
      <p>Pick a record for your own mix. It fades as you walk away.</p>
      <div role="group" aria-label="Records">
        {([0, 1] as const).map((side) => (
          <Button
            key={side}
            variant="secondary"
            aria-pressed={current === side}
            onClick={() => {
              cueRecord(deck, side);
              set(side);
              if (!sound) setSounds(true);
            }}
          >
            {records[side]}
          </Button>
        ))}
      </div>
      <Button onClick={() => setSounds(!sound)}>
        {sound ? 'Mute game sounds' : 'Enable game sounds'}
      </Button>
    </>
  );
}

export default function HouseActivities({
  id,
  serve,
  step,
  dance,
  shared,
  music,
}: {
  id: HouseStop;
  serve: Serve;
  step?: DanceStep;
  dance: (step: DanceStep | null) => void;
  shared: boolean;
  /** At a party, both turntables play the party's one record. */
  music?: ReactNode;
}) {
  return (
    <section className="frat-action">
      {id === 'bar' ? (
        <Bar serve={serve} />
      ) : id === 'firepit' ? (
        <Bonfire serve={serve} />
      ) : id === 'dancefloor' ? (
        <>
          <div className="frat-scene">
            <div className="frat-lights" aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <i key={i} style={{ animationDelay: -i * 0.27 + 's' }} />
              ))}
            </div>
          </div>
          <p>
            {shared
              ? 'Choose your step. The party moves on the same beat.'
              : 'Try a move on your own screen.'}
          </p>
          <div role="group" aria-label="Moves">
            {(Object.keys(moves) as DanceStep[]).map((move) => (
              <Button
                key={move}
                variant="secondary"
                aria-pressed={step === move}
                onClick={() => dance(move)}
              >
                {moves[move]}
              </Button>
            ))}
          </div>
          <Button onClick={() => dance(null)}>Stop dancing</Button>
        </>
      ) : (
        (music ?? <Turntable deck={id} />)
      )}
    </section>
  );
}
