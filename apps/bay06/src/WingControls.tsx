import { useEffect, useRef, useState } from 'react';
import { applyMount, type WingChoice, type WingProbe } from './WingSearch';
import type { Car } from './model';
import { Select } from './Fields';
import { hasUprights, mounts, wingFinishes } from './WingStyles';

type Props = {
  car: Car;
  change: (patch: Partial<Car>) => void;
  probe: React.RefObject<WingProbe | null>;
};
type Result = { car: Car; choice: WingChoice | 'checking' | 'retry' | null };

function FitControl({ car, change, probe }: Props) {
  const pending = useRef<AbortController | null>(null);
  const [result, setResult] = useState<Result>();
  useEffect(() => () => pending.current?.abort(), [car]);
  const choice = result?.car === car ? result.choice : undefined;
  async function check() {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setResult({ car, choice: 'checking' });
    try {
      const answer = probe.current ? await probe.current(car, controller.signal) : 'retry';
      if (!controller.signal.aborted) setResult({ car, choice: answer });
    } catch {
      if (!controller.signal.aborted) setResult({ car, choice: 'retry' });
    }
  }
  if (choice === null)
    return (
      <p role="status">Using an estimated mount. No paired support found in the sampled spans.</p>
    );
  if (!choice || typeof choice === 'string')
    return (
      <button type="button" className="action" disabled={choice === 'checking'} onClick={check}>
        {choice === 'checking'
          ? 'Checking mounts…'
          : choice === 'retry'
            ? 'Retry wing fit check'
            : 'Check wing fit'}
      </button>
    );
  if (choice.cm === car.wingWidth && choice.mount === car.wingOptions.mount)
    return (
      <p role="status">
        {choice.support === 'rail'
          ? 'Crossbar supported on both bed rails.'
          : 'Both mounts have surface contact.'}
      </p>
    );
  return (
    <div>
      <p role="status">The current mounts use an estimated position.</p>
      <button type="button" className="action" onClick={() => change(applyMount(car, choice))}>
        Fit {choice.mount} at {choice.cm} cm
      </button>
    </div>
  );
}

export function WingControls({ car, change, probe }: Props) {
  const options = car.wingOptions;
  return (
    <>
      {hasUprights(car.wing) && (
        <Select
          label="Wing mounts"
          options={mounts}
          value={options.mount}
          onChange={(mount) => change({ wingOptions: { ...options, mount } })}
        />
      )}
      {hasUprights(car.wing) && <FitControl car={car} change={change} probe={probe} />}
      <Select
        label="Wing finish"
        options={wingFinishes}
        value={options.finish}
        onChange={(finish) => change({ wingOptions: { ...options, finish } })}
      />
    </>
  );
}
