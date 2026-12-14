import { CircleCast } from 'local:circle-cast';
import type { Destination } from '@/shared/lounge-path';

export const conversation = {
  create: (zone: Destination) => new CircleCast(zone),
  label: 'Offline demo · Simulated guests',
  title: 'A conversation with friends',
  hint: 'Choose Circle invite to chat with Mira, or start your own circle.',
  guide: (
    <>
      <p>
        Choose <strong>Circle invite</strong>. Accept Mira’s invitation and send a short message.
        Her replies are scripted. No messages leave this page.
      </p>
      <p>
        Choose <strong>Leave circle</strong>, then open <strong>Circle</strong> and invite Dev. Once
        he joins, send a message and invite Tara. Watch the conversation clear when she joins.
      </p>
      <p>
        Invitations last 30 seconds. Choose <strong>Start over</strong> for a fresh one. Visiting a
        table or moving to another space resets the demo conversation.
      </p>
    </>
  ),
};
