import type { components } from './generated/schema';
import { unwrap } from './index';
import { mapScreen } from './mappers';
import { createSessionClient } from './session-client';

/** The six cheers someone watching can send a table: the room's own reactions. */
export type Cheer = components['schemas']['CheerInput']['emoji'];
export const CHEERS: readonly Cheer[] = ['👏', '🔥', '🎉', '😮', '😂', '❤️'];

// A spectator needs only the public screen and cheering. Share both with the live lounge.
export function createWatchApi(accessToken?: () => Promise<string | null>) {
  return watchMethods(createSessionClient(accessToken));
}

export function watchMethods(client: ReturnType<typeof createSessionClient>) {
  return {
    /** Cheer from the rail: the players at the table see the emoji rise for a moment. */
    async cheer(name: string, table: string, emoji: Cheer) {
      const { error, response } = await client.POST(
        '/v1/lounge/zones/{zone}/tables/{table}/cheers',
        { params: { path: { zone: name, table } }, body: { emoji } },
      );
      // 204 has no body: `data: null` lets success through and still raises the API's message.
      unwrap({ data: null, error, response });
    },
    /** The public view of the room at a table (no hands, no controls), while watching is allowed. */
    async tableScreen(name: string, table: string) {
      return mapScreen(
        unwrap(
          await client.GET('/v1/lounge/zones/{zone}/tables/{table}/screen', {
            params: { path: { zone: name, table } },
          }),
        ),
      );
    },
  };
}
