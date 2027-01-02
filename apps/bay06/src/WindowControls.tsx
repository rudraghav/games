import { useState } from 'react';
import { Select, Switch, Range, Swatch } from './Fields';
import { factory, type Shot, type Car } from './model';
import {
  regionOf,
  coating,
  films,
  surrounds,
  windowSurround,
  type Coating,
  type Glass,
  type Pane,
} from './WindowFields';

export const windowView: Record<Pane, Shot> = {
  Windscreen: 'Front',
  'Rear glass': 'Rear',
  'Left windows': 'Side',
  'Right windows': 'Right',
};

export function WindowControls({
  car,
  areas,
  frameAreas,
  change,
  aim,
}: {
  car: Car;
  areas: readonly Pane[];
  frameAreas: readonly Pane[];
  change: (patch: Partial<Car>) => void;
  aim: (shot: Shot) => void;
}) {
  const [area, select] = useState<Pane | 'All windows'>('All windows');
  const key = area === 'All windows' ? undefined : regionOf(area);
  const settings = coating(car, key);
  const { glass } = car;
  const update = (patch: Partial<Glass>) => change({ glass: { ...glass, ...patch } });
  const edit = (patch: Partial<Coating>) => {
    if (key) update({ [key]: { ...glass[key], ...patch } });
    else if (patch.tint !== undefined) change({ tint: patch.tint });
    else update(patch);
  };
  if (!areas.length && car.model !== 'ferr312f1') return null;
  return (
    <>
      <div className="split">
        <h3>Glass</h3>
        <button
          className="action"
          onClick={() => {
            const stock = factory(car.spec ?? car.model);
            change({ glass: stock.glass, tint: stock.tint });
          }}
        >
          Factory glass
        </button>
      </div>
      {areas.length > 0 && (
        <Select
          label="Window area"
          value={area}
          options={['All windows', ...areas]}
          onChange={(name) => {
            select(name);
            aim(name === 'All windows' ? 'Free' : windowView[name]);
          }}
        />
      )}
      {areas.length > 0 && (
        <Select
          label="Window film"
          options={films}
          value={settings.film}
          onChange={(film) => edit({ film })}
        />
      )}
      <Range
        label="Window tint"
        min={0}
        max={98}
        unit="%"
        value={settings.tint}
        onChange={(tint) => edit({ tint })}
      />
      <Swatch
        label="Glass colour"
        value={settings.colour}
        onChange={(colour) => edit({ colour })}
      />
      {(area === 'All windows' ? frameAreas.length > 0 : frameAreas.includes(area)) && (
        <Select
          label="Window surround"
          options={surrounds}
          value={windowSurround(glass, key)}
          onChange={(surround) =>
            update(key ? { [key]: { ...glass[key], surround } } : { surround })
          }
        />
      )}
      {key && glass[key] && (
        <button className="action" onClick={() => update({ [key]: undefined })}>
          Match all windows
        </button>
      )}
      {!key && areas.length > 0 && (
        <Switch label="Dotted border" value={glass.frit} onChange={(frit) => update({ frit })} />
      )}
      {key === 'front' && (
        <>
          <Range
            label="Sun strip"
            min={0}
            max={45}
            unit="%"
            value={glass.band}
            onChange={(band) => update({ band })}
          />
          {glass.band > 0 && (
            <>
              <Swatch
                label="Strip colour"
                value={glass.stripe}
                onChange={(stripe) => update({ stripe })}
              />
              <Switch label="Fade strip" value={glass.fade} onChange={(fade) => update({ fade })} />
            </>
          )}
        </>
      )}
      {key === 'rear' && (
        <Switch
          label="Heater lines"
          value={glass.heater}
          onChange={(heater) => update({ heater })}
        />
      )}
    </>
  );
}
