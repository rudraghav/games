import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../lib/cn';

/**
 * One native radio drawn as a whole pill: the input covers the label, so the full 44px
 * pill is the target, and the dot says what is chosen without relying on colour.
 */
export function RadioPill({
  tone = 'sage',
  className,
  children,
  ...input
}: {
  tone?: 'sage' | 'danger';
  className?: string;
  children: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className' | 'children'>) {
  return (
    <label className={cn('radio-pill', className)} data-tone={tone}>
      <input type="radio" {...input} />
      {children}
    </label>
  );
}
