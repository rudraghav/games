import { useEffect, useState } from 'react';
import { Button, ChoiceGroup } from '@games/ui';
import { ChevronLeft, Copy, History, Search } from 'lucide-react';
import type { Design } from './api';
import type { DeviceLibrary } from './device';
import { specOf } from './specs';
import { carById, readRoom } from './model';
import './collection.css';

type Props = {
  designs: Design[];
  onOpen: (design: Design, asCopy?: boolean) => void;
  library: DeviceLibrary;
  notify: (message: string) => void;
};
const groups = [
  { value: 'all', label: 'All' },
  { value: 'car', label: 'Cars' },
  { value: 'room', label: 'Garages' },
] as const;
const date = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function Thumbnail({ item, designs }: { item: Design; designs: Design[] }) {
  if (item.kind === 'car') {
    const car = carById(String(item.body.model));
    const paint = String(item.body.paint);
    return (
      <div className="cl-art">
        <img src={'./cars/' + car.id + '.png'} alt={car.name} loading="lazy" />
        {/^#[a-f0-9]{6}$/i.test(paint) && (
          <span
            className="cl-swatch"
            style={{ backgroundColor: paint }}
            aria-label={'Saved paint ' + paint}
            title={'Saved paint ' + paint}
          />
        )}
      </div>
    );
  }
  const { room, carIds } = readRoom(item.body);
  return (
    <div
      className="cl-art cl-garage"
      style={{ background: `linear-gradient(180deg,${room.wall} 55%, ${room.floor} 55%)` }}
    >
      <span
        className="cl-fixture"
        style={{ backgroundColor: room.light, boxShadow: '0 0 20px ' + room.light }}
      />
      {carIds.map((id, i) => {
        const car = designs.find((d) => d.id === id && d.kind === 'car');
        const vehicle = car ? carById(String(car.body.model)) : null;
        return vehicle ? (
          <img key={i} src={'./cars/' + vehicle.id + '.png'} loading="lazy" alt={vehicle.name} />
        ) : null;
      })}
    </div>
  );
}

export function Collection({ designs, onOpen, library, notify }: Props) {
  const [group, setGroup] = useState<(typeof groups)[number]['value']>('all');
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<Design | null>(null);
  const [versions, setVersions] = useState<Design[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!history) return;
    let active = true;
    setVersions([]);
    setLoading(true);
    setError('');
    library
      .versions(history.id)
      .then((rows) => {
        if (active) setVersions(rows);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load versions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [history, library]);
  const rows = history
    ? versions
    : designs.filter((d) => {
        const car = d.kind === 'car' ? carById(String(d.body.model)) : null;
        return (
          (group === 'all' || d.kind === group) &&
          [d.name, car?.make, car?.name, specOf(d.body)?.engine, d.credit]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        );
      });
  return (
    <div className="cl-root">
      <p>Saved on this device</p>
      {history ? (
        <div className="cl-bar">
          <button onClick={() => setHistory(null)}>
            <ChevronLeft size={17} />
            Collection
          </button>
          <strong>{history.name} · History</strong>
        </div>
      ) : (
        <div className="cl-bar">
          <ChoiceGroup label="Your collection" value={group} options={groups} onChange={setGroup} />
          <label>
            <Search size={16} />
            <input
              type="search"
              placeholder="Search saved designs"
              aria-label="Search saved designs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
      )}
      {history && loading ? (
        <p role="status">Loading versions…</p>
      ) : history && error ? (
        <p role="alert">{error}</p>
      ) : !rows.length ? (
        <p>{designs.length ? 'No matching designs.' : 'Save a car or garage to keep it here.'}</p>
      ) : (
        <div className="cl-grid">
          {rows.map((item, index) => {
            const old = Boolean(history && index !== 0);
            const car = item.kind === 'car' ? carById(String(item.body.model)) : null;
            return (
              <article key={item.id + '-' + item.revision}>
                <Thumbnail item={item} designs={designs} />
                <div className="cl-label">
                  <strong>
                    {history ? 'Version ' + item.revision + (old ? '' : ' · Current') : item.name}
                  </strong>
                  <small>
                    {car
                      ? [car.make, car.name, specOf(item.body)?.engine].filter(Boolean).join(' ')
                      : 'Garage'}{' '}
                    · {date.format(new Date(item.updated))}
                  </small>
                  {item.credit && <small>From {item.credit}</small>}
                </div>
                <div className="cl-tools">
                  {!old && (
                    <Button className="primary" onClick={() => onOpen(item)}>
                      Open
                    </Button>
                  )}
                  <button
                    title="Open copy"
                    aria-label={'Open copy of ' + item.name}
                    onClick={() => {
                      onOpen(item, true);
                      notify('Opened a copy. Save to keep it.');
                    }}
                  >
                    <Copy size={16} />
                    {old && 'Open copy'}
                  </button>
                  {!history && (
                    <button
                      title="Version history"
                      aria-label={'Version history for ' + item.name}
                      onClick={() => setHistory(item)}
                    >
                      <History size={16} />v{item.revision}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
