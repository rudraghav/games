import type { CSSProperties } from 'react';
import type { PartyRecord } from '@games/api-client';
import { crate, records } from './model/party-music';
import './party-music.css';

export function Disc({ record, turning }: { record: PartyRecord | null; turning: boolean }) {
  return (
    <span
      className="party-disc"
      data-turning={turning || undefined}
      style={record ? ({ '--label': records[record].label } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  );
}

/** Pick a record for the whole party. The one that is on says so. */
export function RecordCrate({
  current,
  turning,
  pending,
  choose,
}: {
  current: PartyRecord | null;
  turning: boolean;
  pending: PartyRecord | null | undefined;
  choose: (record: PartyRecord) => void;
}) {
  return (
    <ul className="party-crate">
      {crate.map((id) => {
        const { name, mood } = records[id];
        const on = current === id;
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={on}
              disabled={pending !== undefined}
              onClick={() => choose(id)}
            >
              <Disc record={id} turning={on && turning} />
              <span>
                <strong>{name}</strong>
                <small>{mood}</small>
              </span>
              <em>{pending === id ? 'Putting on…' : on ? 'Playing' : 'Play'}</em>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
