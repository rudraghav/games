'use client';

import { useState } from 'react';
import { VolumeX, Volume2 } from 'lucide-react';
import type { PartyRecord } from '@games/api-client';
import { Button, Modal } from '@games/ui';
import { errorWords } from '@/shared/error-words';
import { setSounds, useSoundsOn } from '@/shared/sound';
import { records, type PartyMusic } from './model/party-music';
import { Disc, RecordCrate } from './RecordCrate';

type Deck = NonNullable<ReturnType<PartyMusic['snapshot']>>;

/** What is on, who put it on, and the crate. The same parts serve the button on the floor and
 * the turntables in the Frat House. */
export function PartyDecks({
  deck,
  picker,
  choose,
}: {
  deck: Deck;
  picker?: string;
  choose: (record: PartyRecord | null) => Promise<void>;
}) {
  const sound = useSoundsOn();
  const [pending, setPending] = useState<PartyRecord | null>();
  const [problem, setProblem] = useState('');
  const on = deck.record && records[deck.record];
  async function put(record: PartyRecord | null) {
    setPending(record);
    setProblem('');
    try {
      await choose(record);
      // Someone who puts a record on wants to hear it.
      if (record && !sound) setSounds(true);
    } catch (error) {
      setProblem(errorWords(error, 'Could not change the record.'));
    } finally {
      setPending(undefined);
    }
  }
  return (
    <div className="party-decks">
      <div className="party-now">
        <Disc record={deck.record} turning={Boolean(on && sound)} />
        <div>
          <strong>{on ? on.name : 'No music'}</strong>
          <small>
            {on ? on.mood : 'Pick a record to start it'}
            {on && picker ? ' · ' + picker : ''}
          </small>
        </div>
        {on && (
          <Button variant={sound ? 'secondary' : 'primary'} onClick={() => setSounds(!sound)}>
            {sound ? <VolumeX size={16} /> : <Volume2 size={16} />}
            {sound ? 'Mute for me' : 'Turn on sound'}
          </Button>
        )}
      </div>
      <p>Everyone here hears the same record. Your pick changes it for the whole party.</p>
      {problem && <p role="alert">{problem}</p>}
      <RecordCrate
        current={deck.record}
        turning={sound}
        pending={pending}
        choose={(record) => void put(record)}
      />
      {on && (
        <Button variant="ghost" disabled={pending !== undefined} onClick={() => void put(null)}>
          Stop the music for everyone
        </Button>
      )}
    </div>
  );
}

export default function PartyMusicPanel({
  dismiss,
  ...decks
}: Parameters<typeof PartyDecks>[0] & { dismiss: () => void }) {
  return (
    <Modal
      open
      title="Music"
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <PartyDecks {...decks} />
    </Modal>
  );
}
