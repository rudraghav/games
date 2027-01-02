import { useId } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { colors } from './model';

type Field<T> = { label: string; value: T; onChange: (value: T) => void };
export function Range({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = '',
}: Field<number> & { min: number; max: number; step?: number; unit?: string }) {
  const id = useId();
  return (
    <div className="field">
      <div className="split">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>
          {Number(value.toFixed(2))}
          {unit}
        </output>
      </div>
      <input
        type="range"
        id={id}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ backgroundSize: ((value - min) * 100) / (max - min) + '% 4px' }}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </div>
  );
}
export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
  cycle,
}: Field<T> & { options: readonly T[]; cycle?: string }) {
  const id = useId();
  const step = (n: number) =>
    onChange(options[(options.indexOf(value) + n + options.length) % options.length]);
  const select = (
    <span className="select-input">
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={16} />
    </span>
  );
  if (cycle)
    return (
      <div className="split cycle-field">
        <label htmlFor={id}>{label}</label>
        <div className="cycle-input">
          <button type="button" aria-label={'Previous ' + cycle} onClick={() => step(-1)}>
            <ChevronLeft />
          </button>
          {select}
          <button type="button" aria-label={'Next ' + cycle} onClick={() => step(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
    );
  return (
    <label className="split select-field">
      {label}
      {select}
    </label>
  );
}
export function Swatch({
  label,
  value,
  onChange,
  large = false,
}: Field<string> & { large?: boolean }) {
  return (
    <div className={'swatch-field' + (large ? ' palette' : '')}>
      <label className="split">
        {label}
        <span className="picker">
          <i style={{ background: value }} />
          {value.toUpperCase()}
          <input
            type="color"
            value={value}
            aria-label={label}
            onChange={(e) => onChange(e.target.value)}
          />
        </span>
      </label>
      <div className="paints">
        {(large ? colors : colors.filter((_, i) => [0, 1, 3, 4, 6, 9, 13, 16].includes(i))).map(
          (c) => (
            <button
              key={c}
              aria-label={label + ' ' + c}
              title={c}
              style={{ backgroundColor: c }}
              aria-pressed={c === value}
              onClick={() => onChange(c)}
            />
          ),
        )}
      </div>
    </div>
  );
}
export function Switch({ label, value, onChange }: Field<boolean>) {
  return (
    <button
      className="split toggle"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
    >
      {label}
      <i />
    </button>
  );
}
