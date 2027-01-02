import { useEffect, useRef, useState } from 'react';
import type { Car } from './model';
import type { TyreProbe, Clearance, Corner } from './TyreClearance';

const wheels = { fl: 'front left', fr: 'front right', rl: 'rear left', rr: 'rear right' } as const;
type Check = { car: Car; result: Clearance | 'busy' | 'retry' };

function report(result: Clearance) {
  const labels = (status: 'crossing' | 'unknown') =>
    (Object.keys(wheels) as Corner[])
      .filter((k) => result[k] === status)
      .map((k) => wheels[k])
      .join(', ');
  const hits = labels('crossing'),
    missing = labels('unknown');
  if (!hits && !missing) return 'No bodywork crosses the tyres at this steering angle.';
  return [
    hits && 'Bodywork clips the ' + hits + ' tyre' + (hits.includes(',') ? 's.' : '.'),
    missing && 'Could not check ' + missing + '.',
  ]
    .filter(Boolean)
    .join(' ');
}

export function ClearanceControl({
  car,
  probe,
}: {
  car: Car;
  probe: React.RefObject<TyreProbe | null>;
}) {
  const pending = useRef<AbortController | null>(null);
  const [check, set] = useState<Check>();
  useEffect(() => () => pending.current?.abort(), [car]);
  const result = check?.car === car ? check.result : undefined;
  async function inspect() {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    set({ car, result: 'busy' });
    try {
      const answer = probe.current ? await probe.current(car, controller.signal) : 'retry';
      if (!controller.signal.aborted) set({ car, result: answer });
    } catch {
      if (!controller.signal.aborted) set({ car, result: 'retry' });
    }
  }
  return (
    <>
      <button className="secondary" disabled={result === 'busy'} onClick={inspect}>
        {result === 'busy'
          ? 'Checking tyres…'
          : result === 'retry'
            ? 'Retry tyre check'
            : 'Check tyre clearance'}
      </button>
      {result && typeof result !== 'string' && <p role="status">{report(result)}</p>}
    </>
  );
}
