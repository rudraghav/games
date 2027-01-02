import type { Car, WheelSetup } from './model';
import { machinedWheel } from './FactoryWheel';
import { fixings } from './ForgedSpokes';
import { brakeRotors } from './BrakeKit';
import { Range, Select, Swatch } from './Fields';
import { tyreText, faces, finishes, sidewalls, treads, discFaces, type Face } from './WheelStyles';

export function WheelIcon({ style }: { style: Car['wheel'] }) {
  const face = faces[style as Face];
  if (!face) return null;
  const disc = discFaces.has(style);
  return (
    <svg viewBox="-31 -31 62 62" width={58} aria-hidden>
      <circle r={30} fill="#090a0e" />
      <circle r={24} fill="#1b1e23" stroke="#bdc4c9" strokeWidth={2} />
      <circle
        r={disc ? 22 : 16}
        fill={disc ? '#b8bfc6' : '#3a3e43'}
        stroke="#656970"
        strokeWidth={1}
      />
      <g transform="scale(.24 -.24)" fill={disc ? '#21242b' : '#cbd0d6'}>
        {Array.from({ length: face.count }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + (360 * i) / face.count + ')'}
            fillRule="evenodd"
            d={face.path + (face.cut || '')}
          />
        ))}
      </g>
      {style === 'Wire' && (
        <g transform="scale(-.24 -.24)" fill="#cbd0d6">
          {Array.from({ length: face.count }, (_, i) => (
            <path key={i} transform={'rotate(' + (360 * i) / face.count + ')'} d={face.path} />
          ))}
        </g>
      )}
      <circle r={6} stroke="#717780" fill="#bdc2cc" />
      <circle r={3} fill="#14171a" />
    </svg>
  );
}

export function WheelControls({
  car,
  change,
  steer,
}: {
  car: Car;
  change: (patch: Partial<WheelSetup>) => void;
  steer?: (angle: number) => void;
}) {
  return (
    <>
      {(car.wheel !== 'Stock' || (machinedWheel(car.model) && car.wheelDetail === 'Refined')) && (
        <>
          <Select
            label={
              car.wheel === 'Stock' && (car.model === 'isetta57' || car.model === 'fiapanda')
                ? 'Disc finish'
                : 'Spoke finish'
            }
            options={finishes}
            value={car.spokeFinish}
            onChange={(spokeFinish) => change({ spokeFinish })}
          />
          <Swatch
            label={
              car.wheel === 'Stock' && car.model === 'isetta57' ? 'Hubcap and lip' : 'Outer lip'
            }
            value={car.lip.color}
            onChange={(color) => change({ lip: { ...car.lip, color } })}
          />
          <Select
            label="Lip finish"
            options={finishes}
            value={car.lip.finish}
            onChange={(finish) => change({ lip: { ...car.lip, finish } })}
          />
          {car.wheel !== 'Stock' && (
            <Range
              label="Dish depth"
              min={0}
              max={100}
              unit="%"
              value={car.lip.depth}
              onChange={(depth) => change({ lip: { ...car.lip, depth } })}
            />
          )}
          {car.wheel !== 'Stock' && (
            <Select
              label="Hub fixing"
              options={fixings}
              value={car.fixing}
              onChange={(fixing) => change({ fixing })}
            />
          )}
          {(car.model !== 'r34' || car.wheel !== 'Stock') && (
            <Select
              label="Brake rotor"
              value={car.brakeRotor}
              options={brakeRotors}
              onChange={(brakeRotor) => change({ brakeRotor })}
            />
          )}
        </>
      )}
      <Select
        label="Tyre tread"
        options={treads}
        value={car.tyreTread}
        onChange={(tyreTread) => change({ tyreTread })}
      />
      {steer && (
        <Range label="Steering" min={-35} max={35} unit="°" value={car.steer} onChange={steer} />
      )}
      <Select
        label="Tyre sidewall"
        options={sidewalls}
        value={car.sidewall}
        onChange={(sidewall) => change({ sidewall })}
      />
      {(car.sidewall === 'Race lettering' || car.sidewall === 'Endurance') && (
        <>
          <label className="split">
            Upper lettering
            <input
              maxLength={12}
              value={car.tyreLabel.top}
              onChange={(e) =>
                change({ tyreLabel: { ...car.tyreLabel, top: tyreText(e.target.value) } })
              }
            />
          </label>
          <label className="split">
            Lower lettering
            <input
              maxLength={12}
              value={car.tyreLabel.bottom}
              onChange={(e) =>
                change({ tyreLabel: { ...car.tyreLabel, bottom: tyreText(e.target.value) } })
              }
            />
          </label>
          <Range
            label="Letter rotation"
            min={-180}
            max={180}
            unit="°"
            value={car.tyreLabel.rotation}
            onChange={(rotation) => change({ tyreLabel: { ...car.tyreLabel, rotation } })}
          />
        </>
      )}
      {(car.sidewall === 'Custom band' || car.sidewall === 'Bordered band') && (
        <>
          <Range
            label="Band width"
            min={5}
            max={100}
            unit="%"
            value={car.sidewallBand.width}
            onChange={(width) => change({ sidewallBand: { ...car.sidewallBand, width } })}
          />
          {car.sidewallBand.width < 100 && (
            <Range
              label="Band position"
              min={0}
              max={100}
              unit="%"
              value={car.sidewallBand.placement}
              onChange={(placement) => change({ sidewallBand: { ...car.sidewallBand, placement } })}
            />
          )}
          {car.sidewall === 'Bordered band' && (
            <Swatch
              label="Band edges"
              value={car.sidewallBand.edge}
              onChange={(edge) => change({ sidewallBand: { ...car.sidewallBand, edge } })}
            />
          )}
        </>
      )}
      {car.sidewall !== 'Plain' && (
        <Swatch
          label="Sidewall colour"
          value={car.sidewallColor}
          onChange={(sidewallColor) => change({ sidewallColor })}
        />
      )}
    </>
  );
}
