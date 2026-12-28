import type { PartyAccess } from '@games/api-client';

export interface GuestPolicy {
  partyLimit: number;
  partyAccess: PartyAccess;
}

const rules = {
  link: 'Anyone with the link or code can join. Friends can forward it.',
  approval: 'New visitors ask to join. You can admit them from Party controls.',
  named: 'Invite friends by username in Party controls. A link alone won’t let anyone in.',
};

export function PartyAdmission({
  value,
  onChange,
  disabled,
}: {
  value: GuestPolicy;
  onChange: (next: GuestPolicy) => void;
  disabled?: boolean;
}) {
  return (
    <div className="party-admission">
      <label className="field">
        Who can join
        <select
          className="input"
          disabled={disabled}
          value={value.partyAccess}
          onChange={(e) => onChange({ ...value, partyAccess: e.target.value as PartyAccess })}
        >
          <option value="link">Anyone with the link</option>
          <option value="approval">Ask to join</option>
          <option value="named">Invited usernames only</option>
        </select>
      </label>
      <label className="field">
        People limit
        <select
          className="input"
          disabled={disabled}
          value={value.partyLimit}
          onChange={(e) => onChange({ ...value, partyLimit: Number(e.target.value) })}
        >
          {Array.from({ length: 29 }, (_, i) => (
            <option key={i} value={i + 2}>
              {i + 2}
            </option>
          ))}
        </select>
      </label>
      <p className="small muted" aria-live="polite">
        {rules[value.partyAccess]} The limit includes you and spectators.
      </p>
    </div>
  );
}
