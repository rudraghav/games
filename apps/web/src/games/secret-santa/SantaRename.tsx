'use client';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from '@games/ui';
import { tidy } from './santa-actions';

/** Focus a button that this change puts back in the page: it is there on the next frame. */
export const focusLater = (id: string) =>
  requestAnimationFrame(() => document.getElementById(id)?.focus());

/** Renaming in place, for a person or a group: Enter saves, Escape leaves the name alone. */
export function SantaRename({
  id,
  label,
  saveLabel,
  value,
  limit,
  onSave,
  onClose,
}: {
  id: string;
  label: string;
  saveLabel: string;
  value: string;
  limit: number;
  /** Called with the tidied name, and only when it changed. */
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <form
      className="santa-rename"
      onSubmit={(event) => {
        event.preventDefault();
        const text = tidy(draft);
        if (text && text !== value) onSave(text);
        onClose();
      }}
    >
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        value={draft}
        maxLength={limit}
        autoComplete="off"
        autoFocus
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onClose();
          }
        }}
      />
      <Button type="submit" size="icon" variant="secondary" aria-label={saveLabel}>
        <Check size={18} aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label="Cancel renaming"
        onClick={onClose}
      >
        <X size={18} aria-hidden="true" />
      </Button>
    </form>
  );
}
