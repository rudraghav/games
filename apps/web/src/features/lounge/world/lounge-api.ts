'use client';
import { createLoungeApi } from '@games/api-client/lounge';
import { sessionToken } from '@/lib/session';

/** The lounge's own calls, with the same session as `api`, loaded only on `/lounge`. */
export const loungeApi = createLoungeApi(sessionToken);
