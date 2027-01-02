'use client';
import { Button, DecisionDock } from '@games/ui';
import { playerName, type TableProps } from '../types';
import { repeatsNotice, turnState } from './turn-state';

/** Choices that back out of a turn never take the filled button. */
const QUIET = ['fold', 'end_turn', 'decline'];

/** One button per legal move. A move that needs cards or an amount belongs in the table's own dock. */
export function ActionPanel({
  match,
  room,
  selfId,
  onAction,
  pending,
  instruction,
  dockSize = 'standard',
}: TableProps & {
  instruction?: string;
  dockSize?: 'compact' | 'standard' | 'extended' | 'fit';
}) {
  const choices = match.actions;
  if (match.phase === 'finished' && !choices.length) return null;
  const turn = turnState(match, room, selfId);
  const line = pending
    ? 'Saving your move…'
    : room.paused
      ? 'Waiting for players to reconnect.'
      : instruction || turn.message;
  // The first choice that commits to something is the filled one; the rest stay quiet.
  const lead = choices.find((option) => !QUIET.includes(option.value.type)) ?? choices[0];
  return (
    <DecisionDock className="action-panel" label="Your actions" size={dockSize} pending={pending}>
      {/* The notice above the table names the turn: the dock adds one line at most. */}
      <div className="action-context">
        {line && !(choices.length && repeatsNotice(line, turn.message)) ? (
          <span className="small muted">{line}</span>
        ) : null}
      </div>
      {/* Commit buttons stay in view when a long instruction scrolls the dock. */}
      <div className="action-choices" data-decision-actions={choices.length ? '' : undefined}>
        {choices.map((option, i) => (
          <div className="decision-control" key={JSON.stringify(option.value) + i}>
            <Button
              variant={option === lead ? 'primary' : 'secondary'}
              disabled={pending || room.paused}
              onClick={() => onAction(option.value)}
            >
              {option.label +
                (option.value.target ? ` · ${playerName(room, option.value.target)}` : '')}
            </Button>
          </div>
        ))}
      </div>
    </DecisionDock>
  );
}
