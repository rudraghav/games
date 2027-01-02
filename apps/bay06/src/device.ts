import { z } from 'zod';
import type { Design, Save } from './api';

const spots = z.array(z.union([z.literal(''), z.uuid()])).max(3);
const unavailable = 'Device storage is unavailable. Allow site data in your browser and try again.';
const conflict = 'This build has changed. Reopen it from My builds or save a copy.';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('games-bay06', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('designs', { keyPath: ['owner', 'id'] }).createIndex('player', 'owner');
      db.createObjectStore('versions', { keyPath: ['owner', 'id', 'revision'] }).createIndex(
        'design',
        ['owner', 'id'],
      );
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Keep the revision comparison, room references and both writes in one transaction.
// A second tab waits for commit, then checks its expected revision against the new one.
async function transact<T>(
  mode: IDBTransactionMode,
  work: (designs: IDBObjectStore, versions: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const db = await openDatabase().catch(() => {
    throw new Error(unavailable);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['designs', 'versions'], mode);
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
      work(tx.objectStore('designs'), tx.objectStore('versions')).then(
        (value) => {
          result = value;
        },
        (error) => {
          reject(error);
          tx.abort();
        },
      );
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError')
      throw new Error('Storage is full. Free space on this device and save again.');
    if (error instanceof DOMException || !error) throw new Error(unavailable);
    throw error;
  } finally {
    db.close();
  }
}

function read<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function nextVersion(owner: string, data: Save, existing: (Design | undefined)[]): Design {
  const name = data.name.trim();
  if (!name || name.length > 64) throw new Error('Choose a name of 1 to 64 characters.');
  const own = existing.filter((d): d is Design => d?.owner === owner);
  const current = own.find((d) => d.id === data.id);
  if (
    data.id == null
      ? data.revision != null
      : !current || current.kind !== data.kind || current.revision !== data.revision
  ) {
    throw new Error(conflict);
  }
  if (data.kind === 'room') {
    const cars = spots.safeParse(data.body.carIds);
    if (
      !cars.success ||
      cars.data.some((id) => id && !own.some((d) => d.id === id && d.kind === 'car'))
    )
      throw new Error('Choose cars from your saved builds on this device.');
  }
  return {
    owner,
    id: current?.id ?? crypto.randomUUID(),
    name,
    kind: data.kind,
    revision: (current?.revision ?? 0) + 1,
    updated: new Date().toISOString(),
    credit: null,
    body: structuredClone(data.body),
  };
}

export function deviceLibrary(owner: string) {
  return {
    designs: () =>
      transact('readonly', async (designs) => {
        const rows: Design[] = await read(designs.index('player').getAll(owner));
        return rows.sort((a, b) => b.updated.localeCompare(a.updated));
      }),
    versions: (id: string) =>
      transact('readonly', async (_, versions) => {
        const rows: Design[] = await read(versions.index('design').getAll([owner, id]));
        return rows.sort((a, b) => b.revision - a.revision);
      }),
    save: (data: Save) =>
      transact('readwrite', async (designs, versions) => {
        const cars = data.kind === 'room' ? spots.safeParse(data.body.carIds).data : [];
        const ids = [data.id, ...(cars ?? [])].filter((id): id is string => !!id);
        const existing = await Promise.all(ids.map((id) => read(designs.get([owner, id]))));
        const item = nextVersion(owner, data, existing);
        versions.add(item);
        designs.put(item);
        return item;
      }),
  };
}

export type DeviceLibrary = ReturnType<typeof deviceLibrary>;
