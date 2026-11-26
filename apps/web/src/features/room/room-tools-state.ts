/**
 * Which room tool is open, per browser tab. The same three facts drive both
 * layouts: on a wide screen a minimised panel folds back into the right-hand
 * toolbar; on a phone it becomes the thin peek bar above the bottom edge.
 */
export type RoomToolId = 'rules' | 'chat' | 'activity' | 'invite' | 'options';

export interface RoomToolsState {
  /** The last tool opened, or null when nothing has been opened (or it was closed). */
  panel: RoomToolId | null;
  /** True when the panel is folded away: the toolbar alone, or the phone's peek bar. */
  minimised: boolean;
  /** The wider panel, for the rulebook or a long chat. */
  maximised: boolean;
}

export const closedTools: RoomToolsState = { panel: null, minimised: false, maximised: false };

const ids: readonly RoomToolId[] = ['rules', 'chat', 'activity', 'invite', 'options'];

export function storageKey(roomId: string) {
  return `games:room-tools:${roomId}`;
}

/** Reads a saved state, ignoring anything malformed or a tool this table does not offer. */
export function parseTools(raw: string | null, available: readonly RoomToolId[]): RoomToolsState {
  if (!raw) return closedTools;
  try {
    const value = JSON.parse(raw) as Partial<RoomToolsState> | null;
    if (!value || typeof value !== 'object') return closedTools;
    const panel =
      typeof value.panel === 'string' &&
      ids.includes(value.panel as RoomToolId) &&
      available.includes(value.panel as RoomToolId)
        ? (value.panel as RoomToolId)
        : null;
    return {
      panel,
      minimised: panel ? value.minimised === true : false,
      maximised: value.maximised === true,
    };
  } catch {
    return closedTools;
  }
}

/** Session storage can be missing or throw (private windows, blocked site data). */
export function readTools(roomId: string, available: readonly RoomToolId[]): RoomToolsState {
  try {
    return parseTools(window.sessionStorage.getItem(storageKey(roomId)), available);
  } catch {
    return closedTools;
  }
}

export function writeTools(roomId: string, state: RoomToolsState) {
  try {
    window.sessionStorage.setItem(storageKey(roomId), JSON.stringify(state));
  } catch {
    // The layout still works for this page view; it just is not remembered.
  }
}

/** A toolbar press: open that tool, or fold it away when it is already showing. */
export function pressTool(state: RoomToolsState, tool: RoomToolId): RoomToolsState {
  if (state.panel === tool && !state.minimised) return { ...state, minimised: true };
  return { ...state, panel: tool, minimised: false };
}

export function isShowing(state: RoomToolsState, tool?: RoomToolId) {
  return state.panel !== null && !state.minimised && (tool === undefined || state.panel === tool);
}
