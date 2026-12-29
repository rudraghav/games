'use client';
import { useState, type ReactNode } from 'react';
import type { Profile } from '@games/api-client';
import { Modal } from '@games/ui';
import { PhotoField } from './PhotoField';

/** A way to add your photo without leaving the room you are in. */
export function PhotoDialog({
  trigger,
  onSaved,
}: {
  trigger: (open: () => void) => ReactNode;
  onSaved?: (profile: Profile) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger(() => setOpen(true))}
      <Modal open={open} onOpenChange={setOpen} title="Your photo">
        <PhotoField onSaved={onSaved} />
      </Modal>
    </>
  );
}
