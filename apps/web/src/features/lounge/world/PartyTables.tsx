'use client';
import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, Footprints, Plus } from 'lucide-react';
import { Button, Modal } from '@games/ui';
import type { PartyTable } from '@games/api-client';
import { gameById } from '@games/api-client/catalog';
import {
  chooseTable,
  defaultGame,
  seatOptions,
  selectionChanged,
  slots,
  tableDecision,
  tableGames,
  tableSummary,
  titleFor,
  type Selection,
  type TableActions,
} from './model/party-tables';
import './party-tables.css';

interface Props {
  tables: readonly PartyTable[];
  initial: Selection | null;
  reserveMain?: boolean;
  partyLimit?: number;
  actions: TableActions;
  live: boolean;
  walk: (slot: number) => void;
  dismiss: () => void;
}

// Seat dots mirror the count only. No player names, hands or turn history.
function Ring({ table, slot }: { table?: PartyTable; slot: number }) {
  return (
    <svg className="party-ring" width="56" height="56" viewBox="-32 -32 64 64" aria-hidden>
      <circle
        r={19}
        fill={table ? 'var(--color-pine)' : 'var(--color-surface)'}
        stroke={table ? 'var(--color-pine)' : 'var(--color-border)'}
        strokeWidth="1.5"
        strokeDasharray={table ? undefined : '3 3'}
      />
      <text
        y="5"
        textAnchor="middle"
        fill={table ? 'var(--color-surface)' : 'var(--color-ink-muted)'}
      >
        {slot + 1}
      </text>
      {table &&
        Array.from({ length: table.capacity }, (_, i) => {
          const angle = (2 * Math.PI * i) / table.capacity;
          return (
            <circle
              key={i}
              r={table.capacity > 14 ? 2.35 : 3.4}
              cx={26 * Math.sin(angle)}
              cy={-26 * Math.cos(angle)}
              stroke="var(--color-sage)"
              strokeWidth="1.4"
              fill={i < table.seated ? 'var(--color-sage)' : 'var(--color-surface)'}
            />
          );
        })}
    </svg>
  );
}

export default function PartyTables({
  tables,
  initial,
  reserveMain,
  partyLimit = 30,
  actions,
  live,
  walk,
  dismiss,
}: Props) {
  const [selection, select] = useState(initial);
  const [game, setGame] = useState(() => defaultGame(tables));
  const [capacity, setCapacity] = useState(
    Math.max(game.minPlayers, Math.min(game.maxPlayers, partyLimit)),
  );
  const [confirm, setConfirm] = useState<'close' | 'leave' | null>(null);
  const leaving = confirm === 'leave';
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const current = tables.find((t) => t.joined);
  const table = tables.find((t) => t.slot === selection?.slot);
  const changed = selection && selectionChanged(selection, tables);
  const reserved = reserveMain && selection?.slot === 0 && !table;
  const decision = tableDecision(current, table);
  const seats = seatOptions(game);
  const tooLarge = game.minPlayers > partyLimit;
  const choosing = selection && !table && !changed;
  const gameInfo = table ? gameById(table.gameId) : game;
  const title = selection ? titleFor(selection.slot) : 'Game tables';

  function focusStep() {
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  function show(next: Selection | null) {
    setConfirm(null);
    select(next);
    setError('');
    focusStep();
  }
  async function submit() {
    if (pending || !selection || changed || reserved || !live) return;
    if (!confirm && table?.joined) {
      actions.visit(table);
      dismiss();
      return;
    }
    if (!confirm && decision.blocked) return;
    setPending(true);
    setError('');
    try {
      if (leaving && table?.joined && table.slot > 0 && actions.leave)
        await actions.leave(table.id);
      else if (confirm === 'close' && table?.canClose) await actions.close(table.id);
      else if (confirm) throw new Error('This table can no longer be closed.');
      else if (table) await actions.join(table.id);
      else await actions.open(selection.slot, game.id, capacity);
      dismiss();
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'ApiError'
          ? e.message
          : 'The table changed or couldn’t be reached. Check the floor and try again.',
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <Modal
      open
      title={title}
      onOpenChange={(open) => {
        if (!open && !pending) dismiss();
      }}
    >
      <div className="party-tables">
        <h3 className="sr-only" ref={heading} tabIndex={-1}>
          {title}
          {confirm ? ' · Confirm choice' : ''}
        </h3>
        {!selection ? (
          <>
            <p className="muted">
              Walk over for a chat or pick a game. You can hold one seat at a time.
            </p>
            <ul>
              {slots.map((slot) => {
                const row = tables.find((t) => t.slot === slot);
                const name = row
                  ? gameById(row.gameId).name
                  : slot === 0 && reserveMain
                    ? 'Reserved for the host'
                    : 'Open a game';
                return (
                  <li key={slot}>
                    <button
                      type="button"
                      className="party-tables-row"
                      onClick={() => show(chooseTable(tables, slot))}
                      aria-label={
                        titleFor(slot) +
                        ', ' +
                        name +
                        (row
                          ? ', ' + tableSummary(row) + (row.joined ? ', current table' : '')
                          : '')
                      }
                    >
                      <Ring table={row} slot={slot} />
                      <span>
                        <strong>{name}</strong>
                        <small>
                          {row ? tableSummary(row) : 'Table ' + (slot + 1) + ' · Empty'}
                        </small>
                        {row?.joined ? (
                          <small className="party-tables-current">
                            {row.mySeat ? 'Your seat' : 'Your table'}
                          </small>
                        ) : null}
                      </span>
                      {row ? <ChevronRight size={18} /> : <Plus size={18} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            <Button
              size="sm"
              variant="ghost"
              className="party-tables-back"
              disabled={pending}
              onClick={() => show(null)}
            >
              <ArrowLeft size={16} />
              All tables
            </Button>
            {reserved ? (
              <p role="status">
                The host can open Table 1. Choose one of the other three tables to start a game.
              </p>
            ) : changed ? (
              <p role="status">This spot has changed. Choose again from all tables.</p>
            ) : (
              <>
                <div className="party-table-heading">
                  <Ring slot={selection.slot} table={table} />
                  <div>
                    <strong>{table ? gameInfo.name : 'Set out a game'}</strong>
                    <p className="muted">
                      {table ? tableSummary(table) : 'You’ll be the table host.'}
                    </p>
                  </div>
                </div>
                {confirm ? (
                  <>
                    <p>
                      {leaving
                        ? table?.mySeat && table.status === 'playing'
                          ? 'Leave this game? A bot may take your seat or the round may end. You’ll stay in the party.'
                          : 'Leave this table and stay in the party? If you’re the last person here, this table will close.'
                        : 'Close ' +
                          gameInfo.name +
                          ' for everyone at this table? They’ll stay in the party.'}
                    </p>
                    <Button
                      variant="danger"
                      pending={pending}
                      disabled={!live || (leaving ? !table?.joined : !table?.canClose)}
                      onClick={() => void submit()}
                    >
                      {leaving
                        ? pending
                          ? 'Leaving…'
                          : 'Confirm leave'
                        : pending
                          ? 'Closing…'
                          : 'Confirm close'}
                    </Button>
                    <Button variant="secondary" disabled={pending} onClick={() => setConfirm(null)}>
                      {leaving ? 'Stay at table' : 'Keep table'}
                    </Button>
                  </>
                ) : (
                  <>
                    {choosing && !decision.blocked ? (
                      <div className="party-table-fields">
                        <label>
                          Game
                          <select
                            className="input"
                            value={game.id}
                            disabled={pending}
                            onChange={(e) => {
                              const next = gameById(e.target.value);
                              setGame(next);
                              setCapacity(
                                Math.max(next.minPlayers, Math.min(partyLimit, next.maxPlayers)),
                              );
                            }}
                          >
                            {tableGames.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Seats
                          <select
                            className="input"
                            value={capacity}
                            disabled={pending || seats.length === 1}
                            onChange={(e) => setCapacity(Number(e.target.value))}
                          >
                            {seats.map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    ) : null}
                    {table || !decision.blocked ? (
                      <p className="party-game-note">
                        {gameInfo.subtitle} · {gameInfo.minutes} min
                      </p>
                    ) : null}
                    {choosing && capacity > partyLimit && (
                      <p className="small muted" role="status">
                        {tooLarge
                          ? 'This game needs more players than the party allows. Add bots if available or raise the people limit.'
                          : 'Only ' +
                            partyLimit +
                            ' people can join this party, including spectators.'}
                      </p>
                    )}
                    <p className="muted">{decision.note}</p>
                    {decision.blocked && current ? (
                      <Button
                        onClick={() => {
                          actions.visit(current);
                          dismiss();
                        }}
                      >
                        Return to {titleFor(current.slot)}
                      </Button>
                    ) : (
                      <Button pending={pending} disabled={!live} onClick={() => void submit()}>
                        {pending ? (choosing ? 'Opening…' : 'Joining…') : decision.label}
                        {!pending && <ArrowRight size={16} />}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      disabled={pending || !live}
                      onClick={() => {
                        walk(selection.slot);
                        dismiss();
                      }}
                    >
                      <Footprints size={16} />
                      Walk over
                    </Button>
                    {table?.joined && table.slot > 0 && actions.leave ? (
                      <Button
                        variant="ghost"
                        disabled={pending || !live}
                        onClick={() => {
                          setConfirm('leave');
                          setError('');
                          focusStep();
                        }}
                      >
                        Leave this table
                      </Button>
                    ) : null}
                    {table?.canClose ? (
                      <Button
                        variant="ghost"
                        disabled={pending || !live}
                        onClick={() => {
                          setConfirm('close');
                          setError('');
                          focusStep();
                        }}
                      >
                        Close table
                      </Button>
                    ) : null}
                  </>
                )}
              </>
            )}
          </>
        )}
        {!live ? (
          <p role="status">Reconnecting to the party…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : null}
      </div>
    </Modal>
  );
}
