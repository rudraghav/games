import { WindowControls, windowView } from './WindowControls';
import { pane, type Pane } from './WindowFields';
import { hasPopups } from './Retractable';
import { canDeleteWing } from './FactorySpoiler';
import { tailSeats } from './FormulaTail';
import { formulaSeats } from './FormulaSeats';
import { PlateControls } from './PlateControls';
import { BedControls } from './BedControls';
import { pickup, truckBed } from './TruckSpecs';
import { faces } from './BodyCounts';
import { surfaceOptions, canResurface } from './Surface';
import { GaugeControls } from './GaugeControls';
import { ClearanceControl } from './ClearanceControl';
import type { TyreProbe } from './TyreClearance';
import type { WingProbe } from './WingSearch';
import { WingControls } from './WingControls';
import { DecalPicker } from './DecalPicker';
import { usesDecalText } from './DecalArt';
import { specOf } from './specs';
import { hasWheelDetail, bespokeWheel } from './FactoryWheel';
import { WheelControls, WheelIcon } from './WheelControls';
import type { AeroKey } from './AeroFields';
import { AeroControls, ArchControls } from './AeroControls';
import { BeamControls } from './BeamControls';
import { OpticsControls } from './OpticsControls';
import { Focus, Wrench, Eye, EyeOff, FlipHorizontal2 } from 'lucide-react';
import {
  Armchair,
  ArrowDown,
  ArrowUp,
  Box,
  CarFront,
  ChevronDown,
  CircleDot,
  Copy,
  Gauge,
  Lightbulb,
  MoveVertical,
  PaintBucket,
  Plus,
  Sticker,
  Trash2,
} from 'lucide-react';
import { Range, Select, Swatch, Switch } from './Fields';
import {
  applyKit,
  copyWheels,
  wheelAt,
  type WheelSetup,
  carbonOptions,
  carById,
  availableTab,
  doorLabel,
  factory,
  finishes,
  stockMix,
  kits,
  mouldings,
  newLayer,
  paintable,
  paintArea,
  hasAtlasPanels,
  hasSedanPanels,
  hasEngineeringPanels,
  hasStudyCabin,
  surfaces,
  tabs,
  wheels,
  wings,
  type Car,
  type Layer,
  type Panel,
  type Tab,
  type Shot,
} from './model';
function PaintMix({ car, change }: { car: Car; change: (mix: Car['paintMix']) => void }) {
  const { finish, paintMix: mix } = car;
  const range = (
    key: Exclude<keyof typeof mix, 'edge'>,
    label: string,
    min: number,
    max: number,
    unit = '%',
  ) => (
    <Range
      label={label}
      min={min}
      max={max}
      unit={unit}
      value={mix[key]}
      onChange={(value) => change({ ...mix, [key]: value })}
    />
  );
  return (
    <>
      {finish === 'Flip' && (
        <>
          <Swatch
            label="Edge colour"
            value={mix.edge}
            onChange={(edge) => change({ ...mix, edge })}
          />
          {range('crossover', 'Shift angle', 15, 75, '°')}
        </>
      )}
      {finish === 'Brushed' && range('angle', 'Brush angle', -90, 90, '°')}
      {(finish === 'Candy' || finish === 'Anodised') && range('dye', 'Dye depth', 0, 100)}
      {(finish === 'Metallic' || finish === 'Flake') && range('fleck', 'Flake size', 25, 200)}
      {range('polish', 'Polish', 0, 100)}
      <button className="action" onClick={() => change(stockMix())}>
        Reset finish settings
      </button>
    </>
  );
}

const icons = {
  Paint: PaintBucket,
  Body: CarFront,
  Parts: Wrench,
  Wheels: CircleDot,
  Decals: Sticker,
  Stance: MoveVertical,
  Cabin: Armchair,
  Engine: Gauge,
  Boot: Box,
  Lights: Lightbulb,
};
type Props = {
  areas: readonly Pane[];
  frameAreas: readonly Pane[];
  shot: Shot;
  rearView?: boolean;
  testSpeed?: number | null;
  preview?: (speed: number | null) => void;
  tyreProbe?: React.RefObject<TyreProbe | null>;
  wingProbe: React.RefObject<WingProbe | null>;
  layerAt: number;
  setLayer: (index: number) => void;
  car: Car;
  aim: (s: Shot) => void;
  change: (patch: Partial<Car>) => void;
  tab: Tab;
  panel: Panel;
  part: AeroKey;
  inspectPart: (key: AeroKey) => void;
  pick: (tab: Tab, panel?: Panel) => void;
  setPanel: (p: Panel) => void;
};
function Wheel({ index }: { index: number }) {
  const count = [7, 5, 10, 16, 14, 6][index];
  return (
    <svg viewBox="-31 -31 62 62" width={58} aria-hidden>
      <circle r="30" fill="#090a0e" />
      <circle r="24" stroke="#989da3" strokeWidth="2" fill="#33383e" />
      <circle r="18" stroke="#171a1d" strokeWidth="4" fill="none" />
      {Array.from({ length: count }, (_, i) => (
        <g
          key={i}
          transform={'rotate(' + (i * 360) / count + ')'}
          stroke="#cdced2"
          strokeWidth={index === 1 ? 5 : index > 2 ? 1.6 : 2.8}
        >
          <path
            d={index === 3 ? 'M0 0L-6 23' : index >= 4 ? 'M0 0L0 9L-4 22M0 9L4 22' : 'M0 0V23'}
          />
        </g>
      ))}
      <circle r="6" fill="#b2b5ba" />
      <circle r="3" fill="#1c1f23" />
    </svg>
  );
}
function Layers({
  layers,
  at,
  setAt,
  fit,
  fitChanged,
  areas,
  update,
  aim,
}: {
  aim: (s: Shot) => void;
  layers: Layer[];
  at: number;
  setAt: (index: number) => void;
  fit: Car['wrapFit'];
  fitChanged: (fit: Car['wrapFit']) => void;
  areas: readonly Pane[];
  update: (next: Layer[]) => void;
}) {
  const i = Math.max(0, Math.min(at, layers.length - 1)),
    active = layers[i];
  const edit = (patch: Partial<Layer>) =>
    update(layers.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const order = (j: number) => {
    const copy = layers.slice();
    copy.splice(i, 1);
    copy.splice(j, 0, active);
    update(copy);
    setAt(j);
  };
  function add(layer: Layer) {
    update([...layers, layer]);
    setAt(layers.length);
  }
  return (
    <>
      <div className="split">
        <h2>Layers · {layers.length}/30</h2>
        <button
          className="action"
          disabled={layers.length >= 30}
          onClick={() => add(newLayer(layers.length))}
        >
          <Plus size={16} />
          Add decal
        </button>
      </div>
      {active ? (
        <>
          <div className="stack">
            {layers
              .map((d, k) => (
                <button key={k} aria-pressed={k === i} onClick={() => setAt(k)}>
                  <i style={{ background: d.color }} />
                  {d.hidden && <EyeOff size={13} />} {k + 1} · {d.type}{' '}
                  {usesDecalText(d.type) ? d.text : ''}
                  <small>{d.surface}</small>
                </button>
              ))
              .reverse()}
          </div>
          <div className="row layer-tools">
            <button
              aria-label="Move up"
              disabled={i === layers.length - 1}
              onClick={() => order(i + 1)}
            >
              <ArrowUp />
            </button>
            <button aria-label="Move down" disabled={!i} onClick={() => order(i - 1)}>
              <ArrowDown />
            </button>
            <button
              disabled={layers.length >= 30}
              onClick={() => add({ ...active, x: Math.min(110, active.x + 12) })}
            >
              <Copy />
              Duplicate
            </button>
            <button
              aria-label={active.hidden ? 'Show layer' : 'Hide layer'}
              title={active.hidden ? 'Show layer' : 'Hide layer'}
              onClick={() => edit({ hidden: !active.hidden })}
            >
              {active.hidden ? <EyeOff /> : <Eye />}
            </button>
            <button
              aria-label="Flip horizontally"
              title="Flip horizontally"
              aria-pressed={active.flip}
              onClick={() => edit({ flip: !active.flip })}
            >
              <FlipHorizontal2 />
            </button>
            <button
              aria-label="Delete layer"
              onClick={() => update(layers.filter((_, j) => i !== j))}
            >
              <Trash2 />
            </button>
          </div>
          <DecalPicker
            value={active.type}
            onChange={(type) => edit({ type })}
            color={active.color}
            text={active.text}
          />
          {usesDecalText(active.type) && (
            <label className="split">
              Text{' '}
              <input
                maxLength={24}
                value={active.text}
                onChange={(e) => edit({ text: e.target.value })}
              />
            </label>
          )}
          <Select
            label="Placement"
            options={surfaces.filter(
              (surface) => !pane(surface) || areas.includes(surface) || surface === active.surface,
            )}
            value={active.surface}
            onChange={(surface) => {
              edit({ surface });
              aim(
                pane(surface)
                  ? windowView[surface]
                  : surface === 'Front' ||
                      surface === 'Rear' ||
                      surface === 'Top' ||
                      surface === 'Right'
                    ? surface
                    : 'Side',
              );
            }}
          />
          <Swatch label="Ink" value={active.color} onChange={(color) => edit({ color })} />
          <Range
            label="Size"
            min={5}
            max={240}
            unit="%"
            value={active.size}
            onChange={(size) => edit({ size })}
          />
          <Range
            label="Horizontal"
            min={-110}
            max={110}
            value={active.x}
            onChange={(x) => edit({ x })}
          />
          <Range
            label="Vertical"
            min={-80}
            max={80}
            value={active.y}
            onChange={(y) => edit({ y })}
          />
          <Range
            label="Rotation"
            min={-180}
            max={180}
            value={active.turn}
            unit="°"
            onChange={(turn) => edit({ turn })}
          />
          <Range
            label="Stretch"
            min={20}
            max={300}
            unit="%"
            value={active.stretch}
            onChange={(stretch) => edit({ stretch })}
          />
          <Range
            label="Skew"
            min={-60}
            max={60}
            unit="°"
            value={active.skew}
            onChange={(skew) => edit({ skew })}
          />
          <Range
            label="Opacity"
            min={1}
            max={100}
            unit="%"
            value={active.alpha}
            onChange={(alpha) => edit({ alpha })}
          />
          <button
            className="action"
            onClick={() => edit({ x: 0, y: 0, stretch: 100, skew: 0, turn: 0, flip: false })}
          >
            Centre and straighten
          </button>
          {!pane(active.surface) && (
            <details className="trim-info wrap-fit">
              <summary>Body projection</summary>
              <p>
                Limit all body graphics to flatter surfaces or reduce how far they wrap around
                corners.
              </p>
              <Range
                label="Maximum angle"
                min={5}
                max={90}
                unit="°"
                value={fit.angle}
                onChange={(angle) => fitChanged({ ...fit, angle })}
              />
              <Range
                label="Projection depth"
                min={1}
                max={100}
                unit="%"
                value={fit.depth}
                onChange={(depth) => fitChanged({ ...fit, depth })}
              />
              <button className="action" onClick={() => fitChanged({ angle: 90, depth: 100 })}>
                Reset projection
              </button>
            </details>
          )}
        </>
      ) : (
        <>
          <p>Choose a design to start. Stack up to 30 layers.</p>
          <DecalPicker onChange={(type) => add({ ...newLayer(0), type })} />
        </>
      )}
    </>
  );
}
function AxleEditor({
  car,
  rearView,
  aim,
  change: update,
}: Pick<Props, 'car' | 'rearView' | 'aim' | 'change'>) {
  // Keep editing the selected pair in side, studio and other inspection views.
  const rear = !!car.rearWheels && !!rearView;
  function focus(back: boolean) {
    aim(back ? 'Rear wheels' : 'Wheels');
  }
  const c = wheelAt(car, rear);
  const change = (patch: Partial<WheelSetup>) => {
    if (rear && car.rearWheels) update({ rearWheels: { ...car.rearWheels, ...patch } });
    else update(patch);
  };
  const color = (key: 'rim' | 'caliper' | 'lug', label: string) => (
    <Swatch label={label} value={c[key]} onChange={(v) => change({ [key]: v })} />
  );
  const slide = (key: 'tyreWidth' | 'rimSize', label: string, min: number, max: number) => (
    <Range
      label={label}
      min={min}
      max={max}
      unit="%"
      value={c[key]}
      onChange={(v) => change({ [key]: v })}
    />
  );
  return (
    <>
      <div className="split">
        <h2>Wheels</h2>
        <button className="action" onClick={() => aim(rearView ? 'Rear wheels' : 'Wheels')}>
          <Focus size={16} /> View wheel
        </button>
      </div>
      <Switch
        label="Separate rear wheels"
        value={!!car.rearWheels}
        onChange={(split) => {
          update({ rearWheels: split ? copyWheels(car) : undefined });
          focus(split);
        }}
      />
      {car.rearWheels && (
        <Select
          label="Edit wheels"
          value={rear ? 'Rear axle' : 'Front axle'}
          options={['Front axle', 'Rear axle'] as const}
          onChange={(axle) => focus(axle === 'Rear axle')}
        />
      )}
      {hasWheelDetail(c.model) && (c.wheel === 'Stock' || c.tyreTread === 'Stock') && (
        <Select
          label="Factory detail"
          value={c.wheelDetail}
          options={['Original', 'Refined'] as const}
          onChange={(wheelDetail) => change({ wheelDetail })}
        />
      )}
      <div className="choices wheel">
        {wheels.map((w, i) => (
          <button key={w} aria-pressed={c.wheel === w} onClick={() => change({ wheel: w })}>
            {i < 6 ? <Wheel index={i} /> : <WheelIcon style={w} />}
            {w}
          </button>
        ))}
      </div>
      {c.wheel !== 'Stock' && slide('rimSize', 'Rim diameter', 75, 109)}
      {color('rim', 'Rims')}
      <WheelControls
        car={c}
        change={change}
        steer={rear ? undefined : (steer) => update({ steer })}
      />
      {(c.wheel !== 'Stock' ||
        (bespokeWheel(c.model) && c.wheelDetail === 'Refined') ||
        ['mustang', 'r34', '458'].includes(c.model)) &&
        color('caliper', 'Brake calipers')}
      {(c.wheel !== 'Stock' || (bespokeWheel(c.model) && c.wheelDetail === 'Refined')) &&
        color(
          'lug',
          c.model === 'toyogt-onets020' && c.wheel === 'Stock' ? 'Centre lock' : 'Lug nuts',
        )}
      {slide('tyreWidth', 'Tyre width', -20, 25)}
    </>
  );
}

export function CarControls({
  areas,
  frameAreas,
  rearView,
  shot,
  testSpeed,
  preview,
  wingProbe,
  tyreProbe,
  car: c,
  layerAt,
  setLayer,
  change,
  tab,
  part,
  inspectPart,
  panel,
  pick,
  setPanel,
  aim,
}: Props) {
  const info = carById(c.model),
    spec = specOf(c),
    physical = ['cobra', 'defender'].includes(c.model);
  const door = doorLabel(info);
  const rearLamp = shot === 'Rear' || shot === 'Rear lamp';
  const cluster =
    c.model === 'fuelprius' ||
    hasEngineeringPanels(c.model) ||
    hasStudyCabin(c.model) ||
    pickup(c.model) ||
    c.model === 'bmwm6e63' ||
    c.model === 'chechevelle' ||
    c.model === 'neon' ||
    c.model === 'caravan' ||
    c.model === 'lotusseven' ||
    c.model === 'ferr312f1';
  const gauges = (
    <GaugeControls
      car={c}
      change={change}
      testSpeed={testSpeed}
      preview={cluster ? preview : undefined}
      compact={tab === 'Cabin'}
    />
  );
  const bed = truckBed(info.id);
  const cargo = (patch: Partial<Car['cargo']>) => change({ cargo: { ...c.cargo, ...patch } });
  const field = panel === 'Body' ? 'paint' : panel;
  const color = (key: keyof Car, label: string) => (
    <Swatch label={label} value={String(c[key])} onChange={(v) => change({ [key]: v })} />
  );
  const slide = (key: keyof Car, label: string, min: number, max: number, unit = '%', step = 1) => (
    <Range
      label={label}
      value={Number(c[key])}
      min={min}
      max={max}
      unit={unit}
      step={step}
      onChange={(v) => change({ [key]: v })}
    />
  );
  const toggle = (key: keyof Car, label: string) => (
    <Switch label={label} value={Boolean(c[key])} onChange={(v) => change({ [key]: v })} />
  );
  return (
    <>
      <div className="tabs car-tabs">
        {tabs.map((t) => {
          const Icon = icons[t],
            disabled = !availableTab(info, t);
          return (
            <button
              key={t}
              disabled={disabled}
              title={disabled ? t + ' unavailable on this model' : t === 'Boot' && bed ? 'Bed' : t}
              aria-pressed={t === tab}
              onClick={() => pick(t)}
            >
              <Icon size={19} />
              {t === 'Boot' && bed ? 'Bed' : t}
            </button>
          );
        })}
      </div>
      <div className="section">
        {tab === 'Paint' && (
          <>
            <div className="split">
              <h2>Paint shop</h2>
              <label className="surface">
                <select
                  aria-label="Paint area"
                  value={panel}
                  onChange={(e) => setPanel(e.target.value as Panel)}
                >
                  {paintable(info.id).map((p) => (
                    <option key={p} value={p}>
                      {paintArea(info.id, p)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </label>
            </div>
            <Swatch
              label="Colour"
              large
              value={c[field] || c.paint}
              onChange={(v) => change({ [field]: v, ...(c.graphics && { graphics: false }) })}
            />
            <div className="split">
              <h3>Finish</h3>
              <button
                className="action"
                onClick={() => {
                  const defaults = factory(c.spec ?? c.model);
                  change(
                    field === 'paint'
                      ? {
                          paint: defaults.paint,
                          finish: defaults.finish,
                          paintMix: defaults.paintMix,
                          carbon: defaults.carbon,
                          graphics: defaults.graphics,
                          glass: defaults.glass,
                          tint: defaults.tint,
                          Roof: defaults.Roof,
                          Bonnet: defaults.Bonnet,
                          Mirrors: defaults.Mirrors,
                          Bumpers: defaults.Bumpers,
                          Doors: defaults.Doors,
                          Boot: defaults.Boot,
                        }
                      : { [field]: '' },
                  );
                }}
              >
                {field === 'paint' ? 'Factory paint' : 'Match body'}
              </button>
            </div>
            <div className="choices finish">
              {finishes.map((f) => (
                <button key={f} aria-pressed={c.finish === f} onClick={() => change({ finish: f })}>
                  <i
                    className={f}
                    style={{
                      backgroundColor: c[field] || c.paint,
                      ...(f === 'Flip' && {
                        backgroundImage: `radial-gradient(circle at 35% 24%, white, transparent 23%, ${c.paintMix.edge} 66%, #090911 98%)`,
                      }),
                    }}
                  />
                  {f}
                </button>
              ))}
            </div>
            <PaintMix car={c} change={(paintMix) => change({ paintMix })} />
            <Select
              label="Carbon fibre"
              value={c.carbon}
              options={carbonOptions}
              onChange={(carbon) => change({ carbon })}
            />
            {canResurface(info.id, faces[info.id]) && (
              <Select
                label="Body surface"
                options={surfaceOptions(info.id)}
                value={c.bodySurface}
                onChange={(bodySurface) => change({ bodySurface })}
              />
            )}
            {info.artwork && toggle('graphics', 'Original graphics')}
            <WindowControls
              key={c.model}
              car={c}
              areas={areas}
              frameAreas={frameAreas}
              change={change}
              aim={aim}
            />
            {spec && (
              <details className="trim-info">
                <summary>About this trim</summary>
                <strong>{spec.generation}</strong>
                <p>{[spec.engine, spec.drive, spec.fuel].filter(Boolean).join(' · ')}</p>
                {!!(spec.length && spec.width && spec.height) && (
                  <p>
                    Length × width × height
                    <br />
                    {spec.length} × {spec.width} × {spec.height} mm
                  </p>
                )}
                {!!spec.wheelbase && <p>Wheelbase {spec.wheelbase} mm</p>}
                <p>
                  Based on the{' '}
                  {[
                    info.year || '',
                    info.make,
                    info.name,
                    info.edition === 'Standard' ? '' : info.edition,
                  ]
                    .filter(Boolean)
                    .join(' ')}{' '}
                  body. Dimensions and equipment are approximations.
                </p>
              </details>
            )}
            {!door &&
              !hasEngineeringPanels(info.id) &&
              !hasStudyCabin(info.id) &&
              info.id !== 'scsmart16' &&
              info.id !== 'fuelprius' &&
              info.id !== 'bmwm6e63' &&
              !hasAtlasPanels(info.id) &&
              !formulaSeats[info.id]?.accents &&
              info.id !== 'ferr312f1' && (
                <p>Panel colours follow projected zones. Doors, bonnet and boot stay closed.</p>
              )}
          </>
        )}
        {tab === 'Parts' && (
          <AeroControls car={c} change={change} part={part} inspect={inspectPart} />
        )}
        {tab === 'Body' && (
          <>
            <h2>Body kits</h2>
            <div className="choices">
              {kits.map((k) => (
                <button key={k} onClick={() => change(applyKit(c, k))}>
                  {k}
                </button>
              ))}
            </div>
            <Select
              label="Rear wing"
              options={canDeleteWing(c.model) ? wings : wings.filter((w) => w !== 'Delete')}
              value={c.wing}
              onChange={(wing) => change({ wing })}
            />
            {!['Stock', 'Delete'].includes(c.wing) && (
              <>
                <WingControls car={c} change={change} probe={wingProbe} />
                {slide('wingWidth', 'Span', 100, 205, ' cm')}
                {c.wing !== 'Ducktail' && (
                  <>
                    {slide('wingHeight', 'Height', 6, 42, ' cm')}
                    {slide('wingPitch', 'Pitch', -15, 25, '°')}
                  </>
                )}
              </>
            )}
            {slide('splitter', formulaSeats[c.model] ? 'Leading edge' : 'Front splitter', 0, 100)}
            {slide('skirts', 'Side skirts', 0, 100)}
            {slide('diffuser', tailSeats[c.model] ? 'Strake depth' : 'Rear diffuser', 0, 100)}
            <ArchControls car={c} change={change} />
            {c.model === 'cheblazerk5' && (
              <Select
                label="Side mouldings"
                options={mouldings}
                value={c.arches.moulding ?? 'Delete'}
                onChange={(moulding) => change({ arches: { ...c.arches, moulding } })}
              />
            )}
            {color('aero', 'Aero finish')}
            {color('trim', 'Trim')}
            {color('exhaust', 'Exhaust')}
            <PlateControls car={c} change={change} aim={aim} />
          </>
        )}
        {tab === 'Wheels' && (
          <AxleEditor key={c.model} car={c} change={change} rearView={rearView} aim={aim} />
        )}
        {tab === 'Stance' && (
          <>
            <h2>Fitment</h2>
            {tyreProbe && <ClearanceControl car={c} probe={tyreProbe} />}
            {slide('ride', 'Ride height', -80, 65, ' mm')}
            {slide('offset', c.rearWheels ? 'Front offset' : 'Wheel offset', -30, 65, ' mm')}
            {c.rearWheels && (
              <Range
                label="Rear offset"
                min={-30}
                max={65}
                unit=" mm"
                value={c.rearWheels.offset}
                onChange={(offset) => change({ rearWheels: { ...c.rearWheels!, offset } })}
              />
            )}
            {slide('camber', 'Front camber', -10, 4, '°', 0.5)}
            {slide('rearCamber', 'Rear camber', -10, 4, '°', 0.5)}
            {slide('steer', 'Steering', -35, 35, '°')}
            <button
              className="secondary"
              onClick={() =>
                change({
                  ride: factory(c.spec ?? c.model).ride,
                  offset: 0,
                  ...(c.rearWheels && { rearWheels: { ...c.rearWheels, offset: 0 } }),
                  camber: 0,
                  rearCamber: 0,
                  steer: 0,
                })
              }
            >
              Restore factory stance
            </button>
          </>
        )}
        {tab === 'Decals' && (
          <Layers
            areas={areas}
            aim={aim}
            at={layerAt}
            setAt={setLayer}
            fit={c.wrapFit}
            fitChanged={(wrapFit) => change({ wrapFit })}
            layers={c.layers}
            update={(layers) => change({ layers })}
          />
        )}
        {tab === 'Cabin' && (
          <>
            <h2>Interior</h2>
            {cluster && (
              <div className="split">
                <button
                  className="action"
                  aria-pressed={shot === 'Driver'}
                  onClick={() => aim('Driver')}
                >
                  Driver view
                </button>
                <button
                  className="action"
                  aria-pressed={shot === 'Cabin'}
                  onClick={() => aim('Cabin')}
                >
                  Cabin view
                </button>
              </div>
            )}
            {door && toggle('doors', door)}
            <Select
              label="Upholstery"
              options={['Leather', 'Suede', 'Sport weave'] as const}
              value={c.fabric}
              onChange={(fabric) => change({ fabric })}
            />
            {color('seats', 'Seats')}
            {info.id !== 'mach1' && color('dash', 'Dashboard')}
            {info.id !== 'mach1' && color('steering', 'Steering wheel')}
            {(c.model === 'ferr312f1' ||
              c.model === 'chechevelle' ||
              c.model === 'caravan' ||
              c.model === 'f250' ||
              c.model === 'venza' ||
              hasSedanPanels(c.model)) &&
              color('stitch', 'Seat stitching')}
            {pickup(c.model) && color('stitch', 'Steering trim')}
            {color('leather', 'Interior trim')}
            {(c.model === 'fuelprius' ||
              hasEngineeringPanels(c.model) ||
              (hasStudyCabin(c.model) && !['alfa33', 'fer550', 'must65'].includes(c.model)) ||
              pickup(c.model) ||
              c.model === '458' ||
              c.model === 'chechevelle' ||
              c.model === 'neon' ||
              c.model === 'caravan' ||
              c.model === 'bmwm6e63' ||
              c.model === 'lotusseven') &&
              color('carpet', 'Carpet')}
            {cluster && gauges}
            {info.open && toggle('cage', 'Roll cage')}
            {info.open && toggle('harness', 'Harnesses')}
            {info.open && (c.cage || c.harness) && color('stitch', 'Safety equipment')}
          </>
        )}
        {tab === 'Engine' && c.model === 'ferr312f1' && (
          <>
            <h2>Exposed V12</h2>
            {color('engine', 'Engine casing')}
            {color('pipes', 'Intake trumpets')}
            {color('hose', 'Ignition leads')}
            {color('exhaust', 'Exhaust')}
          </>
        )}
        {tab === 'Engine' && c.model !== 'ferr312f1' && (
          <>
            <h2>Engine bay</h2>
            {toggle('hood', 'Open engine cover')}
            {color('engine', 'Engine finish')}
            {color('pipes', 'Intake')}
            {color('hose', 'Hoses')}
            {!physical && (
              <>
                {toggle('strut', 'Strut brace')}
                {c.strut && color('brace', 'Brace')}
                <p>Illustrative engine layout. Parts change the appearance only.</p>
              </>
            )}
          </>
        )}
        {tab === 'Boot' && bed && <BedControls car={c} bed={bed} change={change} />}
        {tab === 'Boot' && !bed && (
          <>
            <h2>Luggage space</h2>
            {toggle('boot', info.id === 'defender' ? 'Open tailgate' : 'Open boot')}
            <Swatch label="Lining" value={c.cargo.trunk} onChange={(trunk) => cargo({ trunk })} />
            <Range
              label="Subwoofers"
              min={0}
              max={3}
              value={c.cargo.subs}
              onChange={(subs) => cargo({ subs })}
            />
            {c.cargo.subs > 0 && (
              <>
                <Swatch label="Enclosure" value={c.cargo.box} onChange={(box) => cargo({ box })} />
                <Swatch
                  label="Speaker trim"
                  value={c.cargo.subRing}
                  onChange={(subRing) => cargo({ subRing })}
                />
              </>
            )}
          </>
        )}
        {tab === 'Lights' && (
          <>
            <div className="split">
              <h2>Lights & mirrors</h2>
              <button className="action" onClick={() => aim(rearLamp ? 'Rear lamp' : 'Headlamp')}>
                <Focus size={16} /> {rearLamp ? 'View tail light' : 'View headlight'}
              </button>
            </div>
            <OpticsControls shot={shot} car={c} change={change} aim={aim} />
            {toggle(
              'lamps',
              hasPopups(c.model) && c.headlightStyle === 'Stock'
                ? 'Pop-up headlights'
                : 'Headlights',
            )}
            {color('light', 'Headlight colour')}
            <BeamControls car={c} shot={shot} change={change} aim={aim} />
            {['mustang', 'r34'].includes(c.model) && color('ambient', 'Instrument lights')}
            {gauges}
          </>
        )}
      </div>
    </>
  );
}
