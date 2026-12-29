'use client';
import { useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { Footprints, Hand, Shuffle, Trophy, X } from 'lucide-react';
import { Avatar, Button, Modal } from '@games/ui';
import { reportReasons, type ReportReason } from '@games/api-client/lounge-access';
import type { Guestbook } from '@games/api-client/lounge';
import type { Game } from '@games/api-client/catalog';
import { GameArt } from '@/shared/GameArt';
import { gamePath } from '@/shared/game-paths';
import { KIND_LABELS, fittingGames, kindsAvailable, ofKind, seatRange, surprise, type PickKind } from './model/game-picker';
import { dayName, LINE_LENGTH, visitLines } from './model/guestbook';
import { banChoices, NOTE_LIMIT, reasonLabels, reportAccess, type BanChoice } from './model/moderation';
import { resultLine, type ListedRoom } from './model/scene-spec';
import { closesOnRelease, sheetOffset } from './model/sheet-drag';
import { HERE_GROUP_LABELS, type HereGroup } from './model/whos-here';

/**
 * Presentation-only parts of the lounge: values and callbacks in, no network inside. Panels
 * are bottom sheets on phones and a side panel on wide screens (CSS); dialogs use the shared
 * `Modal`.
 */

export function Panel({
  title,
  titleId,
  onClose,
  closeLabel = 'Close',
  lead,
  children,
}: {
  title: ReactNode;
  titleId: string;
  onClose: () => void;
  closeLabel?: string;
  lead?: ReactNode;
  children: ReactNode;
}) {
  const sheet = useRef<HTMLElement | null>(null);
  const drag = useRef<{ id: number; y: number; at: number } | null>(null);
  // On a phone the panel is a bottom sheet: drag its heading down, or flick, to close it.
  // The Close button stays, so the gesture is never the only way.
  const dragging = (event: PointerEvent<HTMLElement>) => (drag.current?.id === event.pointerId ? drag.current : null);
  function dragStart(event: PointerEvent<HTMLElement>) {
    if (window.matchMedia('(min-width: 900px)').matches || (event.target as Element).closest('button, a, input')) return;
    drag.current = { id: event.pointerId, y: event.clientY, at: performance.now() };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }
  function dragMove(event: PointerEvent<HTMLElement>) {
    const start = dragging(event);
    if (!start || !sheet.current) return;
    sheet.current.dataset.dragging = '';
    sheet.current.style.transform = `translateY(${sheetOffset(event.clientY - start.y)}px)`;
  }
  function dragEnd(event: PointerEvent<HTMLElement>) {
    const start = dragging(event);
    const element = sheet.current;
    drag.current = null;
    if (!start || !element) return;
    delete element.dataset.dragging;
    if (event.type !== 'pointercancel' && closesOnRelease(event.clientY - start.y, performance.now() - start.at, element.offsetHeight)) {
      // Slide the rest of the way out, then close (at once with reduced motion).
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      element.style.transform = 'translateY(110%)';
      window.setTimeout(onClose, still ? 0 : 180);
    } else element.style.transform = '';
  }
  return (
    <section
      ref={sheet}
      className="lounge-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div
        className="lounge-panel-heading"
        onPointerDown={dragStart}
        onPointerMove={dragMove}
        onPointerUp={dragEnd}
        onPointerCancel={dragEnd}
      >
        <div className="lounge-person">
          {lead}
          <h2 id={titleId}>{title}</h2>
        </div>
        <button type="button" className="icon-button" aria-label={closeLabel} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {children}
    </section>
  );
}

export interface PanelPerson {
  id: string;
  name: string;
  avatar: number;
  frame: string | null;
  photo?: string | null;
  place: string;
}

export function PersonPanel({
  person,
  muted,
  blocked,
  moderator,
  pending,
  onClose,
  onMute,
  onBlock,
  onReport,
  onRemove,
  onBan,
  onRemovePhoto,
  onSayHi,
}: {
  person: PanelPerson;
  muted: boolean;
  blocked: boolean;
  moderator: boolean;
  pending: boolean;
  onClose: () => void;
  onMute: () => void;
  onBlock: () => void;
  onReport: () => void;
  onRemove: () => void;
  onBan: () => void;
  onRemovePhoto?: () => void;
  onSayHi?: () => void;
}) {
  const id = useId();
  return (
    <Panel
      title={person.name}
      titleId={id}
      onClose={onClose}
      lead={<Avatar name={person.name} seed={person.avatar} frame={person.frame} photo={person.photo} />}
    >
      <p className="lounge-panel-meta">{person.place}</p>
      <div className="lounge-panel-actions">
        {onSayHi ? (
          <Button variant="primary" onClick={onSayHi}>
            Say hi
          </Button>
        ) : null}
        <Button variant="secondary" aria-pressed={muted} onClick={onMute}>
          {muted ? 'Unmute' : 'Mute'}
        </Button>
        <Button variant="secondary" aria-pressed={blocked} pending={pending} onClick={onBlock}>
          {blocked ? 'Unblock' : 'Block'}
        </Button>
        <Button variant="ghost" aria-haspopup="dialog" onClick={onReport}>
          Report
        </Button>
      </div>
      {blocked ? (
        <p className="lounge-panel-note">You no longer see {person.name} or their messages, and they no longer see you.</p>
      ) : muted ? (
        <p className="lounge-panel-note">You no longer see {person.name}’s messages. Only you know.</p>
      ) : null}
      {moderator ? (
        <div className="lounge-panel-actions" role="group" aria-label="Moderator">
          <Button variant="secondary" pending={pending} onClick={onRemove}>
            Remove from this space
          </Button>
          {person.photo && onRemovePhoto ? (
            <Button variant="secondary" pending={pending} onClick={onRemovePhoto}>
              Take down photo
            </Button>
          ) : null}
          <Button variant="danger" aria-haspopup="dialog" onClick={onBan}>
            Ban…
          </Button>
        </div>
      ) : null}
    </Panel>
  );
}

export interface HerePerson {
  id: string;
  name: string;
  avatar: number;
  frame: string | null;
  photo?: string | null;
  place: string;
  group: HereGroup;
  inEarshot: boolean;
}

/**
 * "Who's here" (house-party plan B1): everyone in the salon, closest first, with one tap to
 * wave at those a wave reaches or walk over to those it does not.
 */
export function WhosHerePanel({
  salon = true,
  people,
  waved,
  onClose,
  onWave,
  onGoTo,
  onOptions,
}: {
  salon?: boolean;
  people: readonly HerePerson[];
  waved: boolean;
  onClose: () => void;
  onWave: () => void;
  onGoTo: (id: string) => void;
  onOptions: (id: string) => void;
}) {
  const id = useId();
  const groups = (['table', 'near', 'room'] as const)
    .map((group) => ({ group, people: people.filter((person) => person.group === group) }))
    .filter((entry) => entry.people.length);
  return (
    <Panel title="Who’s here" titleId={id} onClose={onClose}>
      {groups.length ? (
        <div className="lounge-here">
          {groups.map(({ group, people: members }) => (
            <section key={group} aria-labelledby={`${id}-${group}`}>
              <h3 id={`${id}-${group}`} className="lounge-here-group">
                {!salon && group === 'room' ? 'In this space' : HERE_GROUP_LABELS[group]}
              </h3>
              <ul className="lounge-here-rows">
                {members.map((person) => (
                  <li key={person.id} className="lounge-here-row">
                    <button
                      type="button"
                      className="lounge-here-who"
                      aria-haspopup="dialog"
                      aria-label={`${person.name}, ${person.place}. Options`}
                      onClick={() => onOptions(person.id)}
                    >
                      <Avatar name={person.name} seed={person.avatar} frame={person.frame} photo={person.photo} size="sm" />
                      <span className="lounge-here-text">
                        <strong>{person.name}</strong>
                        <span>{person.place}</span>
                      </span>
                    </button>
                    {person.inEarshot ? (
                      <Button variant="secondary" disabled={waved} aria-label={waved ? 'Waved' : `Wave to ${person.name}`} onClick={onWave}>
                        <Hand size={16} aria-hidden="true" />
                        {waved ? 'Waved' : 'Wave'}
                      </Button>
                    ) : (
                      <Button variant="ghost" aria-label={`Go to ${person.name}`} onClick={() => onGoTo(person.id)}>
                        <Footprints size={16} aria-hidden="true" />
                        Go to
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="lounge-panel-meta">It’s just you for now.</p>
      )}
    </Panel>
  );
}

export function TablePanel({
  room,
  seated,
  onClose,
  onJoin,
  onSit,
  watchHref,
}: {
  room: ListedRoom;
  seated: boolean;
  onClose: () => void;
  onJoin: () => void;
  onSit?: () => void;
  /** Watching is open: the host allows it and a game is on. */
  watchHref?: string | null;
}) {
  const id = useId();
  return (
    <Panel title={room.name} titleId={id} onClose={onClose} closeLabel="Close table">
      {room.result ? (
        // The match this table just finished (C7), until the next round starts.
        <div className="lounge-table-result">
          <Trophy size={22} aria-hidden="true" />
          <p>
            <strong>{resultLine(room.result)}</strong>
            <span>Just finished. The next round starts when the table is ready.</span>
          </p>
        </div>
      ) : null}
      <p className="lounge-panel-meta">
        {room.gameName} · {room.seatsTaken} of {room.seatsTotal} seats taken ·{' '}
        {room.status === 'playing' ? 'Playing now' : room.result ? 'Just finished' : 'Waiting to start'} · {room.hostName}’s table
      </p>
      <div className="lounge-panel-actions">
        <Button variant="primary" onClick={onJoin}>
          Join this table
        </Button>
        {onSit && !seated ? (
          <Button variant="secondary" onClick={onSit}>
            Sit
          </Button>
        ) : null}
        {watchHref ? (
          <Link className="button button--secondary button--md" href={watchHref}>
            Watch
          </Link>
        ) : null}
        <Link className="button button--ghost button--md" href={`${gamePath(room.gameId)}?mode=bots`}>
          Play {room.gameName} now with bots
        </Link>
      </div>
      <p className="lounge-panel-note">
        Sitting down never joins the room. {room.watchable === false ? 'The host doesn’t allow watching this table.' : 'Anyone here may watch a game in progress, without seeing anyone’s cards.'}
      </p>
    </Panel>
  );
}

export function ReportDialog({
  open,
  name,
  anonymous,
  pending,
  error,
  sent,
  onClose,
  onSend,
}: {
  open: boolean;
  name: string;
  anonymous: boolean;
  pending: boolean;
  error: string | null;
  sent: boolean;
  onClose: () => void;
  onSend: (reason: ReportReason, note: string) => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const access = reportAccess(anonymous);
  const noteId = useId();
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={`Report ${name}`}
      description={
        access.allowed
          ? 'The lounge’s moderator reads reports. Yours includes the last messages said near you, and nothing else.'
          : undefined
      }
    >
      {sent ? (
        <div className="lounge-dialog-body">
          <p role="status">Thanks. Your report about {name} was sent. You can also mute or block them now.</p>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : !access.allowed ? (
        <div className="lounge-dialog-body">
          <p>{access.why}</p>
          <div className="lounge-panel-actions">
            <Link className="button button--secondary button--md" href="/profile">
              Link a Google account
            </Link>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="lounge-dialog-body"
          onSubmit={(event) => {
            event.preventDefault();
            if (!reason) {
              setProblem('Choose what happened.');
              return;
            }
            setProblem(null);
            onSend(reason, note);
          }}
        >
          <fieldset className="lounge-choices">
            <legend>What happened?</legend>
            {reportReasons.map((value) => (
              <label key={value} className="lounge-choice">
                <input type="radio" name="reason" value={value} checked={reason === value} onChange={() => setReason(value)} />
                <span>{reasonLabels[value]}</span>
              </label>
            ))}
          </fieldset>
          <label htmlFor={noteId} className="lounge-field-label">
            Anything else? (optional)
          </label>
          <textarea id={noteId} className="lounge-textarea" maxLength={NOTE_LIMIT} rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
          {problem || error ? (
            <p className="error-note" role="alert">
              {problem || error}
            </p>
          ) : null}
          <div className="lounge-panel-actions">
            <Button type="submit" variant="primary" pending={pending}>
              Send report
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function BanDialog({
  open,
  name,
  pending,
  error,
  onClose,
  onBan,
}: {
  open: boolean;
  name: string;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onBan: (choice: BanChoice, reason: string) => void;
}) {
  const [choice, setChoice] = useState<BanChoice>('day');
  const [reason, setReason] = useState('');
  const reasonId = useId();
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={`Ban ${name} from this space`}
      description="They leave this space now and can’t come back until the ban ends. Their rooms stay as they are."
    >
      <form
        className="lounge-dialog-body"
        onSubmit={(event) => {
          event.preventDefault();
          onBan(choice, reason.trim());
        }}
      >
        <fieldset className="lounge-choices">
          <legend>For how long?</legend>
          {banChoices.map((entry) => (
            <label key={entry.id} className="lounge-choice">
              <input type="radio" name="ban" value={entry.id} checked={choice === entry.id} onChange={() => setChoice(entry.id)} />
              <span>{entry.label}</span>
            </label>
          ))}
        </fieldset>
        <label htmlFor={reasonId} className="lounge-field-label">
          Note for yourself (optional)
        </label>
        <input id={reasonId} className="lounge-input" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
        {error ? (
          <p className="error-note" role="alert">
            {error}
          </p>
        ) : null}
        <div className="lounge-panel-actions">
          <Button type="submit" variant="danger" pending={pending}>
            Ban {name}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SettingsDialog({
  open,
  vibration,
  sound,
  canVibrate,
  onClose,
  onChange,
  children,
}: {
  open: boolean;
  vibration: boolean;
  sound: boolean;
  canVibrate: boolean;
  onClose: () => void;
  onChange: (next: { vibration: boolean; sound: boolean }) => void;
  /** Sections below the switches: the people you blocked, and moderation for moderators. */
  children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Lounge settings"
      description="Vibration and sound are saved on this device."
    >
      <div className="lounge-dialog-body">
        <label className="lounge-switch">
          <input
            type="checkbox"
            role="switch"
            checked={vibration}
            disabled={!canVibrate}
            onChange={(event) => onChange({ vibration: event.target.checked, sound })}
          />
          <span>
            <strong>Vibration</strong>
            <small>{canVibrate ? 'A short pulse when you sit, get up, or can join a table.' : 'This device or browser can’t vibrate.'}</small>
          </span>
        </label>
        <label className="lounge-switch">
          <input type="checkbox" role="switch" checked={sound} onChange={(event) => onChange({ vibration, sound: event.target.checked })} />
          <span>
            <strong>Game sounds</strong>
            <small>Sitting down, arrivals, toys and toasts here; the countdown, your turn and results in every game.</small>
          </span>
        </label>
        {children}
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}

type ListedPerson = { userId: string; name: string; avatar: number };

/** The people you blocked: hidden everywhere else, so this is the way back. */
export function BlockedPeople({
  people,
  error,
  pending,
  onUnblock,
}: {
  people: ListedPerson[] | null;
  error: string | null;
  pending: string | null;
  onUnblock: (id: string) => void;
}) {
  return (
    <section className="lounge-settings-section" aria-labelledby="lounge-blocked-title">
      <h3 id="lounge-blocked-title" className="lounge-settings-heading">
        Blocked people
      </h3>
      {error ? (
        <p className="lounge-panel-note" role="alert">
          {error}
        </p>
      ) : people === null ? (
        <p className="lounge-panel-note">Loading…</p>
      ) : people.length === 0 ? (
        <p className="lounge-panel-note">You haven’t blocked anyone. Blocked people and you no longer see each other.</p>
      ) : (
        <ul className="lounge-settings-list">
          {people.map((person) => (
            <li key={person.userId}>
              <Avatar name={person.name} seed={person.avatar} />
              <span className="lounge-settings-name">{person.name}</span>
              <Button
                variant="secondary"
                pending={pending === person.userId}
                disabled={pending !== null}
                aria-label={`Unblock ${person.name}`}
                onClick={() => onUnblock(person.userId)}
              >
                Unblock
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ListedBan = ListedPerson & { reason: string | null; expiresAt: number | null };
type ListedReport = {
  id: string;
  reporterId: string;
  targetId: string;
  reporterName: string | null;
  targetName: string | null;
  place: 'zone' | 'room';
  reason: ReportReason;
  note: string;
  context: { userId: string; body: string }[];
  createdAt: number;
};

/** Moderators only: bans in force for the salon (with Lift) and the newest reports. */
export function ModerationSection({
  bans,
  reports,
  error,
  pending,
  banEnds,
  onLift,
}: {
  bans: ListedBan[] | null;
  reports: ListedReport[] | null;
  error: string | null;
  pending: string | null;
  banEnds: (until: number | null) => string;
  onLift: (id: string) => void;
}) {
  const when = (seconds: number) =>
    new Date(seconds * 1000).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return (
    <section className="lounge-settings-section" aria-labelledby="lounge-moderation-title">
      <h3 id="lounge-moderation-title" className="lounge-settings-heading">
        Moderation
      </h3>
      {error ? (
        <p className="lounge-panel-note" role="alert">
          {error}
        </p>
      ) : null}
      <h4 className="lounge-settings-subheading">Banned from this space</h4>
      {bans === null ? (
        <p className="lounge-panel-note">Loading…</p>
      ) : bans.length === 0 ? (
        <p className="lounge-panel-note">No one is banned.</p>
      ) : (
        <ul className="lounge-settings-list">
          {bans.map((ban) => (
            <li key={ban.userId}>
              <Avatar name={ban.name} seed={ban.avatar} />
              <span className="lounge-settings-name">
                {ban.name}
                <small>
                  {banEnds(ban.expiresAt)}
                  {ban.reason ? ` · ${ban.reason}` : ''}
                </small>
              </span>
              <Button
                variant="secondary"
                pending={pending === ban.userId}
                disabled={pending !== null}
                aria-label={`Lift ${ban.name}’s ban`}
                onClick={() => onLift(ban.userId)}
              >
                Lift
              </Button>
            </li>
          ))}
        </ul>
      )}
      <h4 className="lounge-settings-subheading">Reports</h4>
      {reports === null ? (
        <p className="lounge-panel-note">Loading…</p>
      ) : reports.length === 0 ? (
        <p className="lounge-panel-note">No reports.</p>
      ) : (
        <ul className="lounge-reports">
          {reports.map((report) => (
            <li key={report.id}>
              <p>
                <strong>{report.targetName ?? 'Someone'}</strong>, reported by {report.reporterName ?? 'someone'}
              </p>
              <p className="lounge-panel-note">
                {reasonLabels[report.reason]} · {report.place === 'zone' ? 'in the lounge' : 'in a room'} · {when(report.createdAt)}
              </p>
              {report.note ? <p>“{report.note}”</p> : null}
              {report.context.length ? (
                <details>
                  <summary>Messages before the report ({report.context.length})</summary>
                  <ol>
                    {report.context.map((message, index) => (
                      <li key={index}>
                        <strong>
                          {message.userId === report.targetId
                            ? (report.targetName ?? 'Them')
                            : message.userId === report.reporterId
                              ? (report.reporterName ?? 'Reporter')
                              : 'Someone else'}
                          :
                        </strong>{' '}
                        {message.body}
                      </li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Start a game at an empty table: a picture picker of the games that fit its cushions
 * (art, who can play, how long), filters by kind, "Surprise us", then how many seats.
 */
export function StartTableDialog({
  open,
  cushions,
  games,
  pending,
  error,
  onClose,
  onStart,
}: {
  open: boolean;
  cushions: number;
  games: readonly Game[];
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onStart: (gameId: string, seats: number) => void;
}) {
  const fitting = fittingGames(games, cushions);
  const kinds = kindsAvailable(fitting);
  const [kind, setKind] = useState<PickKind>('all');
  const shown = ofKind(fitting, kind);
  const [gameId, setGameId] = useState(fitting[0]?.id ?? '');
  const game = fitting.find((entry) => entry.id === gameId) ?? fitting[0];
  const range = game ? seatRange(game, cushions) : null;
  const [seats, setSeats] = useState<number | null>(null);
  const chosenSeats = range ? Math.min(range.most, Math.max(range.least, seats ?? range.start)) : 2;
  const groupName = useId();
  const choose = (id: string) => {
    setGameId(id);
    setSeats(null);
  };
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Start a game at this table"
      description={`This table has ${cushions} cushions. Your game is listed here, and anyone who sits down can join.`}
      wide
    >
      <form
        className="lounge-dialog-body"
        onSubmit={(event) => {
          event.preventDefault();
          if (game) onStart(game.id, chosenSeats);
        }}
      >
        <div className="lounge-picker-tools">
          {kinds.length > 2 ? (
            <div className="lounge-picker-kinds" role="group" aria-label="Kind of game">
              {kinds.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  className="lounge-picker-kind"
                  aria-pressed={kind === entry}
                  onClick={() => setKind(entry)}
                >
                  {KIND_LABELS[entry]}
                </button>
              ))}
            </div>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              const next = surprise(shown, game?.id ?? null);
              if (!next) return;
              choose(next);
              document.getElementById(`${groupName}-${next}`)?.scrollIntoView({ block: 'nearest' });
            }}
          >
            <Shuffle size={16} aria-hidden="true" />
            Surprise us
          </Button>
        </div>
        <fieldset className="lounge-picker">
          <legend className="sr-only">The game</legend>
          {shown.map((entry) => {
            const players =
              entry.minPlayers === Math.min(entry.maxPlayers, cushions)
                ? `${entry.minPlayers} players`
                : `${entry.minPlayers}–${Math.min(entry.maxPlayers, cushions)} players`;
            return (
              <label key={entry.id} id={`${groupName}-${entry.id}`} className="lounge-pick" data-chosen={entry.id === game?.id || undefined}>
                <input
                  type="radio"
                  className="lounge-pick-input"
                  name={groupName}
                  value={entry.id}
                  checked={entry.id === game?.id}
                  aria-label={`${entry.name}, ${players}, ${entry.minutes} minutes`}
                  onChange={() => choose(entry.id)}
                />
                <span className="game-poster" data-tone={entry.color} aria-hidden="true">
                  <GameArt game={entry} />
                </span>
                <span className="lounge-pick-name">{entry.name}</span>
                <span className="lounge-pick-meta">
                  {players} · {entry.minutes} min
                </span>
              </label>
            );
          })}
        </fieldset>
        {game && range && range.most > range.least ? (
          <fieldset className="lounge-choices lounge-seat-choices">
            <legend>Seats for {game.name}</legend>
            {Array.from({ length: range.most - range.least + 1 }, (_, index) => range.least + index).map((count) => (
              <label key={count} className="lounge-choice">
                <input type="radio" name="seats" value={count} checked={chosenSeats === count} onChange={() => setSeats(count)} />
                <span>{count}</span>
              </label>
            ))}
          </fieldset>
        ) : null}
        {error ? (
          <p className="error-note" role="alert">
            {error}
          </p>
        ) : null}
        <div className="lounge-panel-actions">
          <Button type="submit" variant="primary" pending={pending} disabled={!game}>
            Start {game?.name ?? 'the game'}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * The salon's guestbook (house-party B8), in the doorway's panel and the list view: how many
 * people came on each recent day, your own line for today, and the newest lines. Signing
 * resolves true once the line is saved, so a draft survives a refusal.
 */
export function GuestbookSection({
  book,
  today,
  loading,
  error,
  pending,
  emphasis = 'primary',
  level = 3,
  heading = true,
  onSign,
  onRemove,
}: {
  book: Guestbook | null;
  today: string;
  loading: boolean;
  error: string | null;
  pending: boolean;
  emphasis?: 'primary' | 'secondary';
  // A section of its own in the list view (h2); part of the doorway's panel (h3).
  level?: 2 | 3;
  // The stand's own panel is already titled "Guestbook".
  heading?: boolean;
  onSign: (body: string) => Promise<boolean>;
  onRemove: (id: string) => void;
}) {
  const id = useId();
  // null: showing your signed line; a string: writing (always, until you have signed today).
  const [draft, setDraft] = useState<string | null>(null);
  const own = book?.own ?? null;
  const writing = draft !== null || !own;
  const visits = book ? visitLines(book.days, today) : [];
  // Your line for today is shown (or being changed) above, so the list leaves it out.
  const others = book ? book.entries.filter((line) => line.id !== own?.id) : [];
  const when = (day: string) => {
    const name = dayName(day, today);
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section className="lounge-guestbook" {...(heading ? { 'aria-labelledby': `${id}-title` } : { 'aria-label': 'Guestbook' })}>
      {heading ? (
        <Heading id={`${id}-title`} className={level === 3 ? 'lounge-here-group' : undefined}>
          Guestbook
        </Heading>
      ) : null}
      {!book ? <p className="lounge-panel-meta">{loading ? 'Opening the guestbook…' : 'The guestbook can’t be opened right now.'}</p> : null}
      {visits.length ? (
        <ul className="lounge-guestbook-visits">
          {visits.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {book && !writing && own ? (
        <div className="lounge-guestbook-own">
          <p>
            You signed today: <q>{own.body}</q>
          </p>
          <div className="lounge-panel-actions">
            <Button variant="secondary" onClick={() => setDraft(own.body)}>
              Change your line
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => onRemove(own.id)}>
              Remove your line
            </Button>
          </div>
        </div>
      ) : null}
      {book && writing ? (
        <form
          className="lounge-guestbook-sign"
          onSubmit={(event) => {
            event.preventDefault();
            const body = (draft ?? '').trim();
            if (body) void onSign(body).then((saved) => saved && setDraft(null));
          }}
        >
          <label htmlFor={`${id}-line`} className="lounge-field-label">
            {own ? 'Your line for today' : 'Sign the guestbook'}
          </label>
          <input
            id={`${id}-line`}
            className="lounge-input"
            maxLength={LINE_LENGTH}
            value={draft ?? ''}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="lounge-panel-actions">
            <Button type="submit" variant={emphasis} pending={pending} disabled={!(draft ?? '').trim()}>
              {own ? 'Save your line' : 'Sign'}
            </Button>
            {own ? (
              <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}
      {error ? (
        <p className="error-note" role="alert">
          {error}
        </p>
      ) : null}
      {book ? (
        others.length ? (
          <ul className="lounge-guestbook-lines">
            {others.map((line) => (
              <li key={line.id} className="lounge-guestbook-line">
                <Avatar name={line.person.name} seed={line.person.avatar} frame={line.person.frame} photo={line.person.photo} size="sm" />
                <div className="lounge-guestbook-text">
                  <strong>
                    {line.person.name}
                    {line.mine ? ' (you)' : ''}
                  </strong>
                  <span>{line.body}</span>
                  <span className="lounge-guestbook-when">{when(line.day)}</span>
                </div>
                {line.mine || book.moderator ? (
                  <Button
                    variant="ghost"
                    disabled={pending}
                    aria-label={line.mine ? 'Remove your line' : `Remove ${line.person.name}’s line`}
                    onClick={() => onRemove(line.id)}
                  >
                    Remove
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="lounge-panel-meta">{own ? 'Nobody else has signed this week yet.' : 'Nobody has signed this week yet.'}</p>
        )
      ) : null}
    </section>
  );
}

/**
 * Leaving the salon asks once a day, and never stands in the way: one line to sign, or just
 * leave. Closing the dialog stays in the salon.
 */
export function LeaveGuestbookDialog({
  open,
  pending,
  error,
  onSign,
  onLeave,
  onClose,
}: {
  open: boolean;
  pending: boolean;
  error: string | null;
  onSign: (body: string) => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const [body, setBody] = useState('');
  const id = useId();
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Sign the guestbook before you go?"
      description="Everyone who comes to this space this week can read your line."
    >
      <form
        className="lounge-dialog-body"
        onSubmit={(event) => {
          event.preventDefault();
          if (body.trim()) onSign(body.trim());
        }}
      >
        <label htmlFor={id} className="lounge-field-label">
          Your line
        </label>
        <input id={id} className="lounge-input" maxLength={LINE_LENGTH} value={body} onChange={(event) => setBody(event.target.value)} />
        {error ? (
          <p className="error-note" role="alert">
            {error}
          </p>
        ) : null}
        <div className="lounge-panel-actions">
          <Button type="submit" variant="primary" pending={pending} disabled={!body.trim()}>
            Sign and leave
          </Button>
          <Button type="button" variant="secondary" onClick={onLeave}>
            Just leave
          </Button>
        </div>
      </form>
    </Modal>
  );
}

