'use client';
import { useSyncExternalStore } from 'react';

/**
 * People's photos, by id, for circles on a page and circles painted on a canvas. Ids that turn
 * up together are read in one request, and a photo is read once while the page is open. An id
 * the server leaves out (it was taken down, or this player may not see it) keeps its initials.
 * The app supplies the reader (`Providers`), so the maps that draw photos stay off the network.
 */
export type PhotoReader = (ids: string[]) => Promise<Map<string, string>>;

interface Held {
  image: HTMLImageElement | null;
  /** When an unanswered or refused id may be asked for again. */
  again: number;
}

const AT_ONCE = 12;
const KEPT = 160;
const HIDDEN_MS = 60_000;
const FAILED_MS = 10_000;
const held = new Map<string, Held>();
const listeners = new Set<() => void>();
let reader: PhotoReader = async () => new Map();
let queue: string[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function changed() {
  for (const listener of listeners) listener();
}

async function read(ids: string[]) {
  let found = new Map<string, string>();
  let wait = HIDDEN_MS;
  try {
    found = await reader(ids);
  } catch {
    wait = FAILED_MS;
  }
  await Promise.all(
    ids.map(async (id) => {
      const src = found.get(id);
      let image: HTMLImageElement | null = null;
      if (src) {
        image = new Image();
        image.src = src;
        await image.decode().catch(() => {
          image = null;
        });
      }
      held.set(id, { image, again: performance.now() + wait });
    }),
  );
  // Oldest first out; anyone still on screen is asked for again by their own circle.
  for (const id of [...held.keys()].slice(0, Math.max(0, held.size - KEPT))) held.delete(id);
  changed();
}

export function readPhotosWith(next: PhotoReader) {
  reader = next;
}

function ask(id: string) {
  const known = held.get(id);
  if (known && (known.image || performance.now() < known.again)) return;
  held.set(id, { image: null, again: Infinity });
  queue.push(id);
  timer ??= setTimeout(() => {
    const ids = queue;
    queue = [];
    timer = undefined;
    for (let at = 0; at < ids.length; at += AT_ONCE) void read(ids.slice(at, at + AT_ONCE));
  }, 30);
}

/** This photo ready to draw, or null while it loads. Asking for it starts the loading. */
export function personPhoto(id: string | null | undefined) {
  if (!id) return null;
  ask(id);
  return held.get(id)?.image ?? null;
}

/** Wait (a short while) for these photos, for a picture that is painted once. */
export async function loadPersonPhotos(
  ids: readonly (string | null | undefined)[],
  limitMs = 4000,
) {
  const wanted = ids.filter((id): id is string => Boolean(id));
  const until = performance.now() + limitMs;
  while (
    wanted.some((id) => !personPhoto(id) && held.get(id)?.again === Infinity) &&
    performance.now() < until
  )
    await new Promise((resolve) => setTimeout(resolve, 50));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The same photo for an `<img>`, redrawing only when it arrives. */
export function usePersonPhoto(id: string | null | undefined) {
  return useSyncExternalStore(
    subscribe,
    () => personPhoto(id)?.src,
    () => undefined,
  );
}
