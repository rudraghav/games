import { Range, Select, Swatch, Switch } from './Fields';
import { bedCovers, bedLoads, bedRacks, rackLights, type Bed } from './TruckSpecs';
import type { Car } from './model';

export function BedControls({
  car: c,
  bed,
  change,
}: {
  car: Car;
  bed: Bed;
  change: (patch: Partial<Car>) => void;
}) {
  const update = (patch: Partial<Car['cargo']>) => change({ cargo: { ...c.cargo, ...patch } });
  return (
    <>
      <h2>Truck bed</h2>
      {bed.gate && (
        <Switch label="Lower tailgate" value={c.boot} onChange={(boot) => change({ boot })} />
      )}
      <Select
        label="Bed cover"
        cycle="cover"
        options={bedCovers}
        value={c.cargo.bedCover}
        onChange={(bedCover) => update({ bedCover })}
      />
      {c.cargo.bedCover === 'Roll top' && (
        <Range
          label="Open cover"
          value={c.cargo.coverSlide}
          min={0}
          max={100}
          unit="%"
          onChange={(coverSlide) => update({ coverSlide })}
        />
      )}
      {c.cargo.bedCover === 'Tri-fold' && (
        <Range
          label="Fold panels"
          value={c.cargo.coverFold}
          min={0}
          max={2}
          onChange={(coverFold) => update({ coverFold })}
        />
      )}
      {c.cargo.bedCover !== 'Open' && (
        <Swatch
          label="Cover colour"
          value={c.cargo.coverPaint}
          onChange={(coverPaint) => update({ coverPaint })}
        />
      )}
      <Select
        label="Rack"
        cycle="rack"
        options={bedRacks}
        value={c.cargo.bedRack}
        onChange={(bedRack) => update({ bedRack })}
      />
      {c.cargo.bedRack !== 'None' && (
        <>
          <Range
            label="Rack height"
            value={c.cargo.rackLift}
            min={-12}
            max={20}
            unit=" cm"
            onChange={(rackLift) => update({ rackLift })}
          />
          <Swatch
            label="Rack colour"
            value={c.cargo.rackPaint}
            onChange={(rackPaint) => update({ rackPaint })}
          />
          <Select
            label="Rack lights"
            options={rackLights}
            value={c.cargo.rackLight}
            onChange={(rackLight) => update({ rackLight })}
          />
          {c.cargo.rackLight !== 'Off' && (
            <Switch label="Lights on" value={c.lamps} onChange={(lamps) => change({ lamps })} />
          )}
        </>
      )}
      {bed.gate && (
        <>
          <Select
            label="Cargo"
            cycle="cargo"
            options={bedLoads}
            value={c.cargo.bedLoad}
            onChange={(bedLoad) => update({ bedLoad })}
          />
          {(c.cargo.bedLoad === 'Tool chest' || c.cargo.bedLoad === 'Twin boxes') && (
            <Swatch
              label="Box colour"
              value={c.cargo.trunk}
              onChange={(trunk) => update({ trunk })}
            />
          )}
          <Swatch
            label="Tailgate colour"
            value={c.Boot || c.paint}
            onChange={(Boot) => change({ Boot })}
          />
          {c.Boot && (
            <button className="action" onClick={() => change({ Boot: '' })}>
              Match body
            </button>
          )}
          <Select
            label="Bed liner"
            value={c.cargo.bedLiner}
            options={['Body paint', 'Rubber', 'Spray-on', 'Alloy'] as const}
            onChange={(bedLiner) => update({ bedLiner })}
          />
          {c.cargo.bedLiner === 'Spray-on' && (
            <Swatch
              label="Liner colour"
              value={c.cargo.linerPaint}
              onChange={(linerPaint) => update({ linerPaint })}
            />
          )}
        </>
      )}
    </>
  );
}
