import type { ComponentProps } from 'react';
import { Avatar } from '@games/ui';
import type { Member } from './members';

/** A room member's avatar with the colour, frame and photo they chose. */
export function MemberAvatar({
  member,
  name,
  size,
}: {
  member: Member | undefined;
  /** The name this screen calls them by: a table's short seat name, or their full one. */
  name: string;
  size?: ComponentProps<typeof Avatar>['size'];
}) {
  return (
    <Avatar
      name={name}
      seed={member?.avatar}
      frame={member?.frame}
      photo={member?.photo}
      size={size}
    />
  );
}
