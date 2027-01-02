import { formedBeam } from './ContourBeams';
import { projectorLimit, projectorCount, inserts } from './Projector';
import { bezels, guides } from './LightGuides';
import { useState } from 'react';
import { Select, Range } from './Fields';
import { lampCages, stockMount, headlights, taillights, tints, fogs, mirrors } from './Optics';
import type { Car, Shot } from './model';
type Props = {
  shot: Shot;
  car: Car;
  change: (patch: Partial<Car>) => void;
  aim: (s: Shot) => void;
};
export function OpticsControls({ car, change, aim, shot }: Props) {
  const limit = projectorLimit(car.model);
  const canInsert = car.headlightStyle === 'Stock' && limit > 0;
  const insert = car.lampFit.insert ?? 'Original';
  const [active, setActive] = useState<'front' | 'rear' | 'fog'>('front');
  const part = { front: 'Headlights', rear: 'Tail lights', fog: 'Fog lamps' };
  const modified = {
    front: car.headlightStyle !== 'Stock',
    rear: car.tailStyle !== 'Stock',
    fog: car.fogStyle !== 'Off',
  };
  const choices = (Object.keys(part) as (keyof typeof part)[]).filter((k) => modified[k]);
  const target = modified[active] ? active : choices[0];
  const fit = car.lampFit[target];
  function position(values: Partial<typeof stockMount>) {
    change({ lampFit: { ...car.lampFit, [target]: { ...fit, ...values } } });
  }
  const slider = (
    key: keyof typeof stockMount,
    label: string,
    min: number,
    max: number,
    unit = ' mm',
  ) => (
    <Range
      label={label}
      min={min}
      max={max}
      unit={unit}
      value={fit[key]}
      onChange={(value) => position({ [key]: value })}
    />
  );
  return (
    <>
      <Select
        cycle="headlight design"
        label="Headlight style"
        value={car.headlightStyle}
        options={headlights}
        onChange={(headlightStyle) => {
          setActive('front');
          change({ headlightStyle });
          if (shot !== 'Beams' && shot !== 'Headlamp') aim('Front');
        }}
      />
      {canInsert && (
        <Select
          label="Lamp inserts"
          options={inserts}
          value={insert}
          onChange={(insert) => {
            change({ lampFit: { ...car.lampFit, insert } });
            if (shot !== 'Headlamp' && shot !== 'Beams') aim('Front');
          }}
        />
      )}
      {canInsert && limit > 1 && insert !== 'Original' && (
        <Range
          label="Projectors per side"
          min={1}
          max={limit}
          value={projectorCount(car)}
          onChange={(count) => change({ lampFit: { ...car.lampFit, count } })}
        />
      )}
      {car.model === 'km420' && (
        <Select
          label="Lamp guards"
          options={lampCages}
          value={car.lampCages}
          onChange={(lampCages) => {
            change({ lampCages });
            if (shot !== 'Headlamp' && shot !== 'Beams') aim('Front');
          }}
        />
      )}
      {((canInsert && insert !== 'Original') ||
        guides.some((g) => g === car.headlightStyle) ||
        formedBeam(car.headlightStyle)) && (
        <Select
          label="Front bezel"
          options={bezels}
          value={car.frontBezel}
          onChange={(frontBezel) => {
            change({ frontBezel });
            if (shot !== 'Headlamp' && shot !== 'Beams') aim('Front');
          }}
        />
      )}
      <Select
        label="Lens tint"
        value={car.lensTint}
        options={tints}
        onChange={(lensTint) => {
          change({ lensTint });
          if (shot !== 'Headlamp' && shot !== 'Fog lamp' && shot !== 'Beams') aim('Front');
        }}
      />
      <Select
        cycle="fog light design"
        label="Fog lamps"
        value={car.fogStyle}
        options={fogs}
        onChange={(fogStyle) => {
          setActive('fog');
          change({ fogStyle });
          if (shot !== 'Fog lamp' || fogStyle === 'Off') aim('Front');
        }}
      />
      <Select
        cycle="taillight design"
        label="Tail lights"
        value={car.tailStyle}
        options={taillights}
        onChange={(tailStyle) => {
          setActive('rear');
          change({ tailStyle });
          if (shot !== 'Rear lamp') aim('Rear');
        }}
      />
      {(guides.some((g) => g === car.tailStyle) ||
        (car.model === 'lexulfastandard' && car.tailStyle !== 'Stock')) && (
        <Select
          label="Rear bezel"
          options={bezels}
          value={car.rearBezel}
          onChange={(rearBezel) => {
            change({ rearBezel });
            if (shot !== 'Rear lamp') aim('Rear');
          }}
        />
      )}
      <Select
        label="Wing mirrors"
        value={car.mirrorStyle}
        options={mirrors}
        onChange={(mirrorStyle) => {
          change({ mirrorStyle });
          aim('Free');
        }}
      />
      {target && (
        <details className="align-lamps">
          <summary>Adjust lamp placement</summary>
          <div>
            <Select
              label="Lamp pair"
              options={choices.map((k) => part[k])}
              value={part[target]}
              onChange={(v) => {
                const k = choices.find((k) => part[k] === v)!;
                setActive(k);
                aim(k === 'rear' ? 'Rear' : 'Front');
              }}
            />
            <button
              className="secondary"
              onClick={() =>
                aim(target === 'rear' ? 'Rear lamp' : target === 'fog' ? 'Fog lamp' : 'Headlamp')
              }
            >
              Inspect lamp
            </button>
            {slider('side', 'Spacing per side', -180, 180)}
            {slider('lift', 'Vertical position', -200, 200)}
            {slider('depth', 'Projection', -200, 200)}
            {slider('width', 'Lens width', 55, 160, '%')}
            {slider('height', 'Lens height', 55, 160, '%')}
            {slider('angle', 'Sweep', -45, 45, '°')}
            {slider('tilt', 'Tilt', -45, 45, '°')}
            <button className="secondary" onClick={() => position(stockMount)}>
              Restore automatic fit
            </button>
          </div>
        </details>
      )}
    </>
  );
}
