import type { ComponentProps } from 'react';
import { Button } from '@games/ui';

/** An on/off setting in the room's tools: a switch that also says its state in words. */
export function SwitchButton({
  on,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, 'variant'> & { on: boolean }) {
  return (
    <Button variant="secondary" role="switch" aria-checked={on} {...props}>
      {children}
      <span aria-hidden="true">{on ? 'On' : 'Off'}</span>
    </Button>
  );
}
