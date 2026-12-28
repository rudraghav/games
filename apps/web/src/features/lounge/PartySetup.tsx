'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button, Modal } from '@games/ui';
import { ChevronRight, Check } from 'lucide-react';
import { api } from '@/lib/session';
import { keys } from '@/shared/query-keys';
import { loungePath, partyPlaces, type Destination } from '@/shared/lounge-path';
import { RoomDialog } from '@/shared/RoomDialog';
import { Preview } from './world/Spaces';
import './party-setup.css';

export function Explore({ close }: { close: () => void }) {
  return (
    <Modal
      open
      title="Explore the lounges"
      description="Choose a public space. For a private gathering, host a house party."
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <nav className="lounge-places" aria-label="Public lounges">
        {partyPlaces.map((p) => (
          <Link key={p.id} href={loungePath(p.id)} prefetch={false}>
            <Preview zone={p.id} />
            <span>
              <strong>{p.name}</strong>
              <small>{p.activity}</small>
            </span>
            <ChevronRight size={18} aria-hidden />
          </Link>
        ))}
      </nav>
    </Modal>
  );
}

/** A deliberate host action starts the session. Browsing the catalogue never does. */
export function PartySetup({ initial, close }: { initial: Destination; close: () => void }) {
  const [zone, setZone] = useState(initial);
  const me = useQuery({ queryKey: keys.me, queryFn: () => api.me(), retry: false });
  const place = partyPlaces.find((p) => p.id === zone)!;
  const choose = (
    <fieldset className="party-destinations">
      <legend>Choose a space</legend>
      <div>
        {partyPlaces.map((p) => (
          <label key={p.id}>
            <input
              type="radio"
              name="destination"
              value={p.id}
              aria-label={p.name}
              checked={zone === p.id}
              onChange={() => setZone(p.id)}
            />
            <Preview zone={p.id} />
            {p.id === zone && <Check size={18} aria-hidden />}
            <span>{p.name}</span>
          </label>
        ))}
      </div>
      <p className="small muted" aria-live="polite">
        {place.name} · {place.activity}
      </p>
    </fieldset>
  );
  if (!me.data || me.data.anonymous)
    return (
      <Modal
        open
        title="Host a house party"
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        {choose}
        {me.isError ? (
          <Button variant="secondary" onClick={() => void me.refetch()}>
            Retry account check
          </Button>
        ) : !me.data ? (
          <p role="status">Checking your account…</p>
        ) : (
          <div className="party-auth">
            <p>
              Sign in with Google to host. Your friends can join as guests using your invitation.
            </p>
            <Link
              href={'/sign-in?next=' + encodeURIComponent('/?host=' + zone)}
              className="button button--primary button--md"
            >
              Sign in to host a party
            </Link>
          </div>
        )}
      </Modal>
    );
  return (
    <RoomDialog
      open
      friendsOnly
      partyZone={zone}
      partyPicker={choose}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    />
  );
}
