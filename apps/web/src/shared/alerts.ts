import type { AlertDevice } from '@games/api-client/friends';

/**
 * Party invitations as browser alerts, for this browser only. Nothing is installed and nothing is
 * asked until the player presses the button.
 */
export type AlertState = 'on' | 'off' | 'blocked' | 'install' | 'unsupported';

const WORKER = '/alerts-worker.js';
/** Whose alerts this browser gets: someone else may sign in here later. */
const OWNER = 'games-alerts-for';

function owner() {
  try {
    return localStorage.getItem(OWNER);
  } catch {
    return null;
  }
}
function setOwner(id: string | null) {
  try {
    if (id) localStorage.setItem(OWNER, id);
    else localStorage.removeItem(OWNER);
  } catch {
    // Private browsing. The switch then reads as off after a reload.
  }
}
const isApplePhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

async function subscription() {
  const worker = await navigator.serviceWorker.getRegistration('/');
  return (await worker?.pushManager?.getSubscription()) ?? null;
}

export async function alertState(playerId: string): Promise<AlertState> {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window))
    // Safari on a phone offers alerts only to a site on the Home Screen.
    return isApplePhone() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const current = await subscription();
  if (!current) return 'off';
  if (owner() === playerId) return 'on';
  // The last player's invitations must not appear on this screen any more.
  await current.unsubscribe();
  setOwner(null);
  return 'off';
}

const bytes = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Ask the browser, then `save` its address with the server. Undone if the server refuses. */
export async function turnOnAlerts(
  key: string,
  playerId: string,
  save: (device: AlertDevice) => Promise<unknown>,
) {
  if ((await Notification.requestPermission()) !== 'granted')
    throw new Error('Your browser did not allow alerts. You can change that in its site settings.');
  await navigator.serviceWorker.register(WORKER);
  const worker = await navigator.serviceWorker.ready;
  // An address made with another key can't be used again.
  await (await worker.pushManager.getSubscription())?.unsubscribe();
  let made: PushSubscription;
  try {
    made = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: bytes(key),
    });
  } catch {
    throw new Error('This browser could not set up alerts. Please try again later.');
  }
  const { endpoint, keys } = made.toJSON();
  try {
    const plain = (value = '') => value.replace(/=+$/, '');
    await save({ endpoint: endpoint!, p256dh: plain(keys?.p256dh), auth: plain(keys?.auth) });
  } catch (error) {
    await made.unsubscribe();
    throw error;
  }
  setOwner(playerId);
}

export async function turnOffAlerts(forget: (endpoint: string) => Promise<unknown>) {
  const current = await subscription();
  setOwner(null);
  if (!current) return;
  // The browser stops first, so a lost connection can't leave alerts on.
  await current.unsubscribe();
  await forget(current.endpoint);
}
