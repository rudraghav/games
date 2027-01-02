import { Range, Select, Switch, Swatch } from './Fields';
import { defaultLighting, patterns, shoulders, type Lighting } from './BeamFields';
import type { Car, Shot } from './model';

export function BeamControls({
  car,
  shot,
  aim,
  change,
}: {
  car: Car;
  shot: Shot;
  aim: (s: Shot) => void;
  change: (patch: Partial<Car>) => void;
}) {
  const { lighting: l } = car;
  const update = (patch: Partial<Lighting>) => change({ lighting: { ...l, ...patch } });
  const test = shot === 'Beams';
  return (
    <>
      <div className="split">
        <h3>Beam pattern</h3>
        <button
          className="action"
          aria-pressed={test}
          onClick={() => {
            if (!test && !car.lamps) change({ lamps: true });
            aim(test ? 'Free' : 'Beams');
          }}
        >
          {test ? 'Back to car' : 'Test beams'}
        </button>
      </div>
      <Select
        label="Beam type"
        value={l.pattern}
        options={patterns}
        cycle="beam pattern"
        onChange={(pattern) => update({ pattern })}
      />
      {l.pattern === 'Dipped' && (
        <Select
          label="Raised side"
          value={l.shoulder}
          options={shoulders}
          onChange={(shoulder) => update({ shoulder })}
        />
      )}
      <Range
        label="Light output"
        value={l.power}
        min={20}
        max={180}
        unit="%"
        onChange={(power) => update({ power })}
      />
      <Range
        label="Beam height"
        value={l.elevation}
        min={-8}
        max={4}
        step={0.25}
        unit="°"
        onChange={(elevation) => update({ elevation })}
      />
      <Range
        label="Beam width"
        value={l.spread}
        min={55}
        max={145}
        unit="%"
        onChange={(spread) => update({ spread })}
      />
      <button
        className="action"
        onClick={() => update({ ...defaultLighting(), under: l.under, neon: l.neon })}
      >
        Reset beams
      </button>
      <Switch label="Underglow" value={l.under} onChange={(under) => update({ under })} />
      <Swatch label="Underglow colour" value={l.neon} onChange={(neon) => update({ neon })} />
    </>
  );
}
