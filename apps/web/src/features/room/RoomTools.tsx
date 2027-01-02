'use client';
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Sofa,
  BookOpen,
  History,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  PanelRight,
  Settings2,
  Tv,
  UserPlus,
  Wifi,
  WifiOff,
  X,
  ChevronUp,
} from 'lucide-react';
import { plural } from '@/shared/words';
import { isShowing, pressTool, type RoomToolId, type RoomToolsState } from './room-tools-state';
import type { RoomConnection } from './useRoom';

export interface RoomTool {
  id: RoomToolId;
  /** The button's accessible name while its panel is folded away. */
  label: string;
  /** The button's accessible name while its panel shows, when it differs. */
  openLabel?: string;
  /** Short words for the tooltip and the phone's tab row. */
  short: string;
  title: string;
  content: ReactNode;
  /** Unread items, said in the tooltip and the button's description. */
  unread?: number;
  /** Extra id for a button other code focuses (the tutorial returns to Rules). */
  buttonId?: string;
  className?: string;
}

interface ConnectionStatus {
  state: RoomConnection;
  title: string;
  label: string;
  /** The word that fits under the toolbar on wide screens. */
  short: string;
}

export const connectionWords: Record<RoomConnection, Omit<ConnectionStatus, 'state'>> = {
  offline: { title: 'No network connection', label: 'Offline', short: 'Offline' },
  reconnecting: { title: 'Trying to reach the table', label: 'Reconnecting', short: 'Retrying' },
  live: { title: 'Live updates connected', label: 'Live', short: 'Live' },
  connected: { title: 'Checking the table regularly', label: 'Connected', short: 'Online' },
};

const icons: Record<RoomToolId, typeof BookOpen> = {
  rules: BookOpen,
  chat: MessageCircle,
  activity: History,
  invite: UserPlus,
  options: Settings2,
};

export function ConnectionChip({ status, short }: { status: ConnectionStatus; short?: boolean }) {
  return (
    <span className="connection-state" data-state={status.state} title={status.title}>
      {status.state === 'offline' ? (
        <WifiOff size={14} aria-hidden="true" />
      ) : (
        <Wifi size={14} aria-hidden="true" />
      )}
      <span>{short ? status.short : status.label}</span>
    </span>
  );
}

/** The phone header's one way into the room's tools. */
export function RoomToolsButton({
  open,
  unread,
  onClick,
}: {
  open: boolean;
  unread: number;
  onClick: () => void;
}) {
  const note = useId();
  return (
    <button
      type="button"
      id="room-tools-toggle"
      className="button button--ghost button--icon room-tools-toggle"
      aria-label="Room tools"
      aria-expanded={open}
      aria-controls="room-tools"
      aria-describedby={unread ? note : undefined}
      onClick={onClick}
    >
      <PanelRight size={19} aria-hidden="true" />
      {unread ? (
        <span className="room-tools-badge" aria-hidden="true">
          {unread > 9 ? '9+' : unread}
        </span>
      ) : null}
      {unread ? (
        <span id={note} hidden>
          {plural(unread, 'unread message')}
        </span>
      ) : null}
    </button>
  );
}

/**
 * The room's tools as one group. Wide screens show a slim toolbar on the right edge
 * with one docked panel beside it; phones show the same toolbar and panel as a bottom
 * sheet, folded to a thin peek bar when minimised. The state lives with the room so
 * other controls (the tutorial, the lobby) can open a tool.
 */
export function RoomTools({
  layout,
  tools,
  state,
  onChange,
  bigScreen,
  status,
  toolsOpen = false,
  onCloseTools,
  lounge,
  party,
  returnToParty,
}: {
  /** The lounge's path, when it is open to this player. */
  lounge?: string;
  /** The room's own party takes the same toolbar slot during play. */
  party?: string;
  returnToParty?: (event: { preventDefault(): void }) => void;
  layout: 'rail' | 'sheet';
  tools: RoomTool[];
  state: RoomToolsState;
  onChange: (next: RoomToolsState) => void;
  /** The public table for a TV, in a new tab (multiplayer rooms only). */
  bigScreen?: string;
  /** Shown at the toolbar's foot on wide screens. */
  status?: ConnectionStatus;
  /** Phones: the sheet shows the toolbar alone (no tool chosen yet). */
  toolsOpen?: boolean;
  onCloseTools?: () => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const peek = useRef<HTMLButtonElement>(null);
  const headingId = useId();
  const unread = tools.reduce((sum, tool) => sum + (tool.unread ?? 0), 0);
  const active = tools.find((tool) => tool.id === state.panel) ?? null;
  const showing = Boolean(active && isShowing(state));
  const peeking = layout === 'sheet' && Boolean(active) && state.minimised;
  const sheetState =
    layout === 'rail'
      ? undefined
      : showing
        ? 'full'
        : peeking
          ? 'peek'
          : toolsOpen
            ? 'tools'
            : 'closed';
  // Focus to return to after a fold, set by the control that folds it.
  const returnFocus = useRef<'tool' | 'peek' | null>(null);
  useEffect(() => {
    const target = returnFocus.current;
    if (!target) return;
    returnFocus.current = null;
    if (target === 'peek') peek.current?.focus();
    else
      bar.current
        ?.querySelector<HTMLElement>(`[data-tool="${state.panel}"]`)
        ?.focus({ preventScroll: true });
  }, [state]);

  const minimise = (focus = true) => {
    if (focus) returnFocus.current = layout === 'sheet' ? 'peek' : 'tool';
    onChange({ ...state, minimised: true });
  };

  // Arrow keys move between tools; Tab leaves the toolbar from the current one.
  const rove = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys =
      layout === 'rail'
        ? { next: ['ArrowDown', 'ArrowRight'], previous: ['ArrowUp', 'ArrowLeft'] }
        : { next: ['ArrowRight', 'ArrowDown'], previous: ['ArrowLeft', 'ArrowUp'] };
    if (event.key === 'Escape' && showing) {
      event.preventDefault();
      minimise();
      return;
    }
    if (event.key === 'Escape' && sheetState === 'tools') {
      event.preventDefault();
      onCloseTools?.();
      return;
    }
    const items = [...(bar.current?.querySelectorAll<HTMLElement>('[data-tool]') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (index < 0) return;
    let next = index;
    if (keys.next.includes(event.key)) next = (index + 1) % items.length;
    else if (keys.previous.includes(event.key)) next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    else return;
    event.preventDefault();
    items.forEach((item, position) =>
      item.setAttribute('tabindex', position === next ? '0' : '-1'),
    );
    items[next].focus();
  };
  // One tool is reachable by Tab: the open one, else the first.
  const tabStop = active && showing ? active.id : tools[0]?.id;
  const visit = party ?? lounge;
  const visitLabel = party ? 'Go to party' : 'Open the lounge';

  return (
    <aside
      id="room-tools"
      className="room-tools"
      data-layout={layout}
      data-open={showing || undefined}
      data-maximised={(showing && state.maximised && layout === 'rail') || undefined}
      data-sheet={sheetState}
      aria-label="Room tools"
    >
      <div
        ref={bar}
        className="room-toolbar"
        role="toolbar"
        aria-label="Room tools"
        aria-orientation={layout === 'rail' ? 'vertical' : 'horizontal'}
        onKeyDown={rove}
      >
        {tools.map((tool) => {
          const Icon = icons[tool.id];
          const open = isShowing(state, tool.id);
          const name = open && tool.openLabel ? tool.openLabel : tool.label;
          const tip = tool.unread ? `${name} · ${tool.unread} new` : name;
          return (
            <button
              key={tool.id}
              type="button"
              id={tool.buttonId}
              data-tool={tool.id}
              className={`room-tool${tool.className ? ` ${tool.className}` : ''}`}
              aria-label={name}
              aria-expanded={open}
              aria-controls={open ? 'room-tools-panel' : undefined}
              aria-describedby={tool.unread ? `${tool.id}-unread` : undefined}
              data-tip={layout === 'rail' ? tip : undefined}
              data-tip-side={layout === 'rail' ? 'left' : undefined}
              tabIndex={tool.id === tabStop ? 0 : -1}
              onClick={() => onChange(pressTool(state, tool.id))}
            >
              <Icon size={19} aria-hidden="true" />
              <span className="room-tool-label" aria-hidden="true">
                {tool.short}
              </span>
              {tool.unread ? (
                <>
                  <span className="room-tools-badge" aria-hidden="true">
                    {tool.unread > 9 ? '9+' : tool.unread}
                  </span>
                  <span id={`${tool.id}-unread`} hidden>
                    {plural(tool.unread, 'unread message')}
                  </span>
                </>
              ) : null}
            </button>
          );
        })}
        {visit ? (
          <Link
            href={visit}
            onNavigate={party ? returnToParty : undefined}
            prefetch={false}
            data-tool={party ? 'party' : 'lounge'}
            className="room-tool"
            aria-label={visitLabel}
            data-tip={layout === 'rail' ? visitLabel : undefined}
            data-tip-side={layout === 'rail' ? 'left' : undefined}
            tabIndex={-1}
          >
            <Sofa size={19} aria-hidden="true" />
            <span className="room-tool-label" aria-hidden="true">
              {party ? 'Party' : 'Lounge'}
            </span>
          </Link>
        ) : null}
        {bigScreen ? (
          // For a TV or laptop everyone can see; it shows only the public table.
          <a
            href={bigScreen}
            target="_blank"
            rel="noopener"
            data-tool="screen"
            className="room-tool"
            aria-label="Open big screen"
            data-tip={layout === 'rail' ? 'Open big screen in a new tab' : undefined}
            data-tip-side={layout === 'rail' ? 'left' : undefined}
            tabIndex={-1}
          >
            <Tv size={19} aria-hidden="true" />
            <span className="room-tool-label" aria-hidden="true">
              Screen
            </span>
          </a>
        ) : null}
      </div>
      {status ? (
        <div className="room-tools-status">
          <ConnectionChip status={status} short />
        </div>
      ) : null}
      {showing && active ? (
        <section
          ref={panel}
          id="room-tools-panel"
          className="room-tools-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby={headingId}
          data-panel={active.id}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            // Keys from a dialog opened inside the panel belong to that dialog.
            if (!panel.current?.contains(event.target as Node)) return;
            event.preventDefault();
            minimise();
          }}
        >
          <header className="room-tools-heading">
            <h2 id={headingId}>{active.title}</h2>
            <div className="room-tools-controls">
              {layout === 'rail' ? (
                <button
                  type="button"
                  className="button button--ghost button--icon"
                  aria-label={state.maximised ? 'Restore panel' : 'Maximise panel'}
                  data-tip={state.maximised ? 'Restore panel' : 'Maximise panel'}
                  onClick={() => onChange({ ...state, maximised: !state.maximised })}
                >
                  {state.maximised ? (
                    <Minimize2 size={17} aria-hidden="true" />
                  ) : (
                    <Maximize2 size={17} aria-hidden="true" />
                  )}
                </button>
              ) : null}
              <button
                type="button"
                className="button button--ghost button--icon"
                aria-label="Minimise panel"
                data-tip="Minimise panel"
                onClick={() => minimise()}
              >
                <Minus size={18} aria-hidden="true" />
              </button>
            </div>
          </header>
          <div className="room-tools-body">{active.content}</div>
        </section>
      ) : null}
      {peeking && active ? (
        <div className="room-tools-peek">
          <button
            ref={peek}
            type="button"
            className="room-tools-peek-open"
            onClick={() => onChange({ ...state, minimised: false })}
          >
            <ChevronUp size={18} aria-hidden="true" />
            <span className="sr-only">Expand </span>
            <span>{active.title}</span>
            {unread ? <span className="room-tools-peek-count">{unread} new</span> : null}
          </button>
          <button
            type="button"
            className="button button--ghost button--icon"
            aria-label="Close room tools"
            onClick={() => onChange({ ...state, panel: null, minimised: false })}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </aside>
  );
}
