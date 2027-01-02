import { Focus } from 'lucide-react';
import { Range, Select, Swatch } from './Fields';
import { mounts, plateFonts, plateFrames, plates, plateSizes, type Car, type Shot } from './model';

export function PlateControls({
  car,
  change,
  aim,
}: {
  car: Car;
  change: (patch: Partial<Car>) => void;
  aim: (shot: Shot) => void;
}) {
  const r = car.registration;
  const set = (patch: Partial<typeof r>) => change({ registration: { ...r, ...patch } });
  return (
    <>
      <label className="split">
        Number plate
        <input
          maxLength={10}
          placeholder="BAY 06"
          onFocus={() => aim(r.mount === 'Front' ? 'Front' : 'Rear')}
          value={car.plate}
          onChange={(e) => change({ plate: e.target.value })}
        />
      </label>
      {car.plate.trim() && (
        <>
          <Select
            label="Mount"
            value={r.mount}
            options={mounts}
            onChange={(mount) => {
              set({ mount });
              aim(mount === 'Rear' ? 'Rear plate' : 'Front plate');
            }}
          />
          <div className="choices">
            {r.mount !== 'Rear' && (
              <button onClick={() => aim('Front plate')}>
                <Focus size={15} /> Front plate
              </button>
            )}
            {r.mount !== 'Front' && (
              <button onClick={() => aim('Rear plate')}>
                <Focus size={15} /> Rear plate
              </button>
            )}
          </div>
          <Select
            label="Plate size"
            options={plateSizes}
            value={r.size}
            onChange={(size) => set({ size })}
          />
          <Select
            label="Plate style"
            options={plates}
            value={r.style}
            onChange={(style) => set({ style })}
          />
          {r.style === 'Custom' && (
            <>
              <Swatch label="Plate colour" value={r.field} onChange={(field) => set({ field })} />
              <Swatch label="Letter colour" value={r.ink} onChange={(ink) => set({ ink })} />
            </>
          )}
          <Select
            label="Lettering"
            options={plateFonts}
            value={r.font}
            onChange={(font) => set({ font })}
          />
          <Select
            label="Plate frame"
            options={plateFrames}
            value={r.frame}
            onChange={(frame) => set({ frame })}
          />
          {r.mount !== 'Front' && (
            <Range
              label="Rear plate height"
              min={-250}
              max={300}
              unit=" mm"
              value={r.rearLift}
              onChange={(rearLift) => set({ rearLift })}
            />
          )}
          {r.mount !== 'Rear' && (
            <>
              <Range
                label="Front plate height"
                min={-250}
                max={300}
                unit=" mm"
                value={r.frontLift}
                onChange={(frontLift) => set({ frontLift })}
              />
              <Range
                label="Front plate offset"
                min={-450}
                max={450}
                unit=" mm"
                value={r.frontOffset}
                onChange={(frontOffset) => set({ frontOffset })}
              />
            </>
          )}
        </>
      )}
    </>
  );
}
