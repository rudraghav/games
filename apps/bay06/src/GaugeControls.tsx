import { useState } from 'react';
import type { Car } from './model';
import { Range, Select, Swatch } from './Fields';
import { GaugeFace } from './GaugeFace';
import { defaultGauge, gaugeFaces, type Gauge } from './GaugeStyles';

export function GaugeControls({
  car,
  change,
  preview,
  testSpeed = null,
  compact = false,
}: {
  car: Car;
  preview?: (speed: number | null) => void;
  testSpeed?: number | null;
  compact?: boolean;
  change: (patch: Partial<Car>) => void;
}) {
  const { gauge } = car;
  // Sweeping the preview is temporary. Only face and colour edits create a
  // change in the car's history or saved design.
  const [lastSpeed, test] = useState(108);
  const active = testSpeed !== null;
  const speed = testSpeed ?? lastSpeed;
  const update = (patch: Partial<Gauge>) => change({ gauge: { ...gauge, ...patch } });
  return (
    <>
      <h2>Instrument cluster</h2>
      <Select
        label="Gauge face"
        value={gauge.style}
        options={gaugeFaces}
        onChange={(style) => update({ style })}
      />
      {!compact && <GaugeFace gauge={gauge} speed={speed} />}
      {preview && (
        <button
          className="action"
          aria-pressed={active}
          onClick={() => preview(active ? null : speed)}
        >
          {active ? 'End test' : 'Test in car'}
        </button>
      )}
      {(!compact || active) && (
        <Range
          label="Test speed"
          min={0}
          max={300}
          value={speed}
          unit=" km/h"
          onChange={(value) => {
            test(value);
            if (active) preview?.(value);
          }}
        />
      )}
      <DialColours gauge={gauge} update={update} />
      <button className="secondary" onClick={() => change({ gauge: defaultGauge })}>
        Restore factory gauge
      </button>
    </>
  );
}

export function DialColours({
  gauge,
  update,
}: {
  gauge: Gauge;
  update: (patch: Partial<Gauge>) => void;
}) {
  return (
    <>
      {' '}
      <Swatch label="Needle" value={gauge.needle} onChange={(needle) => update({ needle })} />
      <Swatch label="Markings" value={gauge.marks} onChange={(marks) => update({ marks })} />
      <Swatch label="Dial background" value={gauge.face} onChange={(face) => update({ face })} />
    </>
  );
}
