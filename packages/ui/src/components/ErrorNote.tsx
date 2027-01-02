import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

/** A problem said out loud where it happened. Draws nothing while there is no message. */
export function ErrorNote({
  children,
  id,
  className,
}: {
  children?: ReactNode;
  /** For a field or button that names this note in `aria-describedby`. */
  id?: string;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p id={id} className={cn('error-note', className)} role="alert">
      {children}
    </p>
  );
}
