import { useEffect, useRef, useState } from 'react';
import {
  Armchair,
  CarFront,
  Copy,
  House,
  Lightbulb,
  Plus,
  RotateCcw,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { Range, Select, Swatch, Switch } from './Fields';
import {
  blankSpots,
  carById,
  readCar,
  roomTabs,
  type Layout,
  type RoomTab,
  type Spot,
} from './model';
import { roomPreset, type PropKind, type RoomPreset, type RoomProp, type RoomSpec } from './room';
import type { Design } from './api';
import { lightRigs } from './Softbox';
import './RoomControls.css';

type Props = {
  tab: RoomTab;
  setTab: (value: RoomTab) => void;
  layout: Layout;
  change: (patch: Partial<Layout>) => void;
  designs: Design[];
  selected: string;
  setSelected: (id: string) => void;
  activeCarId: string;
  notify: (s: string) => void;
  snap?: boolean;
  setSnap?: (value: boolean) => void;
};
const icons = { Room: House, Lights: Lightbulb, Objects: Armchair, Cars: CarFront };
const rooms: Record<RoomPreset, string> = {
  workshop: 'Workshop',
  studio: 'Studio',
  night: 'After dark',
};
const objects: Record<PropKind, { label: string; color: string; w: number; d: number }> = {
  toolbox: { label: 'Tool chest', color: '#ed591a', w: 1.2, d: 0.64 },
  tyres: { label: 'Tyres', color: '#afbac6', w: 0.73, d: 0.73 },
  workbench: { label: 'Workbench', color: '#4e5867', w: 2.1, d: 0.8 },
  cabinet: { label: 'Cabinet', color: '#9a2931', w: 1.05, d: 0.7 },
  lift: { label: 'Lift', color: '#3854af', w: 2.4, d: 3.7 },
  lamp: { label: 'Light tube', color: '#ffbb5e', w: 0.45, d: 0.45 },
  sign: { label: 'Sign', color: '#36393b', w: 0.95, d: 0.6 },
};
const presets = Object.keys(rooms) as RoomPreset[];
const kinds = Object.keys(objects) as PropKind[];
const maxObjects = 40;
const bays = ['Main platform', 'Rear bay', 'Side bay'];

function RoomCard({ type }: { type: RoomPreset }) {
  return (
    <svg viewBox="0 0 108 68" aria-hidden="true">
      <path fill="currentColor" opacity=".17" d="M0 15 54 8 108 15v32L54 40 0 47Z" />
      <path fill="currentColor" opacity=".09" d="M0 15 54 8v32L0 47Z" />
      <path d="M0 48 54 40l54 8v20H0" fill="currentColor" opacity=".31" />
      {type !== 'studio' && (
        <g>
          <path fill="#0d1521" d="m6 21 39-5v21L6 42Z" />
          <path
            stroke="#829bc2"
            strokeWidth="6.5"
            opacity=".66"
            d="M12 22v16m9-17v16m9-17v16m9-17v16"
          />
          <path stroke="#17171a" strokeWidth="1.5" d="m6 32 39-5" />
          <path fill="#0f1116" d="m62 21 39 5v17l-39-5Z" />
          <path
            stroke="currentColor"
            opacity=".25"
            d="m63 24 37 5m-37-2 37 5m-37-2 37 5m-37-2 37 5m-37-2 37 5"
          />
        </g>
      )}
      <path d="m15 13 31-4m17 0 31 4" stroke="currentColor" strokeWidth="2.5" />
      <path d="m13 54 47-9 36 7-49 10Z" stroke="currentColor" fill="#17181d" />
      <path
        d="M17 56 45 63 92 55"
        stroke={type === 'night' ? '#ff3e96' : 'currentColor'}
        strokeWidth="2"
        opacity=".5"
      />
    </svg>
  );
}

function PropCard({ kind }: { kind: PropKind }) {
  const finish = objects[kind].color;
  const box = (x: number, y: number, w: number, h: number, col: string) => (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="1" fill={col} />
      <path d={'M' + x + ' ' + y + 'l8 -5h' + w + 'l-8 5Z'} fill={col} />
      <path d={'M' + x + ' ' + y + 'l8 -5h' + w + 'l-8 5Z'} fill="#fff" opacity=".25" />
      <path d={'M' + (x + w) + ' ' + y + 'l8 -5v' + h + 'l-8 5Z'} fill={col} />
      <path d={'M' + (x + w) + ' ' + y + 'l8 -5v' + h + 'l-8 5Z'} opacity=".5" fill="#0c1118" />
    </g>
  );
  return (
    <svg viewBox="0 0 100 72" aria-hidden="true">
      <ellipse cx="51" cy="62" rx="37" ry="6" fill="#101114" opacity=".7" />
      {kind === 'toolbox' && (
        <>
          <circle cx="28" cy="60" r="4" fill="#95989f" />
          <circle cx="66" cy="60" r="4" fill="#95989f" />
          {box(19, 20, 52, 37, finish)}
          {box(18, 18, 54, 3, '#b5b3ae')}
          <path d="M23 26H57M23 33H57M23 40H57M23 47H57" stroke="#57230b" strokeWidth="3" />
          <path
            d="M23 25H57M23 32H57M23 39H57M23 46H57M60 25H68"
            stroke="#e8dfcf"
            strokeWidth="2"
          />
        </>
      )}
      {kind === 'tyres' && (
        <>
          {[45, 31, 17].map((y) => (
            <g key={y}>
              <path d={'M25 ' + y + 'v12a25 8 0 0 0 50 0V' + y} fill="#101114" />
              <ellipse cx="50" cy={y} rx="25" ry="8" fill="#35383e" stroke="#494c56" />
              <ellipse cx="50" cy={y} rx="15" ry="4.7" fill="#151619" stroke={finish} />
            </g>
          ))}
        </>
      )}
      {kind === 'workbench' && (
        <>
          {box(20, 20, 55, 17, finish)}
          {box(19, 37, 5, 25, finish)}
          {box(50, 37, 23, 25, finish)}
          {box(17, 35, 58, 4, '#b18558')}
          <path
            d="M54 43H70M54 49H70M54 55H70M27 21V29M32 21V27M37 21V31"
            stroke="#c7c7cb"
            strokeWidth="2"
          />
        </>
      )}
      {kind === 'cabinet' && (
        <>
          {box(28, 13, 35, 49, finish)}
          <path
            d="M45 13V62M30 19H43M30 23H43M48 19H61M48 23H61"
            stroke="#3d1a1a"
            strokeWidth="1.5"
          />
          <path d="M42 34V41M49 34V41" stroke="#ccc" strokeWidth="2" />
        </>
      )}
      {kind === 'lift' && (
        <>
          {box(18, 15, 6, 45, finish)}
          {box(67, 15, 6, 45, finish)}
          {box(18, 13, 55, 4, finish)}
          <path d="M22 55 43 62M69 55 52 62" stroke={finish} strokeWidth="4" />
          <path d="M21 20V51M70 20V51" stroke="#bbb" strokeWidth="2" />
        </>
      )}
      {kind === 'lamp' && (
        <>
          <ellipse cx="50" cy="59" rx="14" ry="4" fill="#0f1115" stroke="#555" />
          <path d="M50 54V11" stroke={finish} strokeWidth="16" opacity=".12" />
          <path d="M50 54V11" stroke={finish} strokeWidth="6" />
          <path d="M50 54V11" stroke="white" strokeWidth="2" />
        </>
      )}
      {kind === 'sign' && (
        <>
          {box(32, 59, 27, 3, '#888')}
          <path d="M50 57V20" stroke="#ccc" strokeWidth="4" />
          {box(27, 14, 38, 31, finish)}
          <text x="30" y="38" fontSize="24" fontWeight="900" fill="white">
            06
          </text>
        </>
      )}
    </svg>
  );
}

type Footprint = Spot & { w: number; d: number };
const footprint = (prop: RoomProp): Footprint => ({ ...objects[prop.kind], ...prop });
// Project both oriented footprints onto each of their axes. Touching edges
// are allowed. Warnings remain advisory for intentional setups under a lift.
function overlaps(a: Footprint, b: Footprint) {
  const radius = (p: Footprint, t: number) =>
    0.5 * (Math.abs(Math.cos(p.rotation - t)) * p.w + Math.abs(Math.sin(p.rotation - t)) * p.d);
  return [a.rotation, b.rotation].every((angle) =>
    [angle, angle + Math.PI / 2].every((t) => {
      const distance = Math.abs((a.x - b.x) * Math.cos(t) - (a.z - b.z) * Math.sin(t));
      return distance < radius(a, t) + radius(b, t);
    }),
  );
}
function placeFree(candidate: RoomProp, occupied: Footprint[], snap: boolean) {
  const units = snap ? 4 : 10;
  for (let radius = 0; radius < 10; radius += 0.5) {
    for (let i = 0; i < (radius === 0 ? 1 : 16); i++) {
      const turn = (i * Math.PI) / 8;
      const x = Math.round((candidate.x + Math.cos(turn) * radius) * units) / units;
      const z = Math.round((candidate.z + Math.sin(turn) * radius) * units) / units;
      if (Math.abs(x) > 8 || z < -7 || z > 8) continue;
      const test = { ...candidate, x, z };
      if (!occupied.some((o) => overlaps(footprint(test), o))) return test;
    }
  }
  return candidate;
}

function Placement({
  value,
  change,
  snap,
  setSnap,
  bounds,
}: {
  value: Spot;
  change: (p: Spot) => void;
  snap: boolean;
  setSnap: (v: boolean) => void;
  bounds: Footprint;
}) {
  const step = snap ? 0.25 : 0.05;
  const edge = (width: number, depth: number, rotation = value.rotation) => {
    const size = Math.abs(width * Math.cos(rotation)) + Math.abs(depth * Math.sin(rotation));
    return Math.ceil((size * 0.5 + 0.12) / step) * step;
  };
  const side = edge(bounds.w, bounds.d);
  const end = edge(bounds.d, bounds.w);
  return (
    <>
      <Range
        label="Across"
        value={value.x}
        min={-10 + side}
        max={10 - side}
        step={step}
        unit=" m"
        onChange={(x) => change({ ...value, x })}
      />
      <Range
        label="Depth"
        value={value.z}
        min={-9 + end}
        max={10 - end}
        step={step}
        unit=" m"
        onChange={(z) => change({ ...value, z })}
      />
      <Range
        label="Rotation"
        value={Math.round((value.rotation * 180) / Math.PI)}
        min={-180}
        max={180}
        step={snap ? 15 : 1}
        unit="°"
        onChange={(angle) => {
          const rotation = (angle * Math.PI) / 180;
          const across = edge(bounds.w, bounds.d, rotation);
          const deep = edge(bounds.d, bounds.w, rotation);
          change({
            ...value,
            rotation,
            x: Math.max(-10 + across, Math.min(10 - across, value.x)),
            z: Math.max(-9 + deep, Math.min(10 - deep, value.z)),
          });
        }}
      />
      <Switch label="Snap to grid" value={snap} onChange={setSnap} />
    </>
  );
}

export function RoomControls({
  tab,
  setTab,
  layout,
  change,
  designs,
  selected,
  setSelected,
  activeCarId,
  notify,
  snap: sharedSnap,
  setSnap: changeSnap,
}: Props) {
  const { room, carIds, display } = layout;
  const [slot, setSlot] = useState(0);
  const [localSnap, setLocalSnap] = useState(false);
  const snap = sharedSnap ?? localSnap;
  const setSnap = changeSnap ?? setLocalSnap;
  const head = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) setTab('Objects');
    if (selected) head.current?.scrollIntoView({ block: 'nearest' });
  }, [selected, setTab]);
  const update = (patch: Partial<RoomSpec>) => change({ room: { ...room, ...patch } });
  const object = room.props.find((p) => p.id === selected);
  const labels = room.props.map((p, i) => {
    const name = objects[p.kind].label;
    const count = room.props.slice(0, i).filter((o) => o.kind === p.kind).length;
    return count ? name + ' ' + (count + 1) : name;
  });
  const saved = designs.filter((d) => d.kind === 'car');
  const options = saved.map((d, i) => d.name + ' · ' + (i + 1));
  const vehicles = carIds.map((id, i) => {
    const design = saved.find((d) => d.id === (id || (i === 0 ? activeCarId : '')));
    const car = design ? readCar(design.body) : undefined;
    const vehicle = car ? carById(car.model) : undefined;
    return {
      ...display[i],
      w: vehicle?.length ?? 4.7,
      d: (vehicle?.width ?? 1.9) + (car?.doors ? 1.2 : 0),
    };
  });
  const occupied = vehicles.filter((_, i) => i === 0 || carIds[i]);
  const displayCar = slot === 0 || !!carIds[slot];
  const live = slot === 0 ? 'Current build' : 'Empty';
  const chosen = saved.findIndex((d) => d.id === carIds[slot]);
  const missing = !!carIds[slot] && chosen < 0;
  const edit = (patch: Partial<RoomProp>) =>
    update({ props: room.props.map((p) => (p.id === selected ? { ...p, ...patch } : p)) });
  const pick = (id: string) => {
    setSelected(id);
    head.current?.scrollIntoView({ block: 'nearest' });
  };
  function add(kind: PropKind, copy?: RoomProp) {
    if (room.props.length >= maxObjects) {
      notify('This room holds up to 40 objects.');
      return;
    }
    const item = placeFree(
      {
        x: kind === 'lift' ? 5 : 1.15,
        z: kind === 'lift' ? -4.25 : 2.15,
        rotation: -0.55,
        kind,
        color: objects[kind].color,
        ...copy,
        id: crypto.randomUUID(),
      },
      [...room.props.map(footprint), ...occupied],
      snap,
    );
    update({ props: [...room.props, item] });
    pick(item.id);
  }
  const changeSpot = (spot: Spot) =>
    change({ display: display.map((p, i) => (i === slot ? spot : p)) });
  function warning(target: Footprint, except?: number) {
    const other = vehicles.findIndex(
      (p, i) => i !== except && (i === 0 || carIds[i]) && overlaps(p, target),
    );
    if (other !== -1) return 'Overlaps the car on the ' + bays[other].toLowerCase() + '.';
    const index = room.props.findIndex(
      (p) => (except !== undefined || p.id !== selected) && overlaps(footprint(p), target),
    );
    if (index !== -1) return 'Overlaps ' + labels[index].toLowerCase() + '.';
    return '';
  }
  const hint =
    tab === 'Objects' && object
      ? warning(footprint(object))
      : tab === 'Cars' && displayCar
        ? warning(vehicles[slot], slot)
        : '';
  function choose(type: RoomPreset) {
    if (room.preset === type) return;
    const next = roomPreset(type);
    // Preserve an authored layout when changing the lighting or finishes.
    const defaults = roomPreset(room.preset).props;
    const untouched =
      defaults.length === room.props.length &&
      defaults.every((original, i) => {
        const candidate = room.props[i];
        return (
          candidate.id === original.id &&
          candidate.kind === original.kind &&
          candidate.x === original.x &&
          candidate.z === original.z &&
          candidate.color === original.color &&
          candidate.rotation === original.rotation
        );
      });
    if (!untouched) next.props = room.props;
    change({ room: next });
  }
  return (
    <div className="room-tools">
      <div className="tabs" ref={head}>
        {roomTabs.map((t) => {
          const Icon = icons[t];
          return (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                if (t !== 'Objects') setSelected('');
              }}
            >
              <Icon size={20} />
              {t}
            </button>
          );
        })}
      </div>
      {tab === 'Room' && (
        <div className="section">
          <h2>Environment</h2>
          <div className="room-cards">
            {presets.map((t) => (
              <button
                key={t}
                className={'room-card-' + t}
                aria-pressed={room.preset === t}
                onClick={() => choose(t)}
              >
                <RoomCard type={t} />
                <span>{rooms[t]}</span>
              </button>
            ))}
          </div>
          <Swatch label="Walls" value={room.wall} onChange={(wall) => update({ wall })} />
          <Swatch label="Floor" value={room.floor} onChange={(floor) => update({ floor })} />
          <Range
            label="Floor reflection"
            value={room.reflection}
            min={0}
            max={100}
            unit="%"
            onChange={(reflection) => update({ reflection })}
          />
          {room.reflection > 0 && (
            <Range
              label="Reflection blur"
              value={room.reflectionBlur}
              min={0}
              max={100}
              unit="%"
              onChange={(reflectionBlur) => update({ reflectionBlur })}
            />
          )}
          <button
            className="secondary"
            onClick={() => {
              const { wall, floor, reflection, reflectionBlur } = roomPreset(room.preset);
              update({ wall, floor, reflection, reflectionBlur });
            }}
          >
            <RotateCcw size={15} />
            Reset finishes
          </button>
        </div>
      )}
      {tab === 'Lights' && (
        <div className="section">
          <h2>Lighting</h2>
          <Select
            label="Light rig"
            options={lightRigs}
            value={room.lightRig}
            onChange={(lightRig) => update({ lightRig })}
          />
          <Range
            label="Reflection angle"
            value={room.lightAngle}
            min={-180}
            max={180}
            unit="°"
            onChange={(lightAngle) => update({ lightAngle })}
          />
          <Range
            label="Brightness"
            value={Math.round(room.intensity * 100)}
            min={20}
            max={200}
            unit="%"
            onChange={(level) => update({ intensity: level / 100 })}
          />
          <div className="room-temperature">
            {[
              ['Warm', '#ffca91'],
              ['Neutral', '#fffaf0'],
              ['Cool', '#a9d7ff'],
            ].map(([name, light]) => (
              <button
                key={name}
                aria-pressed={room.light === light}
                onClick={() => update({ light })}
              >
                <i style={{ background: light }} />
                {name}
              </button>
            ))}
          </div>
          <Swatch label="Light colour" value={room.light} onChange={(light) => update({ light })} />
          <button
            className="secondary"
            onClick={() => {
              const { light, lightRig, lightAngle, intensity } = roomPreset(room.preset);
              update({ light, lightRig, lightAngle, intensity });
            }}
          >
            <RotateCcw size={15} />
            Reset lights
          </button>
        </div>
      )}
      {tab === 'Objects' && (
        <>
          <div className="section">
            <div className="split">
              <h2>{object ? objects[object.kind].label : 'Objects'}</h2>
              {object && (
                <button className="room-add" onClick={() => pick('')}>
                  <Plus size={16} />
                  Add object
                </button>
              )}
            </div>
            {room.props.length > 0 && (
              <Select
                label="In room"
                value={object ? labels[room.props.indexOf(object)] : 'Select object'}
                options={['Select object', ...labels]}
                onChange={(label) => pick(room.props[labels.indexOf(label)]?.id ?? '')}
              />
            )}
            {object ? (
              <>
                <Swatch
                  label={object.kind === 'lamp' ? 'Glow' : 'Finish'}
                  value={object.color}
                  onChange={(color) => edit({ color })}
                />
                <Placement
                  value={object}
                  change={edit}
                  snap={snap}
                  setSnap={setSnap}
                  bounds={footprint(object)}
                />
                {hint && (
                  <div role="status" className="room-warning">
                    <TriangleAlert size={16} />
                    {hint}
                  </div>
                )}
                <div className="room-actions">
                  <button className="secondary" onClick={() => add(object.kind, object)}>
                    <Copy size={15} />
                    Duplicate
                  </button>
                  <button
                    className="secondary"
                    onClick={() => {
                      update({ props: room.props.filter((p) => p.id !== object.id) });
                      pick('');
                    }}
                  >
                    <Trash2 size={15} />
                    Remove
                  </button>
                </div>
              </>
            ) : (
              <div className="room-cards">
                {kinds.map((kind) => (
                  <button
                    key={kind}
                    aria-label={'Add ' + objects[kind].label}
                    onClick={() => add(kind)}
                  >
                    <PropCard kind={kind} />
                    <span>{objects[kind].label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
      {tab === 'Cars' && (
        <div className="section">
          <h2>Car display</h2>
          <Select
            label="Position"
            value={bays[slot]}
            options={bays}
            onChange={(name) => setSlot(bays.indexOf(name))}
          />
          <Select
            label="Build"
            value={missing ? 'Unavailable' : (options[chosen] ?? live)}
            options={[live, ...(missing ? ['Unavailable'] : []), ...options]}
            onChange={(label) =>
              change({
                carIds: carIds.map((id, i) =>
                  i === slot ? (saved[options.indexOf(label)]?.id ?? '') : id,
                ),
              })
            }
          />
          {!saved.length && (
            <p className="room-note">Save a car in My builds to display it here.</p>
          )}
          {displayCar && (
            <>
              <Placement
                value={display[slot]}
                change={changeSpot}
                bounds={vehicles[slot]}
                snap={snap}
                setSnap={setSnap}
              />
              {hint && (
                <div role="status" className="room-warning">
                  <TriangleAlert size={16} />
                  {hint}
                </div>
              )}
              <button className="secondary" onClick={() => changeSpot(blankSpots()[slot])}>
                <RotateCcw size={15} />
                Reset placement
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
