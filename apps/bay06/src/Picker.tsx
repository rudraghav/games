import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { availableTab, cars, carById, doorLabel, type Vehicle } from './model';
import { variants, type Spec } from './specs';
import { formulaSeats } from './FormulaSeats';
import { hasWheelDetail } from './FactoryWheel';
import { canDeleteWing } from './FactorySpoiler';
import { truckBed } from './TruckSpecs';
import './picker.css';

import families from './bodyFamilies.json';
import { faces } from './BodyCounts';
const dense = '50k+ body faces';
// A reviewed shape family can cross brands. Resolve it after filtering so
// typing 'Alto' never loses a result to its Mazda sibling.
const family = new Map(families.flatMap((group) => group.map((id) => [id, group[0]] as const)));
const grouped = 'One per body';
const normal = (term: string) =>
  term
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const setOf = (items: string[]) =>
  Array.from(new Set(items.filter(Boolean))).sort((a, b) => a.localeCompare(b));
const decade = (year: number) => (year ? Math.floor(year / 10) * 10 + 's' : '');
const options = {
  make: ['All makes', ...setOf(cars.map((c) => c.make))],
  type: ['All classes', ...setOf(cars.map((c) => c.type))],
  era: ['All eras', ...setOf(cars.map((c) => decade(c.year))).reverse()],
  detail: [
    'Cars & trims',
    'Direct models',
    grouped,
    'Derived trims',
    dense,
    'Opening panels',
    'Editable cabins',
    'Pickup beds',
    'Formula wings',
    'Removable wings',
    'Refined factory tyres',
    'Exterior only',
  ],
  order: ['Featured', 'Recently added', 'Make A–Z', 'Newest', 'Oldest'],
};
const keys = Object.keys(options) as Array<keyof typeof options>;
const labels = {
  make: 'Make',
  type: 'Class',
  era: 'Decade',
  detail: 'Model detail',
  order: 'Sort cars',
};
const empty = { q: '', make: '', type: '', era: '', detail: '', order: '' };
function row(c: Vehicle, spec?: Spec) {
  return {
    c,
    spec,
    id: spec?.id ?? c.id,
    year: spec?.year ?? c.year,
    modelName: normal(c.name),
    fullName: normal(c.make + c.name),
    terms: normal(
      [
        c.make,
        c.name,
        c.edition,
        spec?.year || c.year || '',
        c.type,
        c.country,
        spec?.model,
        spec?.generation,
        spec?.engine,
        spec?.fuel,
        spec?.drive,
      ].join(' '),
    ),
  };
}
// Surface a variety of bodies before showing the next spec of a repeated car.
const rank = new Map<string, number>();
const derived = variants
  .map((s) => {
    const order = rank.get(s.base) ?? 0;
    rank.set(s.base, order + 1);
    return { order, ...row(carById(s.base), s) };
  })
  .sort((a, b) => a.order - b.order);
const indexed = [...cars.map((c) => row(c)), ...derived];
// Fleet admissions append new bodies. Trims are a separate catalogue
// and do not have an admission order relative to the direct models.
const recentlyAdded = [...indexed.slice(0, cars.length).reverse(), ...derived];
function matchesDetail(detail: string, c: Vehicle, spec?: Spec) {
  if (!detail) return true;
  if (detail === 'Derived trims') return !!spec;
  if (spec) return false;
  switch (detail) {
    case grouped:
      return true;
    case dense:
      return faces[c.id] >= 50000;
    case 'Opening panels':
      return !!doorLabel(c);
    case 'Pickup beds':
      return !!truckBed(c.id);
    case 'Refined factory tyres':
      return hasWheelDetail(c.id);
    case 'Removable wings':
      return canDeleteWing(c.id);
    case 'Formula wings':
      return !!formulaSeats[c.id];
    case 'Editable cabins':
      return availableTab(c, 'Cabin');
    case 'Exterior only':
      return !availableTab(c, 'Cabin');
    default:
      return detail === 'Direct models';
  }
}
const pageSize = 12;
export function findCars(filters: Partial<typeof empty>) {
  const f = { ...empty, ...filters };
  const words = f.q.split(/\s+/).map(normal);
  const source = f.order === 'Recently added' ? recentlyAdded : indexed;
  const results = source.filter(
    ({ c, terms, spec, year }) =>
      (!f.make || c.make === f.make) &&
      (!f.type || c.type === f.type) &&
      (!f.era || decade(year) === f.era) &&
      matchesDetail(f.detail, c, spec) &&
      words.every((w) => terms.includes(w)),
  );
  if (f.order === 'Make A–Z')
    results.sort((a, b) => (a.c.make + a.c.name).localeCompare(b.c.make + b.c.name));
  if (f.order === 'Newest') results.sort((a, b) => b.year - a.year);
  if (f.order === 'Oldest') results.sort((a, b) => (a.year || 9999) - (b.year || 9999));
  // Keep explicit chronological and alphabetical orders intact. Exact
  // model names outrank partial matches such as F-150 and Formula editions.
  const query = normal(f.q);
  if (query && !f.order) {
    const priority = ({ c, modelName, fullName }: (typeof results)[number]) => {
      if (c.name.toLowerCase() === f.q.trim().toLowerCase()) return 2;
      return Number(modelName === query || fullName === query);
    };
    results.sort((a, b) => priority(b) - priority(a));
  }
  if (f.detail === grouped) {
    const seen = new Set<string>();
    return results.filter(({ id }) => {
      const key = family.get(id) ?? id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  return results;
}
export function Picker({ current, choose }: { current: string; choose: (id: string) => void }) {
  const [f, filters] = useState(empty),
    [page, jump] = useState(0);
  const results = findCars(f);
  const start = page * pageSize,
    count = results.length;
  function update(data: Partial<typeof f>) {
    filters({ ...f, ...data });
    jump(0);
  }
  return (
    <>
      <div className="picker-filters">
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="Search cars"
            placeholder="Search model, year or engine"
            value={f.q}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        {keys.map((k) => (
          <select
            key={k}
            aria-label={labels[k]}
            value={f[k]}
            onChange={(e) => update({ [k]: e.target.value })}
          >
            {options[k].map((option, i) => (
              <option key={option} value={i ? option : ''}>
                {option}
              </option>
            ))}
          </select>
        ))}
      </div>
      <div className="browse-row">
        <span aria-live="polite" data-count={count}>
          {count ? start + 1 + '–' + Math.min(count, start + pageSize) + ' of ' : ''}
          {count}{' '}
          {f.detail || f.q || f.type || f.make || f.era
            ? count === 1
              ? 'result'
              : 'results'
            : ' · ' + cars.length + ' models + ' + variants.length + ' derived trims'}
        </span>
        {Object.values(f).some(Boolean) && (
          <button className="action" onClick={() => update(empty)}>
            Clear filters
          </button>
        )}
        <div>
          <button aria-label="Previous cars" disabled={!page} onClick={() => jump(page - 1)}>
            <ChevronLeft size={17} />
          </button>
          <button
            aria-label="Next cars"
            disabled={start + pageSize >= count}
            onClick={() => jump(page + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="car-grid">
        {results.slice(start, start + pageSize).map(({ c, id, spec, year }) => (
          <button
            key={id}
            data-model={id}
            title={
              spec
                ? [
                    spec.generation,
                    spec.engine,
                    spec.drive,
                    spec.fuel,
                    'Based on ' + c.make + ' ' + c.name + ' ' + c.edition,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : undefined
            }
            aria-pressed={id === current}
            onClick={() => choose(id)}
          >
            <small>
              {year ? year + ' · ' : ''}
              {f.detail === dense
                ? faces[c.id].toLocaleString('en-US') + ' body faces'
                : spec
                  ? ['Derived trim', spec.drive].filter(Boolean).join(' · ')
                  : c.type}
            </small>
            {id === current && <Check size={17} />}
            <img src={'./cars/' + c.id + '.png'} alt="" />
            <strong>
              {c.make} {spec?.model ?? c.name}
            </strong>
            <span>
              {spec?.engine ??
                (['Standard', 'Classic'].includes(c.edition) ? c.country : c.edition)}
              {c.id === 'mach1' ? ' · Opening right door' : c.open ? ' · Opening panels' : ''}
            </span>
          </button>
        ))}
      </div>
      {!count && <p>No cars match these filters.</p>}
    </>
  );
}
