'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { LockKeyhole, LogOut, MessageCircle, Send, UserPlus, Users } from 'lucide-react';
import type { PartyCircle } from '@games/api-client';
import { Avatar, Button, Modal } from '@games/ui';
import type { CircleCommand } from './model/party-circles';
import { CIRCLE_MEMBERS, voiceScope } from './model/party-groups';
import type { Guest } from './model/party-visit';

type Props = {
  circle: PartyCircle;
  selfId: string;
  people: Guest[];
  act: (command: CircleCommand) => Promise<void>;
  dismiss: () => void;
  voiceEnabled: boolean;
  voiceLive: boolean;
};

function Gathering({
  members,
  host,
  selfId,
}: {
  members: Guest[];
  host?: string | null;
  selfId: string;
}) {
  return (
    <ul className="circle-gathering" aria-label={host ? 'Circle members' : 'Starting a circle'}>
      {members.map((person) => (
        <li key={person.id}>
          <Avatar
            name={person.name}
            seed={person.avatar}
            frame={person.frame}
            photo={person.photo}
          />
          <strong dir="auto">{person.id === selfId ? 'You' : person.name}</strong>
          {person.id === host && <small>Host</small>}
        </li>
      ))}
    </ul>
  );
}

function Notes({
  notes,
  selfId,
  byId,
}: {
  notes: PartyCircle['notes'];
  selfId: string;
  byId: Map<string, Guest>;
}) {
  const log = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const last = notes.at(-1);
  useLayoutEffect(() => {
    const el = log.current;
    if (el && (following.current || last?.userId === selfId)) el.scrollTop = el.scrollHeight;
  }, [last?.id, last?.userId, selfId]);

  return (
    <div
      className="circle-thread"
      role="log"
      aria-label="Circle notes"
      ref={log}
      tabIndex={notes.length ? 0 : undefined}
      onScroll={({ currentTarget: el }) => {
        following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 12;
      }}
    >
      {notes.length ? (
        notes.map((note) => (
          <p key={note.id} data-mine={note.userId === selfId}>
            <strong dir="auto">
              {note.userId === selfId ? 'You' : byId.get(note.userId)?.name}
            </strong>
            <span dir="auto">{note.text}</span>
          </p>
        ))
      ) : (
        <p className="muted">Only the people in this circle can read your notes.</p>
      )}
    </div>
  );
}

function Conversation({ circle, selfId, people, act, dismiss, voiceEnabled, voiceLive }: Props) {
  const { id, hostId, memberIds, offer, pendingId } = circle;
  const byId = new Map(people.map((p) => [p.id, p]));
  const host = hostId === selfId;
  // An invitation can also reach you in a circle, from someone starting a smaller one.
  const ids = id ? memberIds : (offer?.memberIds ?? [selfId]);
  const members = ids.flatMap((key) => byId.get(key) ?? []);
  const visible = members.length === ids.length;
  const guests = people.filter((p) => p.id !== selfId && !memberIds.includes(p.id));
  const chatting = Boolean(id && memberIds.length > 1 && visible);
  const [expanded, expand] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<CircleCommand | null>(null);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const entry = useRef<HTMLInputElement>(null);
  const sending = pending?.action === 'send';
  const leaving = pending?.action === 'leave';

  async function run(command: CircleCommand) {
    if (busy.current) return;
    busy.current = true;
    setPending(command);
    setError('');
    try {
      await act(command);
      if (command.action === 'invite') expand(false);
      if (command.action === 'send') {
        setDraft('');
        entry.current?.focus({ preventScroll: true });
      }
      if (command.action === 'leave' || command.action === 'decline') dismiss();
    } catch (problem) {
      setError(
        problem instanceof Error && problem.name === 'ApiError'
          ? problem.message
          : 'Couldn’t reach the circle. Check who’s here and try again.',
      );
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  return (
    <div className="circle-content">
      <div className="circle-intro">
        <h3>
          {id ? (
            <>
              {circle.open ? <Users size={16} /> : <LockKeyhole size={16} />}{' '}
              {memberIds.length === 1 ? 'Just you so far' : memberIds.length + ' talking'}
            </>
          ) : offer ? (
            <>
              <bdi>{byId.get(offer.hostId)?.name ?? 'Someone'}</bdi> invited you
            </>
          ) : (
            <>
              <MessageCircle size={17} /> Start a private chat
            </>
          )}
        </h3>
        {id && (
          <Button
            variant="ghost"
            size="sm"
            disabled={Boolean(pending)}
            pending={leaving}
            onClick={() => void run({ action: 'leave' })}
          >
            {!leaving && <LogOut size={16} />}
            {leaving ? 'Leaving…' : 'Leave circle'}
          </Button>
        )}
      </div>
      {visible ? (
        <Gathering members={members} host={hostId ?? offer?.hostId} selfId={selfId} />
      ) : (
        <p role="status">Checking who’s in the circle…</p>
      )}
      {offer ? (
        <>
          <p>
            {id ? (
              <>
                <bdi>{byId.get(offer.hostId)?.name ?? 'Someone'}</bdi> is starting a new circle and
                asks you along. Accepting leaves this one.
              </>
            ) : (
              'Join these guests for a chat. Invitations last 30 seconds.'
            )}
          </p>
          <div className="circle-decide">
            <Button
              pending={pending?.action === 'accept'}
              disabled={Boolean(pending) || !visible}
              onClick={() => void run({ action: 'accept', offerId: offer.id })}
            >
              {pending?.action === 'accept' ? 'Joining…' : 'Accept invitation'}
            </Button>
            <Button
              variant="secondary"
              pending={pending?.action === 'decline'}
              disabled={Boolean(pending)}
              onClick={() => void run({ action: 'decline', offerId: offer.id })}
            >
              {pending?.action === 'decline' ? 'Declining…' : 'Decline'}
            </Button>
          </div>
        </>
      ) : (
        !id && <p>Invite friends one at a time. You’ll all stay on the party floor.</p>
      )}
      {chatting && host ? (
        <label className="circle-open">
          <input
            type="checkbox"
            checked={circle.open}
            disabled={Boolean(pending)}
            onChange={() => void run({ action: circle.open ? 'close' : 'open' })}
          />
          <span>
            Open to the room
            <small>Anyone can walk up and join, and people nearby can hear you.</small>
          </span>
        </label>
      ) : chatting && circle.open ? (
        <p className="muted">Open to the room. Anyone can walk up, and people nearby can hear.</p>
      ) : null}
      {chatting && (
        <>
          <Notes notes={circle.notes} byId={byId} selfId={selfId} />
          <form
            className="circle-compose"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) void run({ action: 'send', text: draft.trim() });
            }}
          >
            <input
              className="input"
              aria-label="Message your circle"
              autoComplete="off"
              maxLength={160}
              placeholder="Message your circle"
              ref={entry}
              dir="auto"
              value={draft}
              readOnly={Boolean(pending)}
              onChange={(e) => setDraft(e.currentTarget.value)}
            />
            <Button type="submit" pending={sending} disabled={Boolean(pending) || !draft.trim()}>
              {!sending && <Send size={16} />}
              {sending ? 'Sending…' : 'Send'}
            </Button>
            <small>
              <span>Up to 8 notes. Each disappears after a minute or when the group changes.</span>
              <span>{draft.length}/160</span>
            </small>
          </form>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {voiceLive && !id && (
        <p className="muted">
          {offer ? 'Accepting' : 'Inviting someone'} disconnects your party voice.
        </p>
      )}
      {voiceEnabled && chatting && (
        <p className="muted">
          {!voiceLive
            ? 'Use Party voice on the floor to listen.'
            : voiceScope(circle)
              ? 'Circle voice is on. It stops when the group changes.'
              : 'Your voice carries to everyone nearby.'}
        </p>
      )}
      {pendingId ? (
        <div className="circle-pending">
          <p role="status">
            Waiting for <bdi>{byId.get(pendingId)?.name ?? 'a guest'}</bdi>. Invitations last 30
            seconds.
          </p>
          {host && (
            <Button
              size="sm"
              variant="secondary"
              disabled={Boolean(pending)}
              pending={pending?.action === 'cancel'}
              onClick={() => void run({ action: 'cancel' })}
            >
              {pending?.action === 'cancel' ? 'Cancelling…' : 'Cancel invitation'}
            </Button>
          )}
        </div>
      ) : (
        !offer &&
        (!id || (host && memberIds.length < CIRCLE_MEMBERS && visible)) && (
          <div className="circle-picker">
            {chatting && (
              <Button
                size="sm"
                variant="secondary"
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
                <UserPlus size={16} />
                {expanded ? 'Hide guests' : 'Invite another guest'}
              </Button>
            )}
            {(!chatting || expanded) &&
              (guests.length ? (
                <ul aria-label="Guests to invite">
                  {guests.map((person) => {
                    const inviting = pending?.action === 'invite' && pending.targetId === person.id;
                    return (
                      <li key={person.id}>
                        <Avatar
                          name={person.name}
                          seed={person.avatar}
                          size="sm"
                          frame={person.frame}
                          photo={person.photo}
                        />
                        <strong dir="auto">{person.name}</strong>
                        <Button
                          size="sm"
                          variant="secondary"
                          aria-label={'Invite ' + person.name}
                          pending={inviting}
                          disabled={Boolean(pending)}
                          onClick={() => void run({ action: 'invite', targetId: person.id })}
                        >
                          {!inviting && <UserPlus size={16} />}
                          {inviting ? 'Inviting…' : 'Invite'}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="muted">You can invite someone when another friend is on the floor.</p>
              ))}
          </div>
        )
      )}
    </div>
  );
}

export default function PartyCircles(props: Props) {
  const { circle, dismiss } = props;
  // Keep the dialog mounted for focus restoration. Never carry text, pending
  // requests or a composer over to another audience, even on the same floor.
  const audience = [props.selfId, circle.id, circle.offer?.id, ...circle.memberIds].join('/');
  return (
    <Modal
      open
      stickyHeader
      title="Conversation circle"
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <Conversation key={audience} {...props} />
    </Modal>
  );
}
