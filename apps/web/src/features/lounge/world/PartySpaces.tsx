'use client';
import { DoorOpen } from 'lucide-react';
import { Avatar, Button, Modal } from '@games/ui';
import type { Destination } from '@/shared/lounge-path';
import { nameList } from '@/shared/words';
import { places } from './model/destinations';
import type { Guest, Self } from './model/party-visit';
import type { Away } from './model/party-spaces';
import { Preview } from './Spaces';
import './party-spaces.css';

interface Props {
  spaces: readonly Destination[];
  current: Destination;
  self: Self;
  people: readonly Guest[];
  elsewhere: readonly Away[];
  live: boolean;
  go: (space: Destination) => void;
}

/** Every space of this party, who is in each, and a way in. Used in the panel and the list. */
export function SpaceList({ spaces, current, self, people, elsewhere, live, go }: Props) {
  return (
    <ul className="party-spaces">
      {spaces.map((id) => {
        const here = id === current;
        const inside = here ? people : elsewhere.filter((person) => person.zone === id);
        const others = inside.filter((person) => person.id !== self.id).map((p) => p.name);
        const faces = [...inside].sort((a) => (a.id === self.id ? -1 : 0)).slice(0, 4);
        return (
          <li key={id} aria-current={here || undefined}>
            <Preview zone={id} />
            <div>
              <strong>{places[id].name}</strong>
              <small>
                {here
                  ? nameList(['You', ...others])
                  : others.length
                    ? nameList(others)
                    : 'Nobody yet'}
              </small>
            </div>
            <span className="party-spaces-faces" aria-hidden>
              {faces.map((person) => (
                <Avatar
                  key={person.id}
                  name={person.name}
                  seed={person.avatar}
                  frame={person.frame}
                  photo={person.photo}
                  size="sm"
                />
              ))}
            </span>
            {here ? (
              <em>You’re here</em>
            ) : (
              <Button
                variant="secondary"
                disabled={!live}
                aria-label={'Go in to ' + places[id].name}
                onClick={() => go(id)}
              >
                <DoorOpen size={16} aria-hidden />
                Go in
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function PartySpaces({
  dismiss,
  change,
  ...list
}: Props & { dismiss: () => void; change?: () => void }) {
  return (
    <Modal
      open
      title="Rooms at this party"
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <p className="party-spaces-note">
        Talk stays in the room it happens in. Everyone hears the same music.
      </p>
      <SpaceList {...list} />
      {change ? (
        <Button variant="ghost" onClick={change}>
          Change rooms
        </Button>
      ) : null}
    </Modal>
  );
}
