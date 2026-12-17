import createClient from 'openapi-fetch';
import type { paths } from './generated/schema';

export function createSessionClient(accessToken?: () => Promise<string | null>) {
  const client = createClient<paths>({ baseUrl: '/api/backend', credentials: 'same-origin' });
  client.use({
    async onRequest({ request }) {
      const token = await accessToken?.();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
      return request;
    },
  });
  return client;
}
