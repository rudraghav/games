import type { ComponentProps } from 'react';
import Link from 'next/link';
import { buttonClass, type ButtonLook } from '@games/ui';

/** A link that looks like a `Button`. */
export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & ButtonLook) {
  return <Link {...props} className={buttonClass({ variant, size }, className)} />;
}
