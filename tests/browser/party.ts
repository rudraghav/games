import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';
import type { components } from '../../packages/api-client/src/generated/schema';
import { requestAs, type RoomView } from './helpers';

/** Signs this page in as a new linked player on the unseeded local app. Returns the profile id. */
export async function signInAs(page: Page, name: string): Promise<string> {
  expect((await page.request.post('/api/dev-session?linked=1')).status()).toBe(200);
  const saved = await requestAs(page, 'profile', 'PUT', { name, avatar: 1 });
  expect(saved.status()).toBe(200);
  return ((await saved.json()) as components['schemas']['OwnProfileView']).id;
}

/** Mira's unlocked private party in one space, with Ravi in it. Returns its id. */
export async function openParty(
  host: Page,
  guest: Page,
  { zone, roomName }: { zone: string; roomName: string },
): Promise<string> {
  await signInAs(host, 'Mira');
  await signInAs(guest, 'Ravi');
  const created = await requestAs(host, 'rooms', 'POST', {
    game_id: 'uno',
    capacity: 4,
    name: 'Mira',
    room_name: roomName,
  });
  const { id, code }: RoomView = await created.json();
  await requestAs(host, `rooms/${id}/party`, 'PUT', { zone, locked: false });
  await requestAs(guest, 'rooms/join', 'POST', { invite: code, name: 'Ravi', avatar: 1 });
  return id;
}

const previews = new Map<string, Buffer>();

/**
 * Serves one of the offline party previews for any address this page opens. Every
 * other request is refused, and so are the real microphone and camera.
 */
export async function servePreview(page: Page, preview: string): Promise<void> {
  let body = previews.get(preview);
  if (!body) {
    body = execFileSync(
      process.execPath,
      [`docs/evidence/destinations/${preview}-preview/render.cjs`, '--stdout'],
      { maxBuffer: 4_000_000 },
    );
    expect(body.subarray(0, 15).toString()).toBe('<!doctype html>');
    previews.set(preview, body);
  }
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({
          body,
          contentType: 'text/html',
          headers: { 'Permissions-Policy': 'microphone=(), camera=()' },
        })
      : route.abort(),
  );
}
