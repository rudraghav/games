import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DecisionDock } from '@games/ui';
import { RoomTools, type RoomTool } from '@/features/room/RoomTools';
import {
  closedTools,
  isShowing,
  parseTools,
  pressTool,
  type RoomToolsState,
} from '@/features/room/room-tools-state';
import { choosePins, stackOffsets } from '@/features/room/pinned-dock';

const all = ['rules', 'chat', 'activity', 'invite', 'options'] as const;

describe('room tools state', () => {
  it('opens a tool, folds it on a second press and reopens the same one', () => {
    const open = pressTool(closedTools, 'chat');
    expect(open).toEqual({ panel: 'chat', minimised: false, maximised: false });
    expect(isShowing(open, 'chat')).toBe(true);
    const folded = pressTool(open, 'chat');
    expect(folded).toEqual({ panel: 'chat', minimised: true, maximised: false });
    expect(isShowing(folded)).toBe(false);
    expect(pressTool(folded, 'rules')).toEqual({
      panel: 'rules',
      minimised: false,
      maximised: false,
    });
  });

  it('keeps the maximised choice when switching tools', () => {
    const wide: RoomToolsState = { panel: 'rules', minimised: false, maximised: true };
    expect(pressTool(wide, 'chat').maximised).toBe(true);
  });

  it('reads saved state defensively and drops tools this table does not offer', () => {
    expect(parseTools(null, all)).toEqual(closedTools);
    expect(parseTools('not json', all)).toEqual(closedTools);
    expect(parseTools('"chat"', all)).toEqual(closedTools);
    expect(parseTools('{"panel":"chat","minimised":true,"maximised":true}', all)).toEqual({
      panel: 'chat',
      minimised: true,
      maximised: true,
    });
    // A solo table has no chat: a state saved elsewhere opens nothing.
    expect(parseTools('{"panel":"chat"}', ['rules', 'options'])).toEqual(closedTools);
    expect(parseTools('{"panel":"secrets","minimised":true}', all)).toEqual(closedTools);
  });
});

describe('pinned dock', () => {
  it('always keeps the moves and adds hands while the stack fits', () => {
    const parts = [
      { kind: 'hand' as const, height: 180 },
      { kind: 'actions' as const, height: 100 },
    ];
    expect(choosePins(parts, 400)).toEqual([true, true]);
    expect(choosePins(parts, 250)).toEqual([false, true]);
    // Moves stay even when they alone exceed the share.
    expect(choosePins([{ kind: 'actions', height: 300 }], 200)).toEqual([true]);
  });

  it('prefers the hand nearest the moves when only one fits', () => {
    const parts = [
      { kind: 'hand' as const, height: 120 },
      { kind: 'hand' as const, height: 120 },
      { kind: 'actions' as const, height: 100 },
    ];
    expect(choosePins(parts, 230)).toEqual([false, true, true]);
  });

  it('stacks pinned parts in page order above the reserved strip, per column', () => {
    const column = (height: number) => ({ height, left: 0, right: 400 });
    expect(stackOffsets([column(180), column(100)], 0)).toEqual([100, 0]);
    expect(stackOffsets([column(180), column(100)], 52)).toEqual([152, 52]);
    expect(stackOffsets([], 52)).toEqual([]);
    // A dock beside the hand keeps its own place on the bottom edge.
    expect(
      stackOffsets(
        [
          { height: 130, left: 0, right: 500 },
          { height: 250, left: 520, right: 900 },
        ],
        0,
      ),
    ).toEqual([0, 0]);
  });

  it('marks every decision dock for the room to pin', () => {
    expect(renderToStaticMarkup(<DecisionDock>Move</DecisionDock>)).toContain(
      'data-viewer-pin="actions"',
    );
  });
});

describe('room toolbar markup', () => {
  const tools: RoomTool[] = [
    {
      id: 'rules',
      label: 'Rules & tutorial',
      short: 'Rules',
      title: 'How to play Uno',
      content: <p>Rules</p>,
    },
    {
      id: 'chat',
      label: 'Open chat',
      openLabel: 'Close chat',
      short: 'Chat',
      title: 'Chat',
      unread: 3,
      content: <p>Messages</p>,
    },
    { id: 'options', label: 'Room options', short: 'Options', title: 'Your room', content: null },
  ];
  const render = (state: RoomToolsState, layout: 'rail' | 'sheet' = 'rail') =>
    renderToStaticMarkup(
      <RoomTools
        layout={layout}
        tools={tools}
        state={state}
        onChange={() => undefined}
        bigScreen="/games/uno/rooms/1/screen"
        status={{ state: 'live', title: 'Live updates connected', label: 'Live', short: 'Live' }}
      />,
    );

  it('is one labelled toolbar with a single tab stop and named tools', () => {
    const html = render(closedTools);
    expect(html).toContain('role="toolbar" aria-label="Room tools" aria-orientation="vertical"');
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Open chat"');
    expect(html).toContain('aria-label="Open big screen"');
    expect(html).toContain('title="Live updates connected"');
    expect(html).toContain('3 unread messages');
    expect(html).not.toContain('role="dialog"');
  });

  it('shows the open tool pressed with a named panel and its window controls', () => {
    const html = render({ panel: 'chat', minimised: false, maximised: false });
    expect(html).toContain('aria-label="Close chat" aria-expanded="true"');
    expect(html).toContain('role="dialog" aria-modal="false"');
    expect(html).toContain('aria-label="Maximise panel"');
    expect(html).toContain('aria-label="Minimise panel"');
    expect(render({ panel: 'chat', minimised: false, maximised: true })).toContain(
      'aria-label="Restore panel"',
    );
  });

  it('folds to a peek bar on phones and drops maximise there', () => {
    const full = render({ panel: 'rules', minimised: false, maximised: true }, 'sheet');
    expect(full).toContain('data-sheet="full"');
    expect(full).not.toContain('Maximise panel');
    expect(full).not.toContain('data-maximised');
    const peek = render({ panel: 'rules', minimised: true, maximised: false }, 'sheet');
    expect(peek).toContain('data-sheet="peek"');
    expect(peek).toContain('How to play Uno');
    expect(peek).toContain('3 new');
    expect(peek).not.toContain('role="dialog"');
    expect(render(closedTools, 'sheet')).toContain('data-sheet="closed"');
  });
});
