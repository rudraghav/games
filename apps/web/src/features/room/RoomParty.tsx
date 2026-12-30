'use client';
import { useId, useState } from 'react';
import Link from 'next/link';
import { PartyAdmission, type GuestPolicy } from '@/shared/PartyAdmission';
import { useRouter } from 'next/navigation';
import {
  CloudRain,
  FerrisWheel,
  Fish,
  Flame,
  House,
  Orbit,
  Settings2,
  Shell,
  Snowflake,
  Tent,
  TreePalm,
  Trophy,
} from 'lucide-react';
import { Button, Modal } from '@games/ui';
import type { Room } from '@games/api-client';
import type { LoungeZone } from '@games/api-client/lounge-access';
import { roomPath } from '@/shared/game-paths';
import { partyPath, partyPlaces, type Destination } from '@/shared/lounge-path';
import './room-party.css';

const icons = {
  salon: Flame,
  terrace: CloudRain,
  garden: Fish,
  reef: Shell,
  stars: Orbit,
  dunes: Tent,
  frat: Trophy,
  beach: TreePalm,
  fair: FerrisWheel,
  lodge: Snowflake,
};

interface Props {
  returnToParty?: (event: { preventDefault(): void }) => void;
  room: Room;
  host: boolean;
  anonymous: boolean;
  zones: readonly LoungeZone[];
  options: boolean;
  disabled: boolean;
  configure: (zone: Destination | null, locked: boolean, policy?: GuestPolicy) => Promise<Room>;
}

/** One invitation and membership for the game and the party. Only the host changes the door. */
export default function RoomParty(props: Props) {
  const { room, host, anonymous, options, disabled, zones } = props;
  // A change in another tab cancels the draft. Keep the button mounted so
  // closing the dialog can restore keyboard focus even after a successful save.
  const current = `${room.id}/${room.partyZone}/${room.partyLocked}/${room.ownerId}`;
  const [editing, edit] = useState<string | null>(null);
  if (editing !== null && editing !== current) edit(null);
  const place = partyPlaces.find(({ id }) => id === room.partyZone);
  const admitted = place && zones.some((zone) => zone.id === place.id && zone.mayEnter);
  const Icon = place ? icons[place.id] : House;
  const settings = place ? 'Party settings' : 'Host a house party';

  if (room.parentPartyId) {
    const label = room.partySlot ? 'Table ' + (room.partySlot + 1) : 'this table';
    return (
      <div className="room-party" role="group" aria-label="House party">
        <div className="room-party-location">
          <House size={18} aria-hidden />
          <div>
            <strong>Private party</strong>
            <p className="small muted">
              {options
                ? 'Visit the party without leaving your table.'
                : 'Friends join ' + label + ' from the party.'}
            </p>
          </div>
        </div>
        <Link
          className="button button--secondary button--md"
          href={partyPath(room.parentPartyId)}
          onNavigate={props.returnToParty}
          prefetch={false}
        >
          {options ? 'See party tables' : 'Go to party'}
        </Link>
      </div>
    );
  }

  if (host && anonymous && !place)
    return (
      <div className="room-party">
        <Link
          className="button button--secondary button--md"
          href={`/sign-in?next=${encodeURIComponent(roomPath(room))}`}
        >
          <House size={17} aria-hidden />
          Sign in to host a house party
        </Link>
      </div>
    );

  return (
    <div className="room-party" role="group" aria-label="House party">
      {place ? (
        <div className="room-party-location" role="status">
          <Icon size={18} aria-hidden />
          <div>
            <strong>{place.name}</strong>
            <p className="small muted">
              {room.partyLocked ? 'Door locked' : 'Open by invitation'}
              {!admitted ? ' · Space unavailable' : null}
            </p>
          </div>
        </div>
      ) : null}
      {admitted && !options ? (
        <Link
          className="button button--secondary button--md"
          href={partyPath(room.id)}
          onNavigate={props.returnToParty}
          prefetch={false}
        >
          Go to party
        </Link>
      ) : null}
      {host ? (
        <Button
          variant="secondary"
          disabled={disabled}
          aria-haspopup="dialog"
          onClick={() => edit(current)}
        >
          {place ? <Settings2 size={17} aria-hidden /> : <House size={17} aria-hidden />}
          {settings}
        </Button>
      ) : null}
      {!options && !place ? (
        <span className="small muted">Walk around together between games.</span>
      ) : null}
      {editing && host ? (
        <PartySettings {...props} title={settings} close={() => edit(null)} />
      ) : null}
    </div>
  );
}

function PartySettings({
  room,
  anonymous,
  zones,
  configure,
  title,
  close,
  disabled,
}: Props & {
  title: string;
  close: () => void;
}) {
  const router = useRouter();
  const group = useId();
  const active = Boolean(room.partyZone);
  const allowed = (id: Destination) => zones.some((zone) => zone.id === id && zone.mayEnter);
  const [choice, choose] = useState<Destination | undefined>(
    () => room.partyZone ?? partyPlaces.find(({ id }) => allowed(id))?.id,
  );
  const [locked, lock] = useState(Boolean(room.partyLocked));
  const [policy, setPolicy] = useState<GuestPolicy>({
    partyAccess: room.partyAccess ?? 'link',
    partyLimit: room.partyLimit ?? 30,
  });
  const [ending, end] = useState(false);
  const [saving, save] = useState(false);
  const [error, showError] = useState('');
  const canSave = choice && allowed(choice) && (choice === room.partyZone || !anonymous);
  const changed =
    choice !== room.partyZone ||
    locked !== Boolean(room.partyLocked) ||
    policy.partyAccess !== (room.partyAccess ?? 'link') ||
    policy.partyLimit !== (room.partyLimit ?? 30);

  async function apply(zone: Destination | null) {
    if (disabled || saving) return;
    save(true);
    showError('');
    try {
      const result = await configure(zone, zone !== null && locked, zone ? policy : undefined);
      close();
      if (!active && result.partyZone) router.push(partyPath(result.id));
    } catch (failure) {
      showError(
        failure instanceof Error ? failure.message : 'Couldn’t change the party. Try again.',
      );
      save(false);
    }
  }

  return (
    <Modal
      open
      title={ending ? 'End this party?' : title}
      description={
        ending
          ? 'Everyone leaves the party. The game continues. The room link and code will admit new guests, even if the door is locked now.'
          : active
            ? 'Changing spaces moves the whole party. Everyone keeps their seat at the table.'
            : 'Pick a space for this group. Friends join through your existing room link or code.'
      }
      onOpenChange={(open) => {
        if (!open && !saving) close();
      }}
    >
      {ending ? (
        <div className="room-party-actions">
          <Button autoFocus variant="secondary" disabled={saving} onClick={() => end(false)}>
            Keep party
          </Button>
          <Button
            variant="danger"
            disabled={disabled}
            pending={saving}
            onClick={() => void apply(null)}
          >
            {saving ? 'Ending…' : 'Yes, end party'}
          </Button>
        </div>
      ) : (
        <form
          className="room-party-settings"
          onSubmit={(event) => {
            event.preventDefault();
            if (choice && canSave && changed) void apply(choice);
          }}
        >
          {anonymous ? (
            <p className="small muted">
              Sign in to change spaces. You can still manage the door or end this party.
            </p>
          ) : (
            <fieldset disabled={saving}>
              <legend className="sr-only">Choose a space</legend>
              {partyPlaces.map(({ id, name, activity }) => {
                const Icon = icons[id];
                const available = allowed(id);
                return (
                  <label key={id} className="room-party-place">
                    <Icon size={18} aria-hidden />
                    <span>
                      <strong id={group + id}>{name}</strong>
                      <span className="small muted" id={group + id + '-detail'}>
                        {available ? activity : 'Unavailable'}
                      </span>
                    </span>
                    <input
                      type="radio"
                      name={group}
                      aria-labelledby={group + id}
                      aria-describedby={group + id + '-detail'}
                      value={id}
                      checked={choice === id}
                      disabled={!available}
                      onChange={() => choose(id)}
                    />
                  </label>
                );
              })}
            </fieldset>
          )}
          <PartyAdmission value={policy} onChange={setPolicy} disabled={saving} />
          {policy.partyAccess !== (room.partyAccess ?? 'link') && (
            <p className="small muted">
              Changing who can join clears pending invitations and requests. Current members stay.
              {policy.partyAccess === 'link' &&
                ' Share the new link or code after saving. The old ones will expire.'}
            </p>
          )}
          <label className="room-party-door">
            <input
              type="checkbox"
              disabled={saving || !canSave}
              checked={locked}
              onChange={(event) => lock(event.target.checked)}
              aria-labelledby={group + '-lock'}
              aria-describedby={group + '-note'}
            />
            <span>
              <strong id={group + '-lock'}>Lock the door</strong>
              <span className="small muted" id={group + '-note'}>
                {locked
                  ? 'Only current members can return. New guests can’t join the game or party.'
                  : 'Anyone with the room link or code can join. Lock it once your friends arrive.'}
              </span>
            </span>
          </label>
          <div className="room-party-actions">
            {active ? (
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  showError('');
                  end(true);
                }}
              >
                End party
              </Button>
            ) : null}
            <Button type="submit" pending={saving} disabled={disabled || !canSave || !changed}>
              {active
                ? saving
                  ? 'Saving…'
                  : 'Save changes'
                : saving
                  ? 'Starting…'
                  : 'Start party'}
            </Button>
          </div>
        </form>
      )}
      {error ? (
        <p className="small room-party-error" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
